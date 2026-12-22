import { card, cardSize } from "@/lib/card";
import site from "@/lib/site.json";

export const alt = `${site.name}: ${site.thesis}`;
export const size = cardSize;
export const contentType = "image/png";

export default function Image() {
  return card({
    state: { kind: "pins", count: 1, delayed: false },
    figure: null,
    text: "How many signatures does it take to replace this contract’s code?",
    foot: "Ask the Stellar network",
  });
}
