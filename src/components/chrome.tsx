import Link from "next/link";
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

export function Footer() {
  return (
    <footer className="bg-field text-on-field">
      <div className="gutter flex flex-col gap-6 py-12 md:flex-row md:items-end md:justify-between">
        <p className="max-w-[44ch] text-h3 font-extrabold">{site.thesis}</p>
        <p className="max-w-[44ch] text-small text-on-field-muted">
          Linchpin only reads and simulates. It never asks for a key and never sends a transaction for you.{" "}
          <a href={site.repo} className="text-on-field underline">
            Read the source
          </a>
          , MIT licensed.
        </p>
      </div>
    </footer>
  );
}
