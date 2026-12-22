"use client";

import { useEffect } from "react";
import { Header } from "@/components/chrome";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="min-h-svh bg-field text-on-field">
      <Header />
      <main className="gutter py-16">
        <h1 className="text-h1">Something broke on our side.</h1>
        <p className="mt-2 max-w-[48ch] text-on-field-muted">The contract is fine. Try again, and if it keeps happening, tell us on GitHub.</p>
        <button type="button" onClick={() => retry()} className="button button-pin mt-6">
          Try again
        </button>
      </main>
    </div>
  );
}
