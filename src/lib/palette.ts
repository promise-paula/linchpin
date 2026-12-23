/**
 * The drawing's colours for link previews, which cannot read CSS variables.
 * test/palette.test.ts keeps them equal to the tokens in globals.css.
 */
export const palette = {
  field: "#142921",
  "field-deep": "#0a1712",
  cream: "#f1e7d0",
  "cream-shade": "#c2b087",
  "cream-light": "#fffaec",
  steel: "#93a19a",
  "steel-shade": "#5a6962",
  "steel-light": "#cfd9d3",
  pin: "#f4662f",
  "pin-shade": "#b23c12",
  swapped: "#b3372b",
  "swapped-shade": "#7c211a",
  "swapped-light": "#d9604f",
} as const;

export type Paint = Record<keyof typeof palette, string>;

/** The same names as CSS variables, for the page. */
export const paint = Object.fromEntries(
  Object.keys(palette).map((name) => [name, `var(--color-${name})`]),
) as Paint;
