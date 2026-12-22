import { rigFor } from "@/components/rig";
import { describe, short } from "@/linchpin/words";
import { card, cardSize } from "@/lib/card";
import { read } from "@/lib/read";

export const alt = "How many signatures it takes to replace this contract’s code";
export const size = cardSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const answer = await read(address);
  if (answer.kind !== "report") {
    return card({ state: { kind: "unseen" }, figure: null, text: "No report for this address yet.", foot: "Ask the Stellar network" });
  }
  const { report } = answer;
  const { figure, headline } = describe(report);
  return card({ state: rigFor(report.verdict), figure, text: figure ? headline.replace(`${figure} `, "") : headline, foot: `${short(address)} on Stellar ${report.network}` });
}
