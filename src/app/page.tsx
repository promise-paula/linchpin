import Link from "next/link";
import type { ReactNode } from "react";
import { AddressForm } from "@/components/address-form";
import { CensusChart, listed, replaceable } from "@/components/census";
import { Footer, Header } from "@/components/chrome";
import { Rig } from "@/components/rig";
import { Swap } from "@/components/swap";
import { ReadAt, VerdictWords } from "@/components/verdict";
import standing from "@/data/standing.json";
import { explorer } from "@/lib/explorer";
import { readStanding } from "@/lib/read";
import site from "@/lib/site.json";
import run from "../../docs/evidence/testnet-demo-2026-12-22.json";

export default async function Home() {
  const report = await readStanding();
  return (
    <>
      <div className="bg-field">
        <Header />
      </div>
      <main>
        <div className="overflow-x-clip bg-field text-on-field">
          <div className="gutter grid pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-x-10 lg:pb-20">
          <div className="pt-4 lg:pt-8">
            <h1 className="max-w-[19ch] text-display">{site.thesis}</h1>
            <p className="mt-5 max-w-[48ch] text-lede text-on-field-muted">
              Many contracts can swap their own code and keep the same address. Linchpin rehearses that swap on the network, without
              sending it, and counts who would have to sign.
            </p>
            <div className="mt-7 max-w-[38rem]">
              <AddressForm />
            </div>
          </div>
          <section aria-label="Example" data-signature className="mt-4 min-w-0">
            <Swap>
              <VerdictWords report={report} size="text-h3">
                <p className="mt-3 max-w-[44ch] text-small text-on-field-muted">
                  Our own demo vault, read at <ReadAt report={report} />.{" "}
                  <Link href={`/c/${report.contract}`} className="text-on-field underline">
                    Full report
                  </Link>
                </p>
              </VerdictWords>
            </Swap>
          </section>
          </div>
        </div>
        <TheSwap />
        <Census />
        <How />
        <Build />
      </main>
      <Footer />
    </>
  );
}

const tx = (step: string) => {
  const found = run.steps.find((s) => s.step === step);
  if (!found?.tx) throw new Error(`The testnet record has no transaction for "${step}".`);
  return explorer("testnet", "tx", found.tx);
};

function TheSwap() {
  return (
    <section id="swap" className="section bg-field-deep text-on-field">
      <div className="gutter">
        <h2 className="max-w-[22ch] text-h2">She read the code. Then the code changed.</h2>
        <p className="mt-4 max-w-[56ch] text-on-field-muted">
          We ran this on testnet on 22 December 2026, with accounts we made for it. Every step is a real transaction.
        </p>
        <ol className="mt-9 grid gap-x-10 gap-y-8 lg:mt-12 lg:grid-cols-3">
          <Step
            title="Alice deposits 500 XLM"
            rig={<Rig id="step-1" state={onePin} className={panel} />}
            href={tx("Alice deposits 500 XLM directly")}
          >
            She read the vault&rsquo;s code first. It said that only she could withdraw her money.
          </Step>
          <Step
            title="The admin signs once"
            rig={<Rig id="step-2" state={onePin} lifted className={panel} />}
            href={tx("The admin replaces the code")}
          >
            The vault now runs other code. Its address is the same, so nothing looks different.
          </Step>
          <Step
            title="The new code takes it"
            rig={<Rig id="step-3" state={onePin} swapped className={panel} />}
            href={tx("The new code empties the vault")}
          >
            All 500 XLM go to the admin. The code Alice read no longer matters.
          </Step>
        </ol>
      </div>
    </section>
  );
}

const onePin = { kind: "pins", count: 1, delayed: false } as const;
const panel = "block h-auto w-full";

function Step({ title, rig, href, children }: { title: string; rig: ReactNode; href: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[7.5rem_1fr] gap-x-5 border-t border-field-line/40 pt-5 lg:block">
      <div className="lg:max-w-[20rem]">{rig}</div>
      <div className="lg:mt-5">
        <h3 className="text-h3">{title}</h3>
        <p className="mt-1 max-w-[40ch] text-on-field-muted">{children}</p>
        <a href={href} className="inline-flex min-h-11 items-center text-small underline">
          See the transaction
        </a>
      </div>
    </li>
  );
}

function Census() {
  return (
    <section className="section gutter grid gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div>
        <h2 className="max-w-[17ch] text-h2">
          {replaceable} of {listed} known contracts can replace their own code.
        </h2>
        <p className="mt-4 max-w-[48ch] text-text-muted">
          That is often a good thing, because it is how bugs get fixed. What matters is how many people have to agree. Until
          now, finding out meant reading the code and the ledger yourself.
        </p>
      </div>
      <CensusChart />
    </section>
  );
}

function How() {
  return (
    <section id="how" className="border-t border-divider">
      <div className="section gutter grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <div>
          <h2 className="text-h2">How it counts</h2>
          <ol className="mt-6 grid gap-6">
            <Part title="Find the instruction">
              A contract can only replace itself if its code contains that instruction. If it isn&rsquo;t there, no signature can add it.
            </Part>
            <Part title="Rehearse the swap">
              Linchpin asks the network to simulate the contract&rsquo;s own upgrade function, with the code it already runs. The network
              answers with the accounts that must approve, and reports whether the code would really be replaced.
            </Part>
            <Part title="Count the signatures">
              It reads each account&rsquo;s signers and threshold from the ledger, then takes the heaviest signers first until they are
              enough. If another contract has to approve, it asks the same question of that contract.
            </Part>
          </ol>
        </div>
        <div>
          <h2 className="text-h2">What it can&rsquo;t tell you</h2>
          <ul className="mt-6 grid gap-6">
            <Part title="Whether there is a cheaper way">
              The count is always enough. A contract may have another route that Linchpin did not find, so the true number can be lower.
            </Part>
            <Part title="How well a key is kept">
              One signature can come from a hardware wallet, or from a key that several people hold in parts. The ledger shows one signer
              either way.
            </Part>
            <Part title="Whether the code is safe">
              Code that can never change can still have a bug, or an admin who can move funds. Linchpin answers one question only.
            </Part>
          </ul>
        </div>
      </div>
    </section>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-t border-divider pt-4">
      <h3 className="text-h3">{title}</h3>
      <p className="mt-1 max-w-[56ch] text-text-muted">{children}</p>
    </li>
  );
}

function Build() {
  return (
    <section id="build" className="border-t border-divider bg-page-raised">
      <div className="section gutter grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <div className="min-w-0">
          <h2 className="max-w-[18ch] text-h2">Hold your own contract to a number</h2>
          <p className="mt-4 max-w-[52ch] text-text-muted">
            Run the same check from the command line. With a minimum set, it fails your build when too few signatures are enough.
          </p>
          <Code>{`git clone ${site.repo}\ncd linchpin && pnpm install\npnpm linchpin C… --at-least 2`}</Code>
        </div>
        <div className="min-w-0">
          <h2 className="max-w-[18ch] text-h2">Refuse code you didn&rsquo;t review</h2>
          <p className="mt-4 max-w-[52ch] text-text-muted">
            The guard is a small contract that passes your call on only while the target still runs the code you name. On testnet, Bob
            signed the same deposit as Alice through the guard. It arrived after the swap,{" "}
            <a href={tx("Bob's deposit arrives after the swap")} className="text-text underline">
              the network refused it
            </a>
            , and his XLM never moved.
          </p>
          <Code>{`guard.call(\n  caller, vault, reviewed_code_hash,\n  "deposit", [caller, amount]\n)`}</Code>
          <p className="mt-3 text-small text-text-muted">
            <a href={explorer("testnet", "contract", standing.guard.contract)} className="underline">
              Guard on testnet
            </a>
            . It has no owner, holds nothing and cannot be replaced. It is not audited, and it checks the target&rsquo;s own code only, not
            other contracts the target calls.
          </p>
        </div>
      </div>
    </section>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre tabIndex={0} className="mt-6 overflow-x-auto rounded-control bg-field p-4 font-mono text-small text-on-field sm:p-5">
      <code>{children}</code>
    </pre>
  );
}
