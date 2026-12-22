import { cacheLife } from "next/cache";
import { InvalidAddressError, NotFoundError, inspect } from "@/linchpin/inspect";
import { RpcLedger } from "@/linchpin/ledger";
import type { NetworkName, Report } from "@/linchpin/types";
import standing from "@/data/standing.json";
import standingReport from "@/data/standing-report.json";

export type Answer =
  | { kind: "report"; report: Report }
  | { kind: "invalid" }
  | { kind: "missing" }
  | { kind: "unreachable" };

// One reader per network and process, so its pacing covers every visitor it serves.
const ledgers: Record<NetworkName, RpcLedger> = {
  mainnet: new RpcLedger("mainnet"),
  testnet: new RpcLedger("testnet"),
};

/**
 * Reads a contract from whichever network has it. An address includes its network, so
 * the same one never exists on both. Answers are kept for about a minute.
 */
export async function read(address: string): Promise<Answer> {
  "use cache";
  for (const network of ["mainnet", "testnet"] as const) {
    try {
      const report = await inspect(ledgers[network], address);
      cacheLife("minutes");
      return { kind: "report", report };
    } catch (error) {
      if (error instanceof NotFoundError) continue;
      if (error instanceof InvalidAddressError) {
        cacheLife("max");
        return { kind: "invalid" };
      }
      console.error(error);
      cacheLife("seconds");
      return { kind: "unreachable" };
    }
  }
  cacheLife("minutes");
  return { kind: "missing" };
}

/**
 * The demo vault on the first screen. When testnet does not answer, this is the last
 * reading we saved, with the time it was really read.
 */
export async function readStanding(): Promise<Report> {
  "use cache";
  cacheLife("minutes");
  try {
    return await inspect(ledgers.testnet, standing.vault.contract);
  } catch (error) {
    console.error(error);
    return standingReport as Report;
  }
}
