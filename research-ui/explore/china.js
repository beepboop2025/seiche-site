// China on open records. First what the yuan is worth: how many of them one dollar, one euro and a hundred rupees buy, on
// one clock over the ten years this address gives. Then what money costs there, month by month, with dollars and the exchange rate on
// the same days. Rates in two currencies stand one above the other and are never subtracted, and what happened on the
// same days is never called a cause.
import { el, longDate } from "./dom.js";
import { heights, steps } from "./funding-days.js";
import { amount } from "./fx.js";
import { again, ask, credits, percent, signedPoints, silent, why } from "./rates.js";
import { brief, daily, dayOf, daysTable, drawStrips, isoOf, lastBy, termsOf, trail } from "./strips.js";

const YEAR = 365, SEVEN = 7;
const PAIRS = [{ code: "USD", name: "Yuan for one dollar", of: "the dollar", by: 1 }, { code: "EUR", name: "Yuan for one euro", of: "the euro", by: 1 }, { code: "INR", name: "Yuan for 100 rupees", of: "the rupee", by: 100 }];
const pair = (code) => ask(`market-workbench?provider=ecb&base=${code}&quote=CNY&days=3650&record=pair`);
const read = (answer, by = 1) => answer.forex.history.map((one) => [one.date, one.value * by]);
const share = (value) => `${Math.abs(value).toFixed(1)}%`, still = (value) => share(value) === "0.0%";
const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]);

// How much more a yuan bought later than before, in percent. Fewer yuan for the same dollar is a stronger yuan.
export const gained = (then, now) => (then === null || now === null ? null : (then / now - 1) * 100);
export const overYear = (lines, n) => lines.map((line) => gained(lastBy(line, n - YEAR)?.value ?? null, line[n]));
export function told(moves) {
  const known = moves.flatMap((move, i) => (move === null ? [] : [{ move, of: PAIRS[i].of }])), same = known.filter((one) => still(one.move)).map((one) => one.of);
  const side = (word, keep) => { const list = known.filter((one) => !still(one.move) && keep(one.move)); return list.length ? [`${word} ${and(list.map((one) => `${share(one.move)} against ${one.of}`))}`] : []; };
  const parts = [...side("gained", (move) => move > 0), ...side("lost", (move) => move < 0), ...(same.length ? [`stood where it was against ${and(same)}`] : [])];
  return parts.length ? `Over the year before, the yuan ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}` : parts[0]}.` : "";
}
// A figure for a month stands on every day of that month and on no other.
export function monthly(pairs, from, days) {
  const line = Array(days).fill(null), first = dayOf(from);
  for (const [iso, value] of pairs) {
    const [year, month] = iso.split("-").map(Number), start = dayOf(`${iso.slice(0, 8)}01`) - first, end = Date.UTC(year, month, 0) / 864e5 - first;
    for (let n = Math.max(0, start); n <= end && n < days; n += 1) line[n] = value;
  }
  return line;
}
// A rate that never moved on file runs through the middle of its row, not along its foot, where nought would be.
const level = (line) => { const some = line.filter((value) => value !== null); return some.every((value) => value === some[0]) ? () => 50 : heights(line); };
const monthOf = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const lowest = (line, open) => open.reduce((best, n) => (line[n] !== null && (line[best] === null || line[n] < line[best]) ? n : best), open[0]);
const highest = (line, open) => open.reduce((best, n) => (line[n] !== null && (line[best] === null || line[n] > line[best]) ? n : best), open[0]);
const span = (line, say) => { const some = line.filter((value) => value !== null), [low, high] = [say(Math.min(...some)), say(Math.max(...some))]; return low === high ? `${low} throughout` : `${low} to ${high}`; };
// The named days in their order, each day once, and none that the record does not hold.
export const once = (stops) => stops.filter((one, i) => one.n !== undefined && stops.findIndex((other) => other.n === one.n) === i).sort((a, b) => a.n - b.n);

export async function drawYuan(holder) {
  const said = el("p", { class: "x-read", "aria-live": "polite", text: "Asking the record for the yuan. This takes a few seconds." });
  holder.replaceChildren(el("div", { class: "x-head" }, el("h2", { text: "What the yuan is worth" }), said));
  holder.classList.add("is-drawn");
  silent(holder, false);
  let answers;
  try { answers = await Promise.all(PAIRS.map((one) => pair(one.code))); }
  catch (error) { silent(holder, true); said.replaceChildren(why(error), " ", again(() => drawYuan(holder))); return; }
  const had = answers.map((answer, i) => read(answer, PAIRS[i].by)), from = had[0][0][0], days = dayOf(had[0].at(-1)[0]) - dayOf(from) + 1, at = (n) => isoOf(dayOf(from) + n);
  const lines = had.map((pairs) => daily(pairs, from, days)), [dollar, euro, rupee] = lines, open = dollar.flatMap((value, n) => (value === null ? [] : [n]));
  const figure = (line, n) => (line[n] === null ? "no figure" : amount(line[n]));
  drawStrips(holder, {
    title: "What the yuan is worth", from, days, open, label: "Day of the yuan\u2019s record", runs: "Play the years",
    lead: `Every published day of the last ten years, from ${longDate(from)}. A line that falls is a stronger yuan: fewer of them for the same dollar, euro or rupees.`,
    stops: once([{ n: lowest(dollar, open), label: "fewest yuan for a dollar" }, { n: open.find((n) => dollar[n] >= SEVEN), label: "a dollar costs seven yuan, first in these years" }, { n: highest(dollar, open), label: "most yuan for a dollar" }, { n: highest(euro, open), label: "most yuan for a euro" }, { n: lowest(rupee, open), label: "fewest yuan for the rupee" }]),
    words: (n) => {
      const year = told(overYear(lines, n)), day = `One US dollar bought ${figure(dollar, n)} yuan`, rest = `one euro ${figure(euro, n)} and 100 Indian rupees ${figure(rupee, n)}.`;
      return year ? { title: year, text: `${day} that day, ${rest}` } : { title: `${day}.`, text: `That day ${rest} The year before it is not drawn here.` };
    },
    rows: PAIRS.map((one, i) => { const line = lines[i], y = i ? heights(line) : heights(line, [SEVEN]); return {
      name: one.name, code: span(line, amount), tall: i ? 104 : 150, marks: [...(i ? [] : [["x-nought", `M0 ${y(SEVEN)}h${days}`]]), ["x-main", trail(line, y)]],
      said: (n) => ({ text: line[n] === null ? "No figure" : amount(line[n]), look: line[n] === null ? "none" : "even" }),
      moved: (a, b) => { const move = gained(line[a], line[b]); return move === null ? null : `yuan ${still(move) ? "" : move > 0 ? "+" : "\u2212"}${share(move)}`; },
    }; }),
    keys: [["x-main", "Yuan paid for the other currency"], ["x-nought", "Seven yuan for a dollar"]],
    foot: "Each row has a scale of its own. These are the European Central Bank\u2019s reference rates for each day, the dollar and the rupee by way of the euro. Nobody can trade at them. Fewest, most and first are meant within the days drawn.",
    more: [daysTable("Every day as a table", PAIRS.map((one) => one.name), open, (n) => [brief(at(n)), ...lines.map((line) => figure(line, n))]), termsOf([{ text: answers[0].forex.methodology[0] }])],
  });
}

const RATES = ["CN.OECD.INTERBANK_3M_MONTHLY", "CN.BIS.POLICY_REFERENCE", "US.NYFED.SOFR_AVERAGE_90D"];
export async function drawCost(holder) {
  const said = el("p", { class: "x-read", "aria-live": "polite", text: "Asking the record for China\u2019s rates. This takes a few seconds." });
  holder.replaceChildren(el("div", { class: "x-head" }, el("h2", { text: "What money costs in China" }), said));
  holder.classList.add("is-drawn");
  silent(holder, false);
  let three, prime, dollars, fx;
  try { [three, prime, dollars, fx] = await Promise.all([...RATES.map((id) => ask(`rates/series/${id}?days=4000`)), pair("USD")]); }
  catch (error) { silent(holder, true); said.replaceChildren(why(error), " ", again(() => drawCost(holder))); return; }
  // The clock begins where China's own rates begin on this site.
  const months = three.observations, yuan = read(fx), from = [prime.observations[0][0], `${months[0][0].slice(0, 8)}01`].sort()[0], end = [prime.observations, dollars.observations, yuan].map((list) => list.at(-1)[0]).sort().at(-1), days = dayOf(end) - dayOf(from) + 1, at = (n) => isoOf(dayOf(from) + n);
  const month = monthly(months, from, days), loan = daily(prime.observations, from, days), nights = daily(dollars.observations, from, days), rate = daily(yuan, from, days);
  const open = Array.from({ length: days }, (_, n) => n).filter((n) => nights[n] !== null || rate[n] !== null), last = months.at(-1);
  const cell = (line, say) => (n) => { const found = lastBy(line, n); return found ? { text: say(found.value), look: "even", more: found.day === n ? "" : `on ${brief(at(found.day), false)}` } : { text: "No figure", look: "none" }; };
  const change = (line, say) => (a, b) => { const [one, two] = [lastBy(line, a), lastBy(line, b)]; return one && two ? say(one.value, two.value) : null; }, points = (one, two) => signedPoints((two - one) * 100);
  const own = (n) => (month[n] === null ? null : monthOf(at(n))), dear = highest(month, open), cheap = lowest(month, open);
  drawStrips(holder, {
    title: "What money costs in China", from, days, open, label: "Day of the record of China\u2019s rates",
    lead: `Every published day since ${longDate(from)}, when China\u2019s own rates begin on this site. Rates in two currencies stand one above the other and are not subtracted.`,
    stops: once([{ n: dear, label: "in the dearest month on file" }, { n: cheap, label: "in the cheapest" }]),
    words: (n) => {
      const parts = [cell(loan, percent)(n), cell(nights, percent)(n), cell(rate, amount)(n)].map((one) => (one.look === "none" ? null : one.text));
      return { title: own(n) ? `Three months of money cost ${percent(month[n])} between banks in China in ${own(n)}.` : n < month.findIndex((value) => value !== null) ? "This day is older than the first monthly figure on file." : `Three months of money cost ${percent(last[1])} between banks in China in ${monthOf(last[0])}, the newest month on file.`,
        text: [parts[0] && `The one-year loan prime rate stood at ${parts[0]}.`, parts[1] && `Overnight dollars had cost ${parts[1]} on average over 90 days.`, parts[2] && `One US dollar bought ${parts[2]} yuan.`].filter(Boolean).join(" ") };
    },
    rows: [
      { name: "Three months, in China", code: `between banks, one figure a month, ${span(month, percent)}`, tall: 120, marks: [["x-main", steps(month, heights(month))]], said: (n) => (month[n] === null ? { text: "No figure", look: "none", more: "for this month" } : { text: percent(month[n]), look: "even", more: "for the month" }), moved: (a, b) => (month[a] === null || month[b] === null ? null : points(month[a], month[b])) },
      { name: "One-year loan prime rate", code: `the BIS lists it as China\u2019s policy rate, ${span(loan, percent)}`, tall: 64, marks: [["x-set", trail(loan, level(loan))]], said: cell(loan, percent), moved: change(loan, points) },
      { name: "Overnight dollars", code: `SOFR, average of 90 days, ${span(nights, percent)}`, tall: 96, marks: [["x-line", trail(nights, heights(nights))]], said: cell(nights, percent), moved: change(nights, points) },
      { name: "Yuan for one dollar", code: `ECB reference rate, ${span(rate, amount)}`, tall: 96, marks: [["x-line", trail(rate, heights(rate))]], said: cell(rate, amount), moved: change(rate, (one, two) => { const move = gained(one, two); return `yuan ${still(move) ? "" : move > 0 ? "+" : "\u2212"}${share(move)}`; }) },
    ],
    keys: [["x-main", "Money between banks in China"], ["x-set", "The rate China\u2019s banks quote to their best customers"], ["x-line", "Dollars, and the exchange rate"]],
    foot: "Each row has a scale of its own. A month\u2019s figure is drawn across that month. A day without a figure of its own shows the last one before it, with its date, for at most ten days.",
    more: [daysTable("Every day as a table", ["Three months, China", "Loan prime rate", "Overnight dollars, 90 days", "Yuan for one dollar"], open, (n) => [brief(at(n)), ...[[month, percent], [loan, percent], [nights, percent], [rate, amount]].map(([line, say]) => (line[n] === null ? "No figure" : say(line[n])))]), termsOf([...credits(three, prime, dollars), { text: fx.forex.methodology[0] }])],
  });
}
