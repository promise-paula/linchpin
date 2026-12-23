import census from "@/data/census.json";

type Key = keyof typeof census.groups;
const count = (key: Key) => census.groups[key].contracts;

const rows: { label: string; note?: string; value: number; tone: "pin" | "ink" | "quiet" }[] = [
  { label: "1 signature", note: `${census.groups["replaces:1"].deciders} accounts between them`, value: count("replaces:1"), tone: "pin" },
  { label: "2 to 4 signatures", value: count("replaces:2") + count("replaces:3") + count("replaces:4"), tone: "ink" },
  { label: "Another contract decides", value: count("contract"), tone: "ink" },
  {
    label: "Starts a change that lands later",
    note: `${count("starts:2")} of these share one account that needs 2 signatures`,
    value: count("starts:1") + count("starts:2"),
    tone: "ink",
  },
  { label: "Could not tell", value: count("unknown"), tone: "quiet" },
  { label: "Cannot be replaced", value: count("no-instruction") + count("built-in"), tone: "quiet" },
];

export const replaceable = census.listed - count("no-instruction") - count("built-in");
export const listed = census.listed;
const most = Math.max(...rows.map((r) => r.value));
const tones = { pin: "bg-pin-shade", ink: "bg-field", quiet: "bg-steel" };

export function CensusChart() {
  const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(census.readAt));
  const [from, to] = census.ledgers as [number, number];
  const n = new Intl.NumberFormat("en-US");
  return (
    <figure>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">What it takes to replace the code of {listed} listed mainnet contracts</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">What it takes</th>
            <th scope="col">Contracts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, note, value, tone }) => (
            <tr key={label} className="grid grid-cols-1 gap-x-8 border-t border-divider py-3 sm:grid-cols-[17rem_1fr] sm:py-4">
              <th scope="row" className="font-bold">
                {label}
                {note && <span className="block text-small font-normal text-text-muted">{note}</span>}
              </th>
              <td className="flex items-center gap-3">
                <span aria-hidden="true" className={`weight fill h-5 min-w-1 ${tones[tone]}`} style={{ width: `calc((100% - 3.5rem) * ${value / most})` }} />
                <span className="text-h3 font-extrabold tabular-nums">{value}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="mt-5 max-w-[68ch] text-small text-text-muted">
        We ran Linchpin on every contract in the{" "}
        <a href={census.source} className="underline">
          Stellar ecosystem list by Lumen Loop
        </a>{" "}
        (CC BY 4.0) on {day}, mainnet ledgers {n.format(from)} to {n.format(to)}. All {census.read} could be read. It is a list of known
        projects, not of all of Stellar. We publish the totals and not the names, because a list of single-key contracts would help a
        thief first.
      </figcaption>
    </figure>
  );
}
