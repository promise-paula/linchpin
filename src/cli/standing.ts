#!/usr/bin/env node
/**
 * Deploys the testnet contracts the site points at: a guard, and an ordinary vault whose
 * code one key can replace. That key is made here, used by nobody and never saved.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Address, Asset, Keypair, Networks, Operation, TransactionBuilder, hash, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { inspect } from "../linchpin/inspect.ts";
import { RpcLedger } from "../linchpin/ledger.ts";
import { describe } from "../linchpin/words.ts";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const admin = Keypair.random();
await server.fundAddress(admin.publicKey());

async function send(op: xdr.Operation) {
  const account = await server.getAccount(admin.publicKey());
  const built = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: Networks.TESTNET })
    .addOperation(op)
    .setTimeout(60)
    .build();
  const tx = await server.prepareTransaction(built);
  tx.sign(admin);
  const { hash: id } = await server.sendTransaction(tx);
  const done = await server.pollTransaction(id, { attempts: 40 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`Testnet did not accept ${id}: ${done.status}`);
  return { id, value: done.returnValue };
}

async function deploy(name: string, args: xdr.ScVal[]) {
  const code = readFileSync(new URL(`../../contracts/wasm/${name}.wasm`, import.meta.url));
  await send(Operation.uploadContractWasm({ wasm: code }));
  const { id, value } = await send(
    Operation.createCustomContract({ address: Address.fromString(admin.publicKey()), wasmHash: hash(code), constructorArgs: args }),
  );
  const contract = String(scValToNative(value!));
  console.log(name, contract, describe(await inspect(new RpcLedger("testnet"), contract)).headline);
  return { contract, deployedIn: id };
}

const token = Asset.native().contractId(Networks.TESTNET);
const vault = await deploy("vault", [admin.publicKey(), token].map((a) => Address.fromString(a).toScVal()));
const guard = await deploy("guard", []);
writeFileSync(
  new URL("../data/standing.json", import.meta.url),
  `${JSON.stringify({ network: "testnet", deployedAt: new Date().toISOString(), vault, guard }, null, 2)}\n`,
);
