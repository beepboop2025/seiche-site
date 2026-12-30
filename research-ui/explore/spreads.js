// How steep each government curve is, on one clock: what lending for ten years pays over lending for two. A slope is two
// yields of one publisher on one day, the shorter taken from the longer; a day without both has no figure. Curves of
// different currencies are never ranked. Below nought the curve is upside down, and the days it is are filled in.
import { choices, el, longDate } from "./dom.js";
import { heights } from "./funding-days.js";
import { again, ask, credits, kept, points, signedPoints, silent, why } from "./rates.js";
import { brief, daily, dayOf, daysTable, drawStrips, isoOf, lastBy, termsOf, trail } from "./strips.js";

const TEN = "10 years minus 2 years", FULL = [120, 84, 84, 84, 84, 84], THREE = [210, 180, 150];
const plain = (value) => signedPoints(value).replace(/^\+| bp$/g, "");
const slope = (id) => ask(`rates/spreads/${id}?days=800`);
// The Federal Reserve's daily yields for each maturity. Their difference is worked out here, on days that have both.
const fed = (long, short) => Promise.all([kept(long), kept(short)]).then(([a, b]) => {
  const under = new Map(b.points);
  return { history: a.points.filter(([day]) => under.has(day)).map(([day, value]) => [day, (value - under.get(day)) * 100]), provenance: [a.provenance, b.provenance] };
});
// Every choice is as high as the others, so nothing below it moves. A long record has a clock of its own, so that no shorter row reads as a gap.
const SETS = {
  us: { name: "United States, the long record", lead: "US", about: "the United States", tall: THREE, rows: [[() => fed("DGS10", "DGS2"), "10 years minus 2 years", "Treasuries"], [() => fed("DGS10", "DGS3M"), "10 years minus 3 months", "Treasuries"], [() => fed("DGS30", "DGS10"), "30 years minus 10 years", "Treasuries"]] },
  all: { name: "Five markets", lead: "US", about: "the United States", tall: FULL, rows: [[() => slope("US_TREASURY_PAR_2S10S"), "United States", TEN], [() => slope("EA_AAA_2S10S"), "Euro area, AAA", TEN], [() => slope("GB_BOE_ZERO_5S20S"), "United Kingdom", "20 years minus 5 years"], [() => slope("JP_MOF_CMT_2S10S"), "Japan", TEN],
    [() => slope("CA_GOC_BENCHMARK_2S10S"), "Canada", TEN], [() => slope("EA_ALL_MINUS_AAA_10Y"), "Euro area, all over AAA", "at 10 years"]] },
  euro: { name: "Euro area", lead: "euro area AAA", about: "AAA governments", tall: FULL, rows: [[() => slope("EA_AAA_2S10S"), "AAA governments", TEN], [() => slope("EA_AAA_3M10Y"), "AAA governments", "10 years minus 3 months"], [() => slope("EA_AAA_5S30S"), "AAA governments", "30 years minus 5 years"], [() => slope("EA_ALL_2S10S"), "All governments", TEN],
    [() => slope("EA_ALL_MINUS_AAA_2Y"), "All over AAA", "at 2 years"], [() => slope("EA_ALL_MINUS_AAA_10Y"), "All over AAA", "at 10 years"]] },
  long: { name: "Japan and the United Kingdom", lead: "Japanese", about: "Japan", tall: THREE, rows: [[() => slope("JP_MOF_CMT_2S10S"), "Japan", TEN], [() => slope("JP_MOF_CMT_10S30S"), "Japan, the long end", "30 years minus 10 years"], [() => slope("GB_BOE_ZERO_5S20S"), "United Kingdom", "20 years minus 5 years"]] },
};

// The room between that line and nought, for every run of days below it.
export function below(line, y, most = 5) {
  const runs = [];
  let before = null;
  line.forEach((value, n) => {
    if (value === null) return;
    if (value < 0) { if (before !== null && line[before] < 0 && n - before <= most) runs.at(-1).push(n); else runs.push([n]); }
    before = n;
  });
  return runs.map((run) => `M${run[0] + .5} ${y(0)}${run.map((n) => `L${n + .5} ${y(line[n])}`).join("")}L${run.at(-1) + .5} ${y(0)}Z`).join("");
}
// The published day on which a run on this side of nought began.
export function since(line, n) {
  let from = n;
  for (let day = n; day >= 0; day -= 1) { if (line[day] === null) continue; if (line[day] < 0 !== line[n] < 0) break; from = day; }
  return from;
}

export async function drawSpreads(holder) {
  let key = "us", turn = 0;
  const read = el("p", { class: "x-read", "aria-live": "polite" }), strips = el("div", { class: "x-under-bar" });
  holder.replaceChildren(el("div", { class: "x-head" }, el("h2", { text: "What lending for longer pays" }), read),
    el("div", { class: "x-bar" }, choices("Which records", Object.entries(SETS).map(([id, set]) => [id, set.name]), key, (id) => { key = id; load(); })), strips);
  holder.classList.add("is-drawn");

  async function load() {
    const mine = ++turn, set = SETS[key];
    silent(holder, false);
    read.textContent = "Asking the record for each curve. This takes a few seconds.";
    let answers;
    try { answers = await Promise.all(set.rows.map(([get]) => get())); }
    catch (error) { if (mine === turn) { silent(holder, true); read.replaceChildren(why(error), " ", again(load)); } return; }
    if (mine !== turn) return;
    // The clock begins on the first day that every row reaches, and ends with the newest row.
    const had = answers.map((answer) => answer.history.filter(([, value]) => Number.isFinite(value))), from = had.map((list) => list[0][0]).sort().at(-1), end = had.map((list) => list.at(-1)[0]).sort().at(-1);
    const days = dayOf(end) - dayOf(from) + 1, at = (n) => isoOf(dayOf(from) + n), lines = had.map((list) => daily(list, from, days)), first = lines[0];
    const open = Array.from({ length: days }, (_, n) => n).filter((n) => lines.some((line) => line[n] !== null)), real = open.filter((n) => first[n] !== null);
    const least = real.reduce((best, n) => (first[n] < first[best] ? n : best), real[0]), most = real.reduce((best, n) => (first[n] > first[best] ? n : best), real[0]);
    const span = (line) => { const some = line.filter((value) => value !== null); return `${plain(Math.min(...some))} to ${plain(Math.max(...some))} bp`; };
    const said = (line, n) => { const last = lastBy(line, n); return last ? { text: signedPoints(last.value), look: last.value < 0 ? "tight" : "even", more: last.day === n ? "" : `on ${brief(at(last.day), false)}` } : { text: "No figure", look: "none" }; };
    const marks = (line) => { const y = heights(line, [0]); return [["x-nought", `M0 ${y(0)}H${days}`], ["x-below", below(line, y)], ["x-main", trail(line, y)]]; };
    read.textContent = `Every published day since ${longDate(from)}. A line that falls is a curve that flattens: money lent for long pays less and less over money lent for a short time.`;
    drawStrips(strips, {
      from, days, open, label: "Day of the yield record",
      stops: [{ n: most, label: `steepest, ${set.about}` }, { n: least, label: `${first[least] < 0 ? "most upside down" : "flattest"}, ${set.about}` }].sort((a, b) => a.n - b.n),
      words: (n) => {
        const last = lastBy(first, n);
        if (!last) return { title: `The ${set.lead} record has no figure for this day.`, text: "" };
        const began = since(first, last.day), day = last.day === n ? "" : ` on ${brief(at(last.day))}`, side = last.value < 0 ? "below" : "above", have = last.day === real.at(-1) ? "have" : "had";
        return { title: `Ten-year ${set.lead} yields stood ${points(last.value)} ${side} two-year ones${day}.`,
          text: `They ${have} stood ${side} them since ${began === real[0] ? `this clock begins, on ${brief(at(began))}` : brief(at(began))}.` };
      },
      keys: lines.some((line) => line.some((value) => value !== null && value < 0)) ? [["x-main", "the slope"], ["x-below", "upside down: the longer loan paid less"]] : [],
      rows: set.rows.map(([, name, code], i) => ({ name, code: `${code}, ${span(lines[i])}`, tall: set.tall[i], marks: marks(lines[i]), said: (n) => said(lines[i], n), moved: (a, b) => { const [one, two] = [lastBy(lines[i], a), lastBy(lines[i], b)]; return one && two ? signedPoints(two.value - one.value) : null; } })),
      foot: "In basis points; one hundred make a percentage point. Each row has a scale of its own, drawn from nought. The maturities are the ones each publisher prints, so the rows are not ranked against each other.",
      more: [daysTable("Every day as a table", set.rows.map(([, name, code]) => `${name}, ${code}`), open, (n) => [brief(at(n)), ...lines.map((line) => (line[n] === null ? "No figure" : signedPoints(line[n])))]), termsOf(credits(...answers))],
    });
  }
  await load();
}
