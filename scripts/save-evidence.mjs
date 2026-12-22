#!/usr/bin/env node
// Copies the last testnet demo run, with the network's own record of each transaction,
// into docs/evidence. Testnet is reset a few times a year; this file outlives it.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const run = JSON.parse(readFileSync(".demo/last-run.json", "utf8"));
for (const step of run.steps) {
  if (!step.tx) continue;
  const response = await fetch(`https://horizon-testnet.stellar.org/transactions/${step.tx}`);
  if (!response.ok) throw new Error(`Horizon has no record of ${step.tx} (${response.status}).`);
  const { successful, ledger, created_at, source_account, envelope_xdr, result_xdr } = await response.json();
  step.record = { successful, ledger, created_at, source_account, envelope_xdr, result_xdr };
}
mkdirSync("docs/evidence", { recursive: true });
const file = `docs/evidence/testnet-demo-${run.ranAt.slice(0, 10)}.json`;
writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`);
console.log(file);
for (const s of run.steps) if (s.record) console.log(s.record.successful ? "accepted" : "REFUSED ", s.step);
