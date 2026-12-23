"use client";

import { useState } from "react";

/** Code with a key that copies it. */
export function CopyCode({ children }: { children: string }) {
  const [state, setState] = useState<"ready" | "copied" | "failed">("ready");

  async function copy() {
    try {
      await navigator.clipboard.writeText(children);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("ready"), 2500);
  }

  return (
    <div className="slab mt-5">
      <pre tabIndex={0} className="overflow-x-auto p-4 font-mono text-small sm:p-5">
        <code>{children}</code>
      </pre>
      <div className="flex items-center gap-4 px-4 pb-4 sm:px-5">
        <button type="button" onClick={copy} className="key key-green key-small">
          Copy the code
        </button>
        <span role="status" className="text-small text-on-field-muted">
          {state === "copied" ? "Copied" : state === "failed" ? "Your browser blocked copying. Select the code instead." : ""}
        </span>
      </div>
    </div>
  );
}
