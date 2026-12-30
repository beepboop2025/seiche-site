// The explore layer's front door on Seiche. scripts/research_shell.py adds this module to the committed pages and
// backend/seiche/family_shell.py to the pages written at publish time. What a page draws follows from its address, and
// the page itself keeps room for it (data-x-stage, data-x-more). Each part below stands alone: when one fails, the page
// and the other parts stay as they were. Without JavaScript the page is complete as printed.
import { el, goTo, near, plain } from "./dom.js";
import { installFind } from "./find.js";

const path = location.pathname.replace(/\.html$/, ""), main = document.querySelector("main") || document.body, text = main.querySelector(":scope > .body");
const load = (name) => import(`./${name}.js`);
const safely = async (work) => { try { return await work(); } catch (error) { console.warn("explore:", error?.message || error); return null; } };
const stage = document.querySelector("[data-x-stage]");

// ---------------------------------------------------------------- dollar funding, the rows each page is about
const DOLLARS = {
  "/questions/": { title: "Six months of dollar funding, day by day", lead: "Each row is one published measure and each column is one day. Point at a day to read all of them, or hold one and compare from it." },
  "/questions/sofr-iorb-spread/": { title: "The spread on every published day", lead: "What overnight cash costs, against what the Federal Reserve pays banks to keep it, with the volume borrowed and the loans from the Fed on the same days.", ids: ["rate", "gap", "lent", "backstop"] },
  "/questions/why-sofr-above-iorb/": { title: "The days cash cost more than the Fed pays", lead: "A bar above the line is a day the question is about. The other rows say what else was published for that day.", ids: ["rate", "gap", "lent", "backstop"] },
  "/questions/are-bank-reserves-scarce/": { title: "Reserves, and what moved beside them", lead: "Reserves are a weekly average. The other rows are where scarce cash would show first, and the account it flows into.", ids: ["gap", "reserves", "treasury", "parked", "backstop"] },
  "/weekly/": { title: "The same weeks, day by day", lead: "Each row is one published measure and each column is one day. Point at a day to read all of them, or hold one and compare from it.", ids: ["rate", "gap", "lent", "backstop"] },
  "/ampleness": { title: "The same measures, day by day", lead: "Reserves are a weekly average. The other rows are where scarce cash would show first, and the account it flows into.", ids: ["gap", "reserves", "treasury", "parked", "backstop"] },
};
const dollars = async () => { const { drawDollars } = await load("dollars"); await drawDollars(stage, DOLLARS[path]); };
// A weekly note is about the week that ends on its date.
const week = async () => { const { drawDollars } = await load("dollars"); await drawDollars(stage, { title: "The same week on the board", lead: "The board as it is published now, opened on the day of this note.", ids: ["rate", "gap", "lent", "backstop"], day: path.split("/")[2] }); };

const WORK = [
  [/^\/money-markets\/$/, async () => { const { drawPlaces } = await load("places"); await drawPlaces(stage); }],
  [/^\/markets\/$/, async () => { const { drawMarkets } = await load("markets"); await drawMarkets(stage); }],
  [/^\/markets\/forex\/$/, async () => { const { drawCurrencies } = await load("fx"); await drawCurrencies(stage); }],
  [/^\/markets\/capital-markets\/$/, async () => { const { drawCurve } = await load("curves"); await drawCurve(stage); }],
  [/^\/markets\/china-macro\/$/, async () => { const { drawYuan } = await load("china"); await drawYuan(stage); }],
  [/^\/investigations\/$/, async () => { const { drawJudged } = await load("judged"); await drawJudged(stage); }],
  [/^\/referee$/, async () => { const { drawLead } = await load("lead"); await drawLead(stage); }],
  [/^\/use-cases$/, async () => { const { drawWhich } = await load("which"); await drawWhich(stage); }],
  [/^\/gift-city\/$/, async () => { const { drawIndia } = await load("india"); await drawIndia(stage); }],
  [/^\/weekly\/\d{4}-\d\d-\d\d\/$/, week],
  [/^\/(?:articles|dispatches)\/$/, async () => { const { drawDays } = await load("days"); drawDays(stage, main); }],
  [/^\/guide$/, async () => { const { drawTour } = await load("tour"); await drawTour(stage); }],
  [/^\/(?:developers|agents\/quant\/)$/, async () => { const { drawAsk } = await load("ask"); drawAsk(stage); }],
];

// A page can keep room for a second drawing (data-x-more), made when the reader comes to it.
const MORE = { "/guide": async (holder) => { const { drawDollars } = await load("dollars"); await drawDollars(holder, { title: "What the board reads, day by day", lead: "Each row is one published measure and each column is one day. Point at a day to read all of them, or hold one and compare from it." }); }, "/markets/capital-markets/": async (holder) => { const { drawSpreads } = await load("spreads"); await drawSpreads(holder); }, "/markets/": async (holder) => { const { drawNights } = await load("nights"); await drawNights(holder); }, "/markets/china-macro/": async (holder) => { const { drawCost } = await load("china"); await drawCost(holder); }, "/referee": async (holder) => { const { drawBanks } = await load("lead"); await drawBanks(holder); } };

// The end of the page's own text, before its closing links.
function last(part) {
  const after = main.querySelector(":scope > .foot, :scope > .hub-footer, :scope > .company-footer, :scope > .desk-footer, :scope > footer");
  if (after) after.before(part); else main.append(part);
}

// A letter, an article or a note is about one day. When that day is on the board, its overnight dollars stand at the end.
async function thatDay() {
  const day = /\d{4}-\d\d-\d\d/.exec(path)?.[0], mark = day && el("div", { class: "x-mark-end" });
  if (!day) return;
  last(mark);
  near(mark, () => safely(async () => {
    const { drawDollars } = await load("dollars"), holder = el("section", { class: "x-stage is-late" });
    if (await drawDollars(holder, { title: "Overnight dollars around that day", lead: "The board as it is published now, opened on the day of this page.", ids: ["rate", "gap", "lent", "backstop"], day })) mark.replaceWith(holder); else mark.remove();
  }), "900px");
}

// An address that names a folded part opens it.
function unfold() {
  const named = document.getElementById(location.hash.slice(1)), fold = named?.closest("details");
  if (fold && !fold.open) { fold.open = true; named.scrollIntoView(); }
}
addEventListener("hashchange", unfold);
unfold();

installFind();
const work = DOLLARS[path] && stage ? dollars : WORK.find(([test]) => test.test(path))?.[1];
if (work && stage) near(stage, async () => { await safely(work); if (!stage.classList.contains("is-drawn")) stage.remove(); }, "700px");
const more = document.querySelector("[data-x-more]");
if (more && MORE[path]) near(more, async () => { await safely(() => MORE[path](more)); if (!more.classList.contains("is-drawn")) more.remove(); }, "700px");
await safely(async () => {
  // The method pages print a table's headings as the first row of its body; the tools read them from a head of their own.
  for (const table of main.querySelectorAll("table")) { const first = table.rows[0]; if (!table.tHead && first?.cells.length > 1 && [...first.cells].every((cell) => cell.tagName === "TH")) table.createTHead().append(first); }
  const { upgradeAll } = await load("tables"), { slide } = await load("frames");
  upgradeAll(main);
  slide(main);
});
await safely(async () => { const { drawClock } = await load("clock"); if (!/^\/(?:articles|dispatches)\/$/.test(path)) drawClock(main, last); });
await safely(async () => { if (text) { const { drawRail } = await load("rail"); drawRail(text); } else if (!stage) { const { drawLinks } = await load("links"); drawLinks(main, last); } });
await safely(async () => { const { drawTabs } = await load("tabs"); drawTabs(main); });
if (text) await safely(thatDay);
// The published record of overnight dollars runs quietly behind the first screen, once the page itself is done.
(globalThis.requestIdleCallback || setTimeout)(() => safely(async () => { const { behind } = await load("water"); await behind(); }));
