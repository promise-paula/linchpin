import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Footer, Header } from "@/components/chrome";
import { Code } from "@/components/code";
import { Rig, type RigState } from "@/components/rig";
import standing from "@/data/standing.json";
import { examples } from "@/lib/examples";
import { explorer } from "@/lib/explorer";
import site from "@/lib/site.json";

export const metadata: Metadata = {
  title: "Docs",
  description: "How to read a Linchpin report, run the check from the command line, use the JSON and call the guard contract.",
};

const sections = [
  { id: "read", title: "Read a report" },
  { id: "command-line", title: "Use the command line" },
  { id: "ci", title: "Fail a build" },
  { id: "json", title: "Use the JSON" },
  { id: "guard", title: "Call through the guard" },
  { id: "limits", title: "Know the limits" },
];

const verdicts: { state: RigState; title: string; text: string }[] = [
  { state: { kind: "pins", count: 3, delayed: false }, title: "Pins", text: "One pin for each signature. This many are enough to replace the code at once." },
  { state: { kind: "pins", count: 2, delayed: true }, title: "Pins and a nut", text: "These signatures only start the change. A later step has to finish it." },
  { state: { kind: "chained" }, title: "A pin on a chain", text: "Another contract has to approve, by its own rules. The report follows it, up to three contracts in a row." },
  { state: { kind: "riveted" }, title: "A welded collar", text: "The code has no instruction to replace itself, or it is part of Stellar. No signature can change it." },
  { state: { kind: "sheared" }, title: "A broken pin", text: "The account that must approve can't reach its own threshold, so nobody can replace the code today." },
  { state: { kind: "empty" }, title: "An empty hole", text: "The network asked for nobody's approval. Anyone can replace the code." },
  { state: { kind: "unseen" }, title: "A dashed pin", text: "The code can be replaced, but Linchpin could not see by whom. Treat it as an open question, not as safe." },
];

const reflector = examples[0]!.address;

export default function Docs() {
  return (
    <>
      <div className="bg-field">
        <Header />
      </div>
      <main>
        <div className="bg-field text-on-field">
          <div className="gutter pt-6 pb-12 lg:pt-10 lg:pb-16">
            <h1 className="text-display">Docs</h1>
            <p className="mt-3 max-w-[52ch] text-lede text-on-field-muted">
              What a report means, how to run the check yourself, and how to refuse code you didn&rsquo;t review.
            </p>
          </div>
        </div>
        <div className="gutter grid gap-x-16 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <nav aria-label="On this page" className="pt-8 lg:sticky lg:top-0 lg:self-start lg:py-14">
            <ul className="grid grid-cols-2 gap-x-5 lg:grid-cols-1">
              {sections.map(({ id, title }) => (
                <li key={id}>
                  <a href={`#${id}`} className="inline-flex min-h-11 items-center hover:underline">
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 pb-20 lg:pt-4">
            <Section id="read">
              <P>
                Paste a contract address on the <A href="/">first page</A>. Linchpin finds out whether it is on mainnet or testnet, then draws the
                answer as a wheel on its axle. The wheel is the contract&rsquo;s code, and whatever holds it on is what it takes to replace it.
              </P>
              <ul className="mt-7 grid gap-x-10 sm:grid-cols-2">
                {verdicts.map(({ state, title, text }, i) => (
                  <li key={title} className="grid grid-cols-[7rem_1fr] gap-x-4 border-t border-divider py-5">
                    <div className="self-start rounded-control bg-field p-2">
                      <Rig id={`doc-${i}`} state={state} className="block h-auto w-full" />
                    </div>
                    <div>
                      <h3 className="text-h3">{title}</h3>
                      <p className="mt-1 text-small text-text-muted">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <P>
                Below the drawing, the report names the function that replaces the code, the account it asks, and that account&rsquo;s signers with
                their weights. Every report has its own address, so you can share it.
              </P>
            </Section>

            <Section id="command-line">
              <P>You need Node 22.18 or later and pnpm. No key, wallet or account.</P>
              <Code>{`git clone ${site.repo}\ncd linchpin && pnpm install\npnpm linchpin ${reflector}`}</Code>
              <Table
                head={["Option", "What it does"]}
                rows={[
                  ["--testnet", "Asks about a testnet contract. The default is mainnet."],
                  ["--at-least <n>", "Exits with status 2 unless replacing the code takes n signatures or more."],
                  ["--json", "Prints the full report as JSON."],
                  ["--rpc <url>", "Uses your own RPC endpoint instead of the public ones."],
                ]}
              />
            </Section>

            <Section id="ci">
              <P>Set a minimum, and the command fails your build when fewer signatures are enough.</P>
              <Code>{`pnpm linchpin C… --at-least 2`}</Code>
              <Table
                head={["Exit status", "Meaning"]}
                rows={[
                  ["0", "The contract meets the minimum, or its code cannot be replaced today."],
                  ["1", "The check could not run: a bad address, no such contract, or no answer from the network."],
                  ["2", "Fewer signatures are enough, or Linchpin could not count them. That includes contracts where another contract decides."],
                ]}
              />
            </Section>

            <Section id="json">
              <P>
                <C>--json</C> prints everything the report page uses. The part most tools want is <C>verdict</C>. Each route also carries{" "}
                <C>auth</C>, the authorization entries exactly as the network returned them.
              </P>
              <Code>{`{
  "contract": "C…",
  "network": "mainnet",
  "ledger": 66138207,
  "codeHash": "25fc3060…",
  "verdict": { "kind": "signatures", "count": 4, "effect": "replaces" },
  "routes": [ … ]
}`}</Code>
              <Table
                head={["verdict.kind", "Other fields"]}
                rows={[
                  ["signatures", "count, and effect: replaces (at once) or starts (a later step finishes it)"],
                  ["contract", "address of the contract that decides, and effect"],
                  ["fixed", "reason: no-instruction or built-in"],
                  ["locked", "address of the account that can't reach its threshold"],
                  ["anyone", "none"],
                  ["unknown", "tried: each function Linchpin rehearsed, and why it was refused"],
                ]}
              />
            </Section>

            <Section id="guard">
              <P>
                Code can change between the moment you review it and the moment your transaction lands. The guard compares the target&rsquo;s code
                hash with the one you reviewed, and makes your call in the same transaction. If they differ, everything is refused.
              </P>
              <Code>{`call(caller, target, reviewed, func, args)   // makes the call, or refuses\ncode_of(target)                              // the hash it runs right now`}</Code>
              <Table
                head={["Error", "Meaning"]}
                rows={[
                  ["1  CodeChanged", "The target no longer runs the code you reviewed."],
                  ["2  NoReplaceableCode", "The target is an account or a built-in asset contract, or it does not exist."],
                ]}
              />
              <P>
                The hash to pass is the one under &ldquo;Code it runs today&rdquo; in the report, once you have reviewed that code. Try it on testnet at{" "}
                <a href={explorer("testnet", "contract", standing.guard.contract)} className="font-mono text-small wrap-anywhere underline">
                  {standing.guard.contract}
                </a>
                . It is not audited, so don&rsquo;t put real money through it.
              </P>
            </Section>

            <Section id="limits">
              <ul className="mt-4 grid max-w-[62ch] gap-3 text-text-muted">
                {[
                  "The count is enough, not a proven minimum. A contract may have a cheaper route that Linchpin did not find.",
                  "The ledger shows keys, not people. One key can be shared by several people, and several keys can belong to one.",
                  "“Starts a change” rests partly on the function’s name. “Replaces the code” always comes from the network’s own event.",
                  "Linchpin does not look for bugs, or for what an admin can already do without changing the code.",
                  "The guard checks the target’s own code only. A contract that must be called directly by your account may not work through it.",
                ].map((limit) => (
                  <li key={limit} className="border-t border-divider pt-3">
                    {limit}
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

function Section({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 border-divider pt-10 not-first:mt-12 not-first:border-t">
      <h2 className="text-h2">{sections.find((s) => s.id === id)?.title}</h2>
      {children}
    </section>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 max-w-[62ch] text-text-muted">{children}</p>;
}

function C({ children }: { children: string }) {
  return <code className="font-mono text-small text-text">{children}</code>;
}

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-text underline">
      {children}
    </Link>
  );
}

function Table({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <table className="mt-6 w-full max-w-[44rem] border-collapse text-left">
      <thead className="sr-only">
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, text]) => (
          <tr key={name} className="grid gap-x-6 border-t border-divider py-3 sm:grid-cols-[13rem_1fr]">
            <th scope="row" className="font-mono text-small font-normal">{name}</th>
            <td className="text-small text-text-muted">{text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
