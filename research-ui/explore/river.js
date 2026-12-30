// Where the dollars are borrowed. Two drawings on one idea: the width of a river is dollars, on one scale for every
// river beside it. By day, the three repo venues that publish each day, coloured by what the cash cost against the rate
// the Federal Reserve paid banks. By month, where money funds lend theirs. Every figure is the board's own
// (/data/overview.json); a day a venue published nothing is a break in its river, never a guess.
import { el, file, svg } from "./dom.js";
import { dayText, dollars, isPublic } from "./funding-days.js";
import { brief, dayOf, daysTable, drawStrips, isoOf, lastWhere, termsOf } from "./strips.js";

// ------------------------------------------------------------------ the figures, without a browser

// The rows of one chart of the board, by the names of its columns, or null when a column is missing.
function table(chart, names) {
  const at = ["date", ...names].map((name) => (Array.isArray(chart?.columns) ? chart.columns.indexOf(name) : -1));
  if (at.includes(-1) || !Array.isArray(chart.rows)) return null;
  return chart.rows.map((row) => at.map((i) => (i && !Number.isFinite(row[i]) ? null : row[i])));
}
export const VENUES = [
  { id: "dvp", name: "Against a named bond", code: "DVP, cleared by FICC", where: "against named bonds", what: "Both sides know exactly which security is pledged, and a clearing house stands between them." },
  { id: "tri", name: "Through a custodian", code: "Tri-party", where: "through a custodian", what: "The lender knows the borrower and accepts a class of securities. A bank keeps them and moves the cash." },
  { id: "gcf", name: "Names hidden", code: "GCF, cleared by FICC", where: "where names are hidden", what: "The lender sees neither the borrower nor the bond, only the clearing house. Only overnight trades are counted." },
];
export const LENDERS = [
  { id: "fed", name: "Lent to the Fed", code: "Overnight reverse repo" },
  { id: "ficc", name: "Through the clearing house", code: "Repo with FICC" },
  { id: "other", name: "Lent to everyone else", code: "The rest of their repo" },
];

// The three venues by day: dollars, average overnight rate and the Fed's rate of the same day.
// before: the Fed's earlier rates as [iso, percent], for days older than the board's own policy rows.
export function venuesOf(board, before = []) {
  const charts = isPublic(board) && board.engines.money_market.charts;
  const sums = table(charts?.repo_volumes, ["dvp_b", "tri_b", "gcf_b"]), rates = table(charts?.repo_rates, ["dvp_pct", "tri_pct", "gcf_pct"]), policy = table(charts?.policy, ["iorb_pct"]);
  if (!sums?.length || !rates || !policy) return null;
  const price = new Map(rates.map(([day, ...three]) => [day, three])), set = [...before, ...policy.filter(([, rate]) => rate !== null)].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const from = sums[0][0], first = dayOf(from), days = dayOf(sums.at(-1)[0]) - first + 1;
  const open = sums.filter((row) => row.slice(1).some((value) => value !== null)).map(([day, ...three]) => ({
    n: dayOf(day) - first, fed: lastWhere(set, ([since]) => since <= day)?.[1] ?? null,
    ...Object.fromEntries(VENUES.map(({ id }, i) => [id, { sum: three[i], rate: price.get(day)?.[i] ?? null }])),
  }));
  return { from, days, open };
}
// What money funds had out in repo at each month's end.
export function lendersOf(board) {
  const rows = table(isPublic(board) && board.engines.money_market.charts?.mmf, ["total_assets_b", "total_repo_b", "ficc_repo_b", "fed_repo_b", "other_repo_b"]);
  if (!rows || rows.length < 2) return null;
  const from = rows[0][0], first = dayOf(from);
  return { from, days: dayOf(rows.at(-1)[0]) - first + 1, open: rows.map(([day, assets, repo, ficc, fed, other]) => ({ n: dayOf(day) - first, assets, repo, ficc, fed, other })) };
}

const off = (one, fed) => (one.rate === null || fed === null ? null : Math.round((one.rate - fed) * 100));
const far = (points) => (points === 0 ? "exactly what the Fed paid banks" : `${Math.abs(points)} basis point${Math.abs(points) === 1 ? "" : "s"} ${points > 0 ? "above" : "below"} what the Fed paid banks`);
const and = (parts) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

// One day of the three venues in words, from that day's figures only.
export function wordsOfVenues(day) {
  const priced = VENUES.map((one) => ({ ...one, ...day[one.id] })).filter((one) => one.rate !== null).sort((a, b) => b.rate - a.rate), top = priced[0], traded = VENUES.filter(({ id }) => day[id].sum !== null);
  if (!top) return { title: "No price is out for this day.", text: "" };
  const least = priced.at(-1), alone = priced.length < 2, by = off(top, day.fed), apart = Math.round((top.rate - least.rate) * 100);
  return {
    title: `${alone ? `Only one of the three has published this day so far. Cash ${top.where} cost` : `Cash was dearest ${top.where}:`} ${top.rate.toFixed(2)}%${by === null ? "" : `, ${far(by)}`}.`,
    text: `${and(traded.map(({ id, where }, i) => `${dollars(day[id].sum)}${i ? "" : " changed hands"} ${where}`))}.${alone ? "" : apart ? ` From the dearest place to the cheapest it was ${apart} basis point${apart === 1 ? "" : "s"}.` : " Every place asked the same."}`,
  };
}
export function wordsOfLenders(month) {
  const parts = [month.fed === null ? null : month.fed < .5 ? "next to nothing to the Fed" : `${dollars(month.fed)} to the Fed`, month.ficc === null ? null : `${dollars(month.ficc)} through the clearing house`, month.other === null ? null : `${dollars(month.other)} to everyone else`].filter(Boolean);
  return {
    title: month.repo === null ? "No total is out for this month." : `Money funds had ${dollars(month.repo)} out in repo at the end of the month${month.assets ? `, ${Math.round(month.repo / month.assets * 100)}% of all they hold` : ""}.`,
    text: parts.length ? `${and(parts).replace(/^./, (letter) => letter.toUpperCase())}.${month.fed === null ? " No figure is out for the Fed." : ""}` : "",
  };
}

// The days worth stopping at, by rule: the widest price between two venues, the dearest day against the Fed's rate, the
// day most dollars changed hands, each change of the Fed's rate, and the newest day every daily venue has published.
export function stopsOfVenues(record) {
  const { open } = record, best = (value) => open.reduce((top, day) => (value(day) !== null && (top === null || value(day) > value(top)) ? day : top), null);
  const both = (day) => (day.dvp.sum !== null && day.tri.sum !== null ? day.dvp.sum + day.tri.sum : null), split = (day) => (day.dvp.rate !== null && day.tri.rate !== null ? Math.round((day.dvp.rate - day.tri.rate) * 100) : null);
  const found = [];
  open.forEach((day, i) => { const was = open[i - 1]?.fed; if (was && day.fed && day.fed !== was) found.push({ n: day.n, label: day.fed > was ? "Fed raises" : "Fed cuts" }); });
  for (const [value, label] of [[(day) => off(day.dvp, day.fed), "Dearest cash"], [split, "Widest apart"], [both, "Most dollars"]]) { const day = best(value); if (day && !found.some((one) => one.n === day.n)) found.push({ n: day.n, label }); }
  const last = lastWhere(open, (day) => both(day) !== null);
  if (last && !found.some((one) => one.n === last.n)) found.push({ n: last.n, label: "Newest from both large venues" });
  return found.sort((a, b) => a.n - b.n);
}
export function stopsOfLenders(record) {
  const { open } = record, top = (id) => open.reduce((best, one) => (one[id] !== null && (best === null || one[id] > best[id]) ? one : best), null), found = [];
  const add = (one, label) => { if (one && !found.some((other) => other.n === one.n)) found.push({ n: one.n, label }); };
  add(top("fed"), "Most lent to the Fed");
  add(open.find((one) => one.fed !== null && one.fed < 100), "First below $100 billion at the Fed");
  add(top("ficc"), "Most through the clearing house");
  add(open.at(-1), "Newest");
  return found.sort((a, b) => a.n - b.n);
}

// ------------------------------------------------------------------ the shapes

// A curve through every published point that never rises above or falls below its two neighbours (Fritsch and Carlson).
function curve(points) {
  const many = points.length, wide = [], lean = [];
  for (let i = 0; i < many - 1; i += 1) { wide.push(points[i + 1][0] - points[i][0]); lean.push((points[i + 1][1] - points[i][1]) / wide[i]); }
  const turn = points.map((_, i) => (i === 0 ? lean[0] : i === many - 1 ? lean[many - 2] : lean[i - 1] * lean[i] <= 0 ? 0 : 3 * (wide[i - 1] + wide[i]) / ((2 * wide[i] + wide[i - 1]) / lean[i - 1] + (wide[i] + 2 * wide[i - 1]) / lean[i])));
  return points.slice(1).map(([x, y], i) => [points[i][0] + wide[i] / 3, points[i][1] + turn[i] * wide[i] / 3, x - wide[i] / 3, y - turn[i + 1] * wide[i] / 3, x, y]);
}
const put = (value) => +value.toFixed(3);
// One river as closed shapes around the middle of its lane, a shape for each unbroken run of figures. A figure without
// neighbours is drawn as wide as one step of the clock (lone, in days).
export function banks(open, sum, tall, lone = 1) {
  const runs = [];
  open.forEach((day, i) => { const value = sum(day); if (value === null) return; if (i && sum(open[i - 1]) !== null) runs.at(-1).push([day.n + .5, value]); else runs.push([[day.n + .5, value]]); });
  return runs.map((run) => {
    if (run.length === 1) { const [x, value] = run[0], half = value / tall * 50; return `M${put(x - lone / 2)} ${put(50 - half)}h${lone}V${put(50 + half)}h${-lone}Z`; }
    const over = run.map(([x, value]) => [x, 50 - value / tall * 50]), steps = curve(over);
    const back = steps.slice().reverse().map(([ax, ay, bx, by], i) => { const [x, y] = over[over.length - 2 - i]; return `C${put(bx)} ${put(100 - by)} ${put(ax)} ${put(100 - ay)} ${put(x)} ${put(100 - y)}`; });
    return `M${put(over[0][0])} ${put(over[0][1])}${steps.map((six) => `C${six.map(put).join(" ")}`).join("")}L${put(over.at(-1)[0])} ${put(100 - over.at(-1)[1])}${back.join("")}Z`;
  });
}

// The colour of a price: grey at the Fed's rate, blue below it, amber above it, full at twelve basis points.
const EVEN = [92, 99, 112], DEAR = [235, 197, 141], CHEAP = [171, 199, 255];
export function toneOf(points) {
  if (points === null) return "rgb(58 64 74)";
  const far = Math.min(1, Math.abs(points) / 12) ** .75, to = points > 0 ? DEAR : CHEAP;
  return `rgb(${EVEN.map((one, i) => Math.round(one + (to[i] - one) * far)).join(" ")})`;
}
let drawn = 0;
function painted(record, id, tall) {
  const name = `x-price-${id}-${drawn += 1}`, priced = record.open.filter((day) => day[id].sum !== null);
  const paint = svg("linearGradient", { id: name, gradientUnits: "userSpaceOnUse", x1: 0, x2: record.days, y1: 0, y2: 0 },
    priced.map((day) => svg("stop", { offset: put((day.n + .5) / record.days), "stop-color": toneOf(off(day[id], day.fed)) })));
  return [svg("defs", null, paint), ...banks(record.open, (day) => day[id].sum, tall).map((d) => svg("path", { class: "x-river", d, style: { fill: `url(#${name})`, stroke: `url(#${name})` } }))];
}

const money = (value) => (value === null ? "No figure" : value >= 100 ? `$${Math.round(value).toLocaleString("en-US")} bn` : value >= 1 ? `$${value.toFixed(1)} bn` : value > 0 ? `$${Math.round(value * 1000)} mn` : "None");
const change = (a, b) => (a === null || b === null ? null : Math.abs(b - a) < .05 ? "unchanged" : `${b > a ? "+" : "\u2212"}${money(Math.abs(b - a))}`);
const percent = (value) => (value === null ? "No figure" : `${value.toFixed(2)}%`);
const points = (value) => (value === null ? "" : `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${Math.abs(value)} bp`);

// Lanes share one scale: a lane is as tall as its river's widest day, and never less than a finger needs.
const LANE = 44;
function lanes(list, most) { const top = Math.max(...list.map(most)), scale = 164 / top; return new Map(list.map((one) => [one.id, Math.max(LANE, Math.ceil(most(one) * scale) + 14)])); }

// Who published the figures, in the board's own notices, with what a reader has to know about them.
const creditOf = (board, name, text) => { const one = (board.engines.money_market.legal_notices || []).find(({ source }) => source?.includes(name)); return { source: name === "OFR" ? "Office of Financial Research, Short-term Funding Monitor" : "Board of Governors of the Federal Reserve System", text: `${one?.attribution ? `${one.attribution} ` : ""}${text}`, href: /^https:\/\//.test(one?.terms_url || "") ? one.terms_url : null }; };

const RATES = "/research-ui/explore/overnight.json";
// The Fed's rate for days before the board's policy rows, from the record behind the front page's water.
async function earlier() {
  const made = await file(RATES).catch(() => null);
  return Array.isArray(made?.fed) ? made.fed.map(([n, rate]) => [isoOf(dayOf(made.from) + n), rate / 100]) : [];
}

export async function drawRiver(holder, board) {
  const record = venuesOf(board, await earlier()), funds = lendersOf(board);
  if (!record) return null;
  const by = new Map(record.open.map((day) => [day.n, day])), most = ({ id }) => Math.max(...record.open.map((day) => day[id].sum ?? 0)), tall = lanes(VENUES, most), scale = Math.max(...VENUES.map(most)) / 164;
  const daily = el("div"), monthly = el("div", { class: "x-later" });
  holder.replaceChildren(daily, monthly);
  holder.classList.add("is-drawn");
  const marked = stopsOfVenues(record);
  const face = drawStrips(daily, {
    from: record.from, days: record.days, open: record.open.map((day) => day.n), start: lastWhere(record.open, (day) => day.dvp.sum !== null && day.tri.sum !== null)?.n ?? null, stops: marked, words: (n) => wordsOfVenues(by.get(n)),
    rows: VENUES.map((one) => ({
      name: one.name, code: one.code, tall: tall.get(one.id), marks: painted(record, one.id, tall.get(one.id) * scale),
      said: (n) => { const day = by.get(n)[one.id], past = off(day, by.get(n).fed); return { text: money(day.sum), look: day.sum === null ? "none" : "even", more: day.rate === null ? "" : `${percent(day.rate)}, ${points(past)}` }; },
      moved: (a, b) => change(by.get(a)[one.id].sum, by.get(b)[one.id].sum),
    })),
    keys: [["x-price", "The price of the cash: blue below what the Fed pays banks, grey at it, amber above it"]],
    label: "Day of the three repo venues",
    more: [
      el("dl", { class: "x-three" }, VENUES.map((one) => el("div", null, el("dt", { text: one.name }), el("dd", { text: one.what })))),
      daysTable("Every day as a table", [...VENUES.flatMap((one) => [`${one.name}, dollars`, `${one.name}, rate`]), "The Fed pays banks"], record.open.map((day) => day.n), (n) => { const day = by.get(n); return [dayText(isoOf(dayOf(record.from) + n)), ...VENUES.flatMap(({ id }) => [money(day[id].sum), percent(day[id].rate)]), percent(day.fed)]; }),
      termsOf([creditOf(board, "OFR", "The rates are averages for overnight and open trades, weighted by volume. The dollars of the first two venues count trades of every length, and the tri-party figures include trades with the Federal Reserve. The three are not the whole repo market: trades that two firms settle between themselves are not in these figures."),
        creditOf(board, "PRATES", "Interest on reserve balances is the rate each day is measured against.")]),
    ],
  });
  if (!funds) { monthly.remove(); return face; }
  const at = new Map(funds.open.map((month) => [month.n, month])), widest = ({ id }) => Math.max(...funds.open.map((month) => month[id] ?? 0)), high = lanes(LENDERS, widest), unit = Math.max(...LENDERS.map(widest)) / 164;
  drawStrips(monthly, {
    title: "Where money funds lend their cash", level: "h3", lead: "Money funds keep the ready cash of firms and households and lend part of it out against securities. Each river is what they had out at a month\u2019s end.",
    from: funds.from, days: funds.days, open: funds.open.map((month) => month.n), stops: stopsOfLenders(funds), words: (n) => wordsOfLenders(at.get(n)), runs: "Play the months", since: "Compare from this month",
    rows: LENDERS.map((one) => ({
      name: one.name, code: one.code, tall: high.get(one.id), marks: banks(funds.open, (month) => month[one.id], high.get(one.id) * unit, 18).map((d) => ["x-river is-plain", d]),
      said: (n) => ({ text: money(at.get(n)[one.id]), look: at.get(n)[one.id] === null ? "none" : "even" }), moved: (a, b) => change(at.get(a)[one.id], at.get(b)[one.id]),
    })),
    label: "Month of money fund lending",
    more: [daysTable("Every month as a table", ["All they hold", "Out in repo", ...LENDERS.map((one) => one.name)], funds.open.map((month) => month.n), (n) => { const month = at.get(n); return [brief(isoOf(dayOf(funds.from) + n)), ...[month.assets, month.repo, month.fed, month.ficc, month.other].map(money)]; }),
      termsOf([creditOf(board, "OFR", "What US money market funds held at each month\u2019s end, from their filings with the Securities and Exchange Commission. Everyone else is the total less the Fed and FICC.")])],
  });
  return face;
}
