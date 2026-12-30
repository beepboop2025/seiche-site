// Six steps through the published record of overnight dollars: what a night costs, what to read it against, what a month's
// end does, what a squeeze looks like, whether the week before showed it, and how to judge a night. The record picks the
// nights and every figure is counted from it, so a longer record changes the words by itself. Which nights were a squeeze
// is decided by night-rules.js, the desk's own rules.
import { count, data, el, longDate, onWidth, still, svg } from "./dom.js";
import { NEAR, byDate, dayKind, iso, squeezes, usual, warned } from "./night-rules.js";
import { again, silent } from "./rates.js";
import { termsOf } from "./strips.js";

const SIDE = 22, LEFT = 46, TOP = 8, FOOT = 26;

// One entry a night, in hundredths of a percent: the price of the middle dollar (rate), what the Federal Reserve paid banks
// that day (fed), the gap between the two (y), and how far the cheapest and the dearest dollar in a hundred lay from it.
export function nightsOf(record) {
  if (record?.schema !== "seiche.overnight-record.v1") throw new Error("this is not the record of overnight dollars");
  const start = Date.parse(`${record.from}T00:00:00Z`);
  let at = 0;
  return record.days.map((day, i) => {
    while (record.fed[at + 1]?.[0] <= day) at += 1;
    const x = start + day * 864e5, fed = record.fed[at][1];
    return { x, y: record.median[i] - fed, day: iso(x), rate: record.median[i], fed, low: record.p01[i] - fed, high: record.p99[i] - fed, lent: record.volume[i] };
  });
}

const percent = (hundredths) => `${(hundredths / 100).toFixed(2)}%`, points = (n) => `${count(Math.abs(n))} basis point${Math.abs(n) === 1 ? "" : "s"}`;
const against = (gap) => (gap ? `${points(gap)} ${gap > 0 ? "more" : "less"} than the Fed paid` : "exactly what the Fed paid");
const side = (gap) => (gap ? `${Math.abs(gap)} ${gap > 0 ? "above" : "below"}` : "the line itself");
const between = (low, high) => (low === high ? `${low ? points(low) : ""} ${low > 0 ? "above" : low < 0 ? "below" : "on"} the line`.trim() : low >= 0 ? `between ${low} and ${points(high)} above the line` : high <= 0 ? `between ${-high} and ${points(low)} below the line` : `between ${-low} below the line and ${high} above it`);
const dollars = (billions) => (billions >= 1000 ? `$${(billions / 1000).toFixed(2)} trillion` : `$${count(Math.round(billions))} billion`);
const month = (day) => longDate(day).replace(/^\d+ /, ""), often = (n) => (n === 0 ? "not once" : n === 1 ? "once" : `${count(n)} times`);
const DATE = { year: "the last working day of the year", quarter: "the last working day of a quarter", month: "the last working day of a month", tax: "a day on which companies pay their taxes", middle: "the middle of a month, when new Treasury notes are paid for" };
const ends = (night) => ["year", "quarter", "month"].includes(dayKind(night.x));

// The dearest night of all, and the dearest month's end that stood alone: one night, half of it gone by the next, and for
// thirty nights on either side, itself among them, no squeeze but at months' ends.
export function picked(nights) {
  const all = squeezes(nights), dearer = (best, one) => (!best || one.gap > best.gap ? one : best), dearest = all.reduce(dearer, null);
  const end = all.filter((one) => one !== dearest && one.nights === 1 && one.half === 1 && all.every((other) => Math.abs(other.at - one.at) > 30 || ends(nights[other.at]))).reduce(dearer, null);
  return { all, dearest, end };
}

// How often a night cost more than the one before it, on a month's last working day and on every other day.
export function rises(nights) {
  const made = { ends: 0, dearer: 0, others: 0, also: 0 };
  nights.slice(1).forEach((one, i) => { const up = one.y > nights[i].y; if (ends(one)) { made.ends += 1; made.dearer += up; } else { made.others += 1; made.also += up; } });
  return made;
}

// The longest run of nights on which cash never cost more than the Federal Reserve paid.
export function calmest(nights) {
  let best = null, from = 0;
  for (let i = 0; i <= nights.length; i += 1) if (i === nights.length || nights[i].y > 0) { if (i > from && (!best || i - from > best.to - best.from + 1)) best = { from, to: i - 1 }; from = i + 1; }
  return best;
}

// The six steps: what each asks, what the record answers, which nights the drawing shows and which of them it marks.
export function steps(nights) {
  const { all, dearest, end } = picked(nights), last = nights.length - 1, now = nights[last], above = nights.filter((one) => one.y > 0).length, quiet = calmest(nights);
  const made = [{ tab: "One night", ask: "What does a night of dollars cost?", show: [last - 2 * SIDE, last], mark: [last, last], band: true,
    says: `Banks and funds lend one another cash until the next morning, with US Treasuries as the pledge. On the night of ${longDate(now.day)}, ${dollars(now.lent)} was lent this way, and the middle dollar cost ${percent(now.rate)} a year.`,
    also: `The market calls this rate SOFR. The pale column is the rest of that night: 98 of every 100 dollars cost between ${percent(now.low + now.fed)} and ${percent(now.high + now.fed)}.` },
  { tab: "The line", ask: "Is that dear or cheap?", show: [0, last], mark: null, band: false,
    says: `Banks can also leave their cash at the Federal Reserve, which paid them ${percent(now.fed)} for it that day. That is the line at nought. Above it somebody paid more than a bank gets for leaving its cash alone: on ${count(above)} of ${count(nights.length)} nights since ${month(nights[0].day)}.`,
    also: `The gap is counted in basis points, hundredths of a percentage point.${quiet ? ` The longest stretch without such a night was ${count(quiet.to - quiet.from + 1)} nights, from ${month(nights[quiet.from].day)} to ${month(nights[quiet.to].day)}.` : ""}` }];
  if (end) {
    const one = nights[end.at], rose = rises(nights);
    made.push({ tab: "A month\u2019s end", ask: "Does one dear night mean trouble?", show: [end.at - SIDE, end.at + SIDE], mark: [end.at, end.at], band: false,
      says: `Not by itself. On ${longDate(one.day)} a night cost ${against(one.y)}. By the next night the gap was down to ${nights[end.at + 1].y}.`,
      also: `It was ${DATE[dayKind(one.x)]}. On ${count(rose.dearer)} of the ${count(rose.ends)} such days on file a night cost more than the one before it, on other days ${Math.round(rose.also / rose.others * 100)} times in 100. The dates are known beforehand.` });
  }
  if (dearest) {
    const one = nights[dearest.at], five = nights.slice(dearest.from - NEAR, dearest.from).map((each) => each.y), before = usual(nights, dearest.from), [low, high] = [Math.min(...five), Math.max(...five)], show = [dearest.at - SIDE - 4, dearest.at + SIDE - 4];
    made.push({ tab: "A squeeze", ask: "What does a squeeze look like?", show, mark: [dearest.at, dearest.at], band: true,
      says: `On ${longDate(one.day)} the middle dollar cost ${percent(one.rate)}, ${against(one.y)}, and one dollar in a hundred cost ${percent(one.high + one.fed)} or more.${dearest.half === null ? "" : ` ${dearest.half === 1 ? "By the next night" : `After ${dearest.half} nights`} half of the jump was gone.`}`,
      also: `We call it a squeeze when a night costs at least ten basis points more than the middle one of the five before. There are ${count(all.length)} on file, and this was the dearest.` });
    const week = warned(nights, all), dates = byDate(nights, all);
    made.push({ tab: "The week before", ask: "Could it be seen coming?", show, mark: [dearest.from - NEAR, dearest.from - 1], band: true,
      says: `${high - before <= 5 ? "Hardly. " : ""}In the five nights before it began, cash stood ${between(low, high)}, and ${side(before)} was usual then. A quiet board is no promise of a quiet week.`,
      also: `${week ? `Of ${week.each.length} squeezes ${week.higher} had a dearer week than usual before them. Of ${week.each.length} nights picked at random ${Math.round(week.usual * week.each.length)} would. ` : ""}${dates.on > dates.chance * Math.max(1, week ? week.higher / (week.usual * week.each.length) : 1) ? "The date says more: " : ""}${dates.on} of the ${dates.of} had their dearest night at a month\u2019s end, in its middle or on the day after one of them. Chance would give ${Math.round(dates.chance)}.` });
  }
  const year = nights.slice(-251, -1), kind = dayKind(now.x);
  made.push({ tab: "Your turn", ask: "How does one judge a night?", show: [last - 250, last], mark: [last, last], band: false,
    says: `By its date, and by its own past. ${longDate(now.day)} was ${kind ? DATE[kind] : "neither a month\u2019s end nor its middle"}, and cash cost ${against(now.y)}. In the ${count(year.length)} nights before it stood that high or higher ${often(year.filter((one) => one.y >= now.y).length)}.`,
    also: "Press any night on the strip to look at it the same way. The funding desk has the newest nights, the calendar the dates ahead, and Past squeezes every one beside the week before it.",
    links: [["/#today", "The funding desk"], ["/#calendar", "The dates ahead"], ["/#time%20machine", "Past squeezes"]] });
  return made.map((one) => ({ ...one, show: [Math.max(0, one.show[0]), Math.min(last, one.show[1])] }));
}

// The lowest and the highest figure among the nights shown, nought always among them, with a little air above and below.
export function reach(nights, [a, b], band) {
  const some = nights.slice(a, b + 1), low = Math.min(0, ...some.map((one) => (band ? Math.min(one.low, one.y) : one.y))), high = Math.max(0, ...some.map((one) => (band ? Math.max(one.high, one.y) : one.y))), air = (high - low) * .06 || 1;
  return [low - air, high + air];
}
// Round marks between the two, as many as have room.
export function marks(low, high, room) {
  for (const base of [1, 10, 100, 1000]) for (const by of [1, 2, 5]) {
    const step = base * by, all = [];
    for (let at = Math.ceil(low / step) * step; at <= high; at += step) all.push(at || 0);
    if (all.length > 1 && step / (high - low) * room >= 52) return all;
  }
  return [0];
}
// One upright bar for each night, drawn one unit a night wide, so the whole record is one shape that is moved and scaled.
const bars = (nights, one) => nights.map((night, i) => { const [a, b] = one(night); return a === b ? "" : `M${(i + .08).toFixed(2)} ${a}V${b}h.84V${a}z`; }).join("");
const sign = (value) => (value > 0 ? `+${count(value)}` : value < 0 ? `\u2212${count(-value)}` : "0");

export async function drawTour(holder) {
  let record, nights;
  try { record = await data("overnight"); nights = nightsOf(record); } catch {
    holder.replaceChildren(el("p", { class: "x-read", "aria-live": "polite" }, "The record this walk goes through did not arrive. Nothing is drawn in its place. ", again(() => drawTour(holder))));
    holder.classList.add("is-drawn"); silent(holder, true); return;
  }
  silent(holder, false);
  const all = steps(nights), last = nights.length - 1;
  // hand: the night being read. kept: the one that was pressed, which a mouse gives back when it leaves.
  let at = 0, view = all[0].show, hand = null, kept = null, width = 0, tall = 0, low = 0, high = 0;
  const words = el("div", { class: "x-tour-words", "aria-live": "polite" }), said = el("p", { class: "x-tour-said" });
  const parts = (one) => [el("h3", { text: one.ask }), el("p", { text: one.says }), el("p", { class: "x-tour-also", text: one.also }), one.links ? el("p", { class: "x-tour-links" }, one.links.map(([href, name]) => el("a", { href, text: name }))) : null].filter(Boolean);
  const tabs = el("div", { class: "x-choices", role: "group", "aria-label": "The steps" }, all.map((one, i) => el("button", { type: "button", onclick: () => go(i) }, el("small", { text: i + 1 }), one.tab)));
  const back = el("button", { type: "button", class: "x-hold", text: "Back", onclick: () => go(at - 1) }), next = el("button", { type: "button", class: "x-go", onclick: () => go(at === all.length - 1 ? 0 : at + 1) });
  const dear = bars(nights, ({ y }) => [0, Math.max(0, y)]), cheap = bars(nights, ({ y }) => [0, Math.min(0, y)]);
  const scene = svg("g", null, svg("path", { class: "x-tour-band", d: bars(nights, (one) => [one.low, one.high]) }), svg("path", { class: "x-tour-dear", d: dear }), svg("path", { class: "x-tour-cheap", d: cheap }));
  const spot = svg("rect", { class: "x-tour-spot", y: 0 }), pane = svg("svg", { class: "x-tour-pane", x: LEFT, y: TOP }, spot, scene), rule = svg("line", { class: "x-tour-hand" }), tag = svg("text", { class: "x-name x-high" });
  let lines = svg("g");
  const face = svg("svg", { class: "x-tour-face", role: "slider", tabindex: "0", "aria-label": "Night of the record", "aria-valuemin": 1, "aria-valuemax": nights.length }, lines, pane, rule, tag);
  // The strip is for finding a place in the record, so its tall bars are shortened (the root of each gap) and it says so.
  const root = (value) => Math.sign(value) * Math.sqrt(Math.abs(value)), frame = el("i"), [least, most] = [Math.min, Math.max].map((end) => root(end(0, ...nights.map(({ y }) => y))) * 1.06);
  const whole = el("div", { class: "x-tour-whole", "aria-hidden": "true", onclick: (event) => { const box = whole.getBoundingClientRect(); look(Math.floor((event.clientX - box.left) / box.width * nights.length)); } },
    svg("svg", { viewBox: `0 ${-most} ${nights.length} ${most - least}`, preserveAspectRatio: "none", focusable: "false" }, svg("g", { transform: "scale(1 -1)" }, svg("path", { class: "x-tour-dear", d: bars(nights, ({ y }) => [0, Number(root(Math.max(0, y)).toFixed(2))]) }), svg("path", { class: "x-tour-cheap", d: bars(nights, ({ y }) => [0, Number(root(Math.min(0, y)).toFixed(2))]) }))), frame);
  const keys = el("p", { class: "x-keys" }, [["x-dear", "cash cost more than the Fed paid"], ["x-cheap", "less"], ["x-spread", "98 of every 100 dollars"]].map(([look, text]) => el("span", null, el("i", { class: look, "aria-hidden": "true" }), text))), spread = keys.children[2];
  holder.replaceChildren(
    el("div", { class: "x-head" }, el("h2", { text: "Learn to read it in six steps" }), el("p", { class: "x-read" }, `Every figure here is counted from the published record of overnight dollars, ${count(nights.length)} nights since ${month(nights[0].day)}. Take it step by step, or point at any night.`)),
    tabs, el("div", { class: "x-tour" }, el("div", null, words, el("p", { class: "x-tour-turn" }, back, next)),
      el("div", null, el("p", { class: "x-tour-unit", text: "Basis points above or below what the Fed pays banks" }), el("div", { class: "x-tour-plot" }, face), said, el("p", { class: "x-tour-unit", text: `All ${count(nights.length)} nights, the tallest bars shortened. Press anywhere to look there.` }), whole,
        keys)),
    termsOf(record.sources));
  holder.classList.add("is-drawn");

  // Where a night and a figure stand on the face as it is now.
  const across = (n) => (n - view[0]) / (view[1] - view[0] + 1) * (width - LEFT), up = (value) => (high - value) / (high - low) * (tall - TOP - FOOT);
  function tell() {
    const n = hand ?? Math.max(view[0], Math.min(view[1], all[at].mark?.[1] ?? last)), one = nights[n], kind = dayKind(one.x), x = LEFT + across(n + .5);
    said.replaceChildren(el("b", { text: `${longDate(one.day)}. ` }), `The middle dollar cost ${percent(one.rate)}, ${against(one.y)}.${kind ? ` It was ${DATE[kind].split(",")[0]}.` : ""}`);
    face.setAttribute("aria-valuenow", n + 1);
    face.setAttribute("aria-valuetext", said.textContent);
    for (const [name, value] of [["x1", x], ["x2", x], ["y1", TOP], ["y2", tall - FOOT]]) rule.setAttribute(name, value);
    // The figure stands beside its night, on the side where the neighbours leave it free.
    const wide = Math.ceil(44 / (width - LEFT) * (view[1] - view[0] + 1)), rise = (list) => Math.max(0, ...list.map((each) => (one.y < 0 ? -each.y : each.y))), right = x < width - 60 && (x < LEFT + 60 || rise(nights.slice(n + 1, n + 1 + wide)) <= rise(nights.slice(Math.max(0, n - wide), n)));
    tag.textContent = sign(one.y);
    tag.setAttribute("x", right ? x + 7 : x - 7);
    tag.setAttribute("y", Math.max(TOP + 12, Math.min(tall - FOOT - 6, TOP + up(one.y) + (one.y < 0 ? 15 : -7))));
    tag.setAttribute("text-anchor", right ? "start" : "end");
  }
  function lay() {
    if (!width) return;
    const one = all[at], [a, b] = view, many = b - a + 1, band = one.band && view === one.show;
    tall = width < 560 ? 280 : 380;
    [low, high] = reach(nights, view, band);
    for (const [node, w, h] of [[face, width, tall], [pane, width - LEFT, tall - TOP - FOOT]]) { node.setAttribute("width", w); node.setAttribute("height", h); }
    face.setAttribute("viewBox", `0 0 ${width} ${tall}`);
    scene.style.transform = `translate(${across(0)}px, ${up(0)}px) scale(${(width - LEFT) / many}, ${-(tall - TOP - FOOT) / (high - low)})`;
    scene.classList.toggle("is-plain", !band);
    spread.style.visibility = band ? "" : "hidden";
    const years = many > 600 ? nights.flatMap((night, n) => (n > a && n < b && night.day.slice(0, 4) !== nights[n - 1].day.slice(0, 4) && (width > 560 || Number(night.day.slice(0, 4)) % 2) ? [[n, night.day.slice(0, 4), "middle"]] : [])) : null;
    const drawn = svg("g", { class: "x-tour-lines" }, marks(low, high, tall - TOP - FOOT).flatMap((value) => { const y = TOP + up(value); return [svg("line", { class: value ? null : "is-nought", x1: LEFT, x2: width, y1: y, y2: y }), svg("text", { x: LEFT - 8, y: y + 4, "text-anchor": "end", text: sign(value) })]; }),
      (years || [[a, longDate(nights[a].day), "start"], [b + 1, longDate(nights[b].day), "end"]]).map(([n, text, anchor]) => svg("text", { x: LEFT + across(n), y: tall - 6, "text-anchor": anchor, text })));
    lines.replaceWith(drawn);
    lines = drawn;
    const [m, n] = one.mark || [0, -1];
    spot.setAttribute("x", across(m)); spot.setAttribute("width", Math.max(0, across(n + 1) - across(m))); spot.setAttribute("height", tall - TOP - FOOT);
    frame.style.transform = `translateX(${a / nights.length * 100}%) scaleX(${many / nights.length})`;
    tell();
  }
  function go(to) {
    at = Math.max(0, Math.min(all.length - 1, to)); view = all[at].show; hand = kept = null;
    words.replaceChildren(...parts(all[at]));
    [...tabs.children].forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === at)));
    back.disabled = at === 0;
    next.textContent = at === all.length - 1 ? "Start again" : "Next";
    lay();
  }
  function look(n) {
    const from = Math.max(0, Math.min(last - 2 * SIDE, n - SIDE));
    view = [from, from + 2 * SIDE]; hand = kept = Math.max(0, Math.min(last, n));
    lay();
  }
  const under = (event) => { const box = face.getBoundingClientRect(), part = ((event.clientX - box.left) / box.width * width - LEFT) / (width - LEFT); return part >= 0 && part < 1 ? view[0] + Math.floor(part * (view[1] - view[0] + 1)) : null; };
  // A mouse reads the night under it and gives it back when it leaves. A press, a finger's tap or a key keeps the night.
  face.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") { hand = under(event) ?? kept; tell(); } });
  face.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") { hand = kept; tell(); } });
  face.addEventListener("click", (event) => { hand = kept = under(event); tell(); });
  face.addEventListener("keydown", (event) => {
    const n = hand ?? Math.max(view[0], Math.min(view[1], all[at].mark?.[1] ?? last)), to = { ArrowLeft: n - 1, ArrowDown: n - 1, ArrowRight: n + 1, ArrowUp: n + 1, PageDown: n - 5, PageUp: n + 5, Home: view[0], End: view[1] }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (to < view[0] || to > view[1]) look(to); else { hand = kept = to; tell(); }
  });
  go(0);
  still(words, all.map(parts));
  onWidth(face.parentElement, (now) => { width = now; holder.classList.remove("is-live"); lay(); void holder.offsetWidth; holder.classList.add("is-live"); });
}
