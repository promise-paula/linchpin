import { AddressForm } from "@/components/address-form";
import { Machine } from "@/components/machine";
import { ReportShell, Stage } from "@/components/report";

export default function NotFound() {
  return (
    <ReportShell>
      <Stage
        machine={
          <Machine id="lost" state={{ kind: "unseen" }} figure={null}>
            <h1 className="max-w-[18ch] text-h2">There&rsquo;s no page here.</h1>
            <p className="mt-2 max-w-[48ch] text-on-field-muted">The link may be old, or missing a few characters.</p>
          </Machine>
        }
      >
        <AddressForm label="Check a contract instead" />
      </Stage>
    </ReportShell>
  );
}
