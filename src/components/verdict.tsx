import type { ReactNode } from "react";
import { Machine } from "@/components/machine";
import { rigFor } from "@/components/rig";
import { describe, utc } from "@/linchpin/words";
import type { Report, Route } from "@/linchpin/types";

/** The machine showing one report. The same on the first screen and on every report. */
export function Verdict({ report, id, as: Heading = "h2", tag, pullable }: { report: Report; id: string; as?: "h1" | "h2"; tag?: string; pullable?: boolean }) {
  const { figure, headline, detail } = describe(report);
  return (
    <Machine id={id} state={rigFor(report.verdict)} figure={figure} tag={tag} pullable={pullable} plate={<Facts report={report} brief={pullable} />}>
      <Heading className={figure ? "max-w-[17ch] text-h3 @max-[20rem]:text-[1.0625rem]" : "max-w-[18ch] text-h2"}>
        {figure && headline.startsWith(figure) ? (
          <>
            <span className="sr-only">{figure}</span>
            {headline.slice(figure.length)}
          </>
        ) : (
          headline
        )}
      </Heading>
      {!figure && <p className="mt-2 max-w-[46ch] text-on-field-muted">{detail}</p>}
    </Machine>
  );
}

/** The route the verdict is about: the easiest one to its count. */
export function decidingRoute({ routes, verdict }: Report): Route | undefined {
  if (!("effect" in verdict)) return routes[0];
  return (
    routes.find(
      (r) =>
        r.effect === verdict.effect &&
        (verdict.kind !== "signatures" || r.authorities.reduce((n, a) => n + (a.kind === "account" ? (a.signaturesNeeded ?? 0) : 0), 0) === verdict.count),
    ) ?? routes[0]
  );
}

/** Brief drops everything but the reading itself on a phone, where the counter already says one. */
function Facts({ report, brief }: { report: Report; brief?: boolean }) {
  const accounts = decidingRoute(report)?.authorities.filter((a) => a.kind === "account") ?? [];
  const one = accounts.length === 1 ? accounts[0]! : null;
  const signers = one?.signers.filter((s) => s.weight > 0) ?? [];
  const weights = [...new Set(signers.map((s) => s.weight))];
  const extra = brief ? "max-sm:hidden" : "";
  return (
    <dl className="flex flex-wrap gap-x-7 gap-y-3 text-small">
      {one && <Fact term="Weight needed" className={extra}>{Math.max(1, one.threshold)}</Fact>}
      {one && (
        <Fact term={signers.length === 1 ? "Signer" : "Signers"} className={extra}>
          {signers.length}
          <span className="font-normal text-on-field-muted">
            {weights.length === 1 ? `, weight ${weights[0]}${signers.length > 1 ? " each" : ""}` : ", different weights"}
          </span>
        </Fact>
      )}
      <Fact term="Read at" termClass={extra}>
        {report.network === "mainnet" ? "Mainnet" : "Testnet"} ledger {report.ledger.toLocaleString("en-US")}
        <span className="block font-normal text-on-field-muted">
          <time dateTime={report.readAt}>{utc(Date.parse(report.readAt) / 1000)}</time>
        </span>
      </Fact>
    </dl>
  );
}

function Fact({ term, children, className, termClass = "" }: { term: string; children: ReactNode; className?: string; termClass?: string }) {
  return (
    <div className={className}>
      <dt className={`text-on-field-muted ${termClass}`}>{term}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
