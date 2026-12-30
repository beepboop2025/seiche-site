// Seiche in Telegram: the Mini App page at seiche.info/tg/.
//
// One public request: the snapshot the desk reads (api.seiche.info/api/overview), or this
// site's published static copy of it when the API cannot be read. The page shows Funding Pop
// with its research-only label, the snapshot's data health and source clocks, and links into
// seiche.info, in the website's own words. Every served string is written as text. Nothing is
// reconstructed: a withheld, missing or unreadable reading says so and is never shown as calm.
// The page reads no Telegram user data and sends nothing to Telegram.
//
// The sentences about Funding Pop and about a source at fault are the desk's own: both print
// src/spoken.ts, and this page reads the copy that scripts/explore-days.mjs makes of it. The pure
// functions are exported for frontend/tests/telegramMiniApp.test.mjs; the page wires itself only
// when a document exists.
import { faultLine, popsOf, share } from "../research-ui/explore/spoken.js";

export const API_URL = "https://api.seiche.info/api/overview";
export const STATIC_URL = "/data/overview.json";
const MAX_CHARS = 4_000_000;
const TIMEOUT_MS = 12_000;

// Start parameters a t.me link may carry, and the section each one opens.
export const SECTIONS = Object.freeze({
  funding_pop: "funding-pop", health: "health", rights: "rights", desk: "desk",
});

// The website's words (src/boardRequest.ts, src/FundingPreview.tsx, src/tabs/Forecast.tsx and
// src/tabs/Today.tsx) and the MCP's (backend/seiche/mcp_server.py).
export const WITHHELD_BOARD = "The funding board, its composite reading and everything worked out from them are "
  + "withheld while the rights to their sources are checked. Nothing is filled in meanwhile, and a withheld reading "
  + "is not a calm, zero or last-known reading.";
export const UNREADABLE = "The snapshot could not be loaded. Try again or open the funding desk.";
export const NO_POP = "This completed snapshot carries no Funding Pop block. Nothing is filled in.";
export const POP_WITHHELD = "Funding Pop is withheld in this snapshot pending source-rights qualification. "
  + "A withheld reading is not a calm, zero or last-known reading.";
export const POP_RULE = "A pop is a rise of four basis points or more. It stayed if giving back half of it took three weekdays or longer.";
export const NO_PROOF = "Worked out from the record as it stands today, not as it stood on each past day. It is no tested forecast and no reason to trade.";
export const NO_CLOCKS = "Source clocks are not in this snapshot. Nothing is filled in.";
const HEADLINES = { sofr_pct: "SOFR", effr_pct: "Effective federal funds rate", iorb_pct: "IORB", reserves_b: "Reserve balances",
  rrp_b: "ON RRP take-up", tga_b: "Treasury cash", srf_accepted_b: "Standing repo facility", dw_b: "Discount window" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isClock = (value) => typeof value === "string"
  && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
const dayWords = (date) => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const clockWords = (moment) => `${dayWords(moment.slice(0, 10))}, ${moment.slice(11, 16)} UTC`;
const words = (value, limit = 400) => (typeof value === "string" && value.trim()
  ? value.trim().slice(0, limit) : null);

/** Funding Pop's canonical key first, then the riptide alias the board still publishes. */
export function fundingPopBlock(snapshot) {
  const deep = isObject(snapshot) && isObject(snapshot.deep) ? snapshot.deep : null;
  if (!deep) return null;
  if (isObject(deep.funding_pop)) return { key: "funding_pop", block: deep.funding_pop };
  if (isObject(deep.riptide)) return { key: "riptide", block: deep.riptide };
  return null;
}

function rightsStatus(snapshot, key) {
  const projection = isObject(snapshot) && isObject(snapshot.rights_projection)
    && isObject(snapshot.rights_projection.deep) ? snapshot.rights_projection.deep : null;
  const entry = projection && isObject(projection[key]) ? projection[key] : null;
  return entry && typeof entry.status === "string" ? entry.status : null;
}

/** What the Funding Pop card shows for one snapshot, in the desk's words. */
export function fundingPopView(snapshot) {
  const found = fundingPopBlock(snapshot);
  if (!found) return { state: "unavailable", lines: [NO_POP] };
  const { key, block } = found;
  const status = rightsStatus(snapshot, key);
  if (block.availability === "withheld" || (status !== null && status !== "public")) {
    return { state: "withheld", lines: [POP_WITHHELD] };
  }
  if (block.ok !== true) {
    const reason = words(block.reason, 200);
    return {
      state: "unavailable",
      lines: [reason
        ? `Funding Pop is unavailable in this snapshot: ${reason}. Nothing is filled in.`
        : "Funding Pop is unavailable in this snapshot. Nothing is filled in."],
    };
  }
  const made = popsOf(block);
  if (!made) return { state: "unavailable", lines: ["Funding Pop is unavailable in this snapshot. Nothing is filled in."] };
  return {
    state: "research",
    label: "Research only",
    figure: share(made.stayed, 0),
    of: ` of ${made.all} pops stayed`,
    rule: `${POP_RULE}${made.low !== null && made.high !== null ? ` 19 times in 20 the true share lies between ${share(made.low, 0)} and ${share(made.high, 0)}.` : ""}`,
    now: made.now,
    test: made.test,
    proof: block.validated_backtest === true ? null : NO_PROOF,
    list: made.list.map((one) => ({ day: dayWords(one.day), kind: one.kind, rise: `${one.size.toFixed(1).replace(/\.0$/, "")} bp`,
      stayed: one.stayed ? "yes" : "no", grew: one.grew === null ? "not known yet" : one.grew ? "yes" : "no" })),
  };
}

/** Data health and source clocks for one snapshot, in the words of the desk's data contract. */
export function healthView(snapshot) {
  const faults = isObject(snapshot) && Array.isArray(snapshot.faults) ? snapshot.faults : null;
  const view = {
    assembled: isObject(snapshot) && isClock(snapshot.generated_at) ? clockWords(snapshot.generated_at) : "time unavailable",
    release: isObject(snapshot) ? words(snapshot.version, 64) : null,
    faultLine: faults === null ? "Source-health status unavailable."
      : faults.length ? faultLine(faults.slice(0, 20).map((fault) => (isObject(fault) ? fault : { source: String(fault).split(/[\s:]/)[0] })))
        : "No source faults reported in this snapshot.",
    contract: null,
  };
  const quality = isObject(snapshot) && isObject(snapshot.data_quality) ? snapshot.data_quality : null;
  if (!quality) return view;
  view.contract = {
    facts: [
      isNumber(quality.source_count) ? `${quality.source_count} source series` : null,
      isNumber(quality.unclassified_source_count) && quality.unclassified_source_count > 0
        ? `${quality.unclassified_source_count} of them are tables that state when they were read, not a day of their own` : null,
    ].filter(Boolean),
    clocks: (Array.isArray(quality.headline_ages) ? quality.headline_ages : [])
      .filter((row) => isObject(row) && words(row.series, 64))
      .slice(0, 24)
      .map((row) => ({
        series: Object.hasOwn(HEADLINES, row.series) ? HEADLINES[row.series] : words(row.series, 64),
        observed: isDate(row.asof) ? dayWords(row.asof) : "Unavailable",
      })),
    note: "Each figure carries the day its publisher gives it, not the day it was read. What is missing stays missing.",
    fetches: isClock(quality.oldest_fetch_at) && isClock(quality.last_fetch_at)
      ? `The sources were read between ${dayWords(quality.oldest_fetch_at.slice(0, 10))} and ${clockWords(quality.last_fetch_at)}.` : null,
  };
  return view;
}

/** The rule the snapshot states for what it withholds, in its own words. */
export function rightsView(snapshot) {
  const rule = isObject(snapshot) && isObject(snapshot.rights_projection) ? words(snapshot.rights_projection.rule, 600) : null;
  return rule ? [{ kind: "rule", text: rule }] : [];
}

/** The publisher served its source-rights restriction instead of a snapshot. */
export function sourceRightsRestriction(body) {
  return isObject(body) && body.schema === "seiche.source-rights-restriction.v1"
    && body.category === "source_rights_restricted";
}

async function readSnapshot(fetchImpl, url, signal) {
  const response = await fetchImpl(url, {
    credentials: "omit", signal, cache: "no-store", headers: { Accept: "application/json" },
  });
  const raw = await response.text();
  if (raw.length > MAX_CHARS) throw new Error("The published snapshot could not be read.");
  let body = null;
  try { body = JSON.parse(raw); } catch { body = null; }
  if (sourceRightsRestriction(body)) return { withheld: true };
  if (!response.ok || !isObject(body) || !isClock(body.generated_at)) {
    throw new Error("The published snapshot could not be read.");
  }
  return { snapshot: body };
}

/** The API first, then this site's published static copy; each carries its own clock. */
export async function loadSnapshot(fetchImpl = globalThis.fetch, options = {}) {
  const sources = [[options.apiUrl ?? API_URL, "api"], [options.staticUrl ?? STATIC_URL, "static"]];
  let withheld = false;
  for (const [url, origin] of sources) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS);
    try {
      const result = await readSnapshot(fetchImpl, url, controller.signal);
      if (result.withheld) { withheld = true; continue; }
      return { state: "ready", origin, snapshot: result.snapshot };
    } catch {
      // The next source is tried; a failed read never fills anything in.
    } finally {
      clearTimeout(timer);
    }
  }
  return { state: withheld ? "withheld" : "unreadable" };
}

/** Inside Telegram the client passes signed launch data or names its platform. */
export function insideTelegram(webApp) {
  return isObject(webApp) && typeof webApp.ready === "function"
    && ((typeof webApp.initData === "string" && webApp.initData.length > 0)
      || (typeof webApp.platform === "string" && webApp.platform !== "" && webApp.platform !== "unknown"));
}

/**
 * How a tapped link leaves the Mini App. Telegram Web shows this page in a frame, and every
 * other seiche.info page refuses framing, so each https link opens outside it: t.me links in
 * Telegram, the rest in the browser. Links within this page stay here.
 */
export function linkAction(href, pageHref) {
  let url;
  let page;
  try { url = new URL(href, pageHref); page = new URL(pageHref); } catch { return null; }
  if (url.protocol !== "https:") return null;
  if (url.origin === page.origin && url.pathname === page.pathname && url.search === page.search) return null;
  return url.hostname === "t.me" ? "telegram" : "external";
}

/** The section a launch's start parameter names, when it names one this page has. */
export function startSection(webApp) {
  const param = isObject(webApp) && isObject(webApp.initDataUnsafe) ? webApp.initDataUnsafe.start_param : null;
  return typeof param === "string" && Object.hasOwn(SECTIONS, param) ? SECTIONS[param] : null;
}

export function wireTelegram(win) {
  const webApp = win?.Telegram?.WebApp;
  if (!insideTelegram(webApp)) return null;
  win.document.documentElement.dataset.telegram = typeof webApp.platform === "string" ? webApp.platform : "";
  webApp.ready();
  if (typeof webApp.expand === "function") webApp.expand();
  const canOpen = typeof webApp.isVersionAtLeast === "function" && webApp.isVersionAtLeast("6.1")
    && typeof webApp.openLink === "function" && typeof webApp.openTelegramLink === "function";
  if (canOpen) {
    win.document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0
          || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = typeof event.target?.closest === "function" ? event.target.closest("a[href]") : null;
      if (!link) return;
      const action = linkAction(link.href, win.location.href);
      if (!action) return;
      event.preventDefault();
      if (action === "telegram") {
        webApp.HapticFeedback?.impactOccurred?.("light");
        webApp.openTelegramLink(link.href);
      } else {
        webApp.openLink(link.href);
      }
    });
  }
  return webApp;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function table(caption, headings, rows) {
  const wrap = el("div", "tg-table");
  const grid = el("table");
  grid.append(el("caption", "", caption));
  const head = el("tr");
  for (const heading of headings) {
    const cell = el("th", "", heading);
    cell.scope = "col";
    head.append(cell);
  }
  grid.append(el("thead"), el("tbody"));
  grid.tHead.append(head);
  for (const row of rows) {
    const line = el("tr");
    for (const value of row) {
      // A cell of two is a figure and, on its own line below, what goes with it.
      const [text, below] = Array.isArray(value) ? value : [value], cell = el("td", "", text);
      if (below) cell.append(el("small", "", below));
      line.append(cell);
    }
    grid.tBodies[0].append(line);
  }
  wrap.append(grid);
  return wrap;
}

function renderPop(root, result) {
  if (result.state !== "ready") {
    root.replaceChildren(el("p", "tg-state", result.state === "withheld" ? WITHHELD_BOARD : UNREADABLE));
    return;
  }
  const view = fundingPopView(result.snapshot);
  if (view.state !== "research") {
    root.replaceChildren(el("p", "tg-state", view.lines[0]));
    return;
  }
  const figure = el("p", "tg-figure");
  figure.append(el("strong", "", view.figure), el("span", "", view.of));
  const nodes = [el("p", "tg-label", view.label), figure, el("p", "tg-meta", view.rule), el("p", "tg-reading", view.now), el("p", "tg-meta", view.test)];
  if (view.list.length) {
    const details = el("details", "tg-details");
    details.append(el("summary", "", `The last ${view.list.length} pops on file`));
    details.append(table("Each pop and what came of it", ["Day", "Rise", "Stayed", "Grew to ten"],
      view.list.map((row) => [[row.day, row.kind], row.rise, row.stayed, row.grew])));
    nodes.push(details);
  }
  if (view.proof) nodes.push(el("p", "tg-note", view.proof));
  root.replaceChildren(...nodes);
}

function renderHealth(root, result) {
  if (result.state !== "ready") {
    root.replaceChildren(el("p", "tg-state", result.state === "withheld"
      ? "Source-health status unavailable." : UNREADABLE));
    return;
  }
  const view = healthView(result.snapshot);
  const nodes = [
    el("p", "tg-meta", `Board assembled ${view.assembled}${view.release ? `, release ${view.release}` : ""}. `
      + (result.origin === "api" ? "Just read from api.seiche.info."
        : "Read from this site's published copy, because the API could not be read.")),
    el("p", "tg-reading", view.faultLine),
  ];
  if (!view.contract) {
    nodes.push(el("p", "tg-state", NO_CLOCKS));
  } else {
    const facts = el("ul", "tg-facts");
    for (const fact of view.contract.facts) facts.append(el("li", "", fact));
    nodes.push(facts);
    if (view.contract.clocks.length) {
      nodes.push(table("Headline series and the day each figure is for", ["Series", "Day"],
        view.contract.clocks.map((row) => [row.series, row.observed])));
    }
    nodes.push(el("p", "tg-note", view.contract.note));
    if (view.contract.fetches) nodes.push(el("p", "tg-meta", view.contract.fetches));
  }
  root.replaceChildren(...nodes);
}

function renderRights(root, result) {
  const lines = result.state === "ready" ? rightsView(result.snapshot) : [];
  root.replaceChildren(...lines.map((line) => el("p", line.kind === "rule" ? "" : "tg-meta", line.text)));
}

// Telegram Web frames this page; without the Mini App script, a plain link would try to load
// a seiche.info page that refuses framing, so links open in a new browsing context instead.
function unframeLinks(win) {
  if (win.self === win.top) return;
  for (const link of win.document.querySelectorAll("a[href]")) {
    if (linkAction(link.href, win.location.href)) {
      link.target = "_blank";
      link.rel = "noopener";
    }
  }
}

/**
 * Joins the page to Telegram as soon as Telegram's script is there. The page does not wait for it: telegram.org can be
 * out of reach where Telegram itself works, and the figures come from seiche.info either way.
 */
export function joinTelegram(win, joined) {
  const webApp = wireTelegram(win);
  if (webApp) { joined(webApp); return; }
  unframeLinks(win);
  win.document.querySelector('script[src^="https://telegram.org/"]')?.addEventListener("load", () => {
    const late = wireTelegram(win);
    if (late) joined(late);
  }, { once: true });
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  const boot = () => {
    let webApp = null;
    const pop = document.querySelector("[data-pop-body]");
    const health = document.querySelector("[data-health-body]");
    const rights = document.querySelector("[data-rights-body]");
    const retry = document.querySelector("[data-retry]");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    let opened = false;
    let shown = false;
    // The section a launch names is opened once, when both the figures and Telegram's word for it are there.
    const open = () => {
      if (opened || !shown || !webApp) return;
      opened = true;
      const section = startSection(webApp);
      if (section) document.getElementById(section)?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    };
    const run = () => {
      for (const root of [pop, health]) root?.setAttribute("aria-busy", "true");
      if (retry) retry.hidden = true;
      loadSnapshot().then((result) => {
        if (pop) renderPop(pop, result);
        if (health) renderHealth(health, result);
        if (rights) renderRights(rights, result);
        for (const root of [pop, health]) root?.removeAttribute("aria-busy");
        if (retry) retry.hidden = result.state === "ready";
        shown = true;
        open();
      });
    };
    retry?.addEventListener("click", run);
    joinTelegram(window, (joined) => { webApp = joined; open(); });
    run();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
}
