// The price of money, place by place. One tile stands for every place with an official record on file, laid out as on a
// map. A tile says what ten years, the central bank or one night cost there, or how many records are on file and since when.
// Pressing it opens the place: one record over its whole length, or every record as a line from its first day to its last.
// The tiles come from the site's own copy of the record, and the API's catalogue brings the newest figures.
import { calm, choices, el, file, fit, longDate, onWidth, stepping, still, svg } from "./dom.js";
import { again, ask, silent, why } from "./rates.js";
import { on, outlineOf, read, recordWords, short, standingOf, trace, valueText } from "./records.js";
import { brief, dayOf, isoOf, monthsOn, termsOf } from "./strips.js";

const FILE = "/research-ui/explore/series.json";
// Where a place stands on the map: row, column and width, and its address on the money-market desk where it has one.
// A country of the euro area has no address of its own there: its night and its central bank are the euro area's.
export const LANDS = [
  ["The Americas", { Canada: [1, 0, 2, "ca-cad"], "United States": [2, 0, 2, "us-usd"] }],
  ["Europe", {
    "Euro area": [0, 3, 2, "ea-eur"], Norway: [0, 6, 1, "no-nok"], Sweden: [0, 7, 1, "se-sek"], Finland: [0, 8, 1],
    Ireland: [1, 3, 1], "United Kingdom": [1, 4, 2, "uk-gbp"], Denmark: [1, 6, 1, "dk-dkk"], Estonia: [1, 8, 1],
    Netherlands: [2, 5, 1], Germany: [2, 6, 1], Poland: [2, 7, 1, "pl-pln"], Latvia: [2, 8, 1],
    Belgium: [3, 4, 1], Luxembourg: [3, 5, 1], Czechia: [3, 6, 1, "cz-czk"], Slovakia: [3, 7, 1], Lithuania: [3, 8, 1],
    France: [4, 4, 1], Switzerland: [4, 5, 1, "ch-chf"], Austria: [4, 6, 1], Hungary: [4, 7, 1, "hu-huf"],
    Portugal: [5, 3, 1], Spain: [5, 4, 1], Italy: [5, 5, 1], Slovenia: [5, 6, 1], Croatia: [5, 7, 1], Bulgaria: [5, 8, 1],
    Malta: [6, 5, 1], Greece: [6, 7, 1], Cyprus: [6, 8, 1],
  }],
  ["Asia and Australia", {
    China: [3, 10, 1, "cn-cny"], "South Korea": [3, 11, 1, "kr-krw"], Japan: [3, 12, 1, "jp-jpy"],
    India: [4, 10, 1, "in-inr"], "Hong Kong": [4, 11, 1, "hk-hkd"], Taiwan: [4, 12, 1, "tw-twd"],
    Singapore: [5, 11, 1, "sg-sgd"], Australia: [6, 12, 1, "au-aud"],
  }],
];
export const SHOWS = [["ten", "Ten years"], ["bank", "The central bank"], ["night", "One night"], ["file", "What is on file"]];
const TITLES = { ten: "What ten years cost", bank: "What the central banks set", night: "What one night costs", file: "What is on file, and since when" };
// The record that stands for a place in each view. Where a place has several, the one its own market is measured by.
const STANDS = {
  night: /^(?:US\.NYFED\.SOFR_MEDIAN|EA\.ECB\.ESTR|GB\.BOE\.SONIA|JP\.BOJ\.TONA|CA\.BOC\.CORRA|AU\.RBA\.AONIA|SG\.MAS\.SORA|IN\.MARKET\.CALL_WAR|TW\.CBC\.OVERNIGHT_CALL)$/,
  bank: /^(?:US\.FED\.IORB_DIRECT|EA\.ECB\.DFR|GB\.BOE\.BANK_RATE|JP\.BOJ\.BASIC_LOAN|CA\.BOC\.POLICY_RATE|AU\.RBA\.CASH_TARGET|IN\.RBI\.POLICY_REPO_DECISION|HK\.HKMA\.BASE_RATE|TW\.CBC\.DISCOUNT_DECISION|\w+\.BIS\.POLICY_REFERENCE)$/,
  ten: /^(?:US\.TREASURY\.PAR_YIELD_10Y|EA\.ECB\.YC_AAA_SPOT_10Y|GB\.BOE\.ZERO_COUPON_10Y|JP\.MOF\.JGB_10Y|CA\.BOC\.GOC_10Y|IN\.RBI\.GSEC_BENCHMARK_10Y|TW\.CBC\.GOVERNMENT_10Y_MONTHLY|\w+\.(?:OECD|ECB)\.LONG_TERM_10Y_MONTHLY)$/,
};
const KINDS = { rates: ["central bank rate", "central bank rates"], overnight: ["overnight record", "overnight records"], averages: ["average", "averages"], short: ["record of bills and short loans", "records of bills and short loans"],
  government: ["government yield", "government yields"], cash: ["amount of cash", "amounts of cash"] };
const NONE = { night: "No overnight rate is on file for it.", bank: "No central bank rate is on file for it.", ten: "No ten-year yield is on file for it." };
// A central bank that steers something other than a rate: no figure is missing there.
const UNSET = { Singapore: "Its central bank steers the Singapore dollar against other currencies and sets no policy rate. The rates at which it lends to banks and takes their cash overnight are on file." };
const nothing = (place, show) => (show === "bank" && UNSET[place.name]) || NONE[show];
const whole = (n) => n.toLocaleString("en-US");
const listed = (parts) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);
// A monthly figure is for its month, whatever day it is filed under.
const monthly = (one) => / monthly$|month-end$/.test(one.name);
const monthOf = (day) => longDate(isoOf(day)).replace(/^\d+ /, "");
// The newest figure: the one the catalogue brought, or the last one in the site's own copy.
export const newest = (one) => one.newest ?? [one.to, one.latest];
const latest = (one) => valueText(one, newest(one)[1]), when = (one) => (monthly(one) ? `in ${monthOf(newest(one)[0])}` : `on ${longDate(isoOf(newest(one)[0]))}`);

// ------------------------------------------------------------------ the places
export function placesOf(record) {
  const by = new Map(), known = new Map(LANDS.flatMap(([land, all]) => Object.entries(all).map(([name, [row, column, wide, desk = null]]) => [name, { land, row, column, wide, desk }])));
  for (const one of record.all) {
    if (!by.has(one.place)) by.set(one.place, { name: one.place, euro: one.sign === "\u20ac" && one.place !== "Euro area", land: "Elsewhere", ...known.get(one.place), records: [] });
    by.get(one.place).records.push(one);
  }
  const order = [...known.keys()], at = (name) => (order.includes(name) ? order.indexOf(name) : order.length);
  return [...by.values()].sort((a, b) => at(a.name) - at(b.name)).map((place) => ({ ...place,
    kinds: record.groups.map(([key]) => place.records.filter((one) => one.group === key).length),
    night: place.records.find((one) => STANDS.night.test(one.id)) || null, bank: place.records.find((one) => STANDS.bank.test(one.id)) || null, ten: place.records.find((one) => STANDS.ten.test(one.id)) || null }));
}
export const since = (place) => Math.min(...place.records.map((one) => one.from));
export const until = (place) => Math.max(...place.records.map((one) => newest(one)[0]));

// For each kind of record where it begins and ends on the map's clock, in hundredths of its length, or nothing. A record of
// some weeks keeps a visible length.
export function spansOf(place, groups, [from, to]) {
  return groups.map(([key]) => {
    const mine = place.records.filter((one) => one.group === key), at = (day) => +((day - from) / Math.max(1, to - from) * 100).toFixed(2);
    if (!mine.length) return null;
    const end = at(Math.max(...mine.map((one) => one.to)));
    return [Math.max(0, Math.min(at(Math.min(...mine.map((one) => one.from))), end - 2.5)), end];
  });
}

// One place in words, for what the tiles are showing: the figure, its day, the record it stands in and what else is known.
export function placeParts(place, show, groups, euro) {
  const span = (one) => `${whole(one.figures)} figures from ${longDate(isoOf(one.from))} to ${longDate(isoOf(one.to))}`;
  if (show === "file") {
    const many = place.records.length, tail = `${whole(place.records.reduce((sum, one) => sum + one.figures, 0))} dated figures, the newest of ${longDate(isoOf(until(place)))}.`;
    return { value: many === 1 ? "1 record" : `${whole(many)} records`, when: `since ${longDate(isoOf(since(place)))}`, what: null, tail,
      rest: `${many === 1 ? short(place.records[0]) : listed(groups.map(([key], i) => place.kinds[i] && `${place.kinds[i]} ${KINDS[key][Number(place.kinds[i] > 1)]}`).filter(Boolean))}. ${tail}` };
  }
  const one = place[show], shared = !one && place.euro ? euro?.[show] : null;
  if (one) return { value: latest(one), when: when(one), what: one.name, rest: one.low === one.high ? `All its ${span(one)} are the same.` : `Its ${span(one)} lie between ${valueText(one, one.low)} and ${valueText(one, one.high)}.` };
  if (shared) return { value: latest(shared), when: when(shared), what: shared.name, rest: "It shares the euro, so the euro area\u2019s rate stands for it." };
  return { value: null, when: null, what: null, rest: nothing(place, show) };
}
export function placeWords(place, show, groups, euro) {
  const { value, when: day, what, rest } = placeParts(place, show, groups, euro);
  return value === null ? rest : `${what ? `${what}: ` : ""}${value} ${day}. ${rest}`;
}

// What the whole map says before a hand is on it. How high a rate stands is measured against its own record only.
export function standings(places, show) {
  const all = places.map((place) => place[show]).filter(Boolean), moved = all.filter((one) => one.low !== one.high || newest(one)[1] !== one.low), now = (one) => newest(one)[1];
  return { have: all.length, high: moved.filter((one) => now(one) >= one.high).length, low: moved.filter((one) => now(one) <= one.low).length, upper: moved.filter((one) => now(one) * 2 > one.low + one.high).length };
}
export function idleWords(places, show) {
  const { have, high, low, upper } = standings(places, show), share = places.filter((place) => place.euro && !place[show]).length, all = places.flatMap((place) => place.records), first = Math.min(...all.map((one) => one.from));
  const more = share ? `, and ${share} more share the euro area\u2019s` : "", open = `Point at a place to read it, press it to open ${show === "file" ? "its records" : "its whole record"}.`;
  if (show === "file") return `${whole(all.length)} records from ${places.length} places are on file, the oldest from ${longDate(isoOf(first))}. ${open}`;
  if (show === "bank") return `${have} places have a central bank rate on file${more}. ${high} of these rates ${high === 1 ? "stands" : "stand"} at the highest on file, ${low} at the lowest. ${open}`;
  return `${have} places have ${show === "ten" ? "a government\u2019s ten-year yield" : "an overnight rate"} on file${more}. In ${upper} of them the newest figure is nearer its highest on file than its lowest. ${open}`;
}

// The newest figure of each record, where the public catalogue has a later one than the site's own file.
export function renew(record, answer) {
  let newer = 0;
  for (const market of answer.markets) for (const now of market.instruments) {
    const one = record.by.get(now.instrument_id);
    if (one && Number.isFinite(now.value) && dayOf(now.asof) > one.to) { one.newest = [dayOf(now.asof), now.value]; newer += 1; }
  }
  return newer;
}

// ------------------------------------------------------------------ the drawing
export async function drawPlaces(holder) {
  const words = el("p", { class: "x-read", "aria-live": "polite", text: "Reading what is on file." }), title = el("h2", { text: TITLES.ten }), head = el("div", { class: "x-head" }, title, words);
  holder.replaceChildren(head);
  holder.classList.add("is-drawn");
  silent(holder, false);
  let made;
  try { made = await file(FILE); } catch { silent(holder, true); words.replaceChildren("This site\u2019s own copy of the record did not arrive. Nothing is drawn in its place. ", again(() => drawPlaces(holder))); return; }
  const record = read(made), places = placesOf(record), euro = places.find((place) => place.name === "Euro area"), full = new Map();
  let show = "ten", kept = null, under = null;

  // ---- the tiles
  const map = el("div", { class: "x-tiles", role: "group", "aria-label": "Places on file" }), panel = el("section", { class: "x-place" }), corner = el("div", { class: "x-corner", "aria-hidden": "true" });
  const tiles = places.map((place) => {
    const value = el("strong"), note = el("small"), mark = el("span", { class: "x-sign", "aria-hidden": "true" });
    const tile = el("button", { type: "button", class: "x-tile", "aria-pressed": "false", tabindex: "-1" }, el("b", { text: place.name }), value, note, mark);
    if (place.row !== undefined) for (const [name, set] of [["--row", place.row + 1], ["--column", place.column + 1], ["--wide", place.wide]]) tile.style.setProperty(name, set);
    tile.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") tell(place); });
    tile.addEventListener("pointerleave", () => tell(null));
    tile.addEventListener("focus", () => { if (tile.matches(":focus-visible")) tell(place); });
    tile.addEventListener("blur", () => tell(null));
    tile.addEventListener("click", () => { open(place); reach(); });
    return { place, tile, value, note, mark };
  });
  for (const land of [...LANDS.map(([name]) => name), "Elsewhere"]) {
    const here = tiles.filter(({ place }) => place.land === land);
    if (here.length) map.append(el("div", { class: "x-land" }, el("h3", { text: land }), here.map(({ tile }) => tile)));
  }
  map.append(corner);
  // One tile takes the Tab key, and the arrows go to the next tile in their direction, as the eye would.
  tiles[0].tile.tabIndex = 0;
  map.addEventListener("keydown", (event) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key], from = tiles.find(({ tile }) => tile === event.target);
    if (!from || !(way || ["Home", "End"].includes(event.key))) return;
    event.preventDefault();
    const next = way ? beside(from.tile, tiles.map(({ tile }) => tile), way) : tiles[event.key === "Home" ? 0 : tiles.length - 1].tile;
    if (next) { from.tile.tabIndex = -1; next.tabIndex = 0; next.focus(); }
  });

  // The corner of the map no place fills shows the place under the hand, or the one that is open.
  function tell(place) {
    under = place;
    const one = place || kept, { value, when: day, what, rest, tail } = placeParts(one, show, record.groups, euro), drawn = show === "file" ? null : one[show] || (one.euro ? euro?.[show] : null);
    corner.replaceChildren(el("b", { text: one.name }), ...(value === null ? [] : [el("strong", { text: value }), el("small", { text: day }), show === "file" ? kinds(one) : sparkline(drawn)]), el("p", { text: tail ?? `${what ? `${what}. ` : ""}${rest}` }));
  }
  function fill() {
    for (const { place, tile, value, note, mark } of tiles) {
      const one = show === "file" ? null : place[show], shared = !one && place.euro && euro?.[show];
      tile.className = `x-tile${show !== "file" && !one ? " is-without" : ""}`;
      value.textContent = show === "file" ? whole(place.records.length) : one ? latest(one) : shared ? latest(shared) : "";
      note.textContent = show === "file" ? `since ${isoOf(since(place)).slice(0, 4)}` : one ? (monthly(one) ? monthOf(newest(one)[0]).replace(/^(\w{3})\w*/, "$1") : brief(isoOf(newest(one)[0]), false)) : shared ? "euro area\u2019s" : nothing(place, show) === NONE[show] ? "none on file" : "none is set";
      mark.replaceChildren(...(show === "file" ? [lanes(place)] : one ? [sparkline(one)] : []));
      tile.setAttribute("aria-label", `${place.name}. ${placeWords(place, show, record.groups, euro)} Press to open it.`);
    }
    key.textContent = show === "file" ? `The number is how many records are on file. The six lines in a tile are its ${listed(record.groups.map(([, name]) => name[0].toLowerCase() + name.slice(1)))}, from top to bottom, and every tile has the same clock, from ${isoOf(ends[0]).slice(0, 4)} on the left to ${isoOf(ends[1]).slice(0, 4)} on the right.`
      : "The line in a tile is its whole record, from its lowest figure to its highest, so the lines cover different years and heights.";
    title.textContent = TITLES[show];
    words.textContent = idleWords(places, show);
    if (kept) tell(under);
  }
  // The wall's tracing keeps ten units free above and below a line, so a small one shows only the band between.
  const sparkline = (one) => {
    const [to, value] = newest(one), points = one.newest ? [...outlineOf(one, record), [to, value, value]] : outlineOf(one, record);
    return svg("svg", { viewBox: "0 9 100 22", preserveAspectRatio: "none", focusable: "false" }, svg("path", { d: trace(points, { from: one.from, to, wide: 100, tall: 40, low: Math.min(one.low, value), high: Math.max(one.high, value), reach: Infinity, standing: one.standing }) }));
  };
  // Six kinds of record, each from the first day on file to the last, on the clock of the whole map.
  const ends = [Math.min(...places.map(since)), Math.max(...places.map(until))];
  const lanes = (place) => svg("svg", { viewBox: "0 0 100 24", preserveAspectRatio: "none", focusable: "false" }, spansOf(place, record.groups, ends).flatMap((span, i) => [svg("path", { class: "is-none", d: `M0 ${2 + 4 * i}H100` }), span && svg("path", { d: `M${span[0]} ${2 + 4 * i}H${span[1]}` })]));

  // The same six lines, each with its name: how the lines in the tiles are read.
  const kinds = (place) => el("div", { class: "x-kinds" }, spansOf(place, record.groups, ends).flatMap((span, i) => [el("span", { class: span ? null : "is-none", text: span ? `${record.groups[i][1]}, ${place.kinds[i]}` : record.groups[i][1] }),
    svg("svg", { viewBox: "0 0 100 4", preserveAspectRatio: "none", focusable: "false" }, svg("path", { class: "is-none", d: "M0 2H100" }), span && svg("path", { d: `M${span[0]} 2H${span[1]}` }))]));

  // ---- one place, opened: under the map, or on a narrow screen under the row that was pressed
  function settle() {
    const mine = tiles.find((one) => one.place === kept).tile;
    [...mine.parentElement.querySelectorAll(".x-tile")].filter((tile) => Math.abs(tile.offsetTop - mine.offsetTop) < 4).at(-1).after(panel);
  }
  // What a press opens is brought to the reader when it ends below the window. It is drawn in the frame after the press.
  const reach = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    const { bottom, height } = panel.getBoundingClientRect();
    if (bottom > innerHeight) panel.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: height > innerHeight - 90 ? "start" : "nearest" });
  }));
  function open(place) {
    kept = place;
    tiles.forEach(({ place: other, tile }) => tile.setAttribute("aria-pressed", String(other === place)));
    stay(tiles.find((one) => one.place === place).tile, settle);
    tell(under);
    const one = show === "file" ? null : place[show] || (place.euro ? euro?.[show] : null);
    if (show === "file") drawLines(panel, place, record); else if (one) drawLine(panel, one, record, full); else panel.replaceChildren(el("h3", { text: place.name }), el("p", { class: "x-says", text: nothing(place, show) }));
    panel.append(el("p", { class: "x-ways" }, ways(place, one)));
  }
  const ways = (place, one) => [
    place.desk && el("a", { href: `/#money%20markets/${place.desk}`, text: `${place.name} on the money-market desk` }),
    one && el("a", { href: `/#corpus/${one.id}`, text: "This record beside others" }),
    !place.desk && !one && el("a", { href: `/#corpus/${place.records[0].id}`, text: "Its record beside others" }),
  ].filter(Boolean);

  const key = el("p", { class: "x-keys" }), dated = el("span", { text: `The figures are those this site read on ${longDate(made.read)}.` });
  holder.append(el("div", { class: "x-bar" }, choices("What the tiles show", SHOWS, show, (next) => { show = next; fill(); if (kept) open(kept); })), map, key,
    el("p", { class: "x-foot" }, "A record begins where this site\u2019s copy of it begins; the publisher\u2019s own can be older. Nothing missing is filled in. ", dated), termsOf(record.sources));
  fill();
  open(places.find((place) => place.name === "United States") || places[0]);
  still(words, SHOWS.map(([key]) => idleWords(places, key)));
  onWidth(map, settle);
  ask("rates").then((answer) => {
    if (!holder.isConnected) return;
    renew(record, answer);
    dated.textContent = `The newest figures are from the public catalogue of ${longDate(answer.generated_at.slice(0, 10))}, ${answer.generated_at.slice(11, 16)} UTC.`;
    fill();
  }).catch(() => { /* the figures of the site's own copy stand, with the day they were read */ });
}

// What stood open above a pressed button goes, and everything below it moves up. The button stays where the finger is.
export function stay(button, move) {
  const before = button.getBoundingClientRect().top;
  move();
  const moved = button.getBoundingClientRect().top - before;
  if (moved) scrollBy({ top: moved, behavior: "instant" });
}

// The tile that lies next in a direction: the nearest one ahead, where a step to the side counts three times.
export function beside(from, all, [right, down]) {
  const centre = (tile) => { const box = tile.getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2]; }, [x, y] = centre(from);
  let best = null, least = Infinity;
  for (const tile of all) {
    const [a, b] = centre(tile), ahead = (a - x) * right + (b - y) * down, aside = Math.abs((a - x) * down) + Math.abs((b - y) * right), far = ahead + 3 * aside;
    if (tile !== from && ahead > 4 && far < least) { best = tile; least = far; }
  }
  return best;
}

// ------------------------------------------------------------------ every record of one place, as lines from the first day to the last
export function rowsOf(place, groups) {
  return groups.flatMap(([key, label]) => place.records.filter((one) => one.group === key).sort((a, b) => a.from - b.from || a.name.localeCompare(b.name)).map((one, i, all) => ({ one, key, label, first: i === 0, many: all.length })));
}
function drawLines(holder, place, record) {
  const rows = rowsOf(place, record.groups), from = since(place), to = until(place), tight = rows.length > 20, high = tight ? 7 : 26, gap = 16;
  const says = el("p", { class: "x-says" }), also = el("p", { class: "x-also" }), link = el("a", { class: "x-more-of", text: "Open it beside others" }), stage = el("div", { class: "x-stretch" });
  holder.replaceChildren(el("h3", { text: `${place.name}, record by record` }), el("div", { class: "x-told is-place" }, el("div", null, says, also, el("p", { class: "x-ways" }, link))), stage);
  let hand = -1, kept = rows.findIndex(({ one }) => one === (place.night || place.bank || place.ten)), marks = [];
  if (kept < 0) kept = 0;
  const tops = []; let y = 0;
  rows.forEach((row, i) => { if (row.first && i) y += gap; tops.push(y); y += high; });
  function tell() {
    const now = hand >= 0 ? hand : kept, { one } = rows[now];
    says.textContent = `${one.name}: ${latest(one)} ${when(one)}.`;
    also.textContent = `${whole(one.figures)} figure${one.figures === 1 ? "" : "s"} from ${longDate(isoOf(one.from))} to ${longDate(isoOf(one.to))}, published by ${one.source.source}.`;
    link.href = `/#corpus/${one.id}`;
    marks.forEach((mark, i) => mark.classList.toggle("is-read", i === now));
    stage.querySelector("svg")?.setAttribute("aria-valuetext", `${says.textContent} ${also.textContent}`);
    stage.querySelector("svg")?.setAttribute("aria-valuenow", now + 1);
  }
  onWidth(stage, (wide) => {
    const left = wide < 700 ? 0 : 200, right = wide - 2, lift = wide < 700 ? 20 : 0, below = 26, above = wide < 700 ? 0 : 8, x = (day) => left + 4 + (day - from) / Math.max(1, to - from) * (right - left - 4), down = (i) => above + tops[i] + high / 2 + lift * (rows.slice(0, i + 1).filter((row) => row.first).length), tall = down(rows.length - 1) + high / 2 + below;
    const days = to - from + 1, names = monthsOn(isoOf(from), days, right - left);
    marks = rows.map(({ one }, i) => svg("g", { class: "x-bar-line" }, svg("path", { class: /weekly|monthly|month-end|decision/i.test(`${one.name} ${one.id}`) ? "is-thin" : null, d: `M${x(one.from).toFixed(1)} ${down(i)}H${Math.max(x(one.to), x(one.from) + 3).toFixed(1)}` }),
      tight ? null : x(one.from) - left > 330 ? svg("text", { x: (x(one.from) - 10).toFixed(1), y: down(i) + 4, "text-anchor": "end" }, short(one)) : svg("text", { x: x(one.from).toFixed(1), y: down(i) - 7 }, fit(short(one), right - x(one.from), 12.5))));
    const face = svg("svg", { width: wide, height: tall, viewBox: `0 0 ${wide} ${tall}`, tabindex: "0", role: "slider", "aria-label": `Records of ${place.name}`, "aria-valuemin": 1, "aria-valuemax": rows.length },
      names.map((name) => svg("g", { class: "x-jan" }, svg("path", { d: `M${x(from + name.n).toFixed(1)} 0V${tall - below + 6}` }), svg("text", { x: (x(from + name.n) + 4).toFixed(1), y: tall - 4 }, name.name))),
      rows.map((row, i) => (row.first ? svg("text", { class: "x-kind", x: 0, y: wide < 700 ? down(i) - high / 2 - 6 : down(i) + 4 }, `${row.label}, ${row.many}`) : null)), marks);
    const at = (event) => { const box = face.getBoundingClientRect(), where = (event.clientY - box.top) * tall / (box.height || tall); let best = 0; rows.forEach((_, i) => { if (Math.abs(down(i) - where) < Math.abs(down(best) - where)) best = i; }); return where <= tall - below + 8 ? best : -1; };
    face.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") { hand = at(event); tell(); } });
    face.addEventListener("pointerleave", () => { hand = -1; tell(); });
    face.addEventListener("click", (event) => { const found = at(event); if (found >= 0) { kept = hand = found; tell(); } });
    stepping(face, { many: () => rows.length, at: () => (hand >= 0 ? hand : kept), pick: (i) => { kept = i; hand = -1; tell(); }, open: () => link.click() });
    stage.replaceChildren(face);
    tell();
  });
  still(also, rows.map(({ one }) => `${whole(one.figures)} figures from ${longDate(isoOf(one.from))} to ${longDate(isoOf(one.to))}, published by ${one.source.source}.`));
}

// ------------------------------------------------------------------ one record over its whole length
// Where it answers a question, the question is its heading and the figure stands above its day.
export function drawLine(holder, one, record, full, asked) {
  const date = el("strong", { class: "x-date" }), says = el("p", { class: "x-says" }), also = el("p", { class: "x-also" }), tall = 210, stage = el("div", { class: "x-stretch", style: { "min-height": `${tall + 26}px` } });
  holder.replaceChildren(el("h3", { text: asked || `${one.name.replace(/, monthly$/, "")}, over its whole record` }), el("div", { class: `x-told is-place${asked ? " is-figure" : ""}` }, el("div", null, asked ? [says, date] : [date, says], also)), stage);
  let hand = null, kept = null, face = null, hair = null, draw = () => {}, place = () => 0, sums = null, failed = null, figure = "";
  const points = () => full.get(one.id);
  // Until the whole record is here: that it is being read, or why it could not be. A hand on the drawing changes nothing about that.
  const wait = () => also.replaceChildren(...(failed ? [why(failed).replace("Nothing is drawn in its place.", "The line is its outline only."), " ", again(load)] : [`Reading its ${whole(one.figures)} figures from the public API.`]));
  function tell() {
    const all = points(), day = hand ?? kept ?? newest(one)[0], i = all ? on(all, day, Infinity) : -1;
    if (i < 0) { date.textContent = monthly(one) ? monthOf(newest(one)[0]) : brief(isoOf(newest(one)[0])); figure = latest(one); } else {
      date.textContent = monthly(one) ? monthOf(all[i][0]) : brief(isoOf(all[i][0]));
      figure = valueText(one, all[i][1]);
      also.textContent = recordWords(one, all, sums, i);
    }
    says.textContent = asked ? figure : `${figure}.`;
    hair?.setAttribute("transform", `translate(${place(i >= 0 ? all[i][0] : one.to).toFixed(1)} 0)`);
    face?.setAttribute("aria-valuetext", `${date.textContent}. ${figure}.${i < 0 ? "" : ` ${also.textContent}`}`);
    face?.setAttribute("aria-valuenow", i >= 0 ? all[i][0] : one.to);
  }
  function load() {
    failed = null; wait();
    ask(`rates/series/${one.id}?days=12000`).then((answer) => {
      const all = answer.observations.filter(([, value]) => Number.isFinite(value)).map(([iso, value]) => [dayOf(iso), value]);
      if (!all.length) throw new Error(`${one.id} came back empty`);
      full.set(one.id, all); ready();
    }).catch((error) => { failed = error; wait(); });
  }
  function ready() { sums = standingOf(points()); draw(); tell(); still(also, [recordWords(one, points(), sums, points().length - 1)]); }
  onWidth(stage, (wide) => {
    draw = () => {
      const all = points() || outlineOf(one, record), from = all[0][0], to = points() ? all.at(-1)[0] : one.to, right = wide - 2, low = Math.min(...all.map((p) => p[1])), high = Math.max(...all.map((p) => p[2] ?? p[1]));
      place = (day) => (day - from) / Math.max(1, to - from) * right;
      hair = svg("g", { class: "x-hair" }, svg("path", { d: `M0 0V${tall}` }));
      face = svg("svg", { width: wide, height: tall + 26, viewBox: `0 0 ${wide} ${tall + 26}`, tabindex: "0", role: "slider", "aria-label": `Day of the record ${one.name}`, "aria-valuemin": from, "aria-valuemax": to },
        monthsOn(isoOf(from), to - from + 1, right).map((name) => svg("g", { class: "x-jan" }, svg("path", { d: `M${place(from + name.n).toFixed(1)} 0V${tall + 6}` }), svg("text", { x: (place(from + name.n) + 4).toFixed(1), y: tall + 22 }, name.name))),
        svg("path", { class: "x-whole", d: trace(all, { from, to, wide: right, tall, low, high, reach: points() ? one.reach : Infinity, standing: one.standing }) }), hair,
        svg("text", { class: "x-end", x: 4, y: 14 }, valueText(one, high)), low === high ? null : svg("text", { class: "x-end", x: 4, y: tall - 6 }, valueText(one, low)));
      const at = (event) => { const box = face.getBoundingClientRect(); return Math.round(from + Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * (to - from)); };
      face.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") { hand = at(event); tell(); } });
      face.addEventListener("pointerleave", () => { hand = null; tell(); });
      face.addEventListener("click", (event) => { kept = hand = at(event); tell(); });
      stepping(face, { many: () => points()?.length ?? 0, at: () => (points() ? on(points(), hand ?? kept ?? to, Infinity) : -1), pick: (i) => { const all_ = points(); if (all_) { kept = all_[Math.max(0, Math.min(all_.length - 1, i))][0]; hand = null; tell(); } } });
      stage.replaceChildren(face);
      tell();
    };
    draw();
  });
  // The words stand before the line does: its width is only known in the next frame.
  if (points()) ready(); else { tell(); load(); }
}
