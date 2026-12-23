import Link from "next/link";
import type { ReactNode } from "react";
import { AddressForm } from "@/components/address-form";
import { Footer, Header } from "@/components/chrome";
import { CopyCode } from "@/components/copy";
import { Machine } from "@/components/machine";
import { Verdict, decidingRoute } from "@/components/verdict";
import standing from "@/data/standing.json";
import { describe, describeRoute, short } from "@/linchpin/words";
import type { Authority, NetworkName, Report, Route, Signer } from "@/linchpin/types";
import { explorer } from "@/lib/explorer";
import type { Answer } from "@/lib/read";

export function ReportShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="bg-field">
        <Header />
      </div>
      {/* A full screen from the start, so nothing below jumps when a report arrives. */}
      <main className="min-h-svh">{children}</main>
      <Footer />
    </>
  );
}

/** The same two columns as the first screen, so a lookup feels like one machine changing. */
export function Stage({ machine, children }: { machine: ReactNode; children: ReactNode }) {
  return (
    <div className="bg-field text-on-field">
      <div className="gutter grid gap-x-12 gap-y-4 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:pt-2 lg:pb-16">
        <div className="order-2 min-w-0 lg:order-1 lg:pt-6 lg:pb-6">{children}</div>
        <div data-signature className="order-1 -mx-2 min-w-0 sm:mx-0 lg:order-2">
          {machine}
        </div>
      </div>
    </div>
  );
}

export function Waiting() {
  return (
    <Stage
      machine={
        <Machine id="waiting" state={{ kind: "unseen" }} figure={null} waiting>
          <h1 className="max-w-[17ch] text-h3">Asking the network…</h1>
        </Machine>
      }
    >
      <p role="status" className="max-w-[40ch] text-lede text-on-field-muted">
        Linchpin is reading the code and rehearsing its replacement. This usually takes a few seconds.
      </p>
    </Stage>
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
      <Stage
        machine={
          <Machine id="problem" state={{ kind: "unseen" }} figure={null}>
            <h1 className="max-w-[18ch] text-h2">{title}</h1>
            <p className="mt-2 max-w-[48ch] text-on-field-muted">{text}</p>
          </Machine>
        }
      >
        <p className="text-small text-on-field-muted">You asked about</p>
        <p className="mb-8 font-mono text-small wrap-anywhere">{address}</p>
        <AddressForm />
      </Stage>
    );
  }
  const { report } = answer;
  const { detail, figure } = describe(report);
  return (
    <>
      <Stage machine={<Verdict report={report} id="report" as="h1" />}>
        <p className="text-small text-on-field-muted">Contract on {report.network}</p>
        <a href={explorer(report.network, "contract", report.contract)} className="font-mono text-small wrap-anywhere underline">
          {report.contract}
        </a>
        {figure && <p className="mt-6 max-w-[40ch] text-lede">{detail}</p>}
        <ul className="mt-5 grid max-w-[46ch] gap-3 text-on-field-muted">
          {cautions(report).map((c) => (
            <li key={c} className="border-l-3 border-field-line pl-3">
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-9 border-t border-field-line/40 pt-6">
          <AddressForm label="Check another contract" />
        </div>
      </Stage>
      <div className="gutter grid max-w-[68rem] grid-cols-[minmax(0,1fr)] gap-14 py-14 lg:gap-20 lg:py-20">
        <Approval report={report} />
        <Rehearsal report={report} />
        <Pin report={report} />
      </div>
    </>
  );
}

function cautions({ verdict }: Report): string[] {
  const other = "This says nothing about bugs, or about what the code already lets an admin do.";
  const enough = "The count is enough, not a proven minimum. There may be a cheaper way that Linchpin did not find.";
  if (verdict.kind === "signatures") {
    return verdict.count === 1
      ? ["One signature can still be well guarded, by a hardware wallet or by a key that several people hold in parts. Ask the team.", enough]
      : [enough, "Several signers can belong to one person. The ledger shows keys, not people."];
  }
  if (verdict.kind === "contract") return ["Its rules may include votes, delays or signers of their own.", other];
  return [other];
}

/* 1. Who approves */

function Approval({ report }: { report: Report }) {
  const { verdict, routes, network } = report;
  const main = decidingRoute(report);
  const rest = routes.filter((r) => r !== main);
  return (
    <section aria-labelledby="approval">
      <h2 id="approval" className="text-h2">
        {main ? "Who has to approve" : "What Linchpin found"}
      </h2>
      {main && <Chain report={report} route={main} />}
      {rest.map((route) => (
        <div key={route.fn} className="mt-10">
          <h3 className="text-h3">Another way in</h3>
          <Chain report={report} route={route} />
        </div>
      ))}
      {verdict.kind === "fixed" && (
        <Note>
          {verdict.reason === "built-in"
            ? "Stellar runs this contract itself, so there is no uploaded code to replace. It changes only when the network's validators upgrade the protocol."
            : "Stellar has two instructions that let a contract replace its code. Linchpin read the uploaded code, and neither is in it. There is no approval to ask for."}
        </Note>
      )}
      {verdict.kind === "contract" && !main && (
        <Note>
          This contract runs code that belongs to{" "}
          <Link href={`/c/${verdict.address}`} className="font-mono text-text underline">
            {short(verdict.address)}
          </Link>
          . Whoever controls that contract decides what this one runs, on {network}.
        </Note>
      )}
      {verdict.kind === "unknown" && (
        <Note>
          {verdict.tried.length === 0
            ? "The code can replace itself, but no function takes new code in a way Linchpin recognises. Ask the team how upgrades work."
            : "Linchpin rehearsed every function that looked likely, and the network turned each one down. The reasons are below."}
        </Note>
      )}
    </section>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="mt-4 max-w-[60ch] text-lede text-text-muted">{children}</p>;
}

/** Contract, then approver, then signers, joined in the order approval travels. */
function Chain({ report, route }: { report: Report; route: Route }) {
  return (
    <ol className="assemble mt-6 grid grid-cols-[minmax(0,1fr)]">
      <li className="plate flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 px-5 py-4 sm:px-6">
        <span className="text-h3 font-serif font-extrabold">This contract</span>
        <Address network={report.network} kind="contract" address={report.contract} />
      </li>
      {route.authorities.length === 0 && (
        <>
          <Rod>
            <Fn route={route} />
          </Rod>
          <li className="plate px-5 py-4 sm:px-6">
            <span className="text-h3 font-serif font-extrabold">Nobody is asked.</span> Anyone can make this call.
          </li>
        </>
      )}
      {route.authorities.map((a, i) => (
        <li key={a.address} className="contents">
          <Rod>{i === 0 ? <Fn route={route} /> : "and also asks"}</Rod>
          <Approver authority={a} network={report.network} />
        </li>
      ))}
    </ol>
  );
}

function Rod({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-16 items-stretch gap-5 pl-9 sm:pl-10">
      <span aria-hidden="true" className="rod-down -my-px w-3.5" />
      <p className="self-center py-3">{children}</p>
    </div>
  );
}

function Fn({ route }: { route: Route }) {
  return (
    <>
      <span className="font-mono text-small wrap-anywhere">{route.fn}()</span> {describeRoute(route)}, and asks
    </>
  );
}

function Address({ network, kind, address }: { network: NetworkName; kind: "contract" | "account"; address: string }) {
  return (
    <a href={explorer(network, kind, address)} title={address} className="inline-flex min-h-11 items-center font-mono text-small underline">
      {short(address)}
      <span className="sr-only"> on stellar.expert</span>
    </a>
  );
}

function Approver({ authority: a, network }: { authority: Authority; network: NetworkName }) {
  const title = a.kind === "contract" ? "Another contract" : a.kind === "missing" ? "An account that does not exist" : "One account";
  return (
    <div className="plate px-5 py-4 sm:px-6 sm:pb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <span className="text-h3 font-serif font-extrabold">{title}</span>
        <Address network={network} kind={a.kind === "contract" ? "contract" : "account"} address={a.address} />
      </div>
      {a.kind === "missing" && <p className="text-text-muted">It cannot approve anything, so nobody can use this function today.</p>}
      {a.kind === "contract" && (
        <>
          <p className="mt-1 max-w-[56ch] text-text-muted">
            It approves by its own rules. {a.report && <>Its own code: {describe(a.report).headline}</>}
          </p>
          <Link href={`/c/${a.address}`} className="key key-green key-small mt-4">
            Inspect that contract
          </Link>
        </>
      )}
      {a.kind === "account" && <Signers account={a} />}
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Signers({ account }: { account: Extract<Authority, { kind: "account" }> }) {
  const signers = account.signers.filter((s) => s.weight > 0).sort((a, b) => b.weight - a.weight);
  const needed = Math.max(1, account.threshold);
  const enough = account.signaturesNeeded;
  const total = signers.reduce((n, s) => n + s.weight, 0);
  return (
    <>
      <p className="mt-1 max-w-[60ch] text-text-muted">
        {enough === null
          ? `It needs signatures weighing ${needed}, and all its signers together weigh ${total}. It cannot approve anything.`
          : `It approves once the signatures weigh ${needed}. It has ${plural(signers.length, "signer")}, and ${enough === 1 ? "one is" : `${enough} are`} enough.`}
      </p>
      <Scale signers={signers} needed={needed} total={total} enough={enough ?? 0} />
      <table className="mt-6 w-full border-collapse">
        <caption className="sr-only">Signers and their weights. The first {enough ?? 0} are enough to approve.</caption>
        <thead>
          <tr className="text-left text-small text-text-muted">
            <th scope="col" className="pb-1 font-semibold">
              Signer
            </th>
            <th scope="col" className="pb-1 text-right font-semibold">
              Weight
            </th>
          </tr>
        </thead>
        <tbody>
          {signers.map((s, i) => (
            <tr key={s.key} className="border-t border-divider">
              <td className="py-2">
                <span className="flex items-center gap-3">
                  <PinMark filled={i < (enough ?? 0)} />
                  <span className="font-mono text-small" title={s.key}>
                    {short(s.key)}
                  </span>
                  {s.key === account.address && <span className="text-small text-text-muted">the account&rsquo;s own key</span>}
                </span>
              </td>
              <td className="text-right font-semibold tabular-nums">{s.weight}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {enough !== null && enough < signers.length && (
        <p className="mt-3 text-small text-text-muted">
          Orange pins show one set that is enough{new Set(signers.map((s) => s.weight)).size === 1 ? `. Any ${enough} would do.` : ": the heaviest signers."}
        </p>
      )}
    </>
  );
}

/** Each signer's weight laid end to end, against the weight the account asks for. */
function Scale({ signers, needed, total, enough }: { signers: Signer[]; needed: number; total: number; enough: number }) {
  const span = Math.max(total, needed);
  return (
    <div className="mt-5" aria-hidden="true">
      <div className="slot relative flex h-9 gap-[3px] overflow-hidden p-[5px]">
        {signers.map((s, i) => (
          <span key={s.key} className={i < enough ? "weight weight-pin fill" : "weight"} style={{ width: `${(100 * s.weight) / span}%` }} />
        ))}
      </div>
      <div className="relative h-8 text-small">
        <span className="absolute top-0 h-2.5 w-0.5 -translate-x-full bg-text" style={{ left: `${(100 * needed) / span}%` }} />
        <span className="absolute top-2.5 font-semibold whitespace-nowrap" style={needed / span > 0.5 ? { right: `${100 - (100 * needed) / span}%` } : { left: `${(100 * needed) / span}%` }}>
          Needs {needed}
        </span>
        {needed / span < 0.8 && <span className="absolute top-2.5 right-0 text-text-muted">{total} in all</span>}
      </div>
    </div>
  );
}

function PinMark({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 16 28" className="h-7 w-4 shrink-0" aria-hidden="true">
      <g fill="none" stroke={filled ? "var(--color-pin-shade)" : "var(--color-steel)"}>
        <circle cx="8" cy="7" r="4.8" strokeWidth="3.6" />
        <path d="M8 12v13" strokeWidth="5" />
      </g>
      <g fill="none" stroke={filled ? "var(--color-pin)" : "var(--color-steel-light)"}>
        <circle cx="7.6" cy="6.6" r="4.8" strokeWidth="2" />
        <path d="M7 12v13" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

/* 2. How Linchpin knows */

function Rehearsal({ report }: { report: Report }) {
  const { routes, verdict, codeHash } = report;
  const main = decidingRoute(report);
  const tried = verdict.kind === "unknown" ? verdict.tried : [];
  if (!codeHash) return null;
  return (
    <section aria-labelledby="rehearsal">
      <h2 id="rehearsal" className="text-h2">
        How Linchpin knows
      </h2>
      <p className="mt-3 max-w-[60ch] text-text-muted">
        {routes.length > 0
          ? "It asked the network to simulate this call with the code the contract already runs, and read who the network said must sign. Nothing was sent."
          : tried.length > 0
            ? "It asked the network to simulate each of these calls. Nothing was sent."
            : "It downloaded the contract's code from the ledger and looked for the instructions that replace code."}
      </p>
      <details className="plate drawer mt-5">
        <summary className="flex min-h-14 items-center gap-3 px-5 font-semibold sm:px-6">
          <svg viewBox="0 0 10 14" className="drawer-mark h-3.5 w-2.5" aria-hidden="true">
            <path d="M1 0L10 7L1 14Z" fill="var(--color-pin-shade)" />
          </svg>
          Raw evidence
        </summary>
        <dl className="grid gap-4 px-5 pb-6 sm:px-6">
          {main && (
            <Row term="Function simulated">
              <span className="font-mono text-small">{main.fn}</span>
            </Row>
          )}
          <Row term="Code it runs today">
            <span className="font-mono text-small wrap-anywhere">{codeHash}</span>
          </Row>
          {main && (
            <Row term="Code replacement reported by the network">
              {main.effect === "replaces" ? "Yes, in the same call" : "No. The call only starts a change"}
            </Row>
          )}
          {tried.map((t) => (
            <Row key={t.fn} term={`${t.fn}()`}>
              <span className="wrap-anywhere">{t.reason}</span>
            </Row>
          ))}
          {main && main.auth.length > 0 && (
            <Row term="Authorization the network asked for (SorobanAuthorizationEntry)">
              <pre tabIndex={0} className="slab mt-2 max-h-96 overflow-auto p-4 font-mono text-small">
                {JSON.stringify(main.auth, null, 2)}
              </pre>
            </Row>
          )}
        </dl>
      </details>
    </section>
  );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-t border-divider pt-3">
      <dt className="text-small text-text-muted">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/* 3. What to do about it */

function Pin({ report }: { report: Report }) {
  const { codeHash, verdict, network, contract } = report;
  if (!codeHash || verdict.kind === "fixed") return null;
  return (
    <section aria-labelledby="pin">
      <h2 id="pin" className="text-h2">
        Refuse this contract if its code changes
      </h2>
      <p className="mt-3 max-w-[60ch] text-text-muted">
        Once you have reviewed the code, put this in the contract or wallet that calls it. It stops the whole transaction when the code is no
        longer the one you reviewed.{" "}
        {network === "testnet"
          ? "The guard it asks is on testnet and is not audited."
          : "Our guard is on testnet only and is not audited, so deploy your own copy to use this on mainnet."}
      </p>
      <CopyCode>{`// target:   ${contract}
// reviewed: ${codeHash}
// guard:    ${network === "testnet" ? standing.guard.contract : "your own copy, built from contracts/guard"}
let running: BytesN<32> = env.invoke_contract(
    &guard,
    &Symbol::new(&env, "code_of"),
    vec![&env, target.into_val(&env)],
);
assert!(running == reviewed, "this code was not reviewed");`}</CopyCode>
    </section>
  );
}
