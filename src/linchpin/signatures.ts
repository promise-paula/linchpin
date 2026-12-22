import type { Signer } from "./types.ts";

/**
 * Fewest signatures whose weights reach the threshold, or null when none can.
 * Taking the heaviest first is optimal: no other set of the same size weighs more.
 * A threshold of zero still needs one signature with weight.
 */
export function fewestSignatures(signers: Signer[], threshold: number): number | null {
  const goal = Math.max(1, threshold);
  const weights = signers
    .map((s) => s.weight)
    .filter((w) => w > 0)
    .sort((a, b) => b - a);
  let total = 0;
  for (const [i, weight] of weights.entries()) {
    total += weight;
    if (total >= goal) return i + 1;
  }
  return null;
}
