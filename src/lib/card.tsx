import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Rig, type RigState } from "@/components/rig";
import { palette } from "@/lib/palette";

export const cardSize = { width: 1200, height: 630 };

const font = (file: string) => readFile(join(process.cwd(), "src/assets", file));

/** One link preview, for the site and for every report. */
export async function card({ state, figure, text, foot }: { state: RigState; figure: string | null; text: string; foot: string }) {
  const [regular, heavy] = await Promise.all([font("besley-400.woff"), font("besley-800.woff")]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: palette.field, color: palette.cream, fontFamily: "Besley" }}>
        <div style={{ position: "absolute", left: 500, top: 6, display: "flex" }}>{Rig({ state, id: "card", colours: palette, width: 790 })}</div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 540, padding: "52px 0 52px 60px" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>Linchpin</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {figure && <div style={{ display: "flex", fontSize: 250, lineHeight: 0.9, fontWeight: 800, letterSpacing: -10 }}>{figure}</div>}
            <div style={{ display: "flex", marginTop: 18, fontSize: figure ? 42 : 48, lineHeight: 1.15, fontWeight: 800 }}>{text}</div>
          </div>
          <div style={{ display: "flex", fontSize: 24 }}>{foot}</div>
        </div>
      </div>
    ),
    {
      ...cardSize,
      fonts: [
        { name: "Besley", data: regular, weight: 400 },
        { name: "Besley", data: heavy, weight: 800 },
      ],
    },
  );
}
