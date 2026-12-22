#!/usr/bin/env node
import { parseArgs, styleText } from "node:util";
import { inspect } from "../linchpin/inspect.ts";
import { RpcLedger } from "../linchpin/ledger.ts";
import type { Authority, Report } from "../linchpin/types.ts";
import { describe, describeAuthority, describeRoute, meets } from "../linchpin/words.ts";

const HELP = `Linchpin: see how many signatures it takes to replace a Stellar contract's code.

  pnpm linchpin <contract address>            ask about a mainnet contract
  pnpm linchpin <contract address> --testnet  ask about a testnet contract

  --rpc <url>      use your own RPC endpoint
  --at-least <n>   exit with status 2 unless replacing the code takes n signatures
  --json           print the full report as JSON

Linchpin only reads and simulates. It never signs or sends a transaction.`;

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      testnet: { type: "boolean" },
      rpc: { type: "string" },
      "at-least": { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  const contract = positionals[0];
  if (values.help || !contract) {
    console.log(HELP);
    return values.help ? 0 : 1;
  }
  const minimum = values["at-least"] === undefined ? null : Number(values["at-least"]);
  if (minimum !== null && !(Number.isInteger(minimum) && minimum > 0)) {
    throw new Error("--at-least takes a whole number of signatures, such as --at-least 2.");
  }

  const ledger = new RpcLedger(values.testnet ? "testnet" : "mainnet", values.rpc ? [values.rpc] : undefined);
  const report = await inspect(ledger, contract);
  console.log(values.json ? JSON.stringify(report, null, 2) : print(report));

  if (minimum === null) return 0;
  const met = meets(report.verdict, minimum);
  if (met) return 0;
  const why = met === null ? "Linchpin could not count the signatures" : "it takes fewer";
  console.error(`Below --at-least ${minimum}: ${why}.`);
  return 2;
}

function print(report: Report): string {
  const { headline, detail } = describe(report);
  const lines = ["", styleText("bold", headline), detail, ""];
  for (const route of report.routes) {
    lines.push(`${styleText("bold", `${route.fn}()`)} ${describeRoute(route)}`);
    lines.push(...route.authorities.flatMap((a) => printAuthority(a, "  ")), "");
  }
  if (report.verdict.kind === "unknown") {
    for (const { fn, reason } of report.verdict.tried) lines.push(`${fn}() ${reason}`);
    lines.push("");
  }
  lines.push(styleText("dim", `Contract  ${report.contract}`));
  if (report.codeHash) lines.push(styleText("dim", `Code      ${report.codeHash}`));
  lines.push(styleText("dim", `Read at   ${report.network} ledger ${report.ledger.toLocaleString("en-US")}`), "");
  return lines.join("\n");
}

function printAuthority(a: Authority, indent: string): string[] {
  const lines = [`${indent}asks ${a.address}`, `${indent}${describeAuthority(a)}`];
  if (a.kind === "contract" && a.report) {
    lines.push(`${indent}Its own code: ${describe(a.report).headline}`);
  }
  return lines;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
