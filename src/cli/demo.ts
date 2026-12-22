#!/usr/bin/env node
/**
 * The whole argument, on testnet, in one command. Every account and contract here is
 * created by this run and used by nobody else.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { styleText } from "node:util";
import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  hash,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { inspect } from "../linchpin/inspect.ts";
import { RpcLedger } from "../linchpin/ledger.ts";
import { describe } from "../linchpin/words.ts";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const ledger = new RpcLedger("testnet");
const XLM = Asset.native().contractId(Networks.TESTNET);
const STROOPS = 10_000_000n;

const wasm = (name: string) => readFileSync(new URL(`../../contracts/wasm/${name}.wasm`, import.meta.url));
const record: { step: string; result: string; tx?: string; contract?: string }[] = [];

function note(step: string, result: string, links: { tx?: string; contract?: string } = {}) {
  record.push({ step, result, ...links });
  console.log(`\n${styleText("bold", step)}\n  ${result}`);
  if (links.contract) console.log(styleText("dim", `  https://stellar.expert/explorer/testnet/contract/${links.contract}`));
  if (links.tx) console.log(styleText("dim", `  https://stellar.expert/explorer/testnet/tx/${links.tx}`));
}

async function sign(op: xdr.Operation, source: Keypair, cosigners: Keypair[] = []) {
  const account = await server.getAccount(source.publicKey());
  const built = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET })
    .addOperation(op)
    .setTimeout(60)
    .build();
  const isContractCall = JSON.stringify(op.body).includes("invoke_host_function");
  const tx = isContractCall ? await server.prepareTransaction(built) : built;
  tx.sign(source, ...cosigners);
  return tx;
}

async function submit(tx: Awaited<ReturnType<typeof sign>>) {
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") return { ok: false as const, tx: sent.hash, reason: JSON.stringify(sent.errorResult) };
  const done = await server.pollTransaction(sent.hash, { attempts: 40 });
  if (done.status === rpc.Api.GetTransactionStatus.SUCCESS) return { ok: true as const, tx: sent.hash, value: done.returnValue };
  const events = "diagnosticEventsXdr" in done ? JSON.stringify(done.diagnosticEventsXdr) : "";
  return { ok: false as const, tx: sent.hash, reason: `${done.status} ${events}` };
}

const send = async (op: xdr.Operation, source: Keypair, cosigners: Keypair[] = []) =>
  submit(await sign(op, source, cosigners));

async function must(op: xdr.Operation, source: Keypair, cosigners: Keypair[] = []) {
  const result = await send(op, source, cosigners);
  if (!result.ok) throw new Error(`A setup step failed on testnet (${result.tx}): ${result.reason}`);
  return result;
}

const upload = (code: Buffer, by: Keypair) => must(Operation.uploadContractWasm({ wasm: code }), by);

async function deploy(code: Buffer, by: Keypair, args: xdr.ScVal[]) {
  const { value } = await must(
    Operation.createCustomContract({ address: Address.fromString(by.publicKey()), wasmHash: hash(code), constructorArgs: args }),
    by,
  );
  return String(scValToNative(value!));
}

const call = (id: string, fn: string, ...args: xdr.ScVal[]) => new Contract(id).call(fn, ...args);
const address = (a: string) => Address.fromString(a).toScVal();
const xlm = (n: bigint) => nativeToScVal(n * STROOPS, { type: "i128" });
const bytes = (b: Uint8Array) => xdr.ScVal.scvBytes(Buffer.from(b));

async function main() {
  console.log("Creating five testnet accounts and deploying three contracts. This takes about a minute.");
  const [deployer, admin, alice, bob, cosigner] = Array.from({ length: 5 }, () => Keypair.random()) as [
    Keypair, Keypair, Keypair, Keypair, Keypair,
  ];
  await Promise.all([deployer, admin, alice, bob].map((k) => server.fundAddress(k.publicKey())));

  const [vaultCode, replacedCode, guardCode] = [wasm("vault"), wasm("vault_replaced"), wasm("guard")];
  await Promise.all([upload(vaultCode, deployer), upload(replacedCode, alice), upload(guardCode, bob)]);
  const guard = await deploy(guardCode, deployer, []);
  const vault = await deploy(vaultCode, deployer, [address(admin.publicKey()), address(XLM)]);
  const reviewed = hash(vaultCode);

  note("The guard's own code", describe(await inspect(ledger, guard)).headline, { contract: guard });
  note("An ordinary vault, inspected", describe(await inspect(ledger, vault)).headline, { contract: vault });

  const deposit = await must(call(vault, "deposit", address(alice.publicKey()), xlm(500n)), alice);
  note("Alice deposits 500 XLM directly", "Accepted. She read the code first, and it was fine.", { tx: deposit.tx });

  // Bob signs now, while the vault still runs the code he reviewed. His transaction lands later.
  const guarded = await sign(
    call(
      guard,
      "call",
      address(bob.publicKey()),
      address(vault),
      bytes(reviewed),
      xdr.ScVal.scvSymbol("deposit"),
      xdr.ScVal.scvVec([address(bob.publicKey()), xlm(500n)]),
    ),
    bob,
  );
  note("Bob signs the same deposit, through the guard", "Signed, not sent yet. The vault still runs the code he reviewed.");

  const swap = await must(call(vault, "upgrade", bytes(hash(replacedCode))), admin);
  note("The admin replaces the code", "One signature. Same address, different contract.", { tx: swap.tx });

  const sweep = await must(call(vault, "sweep"), admin);
  const taken = BigInt(scValToNative(sweep.value!)) / STROOPS;
  note("The new code empties the vault", `${taken} XLM moved to the admin.`, { tx: sweep.tx });

  const refused = await submit(guarded);
  if (refused.ok) throw new Error("The guard let a deposit into replaced code.");
  if (!/"contract":\s*1\b/.test(refused.reason)) throw new Error(`The guard refused for the wrong reason: ${refused.reason}`);
  note("Bob's deposit arrives after the swap", "Refused on-chain: the code changed since he reviewed it. No XLM moved.", { tx: refused.tx });

  const honest = await deploy(vaultCode, deployer, [address(admin.publicKey()), address(XLM)]);
  await must(
    Operation.setOptions({
      signer: { ed25519PublicKey: cosigner.publicKey(), weight: 1 },
      lowThreshold: 2, medThreshold: 2, highThreshold: 2,
    }),
    admin,
  );
  note("The admin account now needs two signers", describe(await inspect(ledger, honest)).headline, { contract: honest });

  const alone = await send(call(honest, "upgrade", bytes(hash(replacedCode))), admin);
  if (alone.ok) throw new Error("One signature replaced a two-signature contract. The count is wrong.");
  if (!/bad_auth/i.test(alone.reason)) throw new Error(`Refused, but not for a missing signature: ${alone.reason}`);
  note("One signature tries to replace the code", "Refused by the network. The code is unchanged.");

  const together = await must(call(honest, "upgrade", bytes(hash(replacedCode))), admin, [cosigner]);
  note("Two signatures try", "Accepted. The count Linchpin gave was right.", { tx: together.tx });

  const file = new URL("../../.demo/last-run.json", import.meta.url);
  mkdirSync(new URL(".", file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ ranAt: new Date().toISOString(), network: "testnet", steps: record }, null, 2)}\n`);
  console.log("\nEvery step above matched. Saved to .demo/last-run.json");
}

try {
  await main();
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
