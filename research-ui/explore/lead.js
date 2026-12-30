// Does central bank money lead the economy? The growth of what three central banks hold stands above the growth of what US
// industry makes, on one clock. A press on one of the distances moves the money forward by so many months, and the words
// say how far the two agree there and how sure the record is of it. The second drawing shows what each of the three holds
// and the peaks of their growth. The page carries the record itself, printed by backend/seiche/referee.py, and the rules
// are the desk's own (src/leadRules.ts).
import { aloud, choices, el, onWidth, still, svg } from "./dom.js";
import { signed } from "./figures.js";
import { heights } from "./funding-days.js";
import { closest, height, middle, monthWords, read, sides, sure, told, trillion } from "./lead-rules.js";
import { dayOf, daysTable, drawStrips, isoOf, lastWhere, trail } from "./strips.js";

const MONTH = 40, LEFT = 40, TOP = 26, TALL = 150, FOOT = 44;
const carried = () => { const kept = document.querySelector("script[data-x-record]"); return kept ? JSON.parse(kept.textContent) : null; };
const percent = (value) => `${signed(value, 1)}%`;
const spread = (values, say) => { const some = values.filter((value) => value !== null); return `${say(Math.min(...some))} to ${say(Math.max(...some))}`; };
const reached = (list, better) => list.reduce((best, one, i) => (one !== null && (best < 0 || better(one, list[best])) ? i : best), -1);

// Every distance at once: a dot for how far the two agree, a line for what the record allows, a band for the months the story names.
function drawLadder(face, made, by, wide) {
  const most = made.shifts.length - 1, reach = Math.ceil(Math.max(...made.shifts.flatMap((one) => [Math.abs(one.low), Math.abs(one.high)])) * 4) / 4;
  const step = (wide - LEFT - 8) / (most + 1), x = (n) => LEFT + (n + .5) * step, y = (value) => TOP + (1 - value / reach) / 2 * TALL, [from, to] = made.claimed, base = TOP + TALL;
  face.setAttribute("viewBox", `0 0 ${wide} ${base + FOOT}`);
  face.replaceChildren(
    svg("rect", { class: "x-story", x: x(from) - step / 2, y: TOP, width: (to - from + 1) * step, height: TALL }),
    svg("text", { x: (x(from) + x(to)) / 2, y: TOP - 9, "text-anchor": "middle", text: "the story\u2019s months" }),
    ...[reach / 2, 0, -reach / 2].map((value) => svg("g", null, svg("line", { class: value ? "x-faint" : "x-nought", x1: LEFT, x2: wide - 8, y1: y(value), y2: y(value) }), svg("text", { x: LEFT - 8, y: y(value) + 4, "text-anchor": "end", text: value ? signed(value, 1) : "0" }))),
    ...made.shifts.map((one, n) => svg("g", { class: `x-rung${sure(one) ? " is-sure" : ""}${n === by ? " is-here" : ""}` }, svg("line", { x1: x(n), x2: x(n), y1: y(one.high), y2: y(one.low) }), svg("circle", { cx: x(n), cy: y(one.agree), r: n === by ? 6 : 3.6 }))),
    ...made.shifts.filter((one) => one.months % 6 === 0).map((one) => svg("text", { x: x(one.months), y: base + 18, "text-anchor": "middle", text: String(one.months) })),
    svg("text", { x: wide - 8, y: base + 37, "text-anchor": "end", text: "months the money is moved forward" }));
  return (px) => Math.max(0, Math.min(most, Math.floor((px - LEFT) / step)));
}

// The months from the first with a year to compare with, each on its last day, on a clock of days.
function clock(made) {
  const start = made.months.findIndex((one) => one.grew !== null), list = made.months.slice(start), from = list[0].day, first = dayOf(from), days = dayOf(list.at(-1).day) - first + 1;
  const open = list.map((one) => dayOf(one.day) - first), place = new Map(open.map((n, i) => [n, i]));
  const line = (pick) => { const values = Array(days).fill(null); list.forEach((_, i) => { values[open[i]] = pick(i); }); return values; };
  return { start, list, from, days, open, line, at: (n) => isoOf(first + n), spot: (n) => place.get(n) };
}
const figure = (values, say) => (n) => (values[n] === null ? { text: "No figure", look: "none" } : { text: say(values[n]), look: "even" });
const apart = (values) => (a, b) => (values[a] === null || values[b] === null ? null : `${signed(values[b] - values[a], 1)} points`);

export async function drawLead(holder, block = carried()) {
  const made = read(block);
  if (!made) return;
  const most = made.shifts.length - 1, { start, list, from, days, open, line, at, spot } = clock(made);
  const grew = line((i) => list[i].grew), work = line((i) => list[i].industry), money = heights(grew, [0]), industry = heights(work, [0]);
  const shifted = (by) => trail(line((i) => made.months[start + i - by]?.grew ?? null), money, MONTH);

  const parts = (by) => { const said = told(made, by); return [el("strong", { text: `${said.where}: ` }), said.what, " ", el("span", { text: said.range })]; };
  const words = el("p", { class: "x-agree", "aria-live": "polite" }), face = svg("svg", { class: "x-ladder", role: "slider", tabindex: "0", "aria-label": "Months the money is moved forward", "aria-valuemin": "0", "aria-valuemax": String(most) }), rail = el("div", null, face), strips = el("div", { class: "x-below-it" });
  const stops = [[0, "Month for month"], [middle(made), "As the story says"], [closest(made), "Where they agree most"]].filter(([months], i, all) => all.findIndex((one) => one[0] === months) === i);
  const moved = svg("path", { class: "x-main" });
  let by = middle(made), wide = 0, nearest = () => by, day = null, board = null;
  const buttons = choices("Distances to look at", stops, by, (next) => move(next));

  function move(next) {
    by = next;
    moved.setAttribute("d", shifted(by));
    words.replaceChildren(...parts(by));
    [...buttons.children].forEach((button, i) => button.setAttribute("aria-pressed", String(stops[i][0] === by)));
    face.setAttribute("aria-valuenow", String(by));
    face.setAttribute("aria-valuetext", words.textContent);
    if (wide) nearest = drawLadder(face, made, by, wide);
    board.choose(day);
  }
  const under = (event) => { const box = face.getBoundingClientRect(); return nearest((event.clientX - box.left) / box.width * wide); };
  face.addEventListener("click", (event) => move(under(event)));
  face.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse" && event.buttons) { const next = under(event); if (next !== by) move(next); } });
  face.addEventListener("keydown", (event) => {
    const next = { ArrowRight: by + 1, ArrowUp: by + 1, ArrowLeft: by - 1, ArrowDown: by - 1, PageUp: by + 6, PageDown: by - 6, Home: 0, End: most }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    move(Math.max(0, Math.min(most, next)));
  });
  aloud(face, words);

  holder.replaceChildren(el("div", { class: "x-head" }, el("h2", { text: "Move the money, and see for yourself" }), el("p", { class: "x-read", text: "Above, how much more three central banks held than a year before. Below it, how much more US industry made. Press a distance, and the money moves forward by so many months." })),
    el("div", { class: "x-bar" }, buttons), words, rail,
    el("p", { class: "x-keys" }, el("span", null, el("i", { class: "x-sure", "aria-hidden": "true" }), "a link surer than chance"), el("span", null, el("i", { class: "x-loose", "aria-hidden": "true" }), "nought lies inside the range")), strips);
  holder.classList.add("is-drawn");

  const newest = lastWhere(open, (n) => work[n] !== null), named = [[reached(work, (a, b) => a < b), "industry fell furthest"], [reached(work, (a, b) => a > b), "industry grew fastest"], [reached(grew, (a, b) => a > b), "the money grew fastest"]];
  board = drawStrips(strips, {
    from, days, open, start: newest, label: "Month of the record", runs: "Play the months", since: "Compare from this month", when: monthWords,
    stops: named.filter(([n]) => n >= 0).sort((a, b) => a[0] - b[0]).map(([n, label]) => ({ n, label })),
    words: (n) => { day = at(n); const [title, text] = sides(made, start + spot(n), by); return { title, text }; },
    rows: [
      { name: "Money of three central banks", code: `against a year before, ${spread(grew, percent)}`, tall: 150, marks: [["x-nought", `M0 ${money(0)}H${days}`], ["x-line", trail(grew, money, MONTH)], moved], said: (n) => { const value = made.months[start + spot(n) - by]?.grew ?? null; return value === null ? { text: "No figure", look: "none" } : { text: percent(value), look: "even", more: by ? `${by} ${by === 1 ? "month" : "months"} earlier` : "" }; } },
      { name: "What US industry makes", code: `against a year before, ${spread(work, percent)}`, tall: 150, marks: [["x-nought", `M0 ${industry(0)}H${days}`], ["x-set", trail(work, industry, MONTH)]], said: figure(work, percent), moved: apart(work) },
    ],
    keys: [["x-main", "The money, moved forward"], ["x-line", "The money where it stood"], ["x-set", "What US industry makes"]],
    foot: "Each row has a scale of its own. Industry is the Federal Reserve\u2019s index of what US factories, mines and utilities make: one measure of one country. An order in time would not prove a cause.",
    more: [daysTable("Every month as a table", ["Money of three central banks", "What US industry makes"], open, (n) => [monthWords(at(n)), ...[grew, work].map((values) => (values[n] === null ? "No figure" : percent(values[n])))], "Month")],
  });
  move(by);
  still(words, made.shifts.map((one) => parts(one.months)));
  onWidth(rail, (now) => { wide = now; nearest = drawLadder(face, made, by, wide); });
}

const BANKS = [["fed", "Federal Reserve", "the Federal Reserve"], ["ecb", "European Central Bank", "the European Central Bank"], ["boj", "Bank of Japan", "the Bank of Japan"]];
// What each of the three holds, and the peaks of their growth, on the same clock.
export async function drawBanks(holder, block = carried()) {
  const made = read(block);
  if (!made) return;
  const { list, from, days, open, line, at, spot } = clock(made), each = BANKS.map(([key]) => line((i) => list[i][key] / 1000)), all = line((i) => list[i].all / 1000), grew = line((i) => list[i].grew), kept = line((i) => list[i].held);
  const say = (value) => trillion(value * 1000, 2), both = heights([...grew, ...kept], [0]), { top } = height(made);
  const peaks = (made.wave?.peaks ?? []).flatMap((one) => { const i = list.findIndex((month) => month.day === one.day); return i < 0 ? [] : [{ ...one, i, n: open[i] }]; }), waits = peaks.filter((one) => one.after).sort((a, b) => a.after - b.after);
  const wave = (n) => { const last = lastWhere(peaks, (one) => one.n <= n), gone = last ? spot(n) - last.i : 0; return !last ? "" : gone ? ` The last peak of their growth was in ${monthWords(last.day)}, ${gone} month${gone === 1 ? "" : "s"} before.` : ` Their growth stood at a peak${last.after ? `, ${last.after} months after the one before` : ""}.`; };
  const against = (value) => `${Math.abs(value).toFixed(1)}% ${value > 0 ? "more" : "less"}`;
  drawStrips(holder, {
    title: "Three central banks, month by month", lead: `What each of them held, in dollars.${made.wave ? ` The dots mark the peaks of the growth of all three together; the story says they come about ${made.wave.stated} months apart.` : ""}`,
    from, days, open, label: "Month of the record", runs: "Play the months", since: "Compare from this month", when: monthWords,
    stops: [waits.length > 1 && { n: waits[0].n, label: `the peak that came soonest, after ${waits[0].after} months` }, waits.length > 1 && { n: waits.at(-1).n, label: `the one that took longest, ${waits.at(-1).after} months` }, { n: open[list.indexOf(top)], label: "the three held most" }].filter((one) => one && one.n !== undefined).sort((a, b) => a.n - b.n),
    words: (n) => { const one = list[spot(n)]; return { title: `The three held ${trillion(one.all, 2)}${one.day === top.day ? ", the most on record" : ""}.`, text: `${one.grew === null ? "" : `That was ${against(one.grew)} than a year before${one.held === null ? "" : `, and ${against(one.held)} counted at the exchange rates of that time`}.`}${wave(n)}` }; },
    rows: [
      ...BANKS.map(([, name], i) => { const y = heights(each[i], [0]); return { name, code: spread(each[i], say), tall: 74, marks: [["x-nought", `M0 ${y(0)}H${days}`], ["x-set", trail(each[i], y, MONTH)]], said: figure(each[i], say), moved: (a, b) => `${signed(each[i][b] - each[i][a], 2)}T` }; }),
      { name: "Growth of all three together", code: `against a year before, ${spread(grew, percent)}`, tall: 140, marks: [["x-nought", `M0 ${both(0)}H${days}`], ["x-line", trail(kept, both, MONTH)], ["x-main", trail(grew, both, MONTH)], ...(peaks.length ? [["x-dots", peaks.map((one) => `M${one.n + .5} ${both(grew[one.n])}h.001`).join("")]] : [])], said: figure(grew, percent), moved: apart(grew) },
    ],
    keys: [["x-main", "Growth in dollars"], ["x-line", "The same at the exchange rates of a year before"], ...(peaks.length ? [["x-dots", "A peak"]] : [])],
    foot: `Each row has a scale of its own, drawn from nought. Each bank\u2019s last statement of the month, in dollars at the month\u2019s average exchange rate: a weaker yen makes the same holdings worth fewer dollars.${peaks.length ? " A peak is a month whose growth, evened out over half a year, stood higher than the months around it, with two years or more to the next one. Some are small." : ""}`,
    more: [daysTable("Every month as a table", [...BANKS.map(([, name]) => name), "All three", "Growth", "Growth at last year\u2019s rates"], open, (n) => [monthWords(at(n)), ...[...each, all].map((values) => say(values[n])), ...[grew, kept].map((values) => (values[n] === null ? "No figure" : percent(values[n])))], "Month")],
  });
}
