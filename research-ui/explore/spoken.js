// Made from frontend/src/spoken.ts by frontend/scripts/explore-days.mjs: change it there, then run that script.
/**
 * Sentences that more than one place prints: the desk, and the page inside Telegram, which loads no app. That page reads the
 * copy that scripts/explore-days.mjs makes of this file: only files with a copy of their own may be imported here.
 */
import { dayText } from "./funding-days.js";
import { finite, number } from "./figures.js";
const day = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? "")) ? dayText(String(value)) : "");
const inside = (value) => finite(value) && value >= 0 && value <= 1;
/** What kind of day a trading day is, by the key the engines use: one such day, and many of them. */
export const KINDS = {
    year_turn: ["the turn of the year", "around the turn of a year"], quarter_turn: ["a quarter end", "around quarter ends"], month_end: ["a month end", "around month ends"],
    tax_date: ["a tax day", "tax days"], mid_month: ["the middle of a month", "in the middle of a month"], plain: ["a plain day", "plain days"],
};
/** A share in percent: whole, unless it would then be nothing or lose what makes it differ. */
export const share = (value, digits = value < .1 ? 1 : 0) => (value > 0 && value < .0005 ? "under 0.1%" : `${number(value * 100, digits).replace(/\.0$/, "")}%`);
export const range = (ci) => (Array.isArray(ci) && inside(ci[0]) && inside(ci[1]) ? [ci[0], ci[1]] : null);
/** The sources a fault names, in words. A key without a name here is printed as it is. */
const NAMES = {
    fed_h10: "the Federal Reserve\u2019s H.10 exchange rates",
    fed_h41: "the Federal Reserve\u2019s H.4.1 balance sheet",
    fed_prates: "the Federal Reserve\u2019s policy rates",
    nyfed_rates: "the New York Fed\u2019s secured rates",
    nyfed_facilities: "the New York Fed\u2019s facility results",
    fiscaldata: "the US Treasury\u2019s daily statement",
    ofr: "the Office of Financial Research",
    cftc: "the CFTC\u2019s positioning reports",
    fred: "the St. Louis Fed\u2019s FRED",
};
export const sourceNames = (faults) => {
    const names = [...new Set(faults.map(({ source }) => NAMES[String(source)] ?? String(source ?? "a source without a name")))];
    return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};
/** The notice over a view when a source did not come through. What the board's number lacks is said on
 * the board by its own part: a source at fault need not feed it, so the two are never joined here. */
export const faultLine = (faults) => {
    const one = new Set(faults.map(({ source }) => String(source))).size === 1;
    return `${one ? "One source" : "Some sources"} did not come through at the last read: ${sourceNames(faults)}. A view that needs ${one ? "it" : "one of them"} shows the last day on file, or says what is missing.`;
};
/** Funding Pop: once the spread has risen by four basis points or more, whether it stayed up. Its label travels with its numbers. */
export function popsOf(pop) {
    const seen = pop?.validation?.sticky, ci = range(pop?.sticky_base?.ci95);
    if (!pop || !inside(pop.sticky_base?.rate) || !finite(pop.n_resolved))
        return null;
    const live = pop.live, kind = (bucket) => KINDS[String(bucket)]?.[0] ?? String(bucket ?? "").replaceAll("_", " ");
    return {
        stayed: pop.sticky_base.rate, low: ci?.[0] ?? null, high: ci?.[1] ?? null, all: pop.n_resolved,
        list: (Array.isArray(pop.receipts) ? pop.receipts : []).filter((one) => day(one?.date) !== "" && finite(one.pop_bp)).map((one) => ({ day: one.date, size: one.pop_bp, kind: kind(one.bucket), stayed: one.stuck === true, grew: typeof one.escalated === "boolean" ? one.escalated : null })).reverse(),
        now: live ? `The spread rose by ${number(live.pop_bp, 1).replace(/\.0$/, "")} basis points on ${day(live.date)}, ${kind(live.bucket)}.${inside(live.p_sticky) ? ` The model gives ${share(live.p_sticky)} that it stays up.` : ""}` : `No such rise in the last five weekdays, up to ${day(pop.asof)}.`,
        test: seen && finite(seen.skill) && finite(seen.n_scored) ? `Research only. On ${number(seen.n_scored)} past rises the model\u2019s error was ${number(Math.abs(seen.skill * 100), 1)}% ${seen.skill > 0 ? "smaller" : "larger"} than that of the plain share${seen.skill > 0 ? "" : ", so the plain share is the better guide"}.` : "Research only. How it did on past rises is not on this board.",
    };
}
