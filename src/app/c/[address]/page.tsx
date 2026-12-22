import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportShell, ReportView, Waiting } from "@/components/report";
import { describe, short } from "@/linchpin/words";
import { examples } from "@/lib/examples";
import { read } from "@/lib/read";
import standing from "@/data/standing.json";

export function generateStaticParams() {
  return [standing.vault.contract, standing.guard.contract, ...examples.map((e) => e.address)].map((address) => ({ address }));
}

export async function generateMetadata({ params }: PageProps<"/c/[address]">): Promise<Metadata> {
  const { address } = await params;
  const answer = await read(address);
  if (answer.kind !== "report") return { title: "No report", robots: { index: false } };
  const { headline, detail } = describe(answer.report);
  const title = `${headline.replace(/\.$/, "")} (${short(address)})`;
  return { title, description: detail, openGraph: { title: headline, description: `${short(address)} on Stellar ${answer.report.network}. ${detail}` } };
}

export default function Page({ params }: PageProps<"/c/[address]">) {
  return (
    <ReportShell>
      <Suspense fallback={<Waiting />}>
        <Report params={params} />
      </Suspense>
    </ReportShell>
  );
}

async function Report({ params }: Pick<PageProps<"/c/[address]">, "params">) {
  const { address } = await params;
  return <ReportView address={address} answer={await read(address)} />;
}
