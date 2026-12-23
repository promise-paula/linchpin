import {
  Account,
  Contract,
  Keypair,
  Networks,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import type { NetworkName, Signer } from "./types.ts";

export type Executable =
  | { kind: "wasm"; hash: string }
  | { kind: "built-in" }
  /** Code borrowed from an entry another contract owns (Protocol 28). */
  | { kind: "borrowed"; owner: string };

export type Instance = {
  executable: Executable;
  /** Every address held in the contract's instance storage, in storage order. */
  addresses: string[];
  ledger: number;
};

export type AccountState = { threshold: number; signers: Signer[] };

export type Simulation =
  | { ok: false; reason: string }
  | {
      ok: true;
      /** Addresses the network says must authorize the call. */
      authorizers: string[];
      /** The network's authorization entries, in SEP-51 JSON, one per authorizer. */
      auth: unknown[];
      /** Contracts whose code the call replaced. */
      replaced: string[];
      /** An `effective_time`-style value the contract announced, in Unix seconds. */
      earliest: number | null;
    };

/** Everything Linchpin reads from the network. All of it is read-only. */
export interface Ledger {
  network: NetworkName;
  instance(contract: string): Promise<Instance | null>;
  code(hash: string): Promise<Uint8Array>;
  account(address: string): Promise<AccountState | null>;
  simulate(contract: string, fn: string, args: xdr.ScVal[]): Promise<Simulation>;
}

export const ENDPOINTS: Record<NetworkName, string[]> = {
  mainnet: [
    "https://mainnet.sorobanrpc.com",
    "https://rpc.lightsail.network",
    "https://soroban-rpc.mainnet.stellar.gateway.fm",
  ],
  testnet: ["https://soroban-testnet.stellar.org"],
};

export const PASSPHRASE: Record<NetworkName, string> = {
  mainnet: Networks.PUBLIC,
  testnet: Networks.TESTNET,
};

/** The all-zero key. Nobody holds it, so it can never be mistaken for a real approver. */
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const ATTEMPTS = 5;
const TIMEOUT_MS = 12_000;
/** Shared by every call in the process. Public endpoints refuse bursts. */
const SPACING_MS = 120;

/** The SDK's XDR types serialise to the JSON form defined in SEP-51. */
export function toJson(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
  );
}

// The parts of the SEP-51 JSON that Linchpin reads.
type InstanceJson = {
  contract_data: {
    val: {
      contract_instance: {
        executable: string | { wasm?: string };
        storage: { val: unknown }[] | null;
      };
    };
  };
};
type AccountJson = {
  account: { thresholds: string; signers: { key: string; weight: number }[] };
};
type AuthJson = { credentials: unknown };
type EventJson = {
  event: {
    type: string;
    contract_id: string | null;
    body: { v0: { topics: { symbol?: string }[]; data: unknown } };
  };
};
type MapJson = { map: { key: { symbol?: string }; val: { u64?: string; timepoint?: string } }[] };

export class RpcLedger implements Ledger {
  readonly network: NetworkName;
  private readonly servers: rpc.Server[];
  private turn = 0;
  private nextSlot = 0;

  constructor(network: NetworkName, endpoints: string[] = ENDPOINTS[network]) {
    if (endpoints.length === 0) throw new Error("At least one RPC endpoint is required.");
    this.network = network;
    this.servers = endpoints.map((url) => new rpc.Server(url, { timeout: TIMEOUT_MS }));
  }

  async instance(contract: string): Promise<Instance | null> {
    const key = new Contract(contract).getFootprint();
    const { entries, latestLedger } = await this.ask((s) => s.getLedgerEntries(key));
    const entry = entries[0];
    if (!entry) return null;
    const instance = (toJson(entry.val) as InstanceJson).contract_data.val.contract_instance;
    return {
      executable: readExecutable(instance.executable),
      addresses: findAddresses((instance.storage ?? []).map((e) => e.val)),
      ledger: latestLedger,
    };
  }

  async code(hash: string): Promise<Uint8Array> {
    return this.ask((s) => s.getContractWasmByHash(hash, "hex"));
  }

  async account(address: string): Promise<AccountState | null> {
    const accountId = Keypair.fromPublicKey(address).xdrAccountId();
    const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }));
    const { entries } = await this.ask((s) => s.getLedgerEntries(key));
    const entry = entries[0];
    if (!entry) return null;
    const account = (toJson(entry.val) as AccountJson).account;
    // Four bytes: master key weight, then the low, medium and high thresholds.
    const [master = 0, , medium = 0] = Buffer.from(account.thresholds, "hex");
    return { threshold: medium, signers: [{ key: address, weight: master }, ...account.signers] };
  }

  async simulate(contract: string, fn: string, args: xdr.ScVal[]): Promise<Simulation> {
    const tx = new TransactionBuilder(new Account(NOBODY, "0"), {
      fee: "100",
      networkPassphrase: PASSPHRASE[this.network],
    })
      .addOperation(new Contract(contract).call(fn, ...args))
      .setTimeout(0)
      .build();
    const result = await this.ask((s) => s.simulateTransaction(tx));
    if (rpc.Api.isSimulationError(result)) return { ok: false, reason: firstLine(result.error) };
    const events = toJson(result.events) as EventJson[];
    const auth = toJson(result.result?.auth ?? []) as AuthJson[];
    return {
      ok: true,
      authorizers: auth.map((a) => authorizer(a.credentials)),
      auth,
      replaced: events.filter(isCodeReplacement).map((e) => e.event.contract_id ?? ""),
      earliest: announcedTime(events),
    };
  }

  private async ask<T>(call: (server: rpc.Server) => Promise<T>): Promise<T> {
    let last: unknown;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const now = Date.now();
      this.nextSlot = Math.max(now, this.nextSlot + SPACING_MS);
      await sleep(this.nextSlot - now);
      try {
        return await call(this.servers[this.turn++ % this.servers.length]!);
      } catch (error) {
        last = error;
        await sleep(300 * 2 ** attempt);
      }
    }
    throw new NetworkError(this.network, last);
  }
}

export class NetworkError extends Error {
  constructor(network: NetworkName, cause: unknown) {
    super(`Stellar ${network} did not answer after ${ATTEMPTS} tries. Try again in a minute.`, {
      cause,
    });
    this.name = "NetworkError";
  }
}

function readExecutable(executable: InstanceJson["contract_data"]["val"]["contract_instance"]["executable"]): Executable {
  if (typeof executable === "string") return { kind: "built-in" };
  if (executable.wasm) return { kind: "wasm", hash: executable.wasm };
  const owner = findAddresses(executable)[0];
  if (!owner) throw new Error("This contract uses a kind of code Linchpin does not know yet.");
  return { kind: "borrowed", owner };
}

function findAddresses(value: unknown): string[] {
  const found = JSON.stringify(value).match(/"[GC][A-Z2-7]{55}"/g) ?? [];
  return [...new Set(found.map((s) => s.slice(1, -1)))];
}

function authorizer(credentials: unknown): string {
  const address = findAddresses(credentials)[0];
  if (address) return address;
  // Source-account credentials: only possible if a contract names the all-zero key.
  return NOBODY;
}

function isCodeReplacement({ event }: EventJson): boolean {
  return event.type === "system" && event.body.v0.topics[0]?.symbol === "executable_update";
}

const TIME_KEY = /^(effective|executable|execution|ready|unlock|eta|available|deadline)/i;
const TEN_YEARS = 315_360_000;

/** Some contracts announce when a delayed change can finish. Read it; never infer it. */
function announcedTime(events: EventJson[]): number | null {
  const now = Date.now() / 1000;
  for (const { event } of events) {
    if (event.type !== "contract" || !isMap(event.body.v0.data)) continue;
    for (const { key, val } of event.body.v0.data.map) {
      if (!TIME_KEY.test(key.symbol ?? "")) continue;
      const seconds = Number(val.u64 ?? val.timepoint);
      if (seconds > now && seconds < now + TEN_YEARS) return seconds;
    }
  }
  return null;
}

function isMap(data: unknown): data is MapJson {
  return typeof data === "object" && data !== null && "map" in data && Array.isArray(data.map);
}

function firstLine(message: string): string {
  return message.split("\n")[0]!.trim().slice(0, 160);
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}
