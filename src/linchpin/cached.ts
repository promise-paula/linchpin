import type { Ledger } from "./ledger.ts";

/**
 * Remembers code, accounts and simulations for one run, so shared admins and shared
 * code are read once. Make a new one for each run: nothing here expires.
 */
export function cached(ledger: Ledger): Ledger {
  const once = <A extends unknown[], R>(read: (...args: A) => Promise<R>) => {
    const seen = new Map<string, Promise<R>>();
    return (...args: A) => {
      const key = JSON.stringify(args);
      const known = seen.get(key);
      if (known) return known;
      const fresh = read(...args);
      seen.set(key, fresh);
      // A failed read is not an answer, so the next caller tries again.
      fresh.catch(() => seen.delete(key));
      return fresh;
    };
  };
  return {
    network: ledger.network,
    instance: once((id: string) => ledger.instance(id)),
    code: once((hash: string) => ledger.code(hash)),
    account: once((address: string) => ledger.account(address)),
    simulate: once((...args: Parameters<Ledger["simulate"]>) => ledger.simulate(...args)),
  };
}
