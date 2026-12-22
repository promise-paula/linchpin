import type { Authority, Report, Route, Verdict } from "./types.ts";

/** Every surface (web, command line, link previews) says a verdict in these words. */
export type Wording = {
  /** The count, where there is one. */
  figure: string | null;
  headline: string;
  detail: string;
};

export function describe({ verdict }: Pick<Report, "verdict">): Wording {
  switch (verdict.kind) {
    case "signatures": {
      const n = verdict.count;
      const noun = n === 1 ? "signature is" : "signatures are";
      return verdict.effect === "replaces"
        ? {
            figure: String(n),
            headline: `${n} ${noun} enough to replace this code.`,
            detail: "It takes effect in the same transaction. Nobody else gets a say or a warning.",
          }
        : {
            figure: String(n),
            headline: `${n} ${noun} enough to start replacing this code.`,
            detail: "The change does not land at once. A later step has to finish it.",
          };
    }
    case "contract":
      return {
        figure: null,
        headline: "Another contract decides.",
        detail: `Replacing this code needs approval from ${short(verdict.address)}, which has rules of its own.`,
      };
    case "locked":
      return {
        figure: null,
        headline: "Nobody can replace this code today.",
        detail: `The network asks for ${short(verdict.address)}, whose signers cannot reach its threshold. Bugs cannot be fixed either.`,
      };
    case "anyone":
      return {
        figure: "0",
        headline: "Anyone can replace this code.",
        detail: "The network asked for no approval at all. If you know the team, tell them privately.",
      };
    case "fixed":
      return verdict.reason === "built-in"
        ? {
            figure: null,
            headline: "This code is part of Stellar itself.",
            detail: "It is a built-in asset contract. Its issuer may still freeze or claw back balances.",
          }
        : {
            figure: null,
            headline: "No number of signatures can replace this code.",
            detail: "It contains no instruction to change itself. What you read is what will run.",
          };
    case "unknown":
      return {
        figure: null,
        headline: "This code can be replaced, but Linchpin could not see by whom.",
        detail: "It contains the instruction to change itself, and no attempt to simulate that succeeded.",
      };
  }
}

export function describeRoute(route: Route): string {
  if (route.effect === "replaces") return "replaces the code at once";
  if (route.earliest === null) return "starts a change that a later step finishes";
  return `starts a change that can finish from ${utc(route.earliest)}`;
}

export function describeAuthority(a: Authority): string {
  if (a.kind === "missing") return "This account does not exist, so it cannot approve.";
  if (a.kind === "contract") return "A contract. It approves by its own rules.";
  const able = a.signers.filter((s) => s.weight > 0).length;
  if (a.signaturesNeeded === null) return "No set of its signers reaches the threshold.";
  if (able === 1) return "One key holds all the weight.";
  const even = new Set(a.signers.map((s) => s.weight).filter((w) => w > 0)).size === 1;
  return even
    ? `Any ${a.signaturesNeeded} of its ${able} signers can approve.`
    : `${a.signaturesNeeded} of its ${able} signers can approve, if the heaviest sign.`;
}

/** Fewest signatures an attacker or a team would need, for a pass or fail check. */
export function meets(verdict: Verdict, minimum: number): boolean | null {
  if (verdict.kind === "signatures") return verdict.count >= minimum;
  if (verdict.kind === "fixed" || verdict.kind === "locked") return true;
  if (verdict.kind === "anyone") return false;
  return null;
}

export function short(address: string): string {
  return `${address.slice(0, 5)}…${address.slice(-4)}`;
}

export function utc(seconds: number): string {
  const text = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(seconds * 1000);
  return `${text} UTC`;
}
