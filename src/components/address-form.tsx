"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type SubmitEvent } from "react";
import { examples } from "@/lib/examples";

const ADDRESS = /^C[A-Z2-7]{55}$/;

/** A plain GET form that works without JavaScript. With it, mistakes are caught before the trip. */
export function AddressForm({ initial = "", autoError }: { initial?: string; autoError?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState(autoError ?? "");

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = String(new FormData(event.currentTarget).get("address")).trim().toUpperCase();
    if (!ADDRESS.test(address)) {
      setError(
        address.startsWith("G")
          ? "That is an account. Paste a contract address, which starts with C."
          : "A contract address starts with C and has 56 characters. Check that you copied all of it.",
      );
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    setError("");
    start(() => router.push(`/c/${address}`));
  }

  return (
    <div>
      <form action="/c" onSubmit={submit} noValidate className="flex flex-col gap-2">
        <label htmlFor="address" className="font-bold">
          Contract address
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="address"
            name="address"
            defaultValue={initial}
            placeholder="C…"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "address-error" : undefined}
            className="min-h-13 min-w-0 flex-1 rounded-control bg-page px-4 font-mono text-text placeholder:text-text-muted"
          />
          <button
            type="submit"
            className="button button-pin"
          >
            {pending ? "Asking the network…" : "Count signatures"}
          </button>
        </div>
      </form>
      <p id="address-error" role="alert" className={error ? "mt-3 border-l-4 border-pin pl-3 font-bold" : "sr-only"}>
        {error}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-5 text-on-field-muted">
        <span>Or try</span>
        {examples.map(({ name, address }) => (
          <Link key={address} href={`/c/${address}`} className="inline-flex min-h-11 items-center text-on-field underline">
            {name}
          </Link>
        ))}
      </p>
    </div>
  );
}
