import { contract, xdr, Address } from "@stellar/stellar-sdk";
import { toJson } from "./ledger.ts";

/**
 * The network functions that let a contract replace its own code, as `module.name`.
 * `l.6` is update_current_contract_wasm; `l.j` is update_current_contract_executable_ref.
 * Source: soroban-env-common/env.json in stellar/rs-soroban-env.
 */
const REPLACE_INSTRUCTIONS = new Set(["l.6", "l.j"]);

const UPGRADE_NAME = /upgrade|update_(contract|wasm|code)|set_(wasm|code)|migrate_code/i;
const READS_ONLY = /^(get|is|has|can|pending|next|cancel|revert|revoke|renounce)_/i;

export type Entry = {
  fn: string;
  inputs: unknown[];
  /** The name says it changes code. Others are tried only if none of these work. */
  named: boolean;
};

/** Whether this code contains any instruction to replace itself. */
export function canReplaceItself(wasm: Uint8Array): boolean {
  const compiled = new WebAssembly.Module(wasm as BufferSource);
  return WebAssembly.Module.imports(compiled).some((i) =>
    REPLACE_INSTRUCTIONS.has(`${i.module}.${i.name}`),
  );
}

/** Functions that could change the code: those that take a code hash, best guesses first. */
export function entries(wasm: Uint8Array): Entry[] {
  return contract.Spec.fromWasm(wasm)
    .funcs()
    .map((f) => {
      const { name, inputs } = toJson(f) as { name: string; inputs: { type: unknown }[] };
      return { fn: name, inputs: inputs.map((i) => i.type), named: UPGRADE_NAME.test(name) };
    })
    .filter((e) => !READS_ONLY.test(e.fn) && !e.fn.startsWith("__") && e.inputs.some(isHash))
    .sort((a, b) => Number(b.named) - Number(a.named));
}

/**
 * Arguments that ask for the code the contract already runs, so the simulated call
 * would change nothing. Returns null when a type cannot be filled in honestly.
 */
export function argsFor(entry: Entry, codeHash: string, address: string | null): xdr.ScVal[] | null {
  const args: xdr.ScVal[] = [];
  for (const type of entry.inputs) {
    if (isHash(type)) args.push(xdr.ScVal.scvBytes(Buffer.from(codeHash, "hex")));
    else if (type === "address") {
      if (!address) return null;
      args.push(Address.fromString(address).toScVal());
    } else if (type === "u32") args.push(xdr.ScVal.scvU32(1));
    else if (type === "bool") args.push(xdr.ScVal.scvBool(false));
    else if (isObject(type) && "option" in type) args.push(xdr.ScVal.scvVoid());
    else return null;
  }
  return args;
}

export function takesAddress(entry: Entry): boolean {
  return entry.inputs.includes("address");
}

function isHash(type: unknown): boolean {
  return isObject(type) && isObject(type.bytes_n) && type.bytes_n.n === 32;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
