// Which question, which page. A question in everyday words is answered by the newest figure on file, with the whole record
// behind it and the page that goes further. What Seiche leaves to others stands in the page itself, below this drawing.
import { calm, el, file, longDate, onWidth } from "./dom.js";
import { drawLine, newest, renew, stay } from "./places.js";
import { again, ask, silent, why } from "./rates.js";
import { read, valueText } from "./records.js";
import { dayOf, isoOf, termsOf } from "./strips.js";

const FILE = "/research-ui/explore/series.json", whole = (n) => n.toLocaleString("en-US");
const PROGRAM = "https://api.seiche.info/api/v2/rates/series/US.NYFED.SOFR_MEDIAN?days=30";

// The one answer that is not in the site's own copy of the record: the European Central Bank's reference rates.
export const rupees = () => ask("market-workbench?provider=ecb&base=USD&quote=INR&days=3650&record=pair").then(({ forex }) => perDollar(forex.history));
export function perDollar(history) {
  const points = history.filter((row) => Number.isFinite(row.value)).map((row) => [dayOf(row.date), row.value]);
  if (!points.length) throw new Error("the pair came back empty");
  const values = points.map(([, value]) => value), [to, latest] = points.at(-1);
  return [{ id: "USD-INR", name: "Rupees for one US dollar", from: points[0][0], to, latest, low: Math.min(...values), high: Math.max(...values), figures: points.length, standing: false, reach: 12, words: (value) => `\u20b9${value.toFixed(2)}` }, points];
}

// Beside a line with one figure a month: the same yield by the day, which is newer and does not reach back.
export function byDay(record, id) {
  const one = record.by.get(id);
  if (!one) return "";
  const [day, value] = newest(one);
  return ` By the day, it was ${valueText(one, value)} on ${longDate(isoOf(day))}.`;
}

export const QUESTIONS = [
  { ask: "What does a night of dollars cost?", id: "US.NYFED.SOFR_MEDIAN", what: "The rate in the middle of all the cash lent overnight against US Treasury bonds. The New York Fed counts it on every working day.", go: ["/#today", "Open the funding desk"] },
  { ask: "How many rupees is a US dollar?", find: rupees, what: "Counted from the reference rates the European Central Bank publishes each working day, for information and not for a deal.", go: ["/markets/forex/#inr", "Compare thirty currencies"] },
  { ask: "What does the dearest dollar of a night cost?", id: "US.NYFED.SOFR_P99", what: "One dollar in a hundred lent that night cost this much or more. A squeeze shows highest here.", go: ["/#time%20machine/2019-09-17", "See the night of 17 September 2019"] },
  { ask: "How much cash does the US Treasury hold?", id: "US.TREASURY.GOVERNMENT_CASH", what: "Its account at the Federal Reserve. When it fills, that cash leaves the banks. When the Treasury spends, it goes back to them.", go: ["/#supply", "See what the Treasury sells and pays back"] },
  { ask: "What does a night of euros cost?", id: "EA.ECB.ESTR", what: "What banks in the euro area pay to borrow overnight without security, as the European Central Bank publishes it.", go: ["/markets/", "One night of money, around the world"] },
  { ask: "What does India pay to borrow for ten years?", id: "IN.RBI.SGL_MONTHLY_10Y", what: (record) => `The yield of the government\u2019s ten-year bonds, one figure for each month, from the Reserve Bank of India.${byDay(record, "IN.RBI.GSEC_BENCHMARK_10Y")}`, go: ["/#money%20markets/in-inr", "Open India on the money-market desk"] },
  { ask: "How high are rates in Japan?", id: "JP.BOJ.BASIC_LOAN", what: "The Bank of Japan\u2019s basic loan rate: what a bank pays for a loan from it.", go: ["/money-markets/", "The price of money, place by place"] },
  { ask: "What does money cost in China?", id: "CN.OECD.INTERBANK_3M_MONTHLY", what: "What banks in China ask each other for three months, one figure for each month, collected by the OECD.", go: ["/markets/china-macro/", "China\u2019s money, on open records"] },
  { ask: "What was a rate on a given day?", id: "US.NYFED.EFFR_MEDIAN", what: ({ all, figures }) => `Point at the line, or press a day. This one is what US banks pay each other for a night. ${whole(all.length)} records with ${whole(figures)} dated figures can be read the same way.`, go: ["/#corpus", "Open all rates"] },
  { ask: "Can my program read this?", what: "Yes, free and without a key, over the web or as tools for an AI agent. An answer carries its dates, its source and what may be passed on.", code: PROGRAM, go: ["/developers", "Read the developer guide"], see: [PROGRAM, "Open this answer"] },
];

export async function drawWhich(holder) {
  const words = el("p", { class: "x-read", "aria-live": "polite", text: "Reading what is on file." });
  holder.replaceChildren(el("div", { class: "x-head" }, el("h2", { text: "Ask it in everyday words" }), words));
  holder.classList.add("is-drawn");
  silent(holder, false);
  let made;
  try { made = await file(FILE); } catch { silent(holder, true); words.replaceChildren("This site\u2019s own copy of the record did not arrive. Nothing is drawn in its place. ", again(() => drawWhich(holder))); return; }
  const record = read(made), full = new Map(), panel = el("section", { class: "x-place x-reply" }), dated = el("span", { text: `The figures are those this site read on ${longDate(made.read)}.` });
  const slim = (wide) => wide < 820;
  let kept = QUESTIONS[0], narrow = slim(holder.getBoundingClientRect().width);
  const buttons = new Map(QUESTIONS.map((one) => { const button = el("button", { type: "button", text: one.ask }); button.addEventListener("click", () => { open(one); reach(); }); return [one, button]; }));
  const list = el("div", { class: "x-questions", role: "group", "aria-label": "Questions" }, [...buttons.values()]), box = el("div", { class: `x-which${narrow ? " is-narrow" : ""}` }, list, panel);

  // Beside the list, or on a narrow screen under the question that was pressed.
  const settle = () => { if (narrow) buttons.get(kept).after(panel); else box.append(panel); };
  // What a press opens is brought to the reader when it ends below the window. It is drawn in the frame after the press.
  const reach = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    const { bottom, height } = panel.getBoundingClientRect();
    if (bottom > innerHeight) panel.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: height > innerHeight - 90 ? "start" : "nearest" });
  }));
  function open(one) {
    kept = one;
    for (const [other, button] of buttons) button.setAttribute("aria-pressed", String(other === one));
    stay(buttons.get(one), settle);
    if (one.find) find(one); else show(one, record.by.get(one.id));
  }
  function show(one, row) {
    if (row) drawLine(panel, row, record, full, one.ask); else panel.replaceChildren(el("h3", { text: one.ask }));
    finish(one, row && record.by.has(row.id) ? [`/#corpus/${row.id}`, "This record beside others"] : one.see);
  }
  const finish = (one, second) => panel.append(...[el("p", { class: "x-what", text: typeof one.what === "string" ? one.what : one.what(record) }), one.code && el("code", { class: "x-line-code", text: one.code }),
    el("p", { class: "x-ways" }, [one.go, second].filter(Boolean).map(([href, text]) => el("a", { href, text })))].filter(Boolean));
  function find(one) {
    const state = el("p", { class: "x-also", "aria-live": "polite", text: "Reading the reference rates." });
    panel.replaceChildren(el("h3", { text: one.ask }), el("div", { class: "x-told is-place is-figure is-awaited" }, state));
    finish(one);
    one.find().then(([row, points]) => { full.set(row.id, points); if (kept === one) show(one, row); }).catch((error) => { state.replaceChildren(why(error), " ", again(() => find(one))); });
  }

  words.textContent = "Press a question. The newest figure on file answers it, with its whole record and the page that goes further.";
  holder.append(box, el("p", { class: "x-foot" }, "A record begins where this site\u2019s copy of it begins; the publisher\u2019s own can be older. ", dated), termsOf([...new Set(QUESTIONS.map((one) => record.by.get(one.id)?.source).filter(Boolean))]));
  open(kept);
  onWidth(box, (wide) => { if (slim(wide) === narrow) return; narrow = !narrow; box.classList.toggle("is-narrow", narrow); settle(); });
  ask("rates").then((answer) => {
    if (!holder.isConnected) return;
    const day = kept.id && newest(record.by.get(kept.id))[0];
    renew(record, answer);
    dated.textContent = `The newest figures are from the public catalogue of ${longDate(answer.generated_at.slice(0, 10))}, ${answer.generated_at.slice(11, 16)} UTC.`;
    // A day the reader has picked on the line stays.
    if (kept.id && newest(record.by.get(kept.id))[0] !== day && panel.querySelector("svg") !== document.activeElement) open(kept);
  }).catch(() => { /* the figures of the site's own copy stand, with the day they were read */ });
}
