// Every public series on file. A card is one record over its whole length, drawn from the outline the site carries. Pressing
// it lays the record on the clock above, where up to four are read on the same days, each from the public API's full answer.
import { calm, choices, el, file, longDate, onWidth, phone, svg } from "./dom.js";
import { again, ask, why } from "./rates.js";
import { brief, dayOf, isoOf, lastPlace, lastWhere, monthsOn, termsOf } from "./strips.js";

const FILE = "/research-ui/explore/series.json", MOST = 4, TALL = 116, EDGE = 10;
const START = ["US.NYFED.EFFR_MEDIAN", "EA.ECB.DFR", "JP.BOJ.TONA"];
export const SPANS = [["all", "All years"], ["3653", "10 years"], ["1826", "5 years"], ["365", "1 year"], ["92", "3 months"]];
// The days that may pass between two figures before the line is broken: a long holiday for a daily record, two periods for
// the others. A rate a central bank sets stands until the next one, so its line is never broken.
const REACH = { P1D: 12, P1W: 16, P2W: 32, P4W: 90, P1M: 63 };

// ------------------------------------------------------------------ the file
export function read(made) {
  const { columns, groups, places, sources, units, cadences, levels } = made;
  const all = made.rows.map((row) => {
    const one = Object.fromEntries(columns.map((name, i) => [name, row[i]])), group = groups[one.group][0], [place, sign] = places[one.place];
    const standing = group === "rates";
    return { ...one, place, sign, group, unit: units[one.unit], source: sources[one.source], standing, reach: standing ? Infinity : REACH[cadences[one.cadence]] ?? Infinity, drawn: [one.from, one.to, one.low, one.high] };
  });
  return { all, by: new Map(all.map((one) => [one.id, one])), groups, sources, levels, steps: made.steps, figures: all.reduce((sum, one) => sum + one.figures, 0) };
}
// The name beside its country says the country once.
export const short = (one) => { const rest = one.name.replace(one.place === "United States" ? /^US / : one.place === "United Kingdom" ? /^UK / : new RegExp(`^${one.place} `), ""); return rest[0].toUpperCase() + rest.slice(1); };
export const matches = (one, words) => { const text = `${one.name} ${one.place} ${one.id} ${one.source.source}`.toLowerCase(); return words.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word)); };

// Sixty steps of the lowest and the highest figure, as days and values. A step without a figure has none here either.
// They are read against the days and the figures they were written from, also when a newer figure has come since.
export function outlineOf(one, { levels, steps }) {
  const [from, to, low, high] = one.drawn ?? [one.from, one.to, one.low, one.high], at = (letter) => low + levels.indexOf(letter) / 63 * (high - low), points = [];
  for (let i = 0; i < steps; i += 1) {
    const pair = one.outline.slice(2 * i, 2 * i + 2);
    if (pair !== "..") points.push([from + (to - from) * (i + .5) / steps, low === high ? low : at(pair[0]), low === high ? low : at(pair[1])]);
  }
  return points;
}

// ------------------------------------------------------------------ words
const whole = (n) => n.toLocaleString("en-US");
const trim = (value, digits) => Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const minus = (value, text) => (value < 0 && /[1-9]/.test(text) ? `\u2212${text}` : text);
export function money(millions, sign) {
  const size = Math.abs(millions), [value, digits, word] = size >= 999500 ? [size / 1e6, 2, " trillion"] : size >= 1000 ? [size / 1e3, size >= 99950 ? 0 : 1, " billion"] : size ? [size, size >= 99.5 ? 0 : 1, " million"] : [0, 0, ""];
  return minus(millions, `${sign}${trim(value, digits)}${word}`);
}
export function valueText(one, value) {
  if (one.words) return one.words(value);
  if (one.unit === "local_currency_millions") return money(value, one.sign);
  if (one.unit === "count") return trim(value, 0);
  if (one.unit === "ratio") return `${trim(value * 100, 0)}%`;
  if (one.unit === "index_points") return trim(value, value < 10 ? 4 : 2);
  const rate = one.unit === "basis_points" ? value / 100 : value, third = one.standing && Math.abs(rate * 100 - Math.round(rate * 100)) > 1e-6;
  return `${minus(rate, trim(rate, third ? 3 : 2))}%`;
}
export function movedText(one, from, to) {
  const by = to - from, rise = by > 0 ? "+" : "";
  if (one.unit === "local_currency_millions") return by ? `${rise}${money(by, one.sign)}` : "no change";
  if (one.unit === "count") return by ? `${rise}${minus(by, trim(by, 0))}` : "no change";
  if (one.unit === "index_points") return by ? `${rise}${minus(by, trim(by, Math.abs(to) < 10 ? 4 : 2))}` : "no change";
  const points = Math.round(by * (one.unit === "basis_points" ? 1 : one.unit === "ratio" ? 1e4 : 100) * 10) / 10;
  return points ? `${rise}${minus(points, trim(points, Number.isInteger(points) ? 0 : 1))} bp` : "no change";
}

// ------------------------------------------------------------------ one record read by day
// The latest figure on or before a day, while it still stands for that day; -1 where the record has none.
export function on(points, day, reach) {
  let low = 0, high = points.length;
  while (low < high) { const mid = low + high >> 1; if (points[mid][0] <= day) low = mid + 1; else high = mid; }
  return low && day - points[low - 1][0] <= reach ? low - 1 : -1;
}
// What the whole record says about one of its figures.
export function standingOf(points) {
  const values = points.map(([, value]) => value).sort((a, b) => a - b), low = points.find(([, value]) => value === values[0]), high = points.find(([, value]) => value === values.at(-1));
  const below = (value) => { let from = 0, to = values.length; while (from < to) { const mid = from + to >> 1; if (values[mid] < value) from = mid + 1; else to = mid; } return from; };
  return { low, high, below, again: [values[1] === values[0], values.at(-2) === values.at(-1)] };
}
export function recordWords(one, points, sum, i) {
  const [, value] = points[i], many = `its ${whole(points.length)} figures since ${longDate(isoOf(points[0][0]))}`, share = sum.below(value) / points.length * 100;
  const end = ([day, was], often) => `${valueText(one, was)}${often ? ", first" : ""} on ${longDate(isoOf(day))}`, ends = `Lowest ${end(sum.low, sum.again[0])}; highest ${end(sum.high, sum.again[1])}.`;
  if (sum.low[1] === sum.high[1]) return `It has been the same in all ${many.slice(4)}.`;
  if (value === sum.high[1]) return `None of ${many} is higher. ${ends}`;
  if (value === sum.low[1]) return `None of ${many} is lower. ${ends}`;
  return `Higher than ${share >= 99.5 ? "over 99" : share < 1 ? "under 1" : Math.round(share)}% of ${many}. ${ends}`;
}

// The line of a record inside a window, in pixels. Where many days share a pixel, the pixel shows the lowest and the highest.
export function trace(points, { from, to, wide, tall, low, high, reach, standing }) {
  const x = (day) => (day - from) / (to - from || 1) * wide, y = (value) => (high > low ? EDGE + (high - value) / (high - low) * (tall - 2 * EDGE) : tall / 2), put = (n) => +n.toFixed(2);
  let d = "", last = null, left = 0;
  const start = Math.max(0, points.findIndex(([day]) => day >= from) - 1), end = lastPlace(points, ([day]) => day <= to);
  if (points.findIndex(([day]) => day >= from) < 0 && !standing) return "";
  const step = (day, bottom, top = bottom) => {
    const px = Math.max(-2, x(day)), near = last === null || Math.abs(top - left) < Math.abs(bottom - left) ? [top, bottom] : [bottom, top];
    if (last === null || day - last > reach) d += `M${put(px)} ${put(y(near[0]))}`;
    else d += standing ? `H${put(px)}V${put(y(near[0]))}` : `L${put(px)} ${put(y(near[0]))}`;
    if (near[1] !== near[0]) d += `V${put(y(near[1]))}`;
    last = day; left = near[1];
  };
  if (points[0]?.length === 3) { for (let i = start; i <= end; i += 1) step(points[i][0], points[i][1], points[i][2]); return d; }
  for (let i = start; i <= end;) {
    const px = Math.round(x(points[i][0])), day = points[i][0];
    let next = i, bottom = Infinity, top = -Infinity;
    while (next <= end && Math.round(x(points[next][0])) === px && (next === i || points[next][0] - points[next - 1][0] <= reach)) { bottom = Math.min(bottom, points[next][1]); top = Math.max(top, points[next][1]); next += 1; }
    step(day, bottom, top);
    const [closes, value] = points[next - 1];
    if (next - i > 1 && value !== left) { d += `V${put(y(value))}`; left = value; }
    last = closes;
    i = next;
  }
  if (standing && end >= 0 && end === points.length - 1 && x(last) < wide) d += `H${put(x(Math.min(to, last)))}`;
  return d;
}
// ------------------------------------------------------------------ the drawing
export async function drawRecords(holder) {
  const record = read(await file(FILE)), { by } = record, full = new Map(), failed = new Map(), sums = new Map();
  let bench = START.filter((id) => by.has(id)), first = bench[0], span = "all", one = false, held = null, chosen = null, shown = null, timer = 0, group = "long", words = "", open = false, wide = 0, view = { from: 0, to: 1 };

  // ---- the clock above
  const date = el("strong", { class: "x-date" }), says = el("p", { class: "x-says" }), also = el("p", { class: "x-also" });
  const play = el("button", { type: "button", class: "x-go", text: "Play the years", onclick: () => (timer ? stop() : run()) });
  const hold = el("button", { type: "button", class: "x-hold", "aria-pressed": "false", text: "Compare from this day", onclick: () => { held = held === null ? shown : null; tell(); } });
  const spans = el("div", { class: "x-spans" }), scale = el("button", { type: "button", class: "x-hold", "aria-pressed": "false", text: "One scale for all", onclick: () => { one = !one; lines(); } });
  const years = el("div", { class: "x-lane", role: "slider", tabindex: "0", "aria-label": "Day on the clock" });
  const stage = el("div", { class: "x-dated x-bench" }, el("div", { class: "x-day-row is-months" }, el("b"), years, el("span")));
  const from = el("p", { class: "x-foot" });
  let rows = [];

  const pointsOf = (id) => full.get(id) || outlineOf(by.get(id), record), low = (p) => p[1], high = (p) => p[2] ?? p[1];
  const seen = (points, standing) => { const inside = points.filter(([day]) => day >= view.from && day <= view.to), before = standing ? lastWhere(points, ([day]) => day < view.from) : null; return before ? [before, ...inside] : inside; };

  function load(id) {
    if (full.has(id) || !by.has(id)) return;
    failed.delete(id);
    ask(`rates/series/${id}?days=12000`).then((answer) => {
      const points = answer.observations.map(([iso, value]) => [dayOf(iso), value]);
      if (!points.length) throw new Error(`${id} came back empty`);
      full.set(id, points); sums.set(id, standingOf(points));
      Object.assign(by.get(id), { from: points[0][0], to: points.at(-1)[0], latest: points.at(-1)[1], figures: points.length });
    }).catch((error) => { failed.set(id, error); }).finally(() => { if (bench.includes(id)) clock(); });
  }
  // The window of the clock: from the oldest record on it, or the chosen number of days back from the newest.
  function clock() {
    const to = Math.max(...bench.map((id) => by.get(id).to)), oldest = Math.min(...bench.map((id) => by.get(id).from)), was = view;
    view = { to, from: span === "all" ? oldest : Math.max(oldest, to - Number(span)) };
    if (chosen === null || chosen > view.to || chosen < view.from || shown === was.to) { chosen = view.to; shown = chosen; }
    if (held !== null && (held < view.from || held > view.to)) held = null;
    lines();
  }
  function lay(id) {
    stop();
    if (bench.includes(id)) { if (bench.length > 1) { bench = bench.filter((other) => other !== id); if (first === id) first = bench.at(-1); } } else {
      bench = [...bench.slice(bench.length >= MOST ? 1 : 0), id];
      first = id;
      // A short record would be a speck on a clock of decades: the clock comes closer until it can be read.
      const length = by.get(id).to - by.get(id).from + 1, oldest = Math.min(...bench.map((other) => by.get(other).from)), whole = span === "all" ? by.get(id).to - oldest : Number(span);
      if (length < whole * .12) span = [...SPANS].reverse().find(([key]) => key === "all" || Number(key) >= length * .9)[0];
    }
    build(); cards(); load(id);
  }
  function build() {
    rows.forEach((row) => row.node.remove());
    rows = bench.map((id) => {
      const it = by.get(id), path = svg("path", { class: "x-main" }), face = svg("svg", { "aria-hidden": "true", focusable: "false" }, path);
      const top = el("small", { class: "x-peak" }), base = el("small", { class: "x-floor" }), value = el("span", { class: "x-value" }), moved = el("small", { class: "x-moved" });
      const lane = el("div", { class: "x-lane" }, face, top, base);
      lane.style.setProperty("--x-lane", `${TALL}px`);
      const node = el("div", { class: "x-day-row", "data-id": id }, el("b", null, short(it), el("small", { text: it.place }), bench.length > 1 ? el("button", { type: "button", class: "x-off", "aria-label": `Take ${it.name} off the clock`, text: "Take off", onclick: () => lay(id) }) : null), lane, el("span", { class: "x-day-cell" }, value, moved));
      stage.append(node);
      return { id, it, node, path, top, base, value, moved, face };
    });
    spans.replaceChildren(choices("Years on the clock", SPANS, span, (key) => { stop(); span = key; clock(); }));
    from.replaceChildren(...[...new Map(bench.map((id) => [by.get(id).source.text, by.get(id).source])).values()].map(({ text, href }) => [text, " ", href ? el("a", { href, text: "Terms" }) : null, " "]).flat().filter(Boolean));
    clock();
  }
  function lines() {
    if (!wide || !rows.length) return;
    const same = rows.length > 1 && rows.every(({ it }) => it.unit === "%" || it.unit === "basis_points");
    scale.disabled = !same;
    if (!same) one = false;
    scale.setAttribute("aria-pressed", String(one));
    const unit = ({ it }) => (it.unit === "basis_points" ? .01 : 1), reach = rows.map((row) => { const points = seen(pointsOf(row.id), row.it.standing); return points.length ? [Math.min(...points.map(low)), Math.max(...points.map(high))] : null; });
    const all = one ? reach.map((ends, i) => ends?.map((value) => value * unit(rows[i]))).filter(Boolean) : null;
    rows.forEach((row, i) => {
      const ends = all?.length ? [Math.min(...all.map(([a]) => a)), Math.max(...all.map(([, b]) => b))].map((value) => value / unit(row)) : reach[i], done = full.has(row.id);
      row.face.setAttribute("viewBox", `0 0 ${wide} ${TALL}`);
      row.node.classList.toggle("is-outline", !done);
      if (!ends) { row.path.setAttribute("d", ""); row.top.textContent = "No figure in these years"; row.base.textContent = ""; return; }
      row.path.setAttribute("d", trace(pointsOf(row.id), { ...view, wide, tall: TALL, low: ends[0], high: ends[1], reach: done ? row.it.reach : Infinity, standing: row.it.standing && done }));
      const end = (value) => (one ? `${minus(value * unit(row), trim(value * unit(row), 2))}%` : valueText(row.it, value));
      row.top.textContent = end(ends[1]);
      row.base.textContent = ends[0] === ends[1] ? "" : end(ends[0]);
    });
    const days = view.to - view.from + 1;
    stage.style.setProperty("--days", days);
    years.replaceChildren(...monthsOn(isoOf(view.from), days, wide).map((mark) => { const name = el("span", { text: mark.name }); name.style.setProperty("left", `${mark.n / days * 100}%`); return name; }));
    tell();
  }
  function tell() {
    const day = shown, row = rows.find(({ id }) => id === first) || rows[0], points = full.get(row.id), i = points ? on(points, day, row.it.reach) : -1;
    stage.style.setProperty("--day", day - view.from);
    stage.classList.toggle("is-held", held !== null);
    if (held !== null) stage.style.setProperty("--held", held - view.from);
    date.textContent = brief(isoOf(day));
    says.textContent = i >= 0 ? `${row.it.name}: ${valueText(row.it, points[i][1])}.` : `${row.it.name}.`;
    const then = held !== null && points ? on(points, Math.min(held, day), row.it.reach) : -1, now = held !== null && points ? on(points, Math.max(held, day), row.it.reach) : -1;
    if (failed.has(row.id)) also.replaceChildren(why(failed.get(row.id)).replace("Nothing is drawn in its place.", "The line is its outline only."), " ", again(() => load(row.id)));
    else also.textContent = !points ? `Reading its ${whole(row.it.figures)} figures from the public API.` : held !== null && held !== day && then >= 0 && now >= 0 ? `${valueText(row.it, points[then][1])} on ${longDate(isoOf(points[then][0]))}, ${valueText(row.it, points[now][1])} on ${longDate(isoOf(points[now][0]))}. Each row also says how far it moved.` : i >= 0 ? recordWords(row.it, points, sums.get(row.id), i) : `Its record runs from ${longDate(isoOf(row.it.from))} to ${longDate(isoOf(row.it.to))}.`;
    for (const { id, it, node, value, moved } of rows) {
      const mine = full.get(id), at = mine ? on(mine, day, it.reach) : -1;
      node.classList.toggle("is-read", id === row.id);
      value.textContent = at >= 0 ? valueText(it, mine[at][1]) : mine ? "No figure" : valueText(it, it.latest);
      value.className = `x-value${at < 0 && mine ? " is-none" : ""}`;
      const a = held !== null && mine ? on(mine, Math.min(held, day), it.reach) : -1, b = held !== null && mine ? on(mine, Math.max(held, day), it.reach) : -1;
      moved.textContent = held !== null && held !== day ? (a >= 0 && b >= 0 ? movedText(it, mine[a][1], mine[b][1]) : "no two figures") : at >= 0 && mine[at][0] !== day ? `on ${brief(isoOf(mine[at][0]), isoOf(mine[at][0]).slice(0, 4) !== isoOf(day).slice(0, 4))}` : mine ? "" : `on ${brief(isoOf(it.to))}`;
    }
    hold.textContent = held === null ? "Compare from this day" : `Stop comparing from ${brief(isoOf(held))}`;
    hold.setAttribute("aria-pressed", String(held !== null));
    for (const [name, value] of [["aria-valuemin", view.from], ["aria-valuemax", view.to], ["aria-valuenow", day], ["aria-valuetext", `${brief(isoOf(day))}. ${says.textContent} ${also.textContent}`]]) years.setAttribute(name, value);
  }
  const choose = (day) => { chosen = shown = Math.max(view.from, Math.min(view.to, day)); tell(); };
  function stop() { clearTimeout(timer); timer = 0; play.textContent = "Play the years"; }
  function run() {
    const every = calm() ? 260 : 33, by = Math.max(1, (view.to - view.from) / (11000 / every));
    let day = shown >= view.to ? view.from : shown;
    play.textContent = "Stop";
    const next = () => { if (!stage.isConnected || day >= view.to) { choose(view.to); return stop(); } day += by; choose(Math.round(day)); timer = setTimeout(next, every); };
    timer = setTimeout(next, 120);
  }
  const under = (event) => { const box = years.getBoundingClientRect(), part = (event.clientX - box.left) / box.width; return part >= -.01 && part <= 1.01 ? Math.round(view.from + Math.max(0, Math.min(1, part)) * (view.to - view.from)) : null; };
  const rowAt = (event) => { const id = event.target.closest?.("[data-id]")?.dataset.id; if (id) first = id; };
  // A mouse previews the day under it and goes back to the chosen one. A press, or a finger's drag, chooses.
  stage.addEventListener("pointermove", (event) => {
    if (timer || !rows.length) return;
    const day = under(event);
    rowAt(event);
    if (event.pointerType === "mouse" && !event.buttons) { shown = day ?? chosen; tell(); } else if (day !== null) choose(day);
  });
  stage.addEventListener("pointerleave", () => { if (!timer && shown !== chosen) { shown = chosen; tell(); } });
  stage.addEventListener("pointerdown", (event) => { if (event.target.closest("button")) return; const day = under(event); stop(); rowAt(event); if (day !== null) choose(day); });
  years.addEventListener("keydown", (event) => {
    const points = full.get(first), at = points ? on(points, chosen, Infinity) : -1, move = { ArrowLeft: -1, ArrowRight: 1, PageUp: -21, PageDown: 21 }[event.key], line = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (line) { first = bench[Math.max(0, Math.min(bench.length - 1, bench.indexOf(first) + line))]; event.preventDefault(); stop(); tell(); }
    else if (move && points) { event.preventDefault(); stop(); choose(points[Math.max(0, Math.min(points.length - 1, at + move))][0]); }
    else if (event.key === "Home" || event.key === "End") { event.preventDefault(); stop(); choose(event.key === "Home" ? view.from : view.to); }
  });

  // ---- the cards below
  const grid = el("div", { class: "x-cards" }), tally = el("span", { class: "x-tally", "aria-live": "polite" }), rest = el("button", { type: "button", class: "x-hold", onclick: () => { open = !open; cards(); } });
  const type = el("input", { type: "search", class: "x-type ph-no-capture", placeholder: "Find a series", "aria-label": "Find a series", autocomplete: "off", spellcheck: "false", oninput: () => { words = type.value; open = false; cards(); } });
  const groups = [["long", "Longest records"], ...record.groups, ["all", "All"]];
  const chips = choices("Which series", groups, group, (key) => { group = key; words = type.value = ""; open = false; cards(); });
  const long = [...record.all].sort((a, b) => a.from - b.from || b.figures - a.figures).slice(0, 24);
  const card = (it) => {
    const path = svg("path", { d: trace(outlineOf(it, record), { from: it.from, to: it.to, wide: 200, tall: 46, low: it.low, high: it.high, reach: Infinity, standing: it.standing }) });
    return el("button", { type: "button", class: "x-card", "aria-pressed": String(bench.includes(it.id)), onclick: () => { lay(it.id); if (bench.includes(it.id) && part.getBoundingClientRect().top < -160) part.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }); } },
      el("small", { text: it.place }), el("b", { text: short(it) }), svg("svg", { viewBox: "0 0 200 46", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" }, path), el("span", null, el("strong", { text: valueText(it, it.latest) }), el("small", { text: brief(isoOf(it.to)) })));
  };
  function cards() {
    const list = words.trim() ? record.all.filter((it) => matches(it, words)) : group === "long" ? long : group === "all" ? record.all : record.all.filter((it) => it.group === group), room = phone() ? 8 : 24;
    grid.replaceChildren(...(open ? list : list.slice(0, room)).map(card));
    if (!list.length) grid.append(el("p", { class: "x-read", text: "No series on file has those words." }));
    tally.textContent = `${whole(list.length)} of ${whole(record.all.length)} series`;
    chips.classList.toggle("is-idle", Boolean(words.trim()));
    rest.hidden = list.length <= room;
    rest.textContent = open ? "Show fewer" : `Show all ${whole(list.length)}`;
  }

  const part = el("div", { class: "x-days" },
    el("div", { class: "x-told is-records" }, el("div", null, date, says, also), el("div", { class: "x-does" }, play, hold)),
    el("div", { class: "x-bar" }, spans, scale), stage, from,
    el("div", { class: "x-bar is-shelf" }, chips, el("div", { class: "x-does" }, type, tally)), grid, el("div", { class: "x-more" }, rest),
    el("p", { class: "x-foot", text: `${whole(record.all.length)} series from ${whole(new Set(record.sources.map(({ source }) => source)).size)} publishers, with ${whole(record.figures)} dated figures. A card shows a whole record in sixty steps, each from the lowest to the highest figure published in it. On the clock every published day is drawn, from the public API.` }),
    termsOf(record.sources));
  holder.replaceChildren(part);
  holder.classList.add("is-drawn");
  onWidth(years, (width) => { wide = width; lines(); });
  build(); cards(); bench.forEach(load);
  // The newest figure of every series, where the public catalogue has a later one than the site's own file.
  ask("rates").then((answer) => {
    for (const market of answer.markets) for (const now of market.instruments) { const it = by.get(now.instrument_id); if (it && !full.has(it.id) && now.value !== null && now.asof && dayOf(now.asof) > it.to) Object.assign(it, { to: dayOf(now.asof), latest: now.value }); }
    cards();
  }).catch(() => { /* the file's own figures stand, each with its date */ });
  return { lay };
}
