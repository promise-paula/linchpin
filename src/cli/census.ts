#!/usr/bin/env node
/**
 * Asks Linchpin's question of every contract in a public list of Stellar projects and
 * writes the totals. It prints and saves counts only, never which contract is which:
 * a named list of single-key contracts helps an attacker more than it helps a user.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cached } from "../linchpin/cached.ts";
import { inspect } from "../linchpin/inspect.ts";
import { RpcLedger } from "../linchpin/ledger.ts";
import type { Report } from "../linchpin/types.ts";

const LIST = new URL("./census-list.json", import.meta.url);
const OUT = new URL("../data/census.json", import.meta.url);
const PARALLEL = 6;

const list = JSON.parse(readFileSync(LIST, "utf8")) as { source: string; commit: string; contracts: string[] };
const ledger = cached(new RpcLedger("mainnet"));
const reports: Report[] = [];
const failed: string[] = [];

let next = 0;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (next < list.contracts.length) {
      const contract = list.contracts[next++]!;
      try {
        reports.push(await inspect(ledger, contract));
      } catch (error) {
        failed.push(error instanceof Error ? error.message : String(error));
      }
      if (reports.length % 50 === 0) console.error(`${reports.length} of ${list.contracts.length}`);
    }
  }),
);

const groups = new Map<string, { contracts: number; deciders: Set<string>; builds: Set<string> }>();
for (const { verdict, routes, codeHash } of reports) {
  const key =
    verdict.kind === "signatures"
      ? `${verdict.effect}:${verdict.count}`
      : verdict.kind === "fixed"
        ? verdict.reason
        : verdict.kind;
  const group = groups.get(key) ?? { contracts: 0, deciders: new Set(), builds: new Set() };
  group.contracts++;
  if (codeHash) group.builds.add(codeHash);
  for (const a of routes.flatMap((r) => r.authorities)) group.deciders.add(a.address);
  groups.set(key, group);
}

const ledgers = reports.map((r) => r.ledger);
const census = {
  source: list.source,
  sourceCommit: list.commit,
  readAt: new Date().toISOString(),
  ledgers: [Math.min(...ledgers), Math.max(...ledgers)],
  listed: list.contracts.length,
  read: reports.length,
  failed: failed.length,
  groups: Object.fromEntries(
    [...groups]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, g]) => [key, { contracts: g.contracts, builds: g.builds.size, deciders: g.deciders.size }]),
  ),
};
writeFileSync(OUT, `${JSON.stringify(census, null, 2)}\n`);
console.log(JSON.stringify(census, null, 2));
if (failed.length > 0) console.error(`${failed.length} could not be read: ${[...new Set(failed)].join(" | ")}`);
