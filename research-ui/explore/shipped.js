// Shared with liquilens.in: change it there, then run scripts/sync_explore.py.
// What is new across the lab, a square for each change on the day it went live. The log is one file for every site of
// the family (updates/shipped.json, written by scripts/home_shipped.py), so a change is told once and shown everywhere.
import { board } from "./board.js";
import { count, day, el, file, longDate, onWidth, svg, who } from "./dom.js";

const LIVE = "https://liquilens.in/updates/shipped.json", OWN = "/updates/shipped.json", KEPT = "/research-ui/explore/shipped.json";
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HOUSE = /^https:\/\/(?:[a-z0-9-]+\.)*(?:liquilens\.in|seiche\.info|liquilens-undertow\.com)(?:\/|$)/;
const NAMES = { liquilens: "LiquiLens", seiche: "Seiche", undertow: "Undertow" };
const ROWS = 6;

// The product a change belongs to: the one whose page or repository the entry opens, else the one its label names. What is
// left is the lab's own, also where its words mention a sister product.
export const productOf = ({ url, label = "" }) => (/^https:\/\/(?:[a-z0-9-]+\.)*liquilens-undertow\.com(?:\/|$)/.test(url) || label === "Undertow" ? "Undertow" : /^https:\/\/(?:(?:[a-z0-9-]+\.)*seiche\.info(?:\/|$)|github\.com\/[^/]+\/seiche(?:\/|$))/.test(url) || label === "Seiche" ? "Seiche" : "LiquiLens");

// The log as this drawing needs it, oldest first. An entry without a date, words or a page of ours or on GitHub is left out.
export function read(feed) {
  if (!Array.isArray(feed?.items)) return [];
  return [...feed.items].reverse().map((item) => {            // the log starts with the newest, also within a day
    const date = /^\d{4}-\d\d-\d\d/.exec(item?.date_published || "")?.[0], text = String(item?.title || "").replace(/\.$/, ""), url = String(item?.url || "");
    if (!date || !text || !(HOUSE.test(url) || /^https:\/\/(?:github\.com|beepboop2025\.github\.io|t\.me|www\.npmjs\.com|pypi\.org|marketplace\.microsoft\.com)\//.test(url))) return null;
    const label = String(item.tags?.[0] || "New"), here = typeof location === "object" && new URL(url).origin === location.origin;
    return { date, text, label, name: `${label} ${text}`, href: here ? url.slice(new URL(url).origin.length) : url, kind: productOf({ url, label }) };
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}

// The largest square with which the fullest day stays inside the height, and how many stand side by side in a day.
export function sizeOf(each, most, room) {
  for (let step = Math.min(20, each - 2); step > 4; step -= .5) { const across = Math.max(1, Math.floor((each - 3) / step)); if (Math.ceil(most / across) * step <= room) return { step, across }; }
  return { step: 4, across: Math.max(1, Math.floor((each - 1) / 4)) };
}

// The line over the drawing. A narrow screen has room for the newest days only, and then the line says how many it shows.
export function summed(things, from, mine) {
  const some = things.filter((one) => day(one.date) >= from), last = longDate(things.at(-1).date);
  return `${some.length === things.length ? `${count(things.length)} changes` : `The newest ${count(some.length)} of ${count(things.length)} changes,`} from ${longDate(some[0].date)} to ${last}, a square each on the day we noted it as live. Blue is ${mine}, grey another part of the lab. Point at one to read it, press it to open it.`;
}

async function log(product) {
  const from = product === "liquilens" ? [OWN] : [LIVE, KEPT];
  for (const name of from) { try { const list = read(await file(name, from.length > 1 ? 8000 : 30000)); if (list.length) return list; } catch { /* the next copy */ } }
  return [];
}

export async function drawShipped(holder, { list = null, level = "h2" } = {}) {
  const product = document.documentElement.dataset.product || "liquilens", mine = NAMES[product] || NAMES.liquilens, things = await log(product);
  if (things.length < 8) return false;
  const first = things[0].date, last = things.at(-1).date, kinds = [mine, ...Object.values(NAMES).filter((name) => name !== mine)].filter((name) => things.some((one) => one.kind === name));
  const rows = el("ol", { class: "x-news" });
  let now = () => true;
  const fill = (fits) => rows.replaceChildren(...things.filter(fits).slice(-ROWS).reverse().map((one) => el("li", null, el("time", { datetime: one.date, text: longDate(one.date) }), el("a", { href: one.href }, el("b", { text: one.label }), el("span", { text: `${one.text}.` })))));
  // Every line stands with its whole sentence. What is below may not move when a kind is chosen, so the list keeps the room of its
  // tallest choice.
  const hold = () => {
    rows.style.minHeight = "";
    const tall = Math.max(...[null, ...kinds].map((kind) => { fill((one) => !kind || one.kind === kind); return rows.getBoundingClientRect().height; }));
    fill(now);
    rows.style.minHeight = `${Math.ceil(tall)}px`;
  };
  board(holder, { things, kinds, level, title: "New, day by day", find: "Find a change by a word",
    idle: summed(things, day(first), mine),
    say: (one) => [who(one.label, one.href), `${longDate(one.date)}. ${one.text}.`],
    foot: "Every line links to the page or the interface that serves it.",
    filtered: (fits) => { now = fits; fill(fits); list?.forEach(({ node, thing }) => { node.hidden = !fits(thing); }); },
    lay(width, square) {
      const small = width < 700, from = Math.max(day(first), day(last) - Math.floor(width / 8) + 1), days = day(last) - from + 1, each = width / days, by = new Map(), nodes = [];
      for (const one of things) if (day(one.date) >= from) by.set(one.date, [...(by.get(one.date) || []), one]);
      const { step, across } = sizeOf(each, Math.max(...[...by.values()].map((some) => some.length)), small ? 170 : 220), base = Math.ceil(Math.max(...[...by.values()].map((some) => Math.ceil(some.length / across))) * step) + 8;
      nodes.push(svg("path", { class: "x-base", d: `M0 ${base + .5}H${width}` }));
      let free = 0;
      for (let n = 0; n < days; n += 1) {
        const at = new Date((from + n) * 864e5), d = at.getUTCDate(), x = n * each;
        if ((n && d !== 1 && at.getUTCDay() !== 1) || x < free || x > width - 40) continue;
        nodes.push(svg("text", { class: "x-tick", x: x.toFixed(1), y: base + 19 }, `${d} ${SHORT[at.getUTCMonth()]}`));
        free = x + 54;
      }
      for (const [date, some] of by) some.forEach((one, i) => square(one, { class: one.kind === mine ? null : "is-other", x: ((day(date) - from) * each + (each - Math.min(across, some.length) * step) / 2 + (i % across) * step).toFixed(1), y: (base - (Math.floor(i / across) + 1) * step).toFixed(1), width: (step - 1.5).toFixed(1), height: (step - 1.5).toFixed(1), rx: 1.5 }));
      return { nodes, tall: base + 26, idle: summed(things, from, mine) };
    } });
  holder.querySelector(".x-foot").before(rows);
  hold();
  onWidth(rows, hold);
  return true;
}
