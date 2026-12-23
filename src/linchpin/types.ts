/** A signer on a Stellar account and how much its signature counts for. */
export type Signer = { key: string; weight: number };

/** Who the network asked for, and what it takes for them to say yes. */
export type Authority =
  | {
      kind: "account";
      address: string;
      /** Total weight a contract call needs from this account. */
      threshold: number;
      signers: Signer[];
      /** Fewest signatures that reach the threshold, or null when no set of signers can. */
      signaturesNeeded: number | null;
    }
  | {
      kind: "contract";
      address: string;
      /** The same question asked about the deciding contract. Null past the depth limit. */
      report: Report | null;
    }
  | { kind: "missing"; address: string };

/** One function that replaces the code, or starts to, and who must approve it. */
export type Route = {
  fn: string;
  /**
   * `replaces`: the network reported the code replacement while simulating the call.
   * `starts`: the call succeeded but replaced nothing yet, so a later step finishes it.
   */
  effect: "replaces" | "starts";
  /** Unix seconds, when the contract itself announced the earliest finish. */
  earliest: number | null;
  authorities: Authority[];
  /** What the network asked to be signed, exactly as it answered. */
  auth: unknown[];
};

export type Verdict =
  /** This many signatures are enough. A cheaper route we did not find may exist. */
  | { kind: "signatures"; count: number; effect: Route["effect"] }
  /** Another contract has to approve; its own rules decide how. */
  | { kind: "contract"; address: string; effect: Route["effect"] }
  /** A route exists, but the account it asks for can no longer reach its threshold. */
  | { kind: "locked"; address: string }
  /** The call succeeded without asking anyone. */
  | { kind: "anyone" }
  /** The code has no instruction to replace itself, or is built into the network. */
  | { kind: "fixed"; reason: "no-instruction" | "built-in" }
  /** The code can replace itself, but no route could be simulated. */
  | { kind: "unknown"; tried: Attempt[] };

export type Attempt = { fn: string; reason: string };

export type Report = {
  contract: string;
  network: NetworkName;
  /** Ledger the contract was read at. */
  ledger: number;
  readAt: string;
  /** SHA-256 of the code it runs, or null for a built-in asset contract. */
  codeHash: string | null;
  verdict: Verdict;
  routes: Route[];
};

export type NetworkName = "mainnet" | "testnet";
