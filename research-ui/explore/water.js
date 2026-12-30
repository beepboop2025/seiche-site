// The water of Seiche: the whole published record of overnight dollars as one surface, a line for each day. A line is
// that day's dollars sorted from the cheapest to the dearest, and its height is what they cost against what the Federal
// Reserve paid banks that day. On the front page it is an instrument with a clock, stops and a reading (deck); on every
// other page it runs quietly behind the first screen (behind). The view travels and the basin rocks; no figure moves.
//
// The record is overnight.json, made by scripts/build_overnight_record.py from the two publishers. Days after its end
// come from the published board, by the front page's own rules (funding-days.js), and only when they join without a gap.
import { calm, count, el, file, longDate, phone } from "./dom.js";
import { between } from "./funding-days.js";
import { project, relief, shape, sight } from "./relief.js";
import { termsOf } from "./strips.js";

const RECORD = "/research-ui/explore/overnight.json", STYLES = "/research-ui/explore/water.css";
const PARTS = ["p01", "p25", "median", "p75", "p99"], PLACES = [0, .245, .5, .755, 1];

// ------------------------------------------------------------------ the record, without a browser

const DAY = 864e5, isoAt = (from, n) => new Date(Date.parse(`${from}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

// The file as days: what each day's dollars cost, what the Fed paid, and the distance between them in basis points.
export function read(made) {
  if (made?.schema !== "seiche.overnight-record.v1" || made.days.length < 100) return null;
  let step = 0;
  const days = made.days.map((n, i) => {
    while (step + 1 < made.fed.length && made.fed[step + 1][0] <= n) step += 1;
    return { n, cost: PARTS.map((part) => made[part][i]), fed: made.fed[step][1], volume: made.volume[i] };
  });
  return { from: made.from, days, sources: made.sources };
}
// Later days as the board prints them. It has three of the five figures; the other two stay unpublished, never guessed.
export function later(record, clock) {
  const last = record.days.at(-1).n, shift = clock ? between(record.from, clock.from) : 0, whole = (value) => (value === null || value === undefined ? null : Math.round(value * 100));
  if (!clock || shift > last + 5) return record;
  const more = clock.open.filter((n) => n + shift > last && clock.fed[n] !== null).map((n) => ({
    n: n + shift, cost: [whole(clock.low[n]), null, whole(clock.rate[n]), null, whole(clock.high[n])], fed: whole(clock.fed[n]), volume: clock.lent[n] === null ? null : Math.round(clock.lent[n]),
  }));
  return more.length ? { ...record, days: [...record.days, ...more] } : record;
}
const gap = (day) => day.cost[2] - day.fed;
const yearOf = (record, day) => isoAt(record.from, day.n).slice(0, 4);

// The days worth stopping at, found by rule in the record itself: in each year the day cash cost most against the Fed's
// rate, where that was thirty basis points or more; the longest run of days on which it cost no more; the newest day.
export function stopsOf(record) {
  const { days } = record, best = new Map(), stops = [];
  days.forEach((day, i) => { const year = yearOf(record, day); if (!best.has(year) || gap(day) > gap(days[best.get(year)])) best.set(year, i); });
  const top = [...best.values()].reduce((a, b) => (gap(days[b]) > gap(days[a]) ? b : a));
  for (const [year, i] of best) if (gap(days[i]) >= 30) stops.push({ i, kind: i === top ? "top" : "dear", label: i === top ? "Dearest on record" : `Dearest of ${year}` });
  let run = [0, -1];
  for (let i = 0, first = 0; i <= days.length; i += 1) if (i === days.length || gap(days[i]) > 0) { if (i - first > run[1] - run[0] + 1) run = [first, i - 1]; first = i + 1; }
  if (run[1] - run[0] > 60) stops.push({ i: (run[0] + run[1]) >> 1, run, kind: "calm", label: "Longest calm" });
  const last = days.length - 1, same = stops.find((stop) => stop.i === last);
  if (same) same.label = `${same.label}, and the newest`; else stops.push({ i: last, kind: "new", label: "Newest" });
  return stops.sort((a, b) => a.i - b.i);
}

const percent = (cents) => `${(cents / 100).toFixed(2)}%`;
const far = (points) => (points >= 100 ? `${(points / 100).toFixed(2)} percentage points` : `${points} basis point${points === 1 ? "" : "s"}`);
const dollars = (billions) => (billions >= 1000 ? `$${(billions / 1000).toFixed(2)} trillion` : `$${billions} billion`);
export const dateOf = (record, i) => longDate(isoAt(record.from, record.days[i].n));

// One day in words, from its own figures only.
export function wordsOf(record, i) {
  const day = record.days[i], by = gap(day), [low, , half, , high] = day.cost;
  return {
    title: `Half the dollars cost ${percent(half)} or more, ${by === 0 ? "exactly what the Fed paid banks" : `${far(Math.abs(by))} ${by > 0 ? "above" : "below"} what the Fed paid banks`}.`,
    text: [low === null || high === null ? "No spread was published for this day." : `The cheapest 1% cost ${percent(low)} or less and the dearest 1% cost ${percent(high)} or more.`, day.volume === null ? "" : `${dollars(day.volume)} was borrowed.`].filter(Boolean).join(" "),
  };
}
// A run of days in words, for the calm.
export const wordsOfRun = (record, [first, last]) => ({
  title: `For ${last - first + 1} published days in a row, overnight cash never cost more than the Fed paid banks.`,
  text: `From ${dateOf(record, first)} to ${dateOf(record, last)}, by the middle of each day's dollars.`,
});
// The whole record in words.
export const wordsOfAll = (record) => ({
  date: `${dateOf(record, 0)} to ${dateOf(record, record.days.length - 1)}`,
  title: `Overnight cash cost more than the Fed paid banks on ${count(record.days.filter((day) => gap(day) > 0).length)} of ${count(record.days.length)} published days.`,
  text: "One line for each day, from the cheapest dollars at the front to the dearest at the back.",
});
// Each year: on how many of its published days cash cost more than the Fed paid.
export function yearsOf(record) {
  const years = new Map();
  record.days.forEach((day, i) => {
    const name = yearOf(record, day), year = years.get(name) || years.set(name, { name, of: 0, over: 0, top: i }).get(name);
    year.of += 1;
    if (gap(day) > 0) year.over += 1;
    if (gap(day) > gap(record.days[year.top])) year.top = i;
  });
  return [...years.values()];
}
export const wordsOfYear = ({ name, of, over }) => `${name}: overnight cash cost more than the Fed paid banks on ${over ? over : "none"} of ${of} days.`;

// The scale the heights are drawn on: straight near the level line, then ever flatter, so that three basis points and
// seven hundred can stand in one drawing. The page says so.
export const height = (points) => Math.asinh(points / 8) * .2;
const ALONG = 1 / 266, DEEP = 1.7, CLOSE = .42;

// ------------------------------------------------------------------ the scene

const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((one, i) => mix(one, b[i], t));

function stage(record, canvas) {
  const { days } = record, made = shape(days.map((day) => day.cost.map((cost) => (cost === null ? null : cost - day.fed))), PLACES, phone() ? 28 : 48), many = made.kept.length;
  const n = Float64Array.from(made.kept, (i) => days[i].n), end = n[many - 1] * ALONG;
  const lay = (r, u, points) => [n[r] * ALONG, height(points), (.5 - u) * DEEP];
  const drawing = relief(canvas, made, { lay });
  if (!drawing) return null;
  // How high the water stands around each day, smoothed, so the view rises over a wave before it gets there.
  const tops = Array.from({ length: many }, (_, r) => height(made.heights[(r + 1) * made.across - 1])), wide = (list, reach, pick) => list.map((_, r) => pick(list.slice(Math.max(0, r - reach), r + reach + 1)));
  const crest = wide(wide(tops, 9, (some) => Math.max(...some)), 16, (some) => some.reduce((sum, one) => sum + one, 0) / some.length);
  // The row a day number falls on, with the part of the way to the next one.
  const rowAt = (at) => { let low = 0, high = many - 1; while (high - low > 1) { const half = (low + high) >> 1; if (n[half] <= at) low = half; else high = half; } return at >= n[high] ? high : low + Math.max(0, (at - n[low]) / (n[high] - n[low])); };
  const crestAt = (at) => { const row = rowAt(at), low = Math.floor(row); return mix(crest[low], crest[Math.min(many - 1, low + 1)], row - low); };

  // Beside a day (away 0), or far enough back to hold the whole record (away 1). The way between them is walked in equal
  // steps of nearness, the way an eye judges it.
  // Seen from afar the years draw together, all by the same share, so that the water keeps its height on the page.
  function look(now, into) {
    const t = ease(Math.max(0, Math.min(1, now.away))), close = Math.exp(mix(0, Math.log(CLOSE), t)), length = end * close;
    const aspect = canvas.clientWidth * into[2] / Math.max(1, canvas.clientHeight * into[3]), x = now.at * ALONG * close, up = crestAt(now.at);
    const last = Math.max(0, 1 - (end * close - x) / .8), side = [x + .56 + .6 * up - .10 * last, .62 + .33 * up - .06 * last, 1.72 + .38 * up - .42 * last], spot = [x - .5 + .38 * up - .22 * last, .09 + .25 * up, -.1];
    const back = length / 2 * .95 / (Math.tan(.24) * aspect) + DEEP / 2, whole = [length / 2, back * .30, back], middle = [length / 2, .20, 0];
    const a = Math.hypot(...side.map((one, i) => one - spot[i])), b = Math.hypot(...whole.map((one, i) => one - middle[i])), reach = Math.exp(mix(Math.log(a), Math.log(b), t));
    const to = mix3(spot, middle, (reach - a) / (b - a || 1)), way = mix3(side.map((one, i) => (one - spot[i]) / a), whole.map((one, i) => (one - middle[i]) / b), t);
    const turn = now.sway[0], lift = now.sway[1], size = Math.hypot(...way), dir = [way[0] * Math.cos(turn) + way[2] * Math.sin(turn), way[1] + lift, way[2] * Math.cos(turn) - way[0] * Math.sin(turn)].map((one) => one / size * reach);
    const eye = to.map((one, i) => one + dir[i]);
    return { eye, reach, close, view: sight(eye, to, mix(.72, .48, t), canvas.clientWidth / Math.max(1, canvas.clientHeight), now.tilt, into) };
  }
  let seen = null;
  function draw(now, into) {
    seen = look(now, into);
    const row = rowAt(now.at);
    drawing.draw({ view: seen.view, eye: seen.eye, scale: [seen.close, now.rise, 1], chosen: now.chosen ?? row, sweep: row + now.drift, wide: 5 * seen.reach / seen.close, held: now.held, quiet: now.quiet, lamp: [Math.sin(now.time * .21) * .8 - .3, .5, -.9], fog: [seen.reach * 1.25 + .3, seen.reach * 2.7 + .6] });
  }
  // The day whose line passes nearest to a point of the canvas, or null where none is near.
  function under(x, y) {
    if (!seen) return null;
    let best = null, least = 26;
    for (let r = 0; r < many; r += 1) for (const c of [0, made.across >> 1, made.across - 1]) {
      const [along, tall, deep] = lay(r, c / (made.across - 1), made.heights[r * made.across + c]), [u, v, away] = project(seen.view, along * seen.close, tall, deep);
      if (away < .1) continue;
      const off = Math.hypot(u * canvas.clientWidth - x, v * canvas.clientHeight - y);
      if (off < least) { least = off; best = r; }
    }
    return best;
  }
  return { draw, under, many, day: (r) => made.kept[r], row: (i) => rowAt(days[i].n), coarser: drawing.coarser };
}

// ------------------------------------------------------------------ one canvas for the page, whoever uses it

let page = null;
// Kept once its sheet is in force. Until then a canvas is an ordinary box of 300 by 150 at the top of the page, and
// everything below would step down by it and back. A sheet that could not be read is taken away, so the next reader asks again.
const linked = () => new Promise((done, lost) => {
  const there = document.querySelector(`link[href="${STYLES}"]`), link = there || el("link", { rel: "stylesheet", href: STYLES });
  if (there?.sheet) return done();
  link.addEventListener("load", done);
  link.addEventListener("error", () => { link.remove(); lost(new Error("the sheet of the drawing could not be read")); });
  if (!there) document.head.append(link);
});
const loaded = () => file(RECORD).then(read);

function open(record) {
  let canvas = el("canvas", { class: "w-water", "aria-hidden": "true" });
  document.body.prepend(canvas);
  let scene = stage(record, canvas);
  if (!scene) { canvas.remove(); return null; }
  document.documentElement.dataset.water = "";
  const last = record.days.length - 1, now = { at: record.days[last].n, away: 0, rise: calm() ? 1 : 0, held: 0, quiet: 1, tilt: 0, drift: 0, time: 0, sway: [0, 0], chosen: null };
  const state = { record, playing: !calm(), seen: true, flight: null, plan: [], step: 0, left: 0, hand: [0, 0], tell: () => {}, into: () => [0, 0, 1, 1], quiet: 1, held: 0 };
  let frame = 0, before = 0, late = 0;

  const fly = (to, lasts, then = null) => { state.flight = { from: { at: now.at, away: now.away }, to: { at: to.at ?? now.at, away: to.away ?? 0 }, went: 0, lasts: calm() ? 0 : lasts, then }; wake(); };
  function onwards() {                                    // the journey: stand a while, then travel to the next place
    const stop = state.plan[state.step = (state.step + 1) % state.plan.length];
    if (stop) fly(stop, stop.go, () => { state.left = stop.stay; });
  }
  function move(dt) {
    now.time += state.playing ? dt : 0;
    now.rise = Math.min(1, now.rise + dt / 2.4);
    now.quiet += (state.quiet - now.quiet) * Math.min(1, dt * 3);
    now.held += (state.held - now.held) * Math.min(1, dt * 6);
    const rock = state.playing ? 1 : 0;
    now.tilt += (Math.sin(now.time * .73) * .011 * rock - now.tilt) * Math.min(1, dt * 2);
    now.drift = Math.sin(now.time * .31) * 9;
    const sway = [state.hand[0] * .10 + Math.sin(now.time * .13) * .07 * rock, state.hand[1] * -.05 + Math.sin(now.time * .17) * .018 * rock];
    now.sway = now.sway.map((one, i) => one + (sway[i] - one) * Math.min(1, dt * 2.2));
    const flight = state.flight;
    if (flight) {
      flight.went += dt;
      const t = flight.lasts ? Math.min(1, flight.went / flight.lasts) : 1, years = Math.abs(flight.to.at - flight.from.at) / 365;
      now.at = mix(flight.from.at, flight.to.at, ease(t));
      now.away = mix(flight.from.away, flight.to.away, t) + (flight.high ? Math.sin(Math.PI * t) * Math.min(.5, years * .1) : 0);
      if (t === 1) { state.flight = null; flight.then?.(); }
    } else if (state.playing && state.plan.length && (state.left -= dt) <= 0) onwards();
  }
  const still = () => !state.playing && !state.flight && now.rise === 1 && Math.abs(now.quiet - state.quiet) < .01 && Math.abs(now.held - state.held) < .01 && Math.abs(now.tilt) < 2e-4 && now.sway.every((one, i) => Math.abs(one - state.hand[i] * (i ? -.05 : .10)) < 1e-3);
  function turn(at) {
    frame = 0;
    if (!state.seen || document.hidden || !canvas.isConnected) { before = 0; return; }
    if (before && at - before < (state.slow ? 30 : 12)) return wake();         // sixty frames a second are enough on the front page, thirty behind a page
    const dt = before ? Math.min(.05, (at - before) / 1000) : 1 / 60;
    // Where frames keep coming late the drawing gets coarser, twice at most; it never makes the page heavy to read.
    if (before && at - before > (state.slow ? 60 : 34)) late += 1; else late = Math.max(0, late - .25);
    if (late > 24) { late = scene.coarser() ? 0 : -1e9; }
    before = at;
    move(dt);
    scene.draw(now, state.into(ease(Math.max(0, Math.min(1, now.away)))));
    state.tell(now);
    if (!still()) wake(); else before = 0;
  }
  function wake() { frame ||= requestAnimationFrame(turn); }
  const watch = new IntersectionObserver((seen) => { state.seen = seen.at(-1).isIntersecting; wake(); });
  watch.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  addEventListener("resize", wake);
  return {
    now, state, wake, fly,
    get canvas() { return canvas; },
    get scene() { return scene; },
    // The same page with a longer record: a new drawing in the old one's place.
    renew(longer) {
      const fresh = el("canvas", { class: canvas.className, "aria-hidden": "true" });
      fresh.style.cssText = canvas.style.cssText;
      canvas.replaceWith(fresh);
      const next = stage(longer, fresh);
      if (!next) { fresh.replaceWith(canvas); return false; }
      watch.disconnect();
      watch.observe(fresh);
      canvas = fresh; scene = next; state.record = longer;
      wake();
      return true;
    },
  };
}

// The journey of the front page: it begins on the newest day, what a reader comes for, shows the whole record at once, and
// goes back to the dearest day and through the calm until it stands on the newest day again.
export function journey(record, stops) {
  const at = (stop) => record.days[stop.i].n, top = stops.find((one) => one.kind === "top") || stops[0], calmest = stops.find((one) => one.kind === "calm");
  return [{ at: at(stops.at(-1)), go: 9, stay: 9 }, { at: at(stops.at(-1)), away: 1, go: 4.5, stay: 7 }, { at: at(top), go: 5, stay: 7 }, calmest && { at: at(calmest), go: 9, stay: 4 }].filter(Boolean);
}

// ------------------------------------------------------------------ behind a page

// Quietly at the right of a page's first screen, faded away where the words stand. A phone has no room beside its words, so
// it has no water there. In the desk it stands behind a view's title and is gone before the figures begin. It answers with
// the way to take it away again, for the desk, whose reader can go back to the front page without leaving the document.
export async function behind({ desk = false } = {}) {
  if (page || phone() || navigator.connection?.saveData) return null;
  const [record] = await Promise.all([loaded(), linked()]).catch(() => [null]);
  if (!record || page) return null;
  const mine = page = open(record);
  if (!mine) return null;
  const { state, now, canvas } = mine, plan = journey(record, stopsOf(record)).filter((one) => !one.away);
  canvas.classList.add("is-behind");
  canvas.classList.toggle("is-desk", desk);
  Object.assign(state, { plan: plan.map((one) => ({ ...one, go: one.go * 2.4 })), step: 0, left: 14, quiet: .6, slow: true, into: () => [.42, .05, .58, .8] });
  now.quiet = 0;
  now.at = plan[0].at;
  const button = calm() ? null : el("button", { type: "button", class: "w-hold", text: "Pause", "aria-label": "Pause the picture behind this page", onclick: () => {
    state.playing = !state.playing;
    button.textContent = state.playing ? "Pause" : "Play";
    button.setAttribute("aria-label", `${button.textContent} the picture behind this page`);
    mine.wake();
  } });
  const note = el("div", { class: "w-note" }, el("a", { href: "/", text: "Behind this page: overnight dollars, day by day since 2018" }), button);
  document.body.append(note);
  const feel = (event) => { if (event.pointerType === "touch" || !state.playing) return; state.hand = [event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1]; };
  addEventListener("pointermove", feel, { passive: true });
  mine.wake();
  return () => { state.playing = false; removeEventListener("pointermove", feel); note.remove(); canvas.remove(); if (page === mine) page = null; };
}

// ------------------------------------------------------------------ on the front page

// The record as one low line under the water: every pixel holds the days that fall on it, the highest and the lowest.
function map(canvas, record, ink) {
  const width = canvas.clientWidth, tall = canvas.clientHeight, ratio = Math.min(2, devicePixelRatio || 1), pen = canvas.getContext("2d");
  if (!width) return;
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(tall * ratio);
  const last = record.days.at(-1).n, highs = Array(canvas.width).fill(0), lows = Array(canvas.width).fill(0);
  // A published day reaches to the next one, over a weekend or a holiday, so the line has no holes where no day was due.
  record.days.forEach((day, i) => {
    const y = height(gap(day)), to = Math.min(record.days[i + 1]?.n ?? day.n + 1, day.n + 5), px = (n) => Math.min(canvas.width - 1, Math.floor(n / (last + 1) * canvas.width));
    for (let x = px(day.n); x <= Math.max(px(day.n), px(to) - 1); x += 1) { highs[x] = Math.max(highs[x], y); lows[x] = Math.min(lows[x], y); }
  });
  const top = Math.max(...highs), low = Math.min(...lows), y = (value) => (top - value) / (top - low) * (canvas.height - 2 * ratio) + ratio, level = y(0);
  for (let x = 0; x < canvas.width; x += 1) {
    pen.fillStyle = ink.warn; pen.fillRect(x, y(highs[x]), 1, level - y(highs[x]));
    pen.fillStyle = ink.accent; pen.fillRect(x, level, 1, y(lows[x]) - level);
  }
  pen.fillStyle = ink.paper; pen.globalAlpha = .55; pen.fillRect(0, Math.round(level), canvas.width, ratio);
}

export function deck(holder, clock = null) {
  let gone = false, board = clock;
  const drops = [], drop = () => { gone = true; drops.forEach((one) => one()); };
  const later_ = (next) => { board = next; built?.(); };
  let built = null;
  Promise.all([loaded(), linked()]).then(([first]) => {
    if (gone || !first) return first || holder.classList.add("is-silent");
    let record = later(first, board), stops = stopsOf(record), years = yearsOf(record);
    page?.canvas.remove();
    page = open(record);
    const mine = page, root = getComputedStyle(document.documentElement), ink = Object.fromEntries([["paper", "text"], ["accent", "accent"], ["warn", "warn"]].map(([name, key]) => [name, root.getPropertyValue(`--research-${key}`).trim()]));
    const date = el("strong", { class: "w-date" }), title = el("p", { class: "w-title" }), text = el("p", { class: "w-text" }), told = el("div", { class: "w-told" }, date, title, text);
    const line = el("canvas", { class: "w-line", "aria-hidden": "true" }), cursor = el("i", { class: "w-cursor", "aria-hidden": "true" }), names = el("div", { class: "w-years", "aria-hidden": "true" });
    const rail = el("div", { class: "w-map", role: "slider", tabindex: "0", "aria-label": "Day of the published record", "aria-valuemin": "1" }, line, cursor, names);
    const play = mine && !calm() ? el("button", { type: "button", class: "w-play", onclick: () => (mine.state.playing ? rest() : resume()) }) : null;
    const around = el("a", { class: "w-around", text: "The nights around it" });
    const chips = el("div", { class: "w-stops" }), window_ = el("div", { class: "w-window", "aria-hidden": "true" });
    const table = el("details", { class: "w-table" }, el("summary", { text: "Year by year, and where the figures come from" }));
    holder.replaceChildren(window_, el("div", { class: "w-panel" }, el("div", { class: "w-top" }, told, el("div", { class: "w-side" }, play, around)), rail, chips,
      el("p", { class: "w-key" }, el("span", null, el("i", { class: "is-over", "aria-hidden": "true" }), "Cash cost more than the Fed paid banks"), el("span", null, el("i", { class: "is-under", "aria-hidden": "true" }), "It cost less"), el("span", null, el("i", { class: "is-level", "aria-hidden": "true" }), "It cost the same"),
        mine ? el("span", null, `Each line is one day; from afar only every fifth or twenty-fifth is drawn. A dot is a published figure. Heights use a compressed scale, so 3 and ${Math.max(...record.days.map((day) => (day.cost[4] ?? day.cost[2]) - day.fed))} basis points both show.`) : null), table));
    holder.classList.add("is-drawn");
    let chosen = record.days.length - 1, peek = null, shown = null, all = false, picked = false;

    const say = (now) => {
      // While the view travels the date runs and the year is summed up; where it rests, the day speaks for itself.
      const travels = peek === null && mine?.state.flight && mine.state.playing, whole = peek === null && (travels ? now.away > .5 : mine?.state.playing ? now.away === 1 : all), i = peek ?? (travels ? nearest(now.at) : chosen), stop = stops.find((one) => one.i === i && one.run && peek === null);
      const key = `${i}|${whole ? "a" : travels ? "t" : "r"}|${stop ? "s" : ""}`;
      if (key === shown) return;
      shown = key;
      const words = whole ? wordsOfAll(record) : travels ? { title: wordsOfYear(years.find((one) => one.name === yearOf(record, record.days[i]))), text: "" } : stop ? wordsOfRun(record, stop.run) : wordsOf(record, i);
      const named = stops.find((one) => one.i === i);
      date.textContent = words.date || dateOf(record, i);
      title.textContent = words.title;
      text.textContent = `${!whole && !travels && named && !named.run && named.kind !== "new" ? `${named.label}. ` : ""}${words.text}`;
      // Every night has a page of its own on the desk; a journey and the whole record have none.
      around.classList.toggle("is-away", Boolean(whole || travels));
      around.setAttribute("href", `#time%20machine/${isoAt(record.from, record.days[i].n)}`);
      around.setAttribute("aria-label", `The nights around ${dateOf(record, i)}`);
      cursor.style.setProperty("left", `${(record.days[i].n + .5) / (record.days.at(-1).n + 1) * 100}%`);
      rail.setAttribute("aria-valuenow", i + 1);
      rail.setAttribute("aria-valuetext", `${dateOf(record, i)}. ${words.title}`);
      [...chips.children].forEach((chip, k) => chip.setAttribute("aria-pressed", String(!travels && (stops[k] ? !whole && stops[k].i === i : whole))));
    };
    const nearest = (at) => { let low = 0, high = record.days.length - 1; while (low < high) { const half = (low + high) >> 1; if (record.days[half].n < at) low = half + 1; else high = half; } return low && at - record.days[low - 1].n < record.days[low].n - at ? low - 1 : low; };
    const lit = () => { if (!mine) return; mine.now.chosen = peek === null ? null : mine.scene.row(peek); mine.state.held = peek !== null || !mine.state.playing || !mine.state.flight ? .9 : .35; };
    const go = (i, away = 0) => {
      picked = true; chosen = i; peek = null; all = away === 1;
      if (!mine) return say({});
      const years_ = Math.abs(record.days[i].n - mine.now.at) / 365;
      mine.fly({ at: record.days[i].n, away }, Math.min(2.8, .5 + years_ * .7));
      mine.state.flight.high = years_ > 1;
      lit(); shown = null; say(mine.now);
    };
    function rest() { if (!mine) return; mine.state.playing = false; mine.state.flight = null; chosen = nearest(mine.now.at); all = mine.now.away > .5; buttons(); lit(); shown = null; mine.wake(); }
    function resume() { mine.state.playing = true; mine.state.left = 0; buttons(); lit(); shown = null; mine.wake(); }
    const buttons = () => { if (play) play.textContent = mine.state.playing ? "Pause" : "Play the years"; told.setAttribute("aria-live", mine?.state.playing ? "off" : "polite"); };
    const pick = (i, away) => { if (mine) mine.state.playing = false; go(i, away); buttons(); };

    function furnish() {
      stops = stopsOf(record); years = yearsOf(record);
      const last = record.days.at(-1).n + 1;
      chips.replaceChildren(...[...stops.map((stop) => el("button", { type: "button", "aria-pressed": "false", onclick: () => pick(stop.i) }, el("b", { text: stop.run ? `${yearOf(record, record.days[stop.run[0]])} to ${yearOf(record, record.days[stop.run[1]])}` : dateOf(record, stop.i).replace(/^(\d+) (\w{3})\w*/, "$1 $2") }), ` ${stop.label}`)),
        mine ? el("button", { type: "button", "aria-pressed": "false", onclick: () => pick(record.days.length - 1, 1), text: "The whole record" }) : null].filter(Boolean));
      names.replaceChildren(...years.slice(1).map(({ name }) => { const tag = el("span", { text: name }); tag.style.setProperty("left", `${(Date.parse(`${name}-01-01T00:00:00Z`) - Date.parse(`${record.from}T00:00:00Z`)) / DAY / last * 100}%`); return tag; }));
      rail.setAttribute("aria-valuemax", record.days.length);
      if (mine) { mine.state.plan = journey(record, stops); }
      map(line, record, ink);
      table.replaceChildren(table.firstElementChild, el("div", { class: "w-years-table", role: "region", tabindex: "0", "aria-label": "Year by year" }, el("table", null, el("thead", null, el("tr", null, ["Year", "Days published", "Days cash cost more than the Fed paid", "Dearest day", "That day, against the Fed's rate"].map((name) => el("th", { scope: "col", text: name })))),
        el("tbody", null, [...years].reverse().map((year) => { const by = gap(record.days[year.top]); return el("tr", null, el("th", { scope: "row", text: year.name }), el("td", { text: year.of }), el("td", { text: year.over || "None" }), el("td", { text: dateOf(record, year.top) }), el("td", { text: by ? `${far(Math.abs(by))} ${by > 0 ? "above" : "below"}` : "The same" })); })))),
        termsOf(record.sources, "Sources and terms"));
    }
    furnish();

    if (mine) {
      const { state, now, canvas } = mine;
      canvas.classList.remove("is-behind");
      // The canvas runs from the top of the page to the end of this part, and the view is composed for the free part of it.
      const fit = () => { const box = holder.getBoundingClientRect(), free = window_.getBoundingClientRect(), tall = box.bottom + scrollY; mine.canvas.style.height = `${Math.round(tall)}px`; mine.canvas.style.setProperty("--w-panel", `${Math.round(box.bottom - free.bottom)}px`); mine.into = [free.left / innerWidth, (free.top + scrollY) / tall, free.width / innerWidth, free.height / tall]; map(line, record, ink); mine.wake(); };
      const watch = new ResizeObserver(fit);
      watch.observe(holder);
      state.into = () => mine.into;
      state.tell = (at) => { if (state.playing && !state.flight && peek === null) chosen = nearest(at.at); lit(); say(at); };
      state.step = 0;
      state.left = state.plan[0].stay;
      now.at = state.plan[0].at;
      chosen = nearest(now.at);
      const over = (event) => { const box = mine.canvas.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top, box]; };
      const feel = (event) => {
        if (event.pointerType === "touch") return;
        const [x, y, box] = over(event), r = event.target.closest("a, button, .w-panel") ? null : mine.scene.under(x, y);
        state.hand = [x / box.width * 2 - 1, y / box.height * 2 - 1];
        peek = r === null ? null : mine.scene.day(r);
        lit(); mine.wake();
      };
      const away = () => { peek = null; state.hand = [0, 0]; lit(); mine.wake(); };
      const press = (event) => { if (event.target.closest("a, button, .w-panel")) return; const [x, y] = over(event), r = mine.scene.under(x, y); if (r !== null) pick(mine.scene.day(r)); };
      const part = holder.closest("section") || holder;
      part.addEventListener("pointermove", feel); part.addEventListener("pointerleave", away); part.addEventListener("click", press);
      drops.push(() => { watch.disconnect(); part.removeEventListener("pointermove", feel); part.removeEventListener("pointerleave", away); part.removeEventListener("click", press); state.playing = false; mine.canvas.remove(); if (page === mine) page = null; });
      fit();
    } else {
      holder.classList.add("is-flat");
      new ResizeObserver(() => map(line, record, ink)).observe(line);
    }

    // The low line is a slider: a press or a drag chooses a day, the arrow keys walk from day to day.
    const at = (event) => { const box = rail.getBoundingClientRect(); return nearest(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * record.days.at(-1).n); };
    rail.addEventListener("pointerdown", (event) => { rail.setPointerCapture(event.pointerId); pick(at(event)); });
    rail.addEventListener("pointermove", (event) => {
      if (event.buttons) { const i = at(event); if (i !== chosen || all) { picked = true; chosen = i; peek = null; all = false; if (mine) { mine.state.flight = null; mine.fly({ at: record.days[i].n, away: 0 }, .35); } lit(); shown = null; say(mine?.now || {}); } }
      else if (event.pointerType === "mouse") { peek = at(event); lit(); if (mine) mine.wake(); else say({}); }
    });
    rail.addEventListener("pointerleave", () => { peek = null; lit(); if (mine) mine.wake(); else say({}); });
    rail.addEventListener("keydown", (event) => {
      const last = record.days.length - 1, to = { ArrowLeft: chosen - 1, ArrowDown: chosen - 1, ArrowRight: chosen + 1, ArrowUp: chosen + 1, PageDown: chosen - 21, PageUp: chosen + 21, Home: 0, End: last }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      pick(Math.max(0, Math.min(last, to)));
    });
    // The board may know a newer day. Whoever still stands on the newest day goes along with it; a day the reader chose stays.
    built = () => {
      const longer = later(first, board), newest = !picked && !all && chosen === record.days.length - 1 && !mine?.state.flight;
      if (longer.days.length === record.days.length || gone) return;
      if (mine && !mine.renew(longer)) return;
      record = longer; furnish();
      if (newest) { chosen = record.days.length - 1; if (mine) mine.now.at = record.days[chosen].n; }
      shown = null; say(mine?.now || {});
    };
    buttons(); lit(); say(mine?.now || {});
    built();
    return record;
  }).catch(() => { if (!gone) holder.classList.add("is-silent"); });
  return { drop, board: later_ };
}
