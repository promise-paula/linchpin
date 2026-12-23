import { StrKey } from "@stellar/stellar-sdk";
import { argsFor, canReplaceItself, entries, takesAddress, type Entry } from "./code.ts";
import type { Instance, Ledger, Simulation } from "./ledger.ts";
import { fewestSignatures } from "./signatures.ts";
import type { Attempt, Authority, Report, Route, Verdict } from "./types.ts";

/** How many deciding contracts to follow before stopping. */
const MAX_DEPTH = 3;
/** How many stored addresses to try for a function that asks who is calling. */
const MAX_CALLERS = 8;
/** How many functions without an upgrade-like name to try when nothing else worked. */
const MAX_UNNAMED = 6;

export class NotFoundError extends Error {
  constructor(contract: string, network: string) {
    super(`No contract at ${contract} on Stellar ${network}. Check the address and the network.`);
    this.name = "NotFoundError";
  }
}

export class InvalidAddressError extends Error {
  constructor() {
    super("That is not a contract address. A contract address starts with C and has 56 characters.");
    this.name = "InvalidAddressError";
  }
}

/** Finds who can replace a contract's code by simulating the replacement. Sends nothing. */
export async function inspect(ledger: Ledger, contract: string): Promise<Report> {
  if (!StrKey.isValidContract(contract)) throw new InvalidAddressError();
  const report = await inspectAt(ledger, contract, []);
  if (!report) throw new NotFoundError(contract, ledger.network);
  return report;
}

async function inspectAt(ledger: Ledger, contract: string, path: string[]): Promise<Report | null> {
  const instance = await ledger.instance(contract);
  if (!instance) return null;
  const { executable } = instance;
  const base = {
    contract,
    network: ledger.network,
    ledger: instance.ledger,
    readAt: new Date().toISOString(),
  };

  if (executable.kind === "built-in") {
    return { ...base, codeHash: null, routes: [], verdict: { kind: "fixed", reason: "built-in" } };
  }
  if (executable.kind === "borrowed") {
    // Whoever owns the shared code entry decides what this contract runs.
    return {
      ...base,
      codeHash: null,
      routes: [],
      verdict: { kind: "contract", address: executable.owner, effect: "replaces" },
    };
  }

  const codeHash = executable.hash;
  const wasm = await ledger.code(codeHash);
  if (!canReplaceItself(wasm)) {
    return { ...base, codeHash, routes: [], verdict: { kind: "fixed", reason: "no-instruction" } };
  }

  const { routes, tried } = await findRoutes(ledger, contract, instance, codeHash, wasm, [
    ...path,
    contract,
  ]);
  return { ...base, codeHash, routes, verdict: decide(routes, tried) };
}

async function findRoutes(
  ledger: Ledger,
  contract: string,
  instance: Instance,
  codeHash: string,
  wasm: Uint8Array,
  path: string[],
): Promise<{ routes: Route[]; tried: Attempt[] }> {
  const all = entries(wasm);
  const routes: Route[] = [];
  const tried: Attempt[] = [];

  const tryEntry = async (entry: Entry) => {
    const outcome = await probe(ledger, contract, instance, codeHash, entry);
    if (!outcome.ok) {
      tried.push({ fn: entry.fn, reason: outcome.reason });
      return;
    }
    const replaces = outcome.replaced.includes(contract);
    // Without the network's own report of a replacement, only a function that says it
    // changes code counts as starting one.
    // One that replaced some other contract's code says nothing about this one.
    if (!replaces && (!entry.named || outcome.replaced.length > 0)) return;
    const authorities: Authority[] = [];
    for (const address of new Set(outcome.authorizers)) {
      authorities.push(await resolve(ledger, address, path));
    }
    routes.push({
      fn: entry.fn,
      effect: replaces ? "replaces" : "starts",
      earliest: replaces ? null : outcome.earliest,
      authorities,
      auth: outcome.auth,
    });
  };

  for (const entry of all.filter((e) => e.named)) await tryEntry(entry);
  if (routes.length === 0) {
    for (const entry of all.filter((e) => !e.named).slice(0, MAX_UNNAMED)) await tryEntry(entry);
  }
  // Once a direct route is known, keep a delayed one only if the contract announced its date.
  const direct = routes.some((r) => r.effect === "replaces");
  return { routes: routes.filter((r) => !direct || r.effect === "replaces" || r.earliest), tried };
}

/** Simulates one function, trying each stored address where it asks who is calling. */
async function probe(
  ledger: Ledger,
  contract: string,
  instance: Instance,
  codeHash: string,
  entry: Entry,
): Promise<Simulation> {
  const callers = takesAddress(entry) ? instance.addresses.slice(0, MAX_CALLERS) : [null];
  let last: Simulation = { ok: false, reason: "It asks for a caller, and none is on record." };
  for (const caller of callers) {
    const args = argsFor(entry, codeHash, caller);
    if (!args) return { ok: false, reason: "It takes arguments Linchpin cannot fill in." };
    last = await ledger.simulate(contract, entry.fn, args);
    if (last.ok) return last;
  }
  return last;
}

async function resolve(ledger: Ledger, address: string, path: string[]): Promise<Authority> {
  if (address.startsWith("C")) {
    const follow = path.length < MAX_DEPTH && !path.includes(address);
    const report = follow ? await inspectAt(ledger, address, path) : null;
    return { kind: "contract", address, report };
  }
  const account = await ledger.account(address);
  if (!account) return { kind: "missing", address };
  return {
    kind: "account",
    address,
    ...account,
    signaturesNeeded: fewestSignatures(account.signers, account.threshold),
  };
}

/** The easiest route wins. A direct replacement outranks one that only starts. */
export function decide(routes: Route[], tried: Attempt[]): Verdict {
  if (routes.length === 0) return { kind: "unknown", tried };
  const verdicts = routes.map(verdictFor);
  return verdicts.reduce((easiest, v) => (rank(v) < rank(easiest) ? v : easiest));
}

function verdictFor(route: Route): Verdict {
  const { authorities, effect } = route;
  if (authorities.length === 0) return { kind: "anyone" };
  const stuck = authorities.find(
    (a) => a.kind === "missing" || (a.kind === "account" && a.signaturesNeeded === null),
  );
  if (stuck) return { kind: "locked", address: stuck.address };
  const decider = authorities.find((a) => a.kind === "contract");
  if (decider) return { kind: "contract", address: decider.address, effect };
  const count = authorities.reduce(
    (sum, a) => sum + (a.kind === "account" ? (a.signaturesNeeded ?? 0) : 0),
    0,
  );
  return { kind: "signatures", count, effect };
}

function rank(v: Verdict): number {
  const later = "effect" in v && v.effect === "starts" ? 1000 : 0;
  if (v.kind === "anyone") return -1;
  if (v.kind === "signatures") return v.count + later;
  if (v.kind === "contract") return 500 + later;
  return 5000;
}
