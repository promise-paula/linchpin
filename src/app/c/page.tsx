import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ReportShell, Waiting } from "@/components/report";

/** Where the form lands when JavaScript is off. */
export default function Page({ searchParams }: PageProps<"/c">) {
  return (
    <ReportShell>
      <Suspense fallback={<Waiting />}>
        <Forward searchParams={searchParams} />
      </Suspense>
    </ReportShell>
  );
}

async function Forward({ searchParams }: Pick<PageProps<"/c">, "searchParams">): Promise<never> {
  const { address } = await searchParams;
  const typed = typeof address === "string" ? address.trim().toUpperCase() : "";
  redirect(typed ? `/c/${encodeURIComponent(typed)}` : "/");
}
