import type { ReactNode } from "react";
import { AddressForm } from "@/components/address-form";
import { CensusChart, listed, replaceable } from "@/components/census";
import { Footer, Header } from "@/components/chrome";
import { Code } from "@/components/code";
import { Rig } from "@/components/rig";
import { Stage } from "@/components/report";
import { Verdict } from "@/components/verdict";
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
        <Stage machine={<Verdict report={report} id="hero" tag="Example: our own demo vault" pullable />}>
          <div className="flex h-full flex-col lg:justify-center">
            <h1 className="max-w-[17ch] text-display">See how many signatures it takes to replace a Stellar contract&rsquo;s code.</h1>
            {/* Below the form on a phone, so the first screen ends with something to press. */}
            <p className="order-last mt-7 max-w-[44ch] text-lede text-on-field-muted lg:order-none lg:mt-4">
              Many contracts can swap their own code and keep the same address. Linchpin asks the network who would have to sign.
            </p>
            <div className="mt-4 max-w-[36rem] lg:mt-7">
              <AddressForm />
            </div>
          </div>
        </Stage>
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
            rig={<Rig id="step-2" state={onePin} lifted className={`${panel} story-pull`} />}
            href={tx("The admin replaces the code")}
          >
            The vault now runs other code. Its address is the same, so nothing looks different.
          </Step>
          <Step
            title="The new code takes it"
            rig={<Rig id="step-3" state={onePin} swapped className={`${panel} story-swap`} />}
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
    <li className="story grid grid-cols-[7.5rem_1fr] gap-x-5 border-t border-field-line/40 pt-5 lg:block">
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
