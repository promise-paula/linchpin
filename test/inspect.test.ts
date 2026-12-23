import { readFileSync } from "node:fs";
import { StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { argsFor, canReplaceItself, entries } from "../src/linchpin/code.ts";
import { inspect } from "../src/linchpin/inspect.ts";
import type { AccountState, Executable, Ledger, Simulation } from "../src/linchpin/ledger.ts";
import { describe as say, meets } from "../src/linchpin/words.ts";

// Real compiled contracts, the same files the testnet demonstration deploys.
const wasm = (name: string) => readFileSync(new URL(`../contracts/wasm/${name}.wasm`, import.meta.url));
const VAULT = wasm("vault");
const GUARD = wasm("guard");

const contractId = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const accountId = (n: number) => StrKey.encodeEd25519PublicKey(Buffer.alloc(32, n));
const HASH = "ab".repeat(32);
const TARGET = contractId(1);
const ADMIN = accountId(2);

type World = {
  contracts: Record<string, { executable: Executable; addresses?: string[]; code?: Uint8Array }>;
  accounts?: Record<string, AccountState>;
  simulate?: (contract: string, fn: string) => Simulation;
};

/** A ledger held in memory, so each rule can be checked without a network. */
function ledgerOf(world: World): Ledger & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    network: "testnet",
    instance: async (id) => {
      const c = world.contracts[id];
      return c ? { executable: c.executable, addresses: c.addresses ?? [], ledger: 100 } : null;
    },
    code: async (hash) => {
      const c = Object.values(world.contracts).find((x) => x.executable.kind === "wasm" && x.executable.hash === hash);
      return c!.code!;
    },
    account: async (address) => world.accounts?.[address] ?? null,
    simulate: async (id, fn) => {
      calls.push(`${id}.${fn}`);
      return world.simulate?.(id, fn) ?? { ok: false, reason: "refused" };
    },
  };
}

const vault = { executable: { kind: "wasm", hash: HASH } as const, code: VAULT };
const replaces = (id: string, ...authorizers: string[]): Simulation => ({ ok: true, authorizers, auth: [], replaced: [id], earliest: null });
const oneKey: AccountState = { threshold: 0, signers: [{ key: ADMIN, weight: 1 }] };

describe("reading code", () => {
  it("tells code that can replace itself from code that cannot", () => {
    expect(canReplaceItself(VAULT)).toBe(true);
    expect(canReplaceItself(GUARD)).toBe(false);
  });

  it("finds the function that takes a code hash and fills in the current one", () => {
    const [entry] = entries(VAULT);
    expect(entry).toMatchObject({ fn: "upgrade", named: true });
    const args = argsFor(entry!, HASH, null)!;
    expect(JSON.stringify(args)).toContain(HASH);
  });

  it("does not invent arguments it cannot fill in honestly", () => {
    const entry = { fn: "upgrade", named: true, inputs: [{ udt: { name: "Config" } }] };
    expect(argsFor(entry, HASH, ADMIN)).toBeNull();
    expect(argsFor({ ...entry, inputs: ["address"] }, HASH, null)).toBeNull();
  });
});

describe("inspect", () => {
  it("counts the signatures of the account the network names", async () => {
    const ledger = ledgerOf({
      contracts: { [TARGET]: vault },
      accounts: { [ADMIN]: { threshold: 2, signers: [1, 1, 1].map((weight, i) => ({ key: accountId(10 + i), weight })) } },
      simulate: (id) => replaces(id, ADMIN),
    });
    const report = await inspect(ledger, TARGET);
    expect(report.verdict).toEqual({ kind: "signatures", count: 2, effect: "replaces" });
    expect(report.codeHash).toBe(HASH);
  });

  it("calls code fixed only when it has no instruction to replace itself, and does not simulate", async () => {
    const ledger = ledgerOf({ contracts: { [TARGET]: { ...vault, code: GUARD } } });
    expect((await inspect(ledger, TARGET)).verdict).toEqual({ kind: "fixed", reason: "no-instruction" });
    expect(ledger.calls).toEqual([]);
  });

  it("says a change only starts when the network reports no replacement", async () => {
    const ledger = ledgerOf({
      contracts: { [TARGET]: vault },
      accounts: { [ADMIN]: oneKey },
      simulate: () => ({ ok: true, authorizers: [ADMIN], auth: [], replaced: [], earliest: 2_000_000_000 }),
    });
    const report = await inspect(ledger, TARGET);
    expect(report.verdict).toMatchObject({ kind: "signatures", count: 1, effect: "starts" });
    expect(report.routes[0]!.earliest).toBe(2_000_000_000);
  });

  it("ignores a function that replaces some other contract's code", async () => {
    const ledger = ledgerOf({
      contracts: { [TARGET]: vault },
      accounts: { [ADMIN]: oneKey },
      simulate: () => replaces(contractId(9), ADMIN),
    });
    expect((await inspect(ledger, TARGET)).verdict.kind).toBe("unknown");
  });

  it("reports a locked account rather than a small number", async () => {
    const ledger = ledgerOf({
      contracts: { [TARGET]: vault },
      accounts: { [ADMIN]: { threshold: 1, signers: [{ key: ADMIN, weight: 0 }] } },
      simulate: (id) => replaces(id, ADMIN),
    });
    expect((await inspect(ledger, TARGET)).verdict).toEqual({ kind: "locked", address: ADMIN });
  });

  it("never shows a failed simulation as a safe result", async () => {
    const report = await inspect(ledgerOf({ contracts: { [TARGET]: vault } }), TARGET);
    expect(report.verdict).toEqual({ kind: "unknown", tried: [{ fn: "upgrade", reason: "refused" }] });
    expect(meets(report.verdict, 1)).toBeNull();
  });

  it("says anyone when the network asks for no approval", async () => {
    const report = await inspect(ledgerOf({ contracts: { [TARGET]: vault }, simulate: (id) => replaces(id) }), TARGET);
    expect(report.verdict.kind).toBe("anyone");
    expect(meets(report.verdict, 1)).toBe(false);
  });

  it("names a deciding contract and stops when two contracts decide for each other", async () => {
    const other = contractId(3);
    const ledger = ledgerOf({
      contracts: { [TARGET]: vault, [other]: vault },
      simulate: (id) => replaces(id, id === TARGET ? other : TARGET),
    });
    const report = await inspect(ledger, TARGET);
    expect(report.verdict).toMatchObject({ kind: "contract", address: other });
    expect(ledger.calls).toHaveLength(2);
  });

  it("follows shared code to the contract that owns it", async () => {
    const owner = contractId(4);
    const ledger = ledgerOf({ contracts: { [TARGET]: { executable: { kind: "borrowed", owner } } } });
    expect((await inspect(ledger, TARGET)).verdict).toMatchObject({ kind: "contract", address: owner });
  });

  it("explains a bad address and a missing contract differently", async () => {
    const empty = ledgerOf({ contracts: {} });
    await expect(inspect(empty, "nope")).rejects.toThrow("not a contract address");
    await expect(inspect(empty, ADMIN)).rejects.toThrow("not a contract address");
    await expect(inspect(empty, TARGET)).rejects.toThrow("No contract at");
  });
});

describe("wording", () => {
  it("says enough, never exactly, because a cheaper route may exist", () => {
    expect(say({ verdict: { kind: "signatures", count: 1, effect: "replaces" } }).headline).toBe(
      "1 signature is enough to replace this code.",
    );
    expect(say({ verdict: { kind: "signatures", count: 3, effect: "starts" } }).headline).toBe(
      "3 signatures are enough to start replacing this code.",
    );
  });
});
