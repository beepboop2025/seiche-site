// What a report named beforehand, and what came. The report of 12 August 2026 named a day, drew a worst case for the cash
// banks keep at the Federal Reserve and wrote down three things that would weaken it. The nights and weeks after it stand
// here on one clock, and each of the three is answered from the record. The report itself is never changed.
import { data, el, longDate } from "./dom.js";
import { bars, heights, spans, steps } from "./funding-days.js";
import { again, ask, credits, kept, signedPoints, silent } from "./rates.js";
import { brief, daily, dayOf, daysTable, drawStrips, isoOf, lastWhere, termsOf } from "./strips.js";

// As printed in the report: when it came out, the day it named, the payments due that day in billions of dollars, and its
// worst case for the cash of the banks in billions. The first figure of that path is the record it started from.
export const REPORT = { out: "2026-08-12", day: "2026-08-18", due: 282, path: [["2026-08-05", 2993], ["2026-08-18", 2947], ["2026-08-31", 2898], ["2026-09-15", 2886], ["2026-09-16", 2855], ["2026-09-30", 2830]] };
export const FROM = "2026-07-01", DAYS = 92;
// What the three things mean in figures. A night is not calm once it costs this many hundredths of a percent more than the
// Federal Reserve pays banks, and the report itself called a hundred million dollars at the window trivial. A path is
// materially above another once it is a hundredth higher.
export const CALM = 5, TRIVIAL = 100, MATERIAL = .01;

// Dollars in millions, as a sum is spoken.
export const sum = (millions) => (millions >= 1000 ? `$${(millions / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })} billion` : `$${millions} million`);
const billions = (value) => `$${Math.round(value).toLocaleString("en-US")} billion`, place = (iso) => dayOf(iso) - dayOf(FROM), at = (n) => isoOf(dayOf(FROM) + n);
const points = (value) => `${Math.abs(value)} basis point${Math.abs(value) === 1 ? "" : "s"}`;
export const beside = (value) => (value === 0 ? "exactly what the Fed pays banks" : `${points(value)} ${value > 0 ? "more" : "less"} than the Fed pays banks`);

// The three records on one clock, a value for each day or null. A week's average stands on the seven days it was taken from.
export function clock(nights, lent, cash) {
  const first = dayOf(nights.from), line = () => Array(DAYS).fill(null), night = line(), low = line(), high = line(), week = line(), ends = line();
  nights.days.forEach((day, i) => {
    const n = first + day - dayOf(FROM), paid = lastWhere(nights.fed, ([since]) => since <= day)?.[1];
    if (n >= 0 && n < DAYS && paid !== undefined) [night[n], low[n], high[n]] = [nights.median, nights.p01, nights.p99].map((all) => all[i] - paid);
  });
  for (const [iso, value] of cash) for (let n = place(iso) - 6; n <= place(iso); n += 1) if (n >= 0 && n < DAYS) { week[n] = value / 1000; ends[n] = iso; }
  return { night, low, high, week, ends, window: daily(lent, FROM, DAYS), open: night.flatMap((value, n) => (value === null ? [] : [n])) };
}

// From the report to the day it named. Where the record holds no figure of these days, no answer is made up.
const between = (line) => line.slice(place(REPORT.out), place(REPORT.day) + 1).filter((value) => value !== null);
export const answerable = ({ night, window, week }) => between(window).length > 0 && night[place(REPORT.day)] !== null && week[place(REPORT.day)] !== null;

// The report's own three conditions, answered. Its words are quoted, the figures are the record's.
export function answers({ night, window, week, ends }) {
  const day = place(REPORT.day), dearest = Math.max(...between(night)), most = Math.max(...between(window)), worst = REPORT.path.find(([iso]) => iso === REPORT.day)[1], off = Math.round(week[day]) - worst;
  return [
    { came: dearest < CALM, asked: "Calm secured rates", found: `On the day itself a night of cash cost ${beside(night[day])}. The dearest night between the report and that day cost ${beside(dearest)}.` },
    { came: most <= TRIVIAL, asked: "immaterial SRF use", found: `${most ? `At most ${sum(most)} a night` : "Nothing"} was borrowed at the Fed\u2019s repo window from the report to that day.` },
    { came: off > worst * MATERIAL, asked: "a realised reserve path materially above the published worst-case band", found: `Banks\u2019 cash at the Fed averaged ${billions(week[day])} in the week to ${longDate(ends[day])}, ${off ? `${billions(Math.abs(off))} ${off > 0 ? "above" : "below"}` : "exactly"} the report\u2019s worst case for the day.` },
  ];
}
export const summed = (all) => { const came = all.filter((one) => one.came).length; return came === all.length ? "All three came." : came ? `${["", "One", "Two"][came]} of the three came, ${["", "two", "one"][came]} did not.` : "None of the three came."; };

export async function drawJudged(holder) {
  const said = el("p", { class: "x-read", "aria-live": "polite", text: "Reading the nights and weeks after the report." }), title = () => el("h2", { text: "The day a report named, and what came" });
  holder.replaceChildren(el("div", { class: "x-head" }, title(), said));
  holder.classList.add("is-drawn");
  silent(holder, false);
  let nights, window, reserves;
  try { [nights, window, reserves] = await Promise.all([data("overnight"), ask("rates/series/US.NYFED.SRF_TAKEUP?days=12000"), kept("WRESBAL")]); }
  catch { silent(holder, true); said.replaceChildren("The record could not be read just now. Nothing is drawn in its place.", " ", again(() => drawJudged(holder))); return; }
  const lines = clock(nights, window.observations, reserves.points);
  if (!answerable(lines)) { silent(holder, true); said.textContent = "The record holds no figures for the days this report named just now. Nothing is drawn in their place."; return; }
  const { night, low, high, week, ends, open } = lines, all = answers(lines), path = new Map(REPORT.path.map(([iso, value]) => [place(iso), value]));
  const strips = el("div"), told = open.filter((n) => lines.window[n] !== null), named = place(REPORT.day), y = heights(low, high, [0]), tall = heights(week, [...path.values()]), used = heights(lines.window, [0]);
  const worst = (n) => (path.has(n) && at(n) !== REPORT.path[0][0] ? path.get(n) : null), lent = (n) => (lines.window[n] === null ? "No figure" : lines.window[n] ? sum(lines.window[n]) : "Nothing");
  holder.replaceChildren(
    el("div", { class: "x-head" }, title(), el("p", { class: "x-read" }, `On ${longDate(REPORT.out)} a Seiche report named ${longDate(REPORT.day)} as the day on which $${REPORT.due} billion of payments for new Treasury debt would test the cash banks keep at the Federal Reserve. It also wrote down three things that would weaken it. ${summed(all)}`)),
    el("ol", { class: "x-judge" }, all.map((one) => el("li", { class: one.came ? "x-came" : "" }, el("b", { text: one.came ? "Came" : "Did not come" }), el("q", { text: one.asked }), el("p", { text: one.found })))), strips);
  drawStrips(strips, {
    from: FROM, days: DAYS, open, start: named, label: "Day before or after the report",
    stops: [{ n: place(REPORT.out), label: "the report comes out" }, { n: named, label: "the day it named" }, ...REPORT.path.slice(2).filter(([iso]) => open.includes(place(iso))).map(([iso], i, some) => ({ n: place(iso), label: i === some.length - 1 ? "the last day of its path" : "on its path" }))],
    words: (n) => {
      const when = at(n) === REPORT.day ? "On the day the report named, a night of cash" : at(n) === REPORT.out ? "On the day the report came out, a night of cash" : "A night of cash", limit = worst(n), off = limit === null ? 0 : Math.round(week[n]) - limit;
      return { title: `${when} cost ${beside(night[n])}.`, text: [lines.window[n] === null ? "" : `${lent(n)} was borrowed at the Fed\u2019s repo window.`, week[n] === null ? "" : `Banks\u2019 cash averaged ${billions(week[n])} in the week to ${brief(ends[n], false)}${limit === null ? "" : `, ${off ? `${billions(Math.abs(off))} ${off > 0 ? "above" : "below"}` : "exactly"} the report\u2019s worst case for this day`}.`].filter(Boolean).join(" ") };
    },
    rows: [
      { name: "A night of cash", code: "against what the Fed pays banks, with 98 of every 100 dollars", tall: 132, marks: [["x-spread", spans(low, high, y)], ["x-nought", `M0 ${y(0)}h${DAYS}`], ["x-main", steps(night, y)]], said: (n) => ({ text: night[n] ? signedPoints(night[n]) : "The Fed\u2019s rate", more: `${signedPoints(low[n])} to ${signedPoints(high[n])}` }), moved: (a, b) => signedPoints(night[b] - night[a]) },
      { name: "The Fed\u2019s repo window", code: `borrowed on ${told.filter((n) => lines.window[n]).length} of ${told.length} days`, tall: 60, marks: [["x-lent", bars(lines.window, used)]], said: (n) => ({ text: lent(n), look: lines.window[n] === null ? "none" : "even" }) },
      { name: "Banks\u2019 cash at the Fed", code: "week averages beside the report\u2019s worst case", tall: 168, marks: [["x-set", `M${[...path].map(([n, value]) => `${n + .5} ${tall(value)}`).join("L")}`], ["x-dots", [...path].map(([n, value]) => `M${n + .5} ${tall(value)}h.001`).join("")], ["x-main", steps(week, tall)]], said: (n) => ({ text: week[n] === null ? "No figure" : `$${Math.round(week[n]).toLocaleString("en-US")}bn`, look: week[n] === null ? "none" : "even", more: worst(n) === null ? "" : `worst case ${worst(n).toLocaleString("en-US")}` }), moved: (a, b) => (week[a] === null || week[b] === null ? null : `${week[b] < week[a] ? "\u2212" : "+"}$${Math.round(Math.abs(week[b] - week[a])).toLocaleString("en-US")}bn`) },
    ],
    keys: [["x-main", "What was counted"], ["x-set", "The report\u2019s worst case, for the days it named"], ["x-spread", "98 of every 100 dollars lent that night"], ["x-nought", "What the Fed pays banks"]],
    foot: `The worst case was a scenario for single days. The record gives the average of each week to Wednesday, so the two are near each other and not the same measure. Calm means that no night cost ${CALM} basis points or more above what the Fed pays banks, and use of the window counts as immaterial up to $${TRIVIAL} million a night, the sum the report itself called trivial. A path counts as materially above once it is a hundredth higher.`,
    more: [daysTable("Every day as a table", ["Night of cash, basis points from the Fed\u2019s rate", "98 of every 100 dollars", "Borrowed at the repo window", "Banks\u2019 cash, week average", "The report\u2019s worst case"], open, (n) => [brief(at(n)), night[n] ? signedPoints(night[n]) : "0 bp", `${signedPoints(low[n])} to ${signedPoints(high[n])}`, lent(n), week[n] === null ? "No figure" : billions(week[n]), worst(n) === null ? "" : billions(worst(n))]),
      termsOf([...nights.sources, ...credits(window), { text: reserves.provenance.attribution, href: reserves.provenance.terms_url }])],
  });
}
