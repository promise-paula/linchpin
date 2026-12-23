import standing from "@/data/standing.json";

/** Contracts to try first. The mainnet ones are well known, and neither is held by a single key. */
export const examples = [
  { name: "Reflector", network: "mainnet", address: "CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M" },
  { name: "Blend backstop", network: "mainnet", address: "CAQQR5SWBXKIGZKPBZDH3KM5GQ5GUTPKB7JAFCINLZBC5WXPJKRG3IM7" },
  { name: "Demo vault", network: "testnet", address: standing.vault.contract },
];
