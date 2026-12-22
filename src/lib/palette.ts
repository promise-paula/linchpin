/**
 * The drawing's colours for link previews, which cannot read CSS variables.
 * test/palette.test.ts keeps them equal to the tokens in globals.css.
 */
export const palette = {
  field: "#17402f",
  "field-deep": "#0c251b",
  cream: "#f6ebd0",
  "cream-shade": "#cbb98c",
  "cream-light": "#fff8e6",
  steel: "#8fa69a",
  "steel-shade": "#5f786c",
  "steel-light": "#c6d5cb",
  pin: "#ff6b35",
  "pin-shade": "#c9431a",
  swapped: "#b3372b",
  "swapped-shade": "#7c211a",
  "swapped-light": "#d9604f",
} as const;

export type Paint = Record<keyof typeof palette, string>;

/** The same names as CSS variables, for the page. */
export const paint = Object.fromEntries(
  Object.keys(palette).map((name) => [name, `var(--color-${name})`]),
) as Paint;
