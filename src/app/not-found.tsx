import Link from "next/link";
import { ReportShell } from "@/components/report";

export default function NotFound() {
  return (
    <ReportShell>
      <div className="bg-field text-on-field">
        <div className="gutter py-16">
          <h1 className="text-h1">There&rsquo;s no page here.</h1>
          <Link href="/" className="mt-4 inline-flex min-h-11 items-center underline">
            Go to the start
          </Link>
        </div>
      </div>
    </ReportShell>
  );
}
