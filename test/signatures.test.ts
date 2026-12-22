import { describe, expect, it } from "vitest";
import { fewestSignatures } from "../src/linchpin/signatures.ts";

const signers = (...weights: number[]) => weights.map((weight, i) => ({ key: `K${i}`, weight }));

describe("fewestSignatures", () => {
  it("counts one when a single key reaches the threshold", () => {
    expect(fewestSignatures(signers(1), 1)).toBe(1);
    expect(fewestSignatures(signers(10, 1, 1), 10)).toBe(1);
  });

  it("takes the heaviest signers first", () => {
    expect(fewestSignatures(signers(1, 1, 3, 2), 5)).toBe(2);
    expect(fewestSignatures(signers(1, 1, 1, 1, 1), 3)).toBe(3);
  });

  it("treats a zero threshold as needing one signature", () => {
    expect(fewestSignatures(signers(1), 0)).toBe(1);
  });

  it("returns null when the signers cannot reach the threshold", () => {
    expect(fewestSignatures(signers(0), 0)).toBeNull();
    expect(fewestSignatures(signers(1, 1), 3)).toBeNull();
    expect(fewestSignatures([], 1)).toBeNull();
  });

  it("agrees with checking every possible set of signers", () => {
    let seed = 7;
    const next = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
    for (let round = 0; round < 400; round++) {
      const weights = Array.from({ length: 1 + next(7) }, () => next(6));
      const threshold = next(14);
      let best: number | null = null;
      for (let set = 1; set < 1 << weights.length; set++) {
        const chosen = weights.filter((w, i) => w > 0 && set & (1 << i));
        const total = chosen.reduce((a, b) => a + b, 0);
        if (total >= Math.max(1, threshold) && (best === null || chosen.length < best)) best = chosen.length;
      }
      expect(fewestSignatures(signers(...weights), threshold)).toBe(best);
    }
  });
});
