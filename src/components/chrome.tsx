import Link from "next/link";
import { Rig } from "@/components/rig";
import standing from "@/data/standing.json";
import { explorer } from "@/lib/explorer";
import site from "@/lib/site.json";

const nav = [
  { href: "/#swap", label: "The swap" },
  { href: "/#how", label: "How it works" },
  { href: "/#build", label: "For builders" },
];

export function Header() {
  return (
    <header className="gutter flex items-center justify-between gap-4 py-3 text-on-field">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-h3 font-extrabold tracking-tight">
        <Mark />
        {site.name}
      </Link>
      <nav aria-label="Main" className="flex items-center gap-x-6">
        {nav.map(({ href, label }) => (
          <a key={href} href={href} className="hidden min-h-11 items-center hover:underline md:inline-flex">
            {label}
          </a>
        ))}
        <Link href="/docs" className="inline-flex min-h-11 items-center hover:underline">
          Docs
        </Link>
        <a href={site.repo} className="inline-flex min-h-11 items-center hover:underline">
          Source
        </a>
      </nav>
    </header>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 24 32" className="h-7 w-auto" aria-hidden="true">
      <circle cx="12" cy="8" r="5.5" fill="none" stroke="var(--color-pin)" strokeWidth="4" />
      <path d="M9 15h6v12l-3 4l-3 -4Z" fill="var(--color-pin)" />
    </svg>
  );
}

const groups = [
  {
    title: "Use it",
    links: [
      { href: "/docs", label: "Docs" },
      { href: "/docs#ci", label: "Fail a build" },
      { href: "/docs#limits", label: "Know the limits" },
    ],
  },
  {
    title: "Check us",
    links: [
      { href: site.repo, label: "Source code" },
      { href: `/c/${standing.vault.contract}`, label: "Our demo vault" },
      { href: explorer("testnet", "contract", standing.guard.contract), label: "Guard on testnet" },
    ],
  },
];

/** The page ends where the story does: the wheel goes back on, and the pin goes in. */
export function Footer() {
  return (
    <footer className="foot">
      <div className="gutter grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="relative z-1 pt-12 lg:py-16">
          <p className="max-w-[24ch] font-serif text-h2 font-extrabold tracking-tight text-balance">{site.thesis}</p>
          <Link href="/#address" className="key mt-7">
            Check a contract
          </Link>
          <nav aria-label="Footer" className="mt-9 flex flex-wrap gap-x-14 gap-y-6">
            {groups.map(({ title, links }) => (
              <div key={title}>
                <p className="text-small text-on-field-muted">{title}</p>
                <ul>
                  {links.map(({ href, label }) => (
                    <li key={label}>
                      <Link href={href} className="inline-flex min-h-11 items-center font-semibold hover:underline">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <p className="mt-6 max-w-[46ch] text-small text-on-field-muted">
            Linchpin only reads and simulates. It never asks for a key and never sends a transaction for you. MIT licensed.
          </p>
        </div>
        <div className="foot-scene">
          <Rig id="foot" state={{ kind: "pins", count: 1, delayed: false }} className="story-swap block h-auto w-full overflow-visible" />
        </div>
      </div>
    </footer>
  );
}
