// What a night of money has cost since 2000, in six currencies on one clock and one scale. The bright line is the market's
// own overnight rate and begins where its publisher's record does; the pale lines are what the central bank set. Rates of
// different currencies stand side by side and are never ranked: each row is read against its own past.
import { el } from "./dom.js";
import { heights } from "./funding-days.js";
import { again, ask, credits, percent, silent, why } from "./rates.js";
import { brief, daily, dayOf, daysTable, drawStrips, isoOf, lastBy, lastPlace, termsOf, trail } from "./strips.js";

const YEAR = 365, FROM = "2000-01-01";
const ROWS = [
  { name: "United States", money: "dollars", rate: "federal funds", market: "US.NYFED.EFFR_MEDIAN", set: [] },
  { name: "Euro area", money: "euros", rate: "\u20acSTR, with the ECB\u2019s main lending and deposit rates", market: "EA.ECB.ESTR", set: ["EA.ECB.MRO", "EA.ECB.DFR"] },
  { name: "United Kingdom", money: "pounds", rate: "SONIA, with Bank Rate", market: "GB.BOE.SONIA", set: ["GB.BOE.BANK_RATE"] },
  { name: "Japan", money: "yen", rate: "TONA, with the rate the central bank lends at", market: "JP.BOJ.TONA", set: ["JP.BOJ.BASIC_LOAN"] },
  { name: "Singapore", money: "Singapore dollars", rate: "SORA", market: "SG.MAS.SORA", set: [] },
  { name: "Australia", money: "Australian dollars", rate: "AONIA, with the cash rate target", market: "AU.RBA.AONIA", set: ["AU.RBA.CASH_TARGET"] },
];

// A rate a bank has set stands until it sets another.
export const carried = (line) => { let set = null; return line.map((value) => (set = value ?? set)); };
// The same rate as a stair: one corner for each change, not one for each day.
export function stair(line, y) {
  const first = line.findIndex((value) => value !== null);
  if (first < 0) return "";
  let path = `M${first} ${y(line[first])}`;
  for (let n = first + 1; n < line.length; n += 1) if (line[n] !== line[n - 1]) path += `H${n}V${y(line[n])}`;
  return `${path}H${line.length}`;
}
// What a row says on a day: the market's rate, or before that record begins the first rate its central bank set.
export function reading({ night, set }, n) {
  const own = lastBy(night, n), bank = set[0]?.[n] ?? null;
  return own ? { value: own.value, day: own.day, bank } : bank === null ? null : { value: bank, day: n, bank, alone: true };
}
// In how many currencies the rate stood higher, and in how many lower, than a year before.
export function year(lines, n) {
  const moved = lines.flatMap((line) => { const now = reading(line, n), then = n >= YEAR ? reading(line, n - YEAR) : null; return now && then && Boolean(now.alone) === Boolean(then.alone) ? [now.value - then.value] : []; });
  return { up: moved.filter((move) => move > .05).length, down: moved.filter((move) => move < -.05).length, of: moved.length };
}
const NUMBER = ["none", "one", "two", "three", "four", "five", "six"];
export function told({ up, down, of }) {
  if (!of) return "";
  const rest = of - up - down, all = of === 1 ? "the one on file" : `all ${NUMBER[of]} on file`;
  if (of === Math.max(up, down, rest)) return `Over the year before, the rate had ${up ? "risen" : down ? "fallen" : "hardly moved"} in ${all}.`;
  const part = (n, words) => (n ? [`${words} ${NUMBER[n]}`] : []), parts = [...part(up, "risen in"), ...part(down, "fallen in"), ...part(rest, "hardly moved in")];
  return `Over the year before, the rate had ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} of the ${NUMBER[of]} on file.`;
}
const minus = (value) => percent(value).replace("-", "\u2212");
const change = (value) => (Math.abs(value) < .005 ? "no change" : `${value > 0 ? "+" : "\u2212"}${Math.abs(value).toFixed(2)} points`);

export async function drawNights(holder) {
  const read = el("p", { class: "x-read", "aria-live": "polite" }), strips = el("div", { class: "x-under-bar" });
  holder.replaceChildren(el("div", { class: "x-head" }, el("h2", { text: "Overnight money since 2000" }), read), strips);
  holder.classList.add("is-drawn");

  async function load() {
    silent(holder, false);
    read.textContent = "Asking six central banks\u2019 records for a quarter of a century. This takes a few seconds.";
    let answers;
    try { answers = await Promise.all(ROWS.map((row) => Promise.all([row.market, ...row.set].map((id) => ask(`rates/series/${id}?days=12000`))))); }
    catch (error) { silent(holder, true); read.replaceChildren(why(error), " ", again(load)); return; }
    const end = answers.flat().map((answer) => answer.observations.at(-1)[0]).sort().at(-1), days = dayOf(end) - dayOf(FROM) + 1, at = (n) => isoOf(dayOf(FROM) + n);
    const lines = answers.map(([night, ...set]) => ({ night: daily(night.observations, FROM, days), set: set.map((one) => carried(daily(one.observations, FROM, days))) }));
    const y = heights([0], ...lines.flatMap(({ night, set }) => [night, ...set])), open = Array.from({ length: days }, (_, n) => n).filter((n) => lines.some(({ night, set }) => night[n] !== null || (set.length && n % 7 === 0 && set[0][n] !== null)));
    const best = (line, better) => line.reduce((most, value, n) => (value !== null && (most === null || better(value, line[most])) ? n : most), null), dollars = lines[0].night, euro = lines[1].set[1], yen = lines[3].night;
    const climb = dollars.map((value, n) => (value === null || n < YEAR ? null : ((then) => (then ? value - then.value : null))(lastBy(dollars, n - YEAR))));
    const stops = [[best(dollars, (a, b) => a > b), "highest, dollars"], [euro.findIndex((value) => value !== null && value < 0), "the ECB\u2019s deposit rate goes below nought"], [best(climb, (a, b) => a > b), "end of the steepest year, dollars"], [lastPlace(yen, (value) => value !== null && value < 0), "last night below nought, yen"]]
      .filter(([n]) => n !== null && n >= 0).map(([n, label]) => ({ n, label })).sort((a, b) => a.n - b.n);
    read.textContent = "Six currencies on one clock and one scale. The blue line is what a night cost in the market. The other is what the central bank set, and before the market\u2019s own record begins it stands alone.";
    drawStrips(strips, {
      from: FROM, days, open, label: "Day of the overnight record", stops,
      words: (n) => {
        const some = lines.slice(0, 4).flatMap((line, i) => { const now = reading(line, n); return now ? [`${ROWS[i].money} ${minus(now.value)}${now.alone ? " (set by the bank)" : ""}`] : []; });
        return { title: some.length ? `${some[0][0].toUpperCase()}${some.join(", ").slice(1)}.` : "No rate is on file for this day.", text: told(year(lines, n)) };
      },
      keys: [["x-main", "the overnight rate of the market"], ["x-set", "what the central bank set"], ["x-nought", "nought"]],
      rows: ROWS.map((row, i) => ({
        name: row.name, code: row.rate, tall: 104,
        marks: [["x-nought", `M0 ${y(0)}H${days}`], ...lines[i].set.map((line) => ["x-set", stair(line, y)]), ["x-main", trail(lines[i].night, y, 12)]],
        said: (n) => { const now = reading(lines[i], n); return now ? { text: minus(now.value), look: now.value < 0 ? "tight" : "even", more: now.alone ? "set by the bank" : now.day === n ? (now.bank === null ? "" : `set ${minus(now.bank)}`) : `on ${brief(at(now.day), false)}` } : { text: "No figure", look: "none" }; },
        moved: (a, b) => { const [one, two] = [reading(lines[i], a), reading(lines[i], b)]; return one && two && Boolean(one.alone) === Boolean(two.alone) ? change(two.value - one.value) : null; },
      })),
      foot: "Each rate is its publisher\u2019s own. All six are for loans without security; the American one is the middle of its loans, the others are averages, so a row is compared with its own past and not with the row beside it. A market\u2019s line is absent where its publisher\u2019s record is not on file.",
      more: [daysTable("Every month as a table", ROWS.map((row) => row.name), open.filter((n, i) => i && at(n).slice(0, 7) !== at(open[i - 1]).slice(0, 7)), (n) => [brief(at(n)), ...lines.map((line) => { const now = reading(line, n); return now ? `${minus(now.value)}${now.alone ? ", set" : ""}` : "No figure"; })]), termsOf(credits(...answers.flat()))],
    });
  }
  await load();
}
