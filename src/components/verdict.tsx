import type { ReactNode } from "react";
import { Rig, rigFor } from "@/components/rig";
import { describe, utc } from "@/linchpin/words";
import type { Report } from "@/linchpin/types";

/** The wheel, the count and the sentence. The same block on the first screen and on every report. */
export function VerdictWords({ report, as: Heading = "h2", size, children }: { report: Report; as?: "h1" | "h2"; size?: string; children?: ReactNode }) {
  const { figure, headline, detail } = describe(report);
  return (
    <div className="flex items-start gap-5 sm:gap-7">
      {figure && (
        <span aria-hidden="true" className="-ml-[0.04em] shrink-0 text-figure font-extrabold tracking-tighter">
          {figure}
        </span>
      )}
      <div className="min-w-0">
        <Heading className={`max-w-[18ch] ${size ?? (figure ? "text-h2" : "text-h1")}`}>
          {figure && headline.startsWith(figure) ? (
            <>
              <span className="sr-only">{figure}</span>
              {headline.slice(figure.length)}
            </>
          ) : (
            headline
          )}
        </Heading>
        <p className="mt-2 max-w-[44ch] text-on-field-muted">{detail}</p>
        {children}
      </div>
    </div>
  );
}

export function VerdictRig({ report, id }: { report: Report; id: string }) {
  return <Rig id={id} state={rigFor(report.verdict)} className="rig-count block h-auto w-full overflow-visible" />;
}

export function ReadAt({ report }: { report: Report }) {
  return (
    <>
      {report.network} ledger {report.ledger.toLocaleString("en-US")},{" "}
      <time dateTime={report.readAt}>{utc(Date.parse(report.readAt) / 1000)}</time>
    </>
  );
}
