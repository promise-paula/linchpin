import type { NetworkName } from "@/linchpin/types";

const path = { mainnet: "public", testnet: "testnet" } as const;

export function explorer(network: NetworkName, kind: "contract" | "account" | "tx", id: string): string {
  return `https://stellar.expert/explorer/${path[network]}/${kind}/${id}`;
}
