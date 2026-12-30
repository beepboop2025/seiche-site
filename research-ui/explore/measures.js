// Every measure of the dollar board, each at its place among its own last three years. One mark is one measure; the
// further it stands from the middle, the less usual its latest figure is for that measure. Measures in different units
// share the drawing because only their places are drawn. The figures and places are the board's own.
import { aloud, el, longDate, onWidth, still, svg } from "./dom.js";
import { dollars, isPublic } from "./funding-days.js";
import { lastWhere } from "./strips.js";

// A step back is counted in published figures, as the board counts it: the figure before is not always the day before.
const PERIODS = { daily: { figures: "daily figures", steps: [["1d", "since the figure before"], ["20d", "over 20 figures"]] }, weekly: { figures: "weekly figures", steps: [["1w", "since the figure before"], ["13w", "over 13 figures"]] }, monthly: { figures: "monthly figures", steps: [["1m", "since the figure before"], ["12m", "over 12 figures"]] } };
const GROUPS = { policy_corridor: "Overnight cash against the Fed\u2019s rates", secured_distributions: "Overnight loans against Treasuries, in detail", repo_segments: "The three repo venues", unsecured_funding: "Company paper", bills_cash_curve: "Treasury bills", liquidity_buffers: "Cash at the Fed", mmf_plumbing: "Money funds" };

// The board's own names with their abbreviations written out.
const LONG = [[/^MMF\b/, "Money fund"], [/\bMMF\b/g, "money fund"], [/^Money-market-fund\b/, "Money fund"], [/\bTRI\b/g, "Tri-party"], [/\b3m\b/g, "3-month"], [/\b4w\b/g, "4-week"], [/\bCP\b/g, "commercial paper"], [/\bP99-P01\b/, "99th to 1st percentile"], [/\bP99\b/, "99th percentile"], [/reserves-plus-RRP/, "reserves plus ON RRP"], [/displayed segment volume/, "the three venues\u2019 volume"], [/^Comparable reported repo-segment volume$/, "Repo volume of the venues together"]];
export const nameOf = (label) => LONG.reduce((text, [short, long]) => text.replace(short, long), label);

// ------------------------------------------------------------------ the figures, without a browser

const minus = (text) => text.replace(/^-/, "\u2212"), trim = (value, digits) => minus(value.toFixed(digits));
export function valueText(value, unit, share = false) {
  if (unit === "$B") return `${value < 0 ? "\u2212" : ""}${dollars(Math.abs(value))}`;
  if (unit === "bp") return `${value > 0 ? "+" : ""}${trim(value, Number.isInteger(value) ? 0 : 1)} basis point${Math.abs(value) === 1 ? "" : "s"}`;
  if (unit === "%") return `${trim(value, share ? 1 : 2)}%`;
  return trim(value, 2);
}
const moveText = (value, unit) => (Math.abs(value) < .0005 ? "unchanged" : unit === "$B" ? `${value > 0 ? "up" : "down"} ${dollars(Math.abs(value))}`
  : `${value > 0 ? "up" : "down"} ${unit === "bp" ? `${+Math.abs(value).toFixed(1)} basis point${Math.abs(value) === 1 ? "" : "s"}` : unit === "percentage points" ? `${Math.abs(value).toFixed(1)} percentage point${Math.abs(value).toFixed(1) === "1.0" ? "" : "s"}` : Math.abs(value).toFixed(2)}`);

// The board's cards as one list. A card without a figure or without enough history has no place, so it is named, not drawn.
export function measuresOf(board) {
  const sections = isPublic(board) && board.engines.money_market.sections;
  if (!Array.isArray(sections)) return null;
  const list = [], without = [], seen = new Set();
  for (const section of sections) for (const card of section.metrics || section.cards || Object.values(section).find(Array.isArray) || []) {
    if (!Number.isFinite(card.value) || !Number.isFinite(card.percentile_3y) || !card.asof) { without.push(nameOf(card.label)); continue; }
    const same = [nameOf(card.label), card.asof, card.value].join();      // a rate that two sections of the board both print is one measure
    if (seen.has(same)) continue;
    seen.add(same);
    const period = PERIODS[card.cadence] || PERIODS.daily, [years, unit] = String(card.percentile_window).split("-");
    list.push({
      id: card.id, group: section.id, name: nameOf(card.label), label: card.label, value: valueText(card.value, card.unit, card.change_unit === "percentage points"), on: card.asof, place: card.percentile_3y, of: card.percentile_3y_n, figures: period.figures,
      span: Number(years) ? `${years} ${unit}${years === "1" ? "" : "s"}` : null, what: card.explanation, source: card.source,
      moves: period.steps.filter(([key]) => Number.isFinite(card[`change_${key}`])).map(([key, words]) => `${moveText(card[`change_${key}`], card.change_unit)} ${words}`),
    });
  }
  return list.length ? { list, without, groups: sections.map(({ id, label }) => ({ id, name: GROUPS[id] || label })) } : null;
}
// A place in words. The board counts a figure equal to the newest as half below it, so the share is never rounded up.
export function placeText(one) {
  const high = one.place >= 50, share = Math.floor(high ? one.place : 100 - one.place);
  return `${high ? "Higher" : "Lower"} than ${share}% of its ${one.of ? `${one.of} ` : ""}${one.figures}${one.span ? ` over ${one.span}` : ""}.`;
}
export const matches = (one, words) => { const text = `${one.name} ${one.label} ${one.what} ${one.source}`.toLowerCase(); return words.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word)); };

// Marks along a line that never cover one another: each takes the nearest free height to the middle.
export function spread(places, width, size) {
  const laid = [];
  return places.map((place) => {
    const x = place / 100 * width;
    for (let step = 0; ; step += 1) {
      const y = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * size;
      if (laid.some(([ax, ay]) => (ax - x) ** 2 + (ay - y) ** 2 < size * size - .01)) continue;
      laid.push([x, y]);
      return [x, y];
    }
  });
}

// ------------------------------------------------------------------ the drawing

export function drawMeasures(holder, board) {
  const found = measuresOf(board);
  if (!found) return null;
  const { list, without, groups } = found, order = [...list].sort((a, b) => a.place - b.place);
  let chosen = list.reduce((far, one) => (Math.abs(one.place - 50) > Math.abs(far.place - 50) ? one : far)), shown = chosen, words = "";
  const name = el("strong", { class: "x-date" }), says = el("p", { class: "x-says" }), also = el("p", { class: "x-also" });
  const told = (one) => ({ says: `${one.value} on ${longDate(one.on)}. ${placeText(one)}`, also: `${one.what} ${one.moves.length ? `It is ${one.moves.join(" and ")}.` : ""} Source: ${one.source}.` });
  const find = el("input", { type: "search", class: "x-type ph-no-capture", placeholder: "Find a measure", "aria-label": "Find a measure", autocomplete: "off", spellcheck: "false", oninput: () => { words = find.value; mark(); } }), tally = el("small", { class: "x-tally" });
  const field = el("div", { class: "x-places", role: "slider", tabindex: "0", "aria-label": "Measures from the lowest place to the highest", "aria-valuemin": "1", "aria-valuemax": String(order.length) });
  const lanes = groups.map((group) => {
    const own = list.filter((one) => one.group === group.id), lane = el("div", { class: "x-lane" });
    if (!own.length) return null;
    field.append(el("div", { class: "x-day-row" }, el("b", null, group.name, el("small", { text: `${own.length} measures` })), lane));
    return { own, lane, marks: [] };
  }).filter(Boolean);
  field.prepend(el("div", { class: "x-day-row is-ends", "aria-hidden": "true" }, el("b"), el("div", { class: "x-lane" }, el("span", { text: "Its lowest" }), el("span", { text: "The middle of its own figures" }), el("span", { text: "Its highest" }))));
  const row = (one) => el("li", null, el("button", { type: "button", onclick: () => choose(one) }, el("b", { text: one.name }), el("span", { text: one.value }), el("small", { text: `${Math.floor(one.place >= 50 ? one.place : 100 - one.place)}%` })));
  const ends = (title, some) => el("div", null, el("h3", { text: title }), el("ol", null, some.map(row)));
  const rest = without.length ? `${without.length === 1 ? "One measure has" : `${without.length} measures have`} no figure or too short a history to be placed: ${without.join(", ")}.` : "";
  holder.replaceChildren(el("div", { class: "x-days" }, el("div", { class: "x-told is-measure" }, el("div", null, name, says, also), el("div", { class: "x-does" }, find, tally)), field,
    el("p", { class: "x-keys" }, el("span", null, el("i", { class: "x-bright", "aria-hidden": "true" }), "The stronger the mark, the further from the middle of its own figures")),
    el("div", { class: "x-ends" }, ends("Nearest their highest", [...order].reverse().slice(0, 5)), ends("Nearest their lowest", order.slice(0, 5))),
    el("p", { class: "x-foot", text: `A place is a share of the measure\u2019s own published figures, so measures in dollars, rates and shares can stand side by side. It doesn\u2019t say that a figure is good or bad. ${rest}` })));
  holder.classList.add("is-drawn");
  aloud(field, says);
  still(says, list.map((one) => told(one).says));
  still(also, list.map((one) => told(one).also));

  function tell() {
    const one = shown, said = told(one);
    name.textContent = one.name;
    says.textContent = said.says;
    also.textContent = said.also;
    field.setAttribute("aria-valuenow", String(order.indexOf(one) + 1));
    field.setAttribute("aria-valuetext", `${one.name}. ${said.says}`);
    for (const { marks } of lanes) for (const { one: own, dot } of marks) { dot.classList.toggle("is-on", own === one); dot.classList.toggle("is-held", own === chosen); }
  }
  function mark() {
    let some = 0;
    for (const { marks } of lanes) for (const { one, dot } of marks) { const fits = matches(one, words); some += fits; dot.classList.toggle("is-out", !fits); }
    tally.textContent = words.trim() ? `${some} of ${list.length}` : `${list.length} measures`;
    if (words.trim() && some && !matches(chosen, words)) choose(lastWhere(order, (one) => matches(one, words)));
  }
  function choose(one) { chosen = shown = one; tell(); }
  let near = [];
  onWidth(lanes[0].lane, (width) => {
    const small = width < 520, size = small ? 11 : 13;
    near = [];
    for (const one of lanes) {
      const laid = spread(one.own.map(({ place }) => place), width - size, size), most = Math.max(...laid.map(([, y]) => Math.abs(y))), tall = Math.max(46, 2 * most + size + 20);
      one.lane.style.setProperty("--x-lane", `${tall}px`);
      one.marks = one.own.map((own, i) => {
        const [x, y] = laid[i], cx = x + size / 2, cy = tall / 2 + y, dot = svg("circle", { cx, cy, r: size / 2 - 1.5 });
        dot.style.setProperty("--far", (Math.abs(own.place - 50) / 50).toFixed(3));
        near.push({ own, lane: one.lane, cx, cy });
        return { one: own, dot };
      });
      one.lane.replaceChildren(svg("svg", { width, height: tall, "aria-hidden": "true", focusable: "false" }, svg("path", { class: "x-nought", d: `M${width / 2} 0V${tall}` }), one.marks.map(({ dot }) => dot)));
    }
    mark();
    tell();
  });
  // The mark nearest to the hand, in the lane under it.
  const under = (event) => {
    let best = null, least = 60;
    for (const { own, lane, cx, cy } of near) { if (words.trim() && !matches(own, words)) continue; const box = lane.getBoundingClientRect(), far = Math.hypot(event.clientX - box.left - cx, (event.clientY - box.top - cy)); if (far < least) { least = far; best = own; } }
    return best;
  };
  field.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse") return; const one = under(event) || chosen; if (one !== shown) { shown = one; tell(); } });
  field.addEventListener("pointerleave", () => { if (shown !== chosen) { shown = chosen; tell(); } });
  field.addEventListener("click", (event) => { const one = under(event); if (one) choose(one); });
  field.addEventListener("keydown", (event) => {
    const some = order.filter((one) => matches(one, words)), at = some.indexOf(chosen), last = some.length - 1;
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, PageDown: at - 10, PageUp: at + 10, Home: 0, End: last }[event.key];
    if (to === undefined || !some.length) return;
    event.preventDefault();
    choose(some[Math.max(0, Math.min(last, to))]);
  });
  return { choose: (id) => { const one = list.find((own) => own.id === id); if (one) choose(one); } };
}
