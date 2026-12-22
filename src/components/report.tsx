import Link from "next/link";
import type { ReactNode } from "react";
import { AddressForm } from "@/components/address-form";
import { Footer, Header } from "@/components/chrome";
import { Rig } from "@/components/rig";
import { ReadAt, VerdictRig, VerdictWords } from "@/components/verdict";
import { describe, describeAuthority, describeRoute, short } from "@/linchpin/words";
import type { Authority, NetworkName, Report, Route, Verdict } from "@/linchpin/types";
import { explorer } from "@/lib/explorer";
import type { Answer } from "@/lib/read";

export function ReportShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="bg-field">
        <Header />
      </div>
      {/* A full screen from the start, so the form below never jumps when a report arrives. */}
      <main className="min-h-svh">{children}</main>
      <section aria-label="Check another contract" className="bg-field text-on-field">
        <div className="gutter pt-14">
          <div className="max-w-[38rem]">
            <h2 className="mb-5 text-h2">Check another contract</h2>
            <AddressForm />
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}

function Hero({ rig, children }: { rig: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-clip bg-field text-on-field">
      <div className="gutter grid items-center gap-x-10 pb-14 lg:grid-cols-2 lg:pb-20">
        <div className="-mr-10 lg:order-2 lg:-mr-6">{rig}</div>
        <div className="mt-4 min-w-0 lg:mt-0">{children}</div>
      </div>
    </div>
  );
}

export function Waiting() {
  return (
    <Hero rig={<Rig id="waiting" state={{ kind: "unseen" }} className="rig-wait block h-auto w-full overflow-visible" />}>
      <h1 className="text-h1">Asking the network…</h1>
      <p role="status" className="mt-2 max-w-[44ch] text-on-field-muted">
        Linchpin is reading the code and rehearsing its replacement. This usually takes a few seconds.
      </p>
    </Hero>
  );
}

const problems: Record<Exclude<Answer["kind"], "report">, { title: string; text: string }> = {
  invalid: {
    title: "That is not a contract address.",
    text: "A contract address starts with C and has 56 characters. Check that you copied all of it.",
  },
  missing: {
    title: "No contract lives at this address.",
    text: "Linchpin looked on Stellar mainnet and testnet. A contract can also be archived after a long time without use, and it then has to be restored before it can be read.",
  },
  unreachable: {
    title: "The network did not answer.",
    text: "The public servers Linchpin reads from are busy or down. Nothing is wrong with the contract. Wait a minute, then reload this page.",
  },
};

export function ReportView({ address, answer }: { address: string; answer: Answer }) {
  if (answer.kind !== "report") {
    const { title, text } = problems[answer.kind];
    return (
      <Hero rig={<Rig id="problem" state={{ kind: "unseen" }} className="block h-auto w-full overflow-visible" />}>
        <h1 className="max-w-[18ch] text-h1">{title}</h1>
        <p className="mt-2 max-w-[48ch] text-on-field-muted">{text}</p>
        <p className="mt-4 font-mono text-small wrap-anywhere">{address}</p>
      </Hero>
    );
  }
  const { report } = answer;
  return (
    <>
      <Hero rig={<VerdictRig report={report} id="report" />}>
        <VerdictWords report={report} as="h1" />
        <div className="mt-7 border-t border-field-line/40 pt-4 text-small">
          <a href={explorer(report.network, "contract", report.contract)} className="font-mono wrap-anywhere underline">
            {report.contract}
          </a>
          <p className="mt-2 text-on-field-muted">
            Read at <ReadAt report={report} />
          </p>
        </div>
      </Hero>
      <Working report={report} />
    </>
  );
}

function Working({ report }: { report: Report }) {
  const { verdict, routes, network } = report;
  return (
    <div className="section gutter grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section className="min-w-0">
        <h2 className="text-h2">{routes.length > 0 ? "Who has to approve" : "What Linchpin found"}</h2>
        {routes.map((route) => (
          <RouteView key={route.fn} route={route} network={network} />
        ))}
        {verdict.kind === "unknown" && <Tried verdict={verdict} />}
        {verdict.kind === "fixed" && (
          <p className="mt-4 max-w-[58ch] text-text-muted">
            {verdict.reason === "built-in"
              ? "Stellar runs this contract itself, so there is no uploaded code to replace. It changes only when the network's validators upgrade the protocol."
              : "Stellar has two instructions that let a contract replace its code. Linchpin read the uploaded code, and neither is in it."}
          </p>
        )}
        {verdict.kind === "contract" && routes.length === 0 && (
          <p className="mt-4 max-w-[58ch] text-text-muted">
            This contract runs code that belongs to{" "}
            <Link href={`/c/${verdict.address}`} className="font-mono text-text underline">
              {short(verdict.address)}
            </Link>
            . Whoever controls that contract decides what this one runs.
          </p>
        )}
      </section>
      <section className="min-w-0">
        <h2 className="text-h2">Keep in mind</h2>
        <ul className="mt-5 grid gap-4 text-text-muted">
          {cautions(verdict).map((c) => (
            <li key={c} className="border-t border-divider pt-3">
              {c}
            </li>
          ))}
        </ul>
        {report.codeHash && (
          <>
            <h3 className="mt-8 text-h3">Code it runs today</h3>
            <p className="mt-1 font-mono text-small wrap-anywhere text-text-muted">{report.codeHash}</p>
          </>
        )}
      </section>
    </div>
  );
}

function cautions(verdict: Verdict): string[] {
  const other = "This says nothing about bugs, or about what the code already lets an admin do.";
  if (verdict.kind === "fixed") return [other];
  const enough = "The count is enough, not a proven minimum. There may be a cheaper route that Linchpin did not find.";
  if (verdict.kind === "signatures") {
    return verdict.count === 1
      ? ["One signature can still be well guarded: by a hardware wallet, or by a key that several people hold in parts. Ask the team.", enough, other]
      : [enough, "Several signers can belong to one person. The ledger shows keys, not people.", other];
  }
  if (verdict.kind === "contract") return ["Its rules may include votes, delays or signers of their own. Linchpin follows up to three contracts in a row.", other];
  return [other];
}

function RouteView({ route, network }: { route: Route; network: NetworkName }) {
  return (
    <article className="mt-6 border-t-2 border-text pt-4">
      <h3 className="text-h3">
        <span className="font-mono font-normal wrap-anywhere">{route.fn}()</span> {describeRoute(route)}
      </h3>
      {route.authorities.length === 0 && <p className="mt-2 text-text-muted">The network asked for nobody&rsquo;s approval.</p>}
      {route.authorities.map((a) => (
        <AuthorityView key={a.address} authority={a} network={network} />
      ))}
    </article>
  );
}

function AuthorityView({ authority: a, network }: { authority: Authority; network: NetworkName }) {
  const kind = a.kind === "contract" ? "contract" : "account";
  return (
    <div className="mt-4">
      <p className="text-small text-text-muted">{a.kind === "contract" ? "Contract" : "Account"}</p>
      <a href={explorer(network, kind, a.address)} className="font-mono text-small wrap-anywhere underline">
        {a.address}
      </a>
      <p className="mt-2 font-bold">{describeAuthority(a)}</p>
      {a.kind === "account" && <Signers account={a} />}
      {a.kind === "contract" && a.report && (
        <p className="mt-1 text-text-muted">
          Can that contract&rsquo;s own code be replaced? {describe(a.report).headline}{" "}
          <Link href={`/c/${a.address}`} className="text-text underline">
            See its report
          </Link>
        </p>
      )}
    </div>
  );
}

function Signers({ account }: { account: Extract<Authority, { kind: "account" }> }) {
  const signers = account.signers.filter((s) => s.weight > 0).sort((a, b) => b.weight - a.weight);
  const needed = Math.max(1, account.threshold);
  return (
    <table className="mt-4 w-full max-w-[36rem] border-collapse text-small">
      <caption className="pb-2 text-left text-text-muted">
        A call needs signatures with a total weight of {needed}. The marked signers are enough.
      </caption>
      <thead>
        <tr className="border-b border-border text-left">
          <th scope="col" className="py-2 font-bold">Signer</th>
          <th scope="col" className="py-2 text-right font-bold">Weight</th>
        </tr>
      </thead>
      <tbody>
        {signers.map((s, i) => (
          <tr key={s.key} className="border-b border-divider">
            <td className="py-2.5">
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`size-3 shrink-0 rounded-full border-3 ${i < (account.signaturesNeeded ?? 0) ? "border-pin-shade" : "border-divider"}`}
                />
                <span className="font-mono" title={s.key}>{short(s.key)}</span>
                {s.key === account.address && <span className="text-text-muted">the account&rsquo;s own key</span>}
              </span>
            </td>
            <td className="py-2.5 text-right tabular-nums">{s.weight}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Tried({ verdict }: { verdict: Extract<Verdict, { kind: "unknown" }> }) {
  if (verdict.tried.length === 0) {
    return (
      <p className="mt-4 max-w-[58ch] text-text-muted">
        The code can replace itself, but no function takes new code in a way Linchpin recognises. Ask the team how upgrades work.
      </p>
    );
  }
  return (
    <>
      <p className="mt-4 max-w-[58ch] text-text-muted">Linchpin rehearsed these functions, and the network turned each one down.</p>
      <dl className="mt-4 grid gap-4">
        {verdict.tried.map((t) => (
          <div key={t.fn} className="border-t border-divider pt-3">
            <dt className="font-mono wrap-anywhere">{t.fn}()</dt>
            <dd className="mt-1 text-small wrap-anywhere text-text-muted">{t.reason}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
