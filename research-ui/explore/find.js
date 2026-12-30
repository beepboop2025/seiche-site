// One search box for every page: "/" or Command K. It knows the questions people ask and where each is answered
// (asked.js), and looks through the pages, the markets, currencies and curves the site draws, and the articles and letters. The lists load whole, whatever is typed, so no request says anything about a
// search and nothing typed leaves the browser.
import { el, file, goTo, longDate } from "./dom.js";

const SHOWN = 7;
// name, address, what it is, other words for it. frontend/tests/explore.test.mjs holds this list to the site map.
export const PAGES = [
  ["Dollar funding today", "/", "Front page", "overview home seiche"], ["The funding desk", "/#today", "The desk", "today liquidity cash overnight dollars"],
  ["Money markets, place by place", "/#money%20markets", "The desk", "money-market desk sofr effr repo bills rates"], ["Funding board", "/#board", "The desk", "regime number index strain stress"],
  ["Letters", "/#dispatches", "The desk", "dispatches dated letters"], ["All rates", "/#corpus", "The desk", "market atlas world series coverage records"],
  ["Currency history", "/#workbench", "The desk", "currency workbench forex fx pairs exchange"], ["Research", "/#research", "The desk", "research catalog datasets sources"],
  ["Global", "/#global", "The desk", "offshore dollars new york mumbai credit"], ["Market", "/#market", "The desk", "treasury yields dollar index commercial paper"],
  ["Currencies and cash", "/#fx%C3%97materials", "The desk", "estuary fx materials weekly jumps"], ["Oil and cash", "/#oil%C3%97funding", "The desk", "oil funding cargo tanker storage sea"],
  ["Scarcity", "/#scarcity", "The desk", "bank reserves at the fed"], ["Supply", "/#supply", "The desk", "treasury auctions settlement bills notes"], ["Positioning", "/#positioning", "The desk", "futures leverage hedge funds dealers cftc"],
  ["Forecast", "/#forecast", "The desk", "odds chance funding pop repo jump"], ["Calendar", "/#calendar", "The desk", "month end quarter end tax days fomc dates"],
  ["Past squeezes", "/#time%20machine", "The desk", "time machine september 2019 repo spike"], ["Physics", "/#physics", "The desk", "jumps aftershocks swings repo"], ["Resonance", "/#resonance", "The desk", "calendar dates move rates more"],
  ["What the Fed says", "/#helm", "The desk", "helm fomc statements federal reserve words"], ["Central bank money", "/#referee", "The desk", "referee balance sheets liquidity ecb bank of japan"],
  ["Proof", "/#proof", "The desk", "track record calls forecasts ledger notary"], ["GIFT City", "/#gift%20city", "The desk", "gold inr aed dubai ifsc"], ["India geography", "/#geography", "The desk", "states districts lending rain map"],
  ["System", "/#system", "The desk", "sources health clocks publishers"], ["Account", "/#account", "The desk", "alerts sign in email e-mail"],
  ["The price of money, place by place", "/money-markets/", "Markets", "world map global money market coverage evidence map"], ["One night of money, around the world", "/markets/", "Markets", "world markets overnight policy rates ten money markets"],
  ["How far did every currency move?", "/markets/forex/", "Markets", "currencies forex foreign exchange fx reference rates"],
  ["The price of time: government yield curves", "/markets/capital-markets/", "Markets", "capital markets bonds treasury duration debt"],
  ["China: the yuan and what money costs", "/markets/china-macro/", "Markets", "china macro evidence cny renminbi loan prime rate nbs cpi ppi pmi"], ["India, the dollar and GIFT City", "/gift-city/", "Markets", "rupee call money gold uae"],
  ["Is the SOFR to IORB spread stress?", "/questions/sofr-iorb-spread/", "Question", "sofr iorb spread"], ["Why SOFR can trade above IORB", "/questions/why-sofr-above-iorb/", "Question", "sofr above iorb"],
  ["Are bank reserves scarce?", "/questions/are-bank-reserves-scarce/", "Question", "reserves ampleness"], ["Questions, answered with dates", "/questions/", "Question", "explained"],
  ["Articles", "/articles/", "Reading", "published research analysis"], ["Every letter, as a page", "/dispatches/", "Reading", "dispatches dated letters archive"], ["The weekly note", "/weekly/", "Reading", "week monday changes official figures"],
  ["Investigations", "/investigations/", "Reading", "stories long reports what came of the named day"], ["The 282 billion dollar settlement test", "/investigations/the-282-billion-settlement-test/", "Reading", "treasury settlement tga"],
  ["How to read Seiche", "/guide", "Method", "plain guide glossary words"], ["Methodology", "/methodology", "Method", "how it is computed formulas"], ["The skeptic pack", "/skeptic", "Method", "tests doubts failures"],
  ["The ampleness check", "/ampleness", "Method", "reserves scarce ample"], ["Does central bank money lead the economy?", "/referee", "Method", "the referee claims checked global liquidity"], ["For developers", "/developers", "Tools", "api mcp connect rest"],
  ["For quant agents", "/agents/quant/", "Tools", "langchain openbb agent"], ["A sample run of one agent tool", "/demo/", "Tools", "mcp example request response demo"],
  ["The OFR dataset", "/datasets/direct-ofr/", "Tools", "office of financial research data"], ["Which question, which page", "/use-cases", "Page", "use cases when to use seiche ask a question"],
  ["Money-market research workflow", "/use-cases/money-market-research/", "Page", ""], ["Capital-market transmission workflow", "/use-cases/capital-market-transmission/", "Page", ""],
  ["China economy evidence workflow", "/use-cases/china-economy-evidence/", "Page", ""], ["Support Seiche", "/support", "Page", "donate"], ["Privacy", "/privacy", "Page", ""], ["Terms of use", "/terms", "Page", ""],
];
const START = ["/", "/markets/", "/markets/forex/", "/questions/", "/articles/", "/dispatches/", "/developers"];
const words = (text) => String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) || [];

// Every typed word starts a word of the name: 0 when they open it in order, 1 when they are all there, null otherwise.
export function rank(name, query) {
  if (!query.length) return null;
  const have = words(name);
  if (query.every((word, i) => have[i]?.startsWith(word))) return 0;
  return query.every((word) => have.some((one) => one.startsWith(word))) ? 1 : null;
}

export function hits(list, query) {
  const asked = words(query), found = [];
  for (const one of list) {
    const best = [one.name, one.other].filter(Boolean).map((name) => rank(name, asked)).filter((n) => n !== null).sort()[0];
    if (best !== undefined) found.push({ ...one, best });
  }
  return found.sort((a, b) => a.best - b.best || a.name.length - b.name.length || a.name.localeCompare(b.name));
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const lists = {
  asked: async () => (await import("./asked.js")).asks,
  pages: async () => PAGES.map(([name, href, note, other]) => ({ name, href, note, other })),
  things: async () => {
    const [{ MARKETS, slug }, { CURRENCIES }, { CURVES }] = await Promise.all([import("./markets.js"), import("./fx.js"), import("./curves.js")]);
    return [...MARKETS.map(([id, name, money]) => ({ name: `${name}, overnight money`, href: `/markets/#${slug(name)}`, note: "Day by day, with its central bank\u2019s rate", other: `${id} ${money}` })),
      ...CURRENCIES.map(([code, one, many]) => ({ name: capital(one), href: `/markets/forex/#${code.toLowerCase()}`, note: `${code}, reference rate day by day`, other: `${code} ${many}` })),
      ...CURVES.map(([, name]) => ({ name: `${name}, yield curve`, href: `/markets/capital-markets/#${name.toLowerCase().replace(/[^a-z]+/g, "-")}`, note: "Every published maturity", other: "bonds government yields" }))];
  },
  reading: async () => {
    const [articles, letters] = await Promise.all([file("/articles/index.json"), file("/dispatches/index.json")]);
    return [...articles.map((one) => ({ name: one.headline, href: `/articles/${one.slug}/`, note: `Article, ${longDate(one.date)}` })), ...letters.map((one) => ({ name: one.title, href: `/dispatches/${one.slug}`, note: `Letter, ${longDate(one.date)}` }))];
  },
};
const held = new Map();
const list = (name) => { if (!held.has(name)) held.set(name, lists[name]().catch(() => { held.delete(name); return null; })); return held.get(name); };
let box = null;

function build() {
  const input = el("input", { type: "search", autocomplete: "off", spellcheck: "false", maxlength: "120", "aria-label": "Ask a question, or find a market, a currency, an article or a page", placeholder: "A question, a market, an article" });
  const rows = el("div", { class: "x-hits" }), status = el("p", { class: "x-said", "aria-live": "polite" });
  const dialog = el("dialog", { class: "x-find ph-no-capture", "aria-label": "Find" },
    el("form", { method: "dialog", onsubmit: (event) => { event.preventDefault(); (rows.querySelector("a.is-on") || rows.querySelector("a"))?.click(); } }, input, el("button", { type: "button", text: "Close", onclick: () => dialog.close() })),
    rows, status, el("p", { class: "x-foot", text: "What you type stays in this browser." }));
  document.body.append(dialog);
  let timer = 0, turn = 0;
  const row = (name, note, href, act) => el("a", { href, onclick: (event) => { if (act) { event.preventDefault(); dialog.close(); act(); } else if (!event.metaKey && !event.ctrlKey) dialog.close(); } }, el("b", { text: name }), note ? el("small", { text: note }) : null);
  const block = (title, some, more) => (some.length ? el("section", null, el("h3", { text: title }), some, more ? el("p", { text: more }) : null) : null);
  const mark = (i) => { const links = [...rows.querySelectorAll("a")]; links.forEach((link) => link.classList.remove("is-on")); const one = links[(i + links.length) % (links.length || 1)]; one?.classList.add("is-on"); one?.scrollIntoView({ block: "nearest" }); };
  const show = (...blocks) => { rows.replaceChildren(...blocks.filter(Boolean)); mark(0); };
  const here = () => [...document.querySelectorAll("h2")].filter((h) => h.textContent.trim() && h.getClientRects().length && !h.closest("dialog, footer, .x-rail")).slice(0, 12).map((h) => row(h.textContent.trim(), null, "#", () => goTo(h)));
  async function answer() {
    const typed = input.value.trim(), mine = ++turn, [pages, asks] = await Promise.all([list("pages"), list("asked")]).then(([some, one]) => [some || [], one]);
    if (mine !== turn) return;
    if (!typed) {
      const known = new Map(pages.map((page) => [page.href, page]));
      status.textContent = "";
      return show(block("On this page", here()), block("Start here", START.filter((path) => known.has(path)).map((path) => row(known.get(path).name, known.get(path).note, path))));
    }
    const made = (title, some) => { const found = hits(some, typed); return { n: found.length, node: block(title, found.slice(0, SHOWN).map((one) => row(one.name, one.note, one.href)), found.length > SHOWN ? `${found.length - SHOWN} more: add a word.` : null) }; };
    const first = made("Pages", pages), { found: answers, close } = asks ? asks(typed) : { found: [], close: [] }, told = (title, some) => block(title, some.map((one) => row(one.question, one.where, one.href)));
    const straight = told(answers.length === 1 ? "The answer" : "The answers", answers.slice(0, 4));
    show(straight, first.node);
    status.textContent = "Looking through the markets, the articles and the letters\u2026";
    const [things, reading] = await Promise.all([list("things"), list("reading")]);
    if (mine !== turn) return;
    const rest = [made("Markets, currencies and curves", things || []), made("Articles and letters", reading || [])], total = answers.length + first.n + rest[0].n + rest[1].n, missing = [things ? null : "markets", reading ? null : "articles and letters"].filter(Boolean);
    show(straight, first.node, ...rest.map((one) => one.node), total ? null : told("The closest we have", close));
    status.textContent = `${total ? `${total} found` : close.length ? "Nothing goes by these words" : "Nothing found. Try fewer letters"}${missing.length ? `. The list of ${missing.join(", and that of ")} did not load.` : "."}`;
  }
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(answer, 90); });
  dialog.addEventListener("keydown", (event) => {
    const links = [...rows.querySelectorAll("a")], now = links.findIndex((link) => link.classList.contains("is-on"));
    if (event.key === "ArrowDown") { event.preventDefault(); mark(now + 1); } else if (event.key === "ArrowUp") { event.preventDefault(); mark(now - 1); }
  });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  return { open(typed) { if (typeof typed === "string") input.value = typed; if (!dialog.open) dialog.showModal(); input.select(); answer(); } };
}

// With words, when another box hands on what was typed there.
export function openFind(typed) { (box ||= build()).open(typed); }

export function installFind() {
  document.addEventListener("keydown", (event) => {
    const field = event.target.closest?.("input, textarea, select, [contenteditable]"), asked = (event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
    if (!asked && (event.key !== "/" || field || event.metaKey || event.ctrlKey || event.altKey)) return;
    event.preventDefault();
    openFind();
  });
  document.querySelector(".research-mast .research-api")?.before(el("button", { type: "button", class: "research-search", onclick: openFind }, "Find", el("kbd", { text: "/", "aria-hidden": "true" })));
}
