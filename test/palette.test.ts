import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { palette } from "../src/lib/palette.ts";

test("link previews use the same colours as the page", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  for (const [name, value] of Object.entries(palette)) {
    expect(css, name).toContain(`--color-${name}: ${value};`);
  }
});
