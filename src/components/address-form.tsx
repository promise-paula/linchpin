"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type SubmitEvent } from "react";
import { examples } from "@/lib/examples";

const ADDRESS = /^C[A-Z2-7]{55}$/;

/** A plain GET form that works without JavaScript. With it, mistakes are caught before the trip. */
export function AddressForm({ label = "Contract address" }: { label?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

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
          {label}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="address"
            name="address"
            placeholder="C…"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "address-error" : undefined}
            className="slot scroll-mt-24 min-h-13 min-w-0 flex-1 px-4 font-mono placeholder:text-text-muted"
          />
          <button
            type="submit"
            data-held={pending || undefined}
            className="key"
          >
            {pending ? "Asking the network…" : "Count signatures"}
          </button>
        </div>
      </form>
      <p id="address-error" role="alert" className={error ? "mt-3 border-l-4 border-pin pl-3 font-bold" : "sr-only"}>
        {error}
      </p>
      <p className="mt-5 mb-2 text-small text-on-field-muted">Or try one of these</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-2">
        {examples.map(({ name, network, address }) => (
          <li key={address}>
            <Link href={`/c/${address}`} className="key key-green key-small">
              {name}
              <span className="ml-1.5 font-normal text-on-field-muted">{network}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
