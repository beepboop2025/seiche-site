// Made from frontend/src/leadRules.ts by frontend/scripts/explore-days.mjs: change it there, then run that script.
/**
 * Three central banks and what is said about their money: that it leads the economy by 12 to 15 months, and that it runs in
 * waves of about 65 months. The board's block is read once and strictly; every sentence follows from its figures. The desk
 * reads these rules through research/refereeRecord.ts, the page /referee through the copy that scripts/explore-days.mjs makes
 * of this file: only another copied file may be imported here.
 */
import { finite, number, signed } from "./figures.js";
const COLUMNS = { day: "month_end", fed: "fed_usd_bn", ecb: "ecb_usd_bn", boj: "boj_usd_bn", grew: "year_pct", held: "year_pct_at_last_years_rates", industry: "industry_year_pct" };
const ISO = /^\d{4}-\d{2}-\d{2}$/, at = (day) => Date.parse(`${day}T00:00:00Z`), counted = (day) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
const maybe = (value) => (finite(value) ? value : null);
export const monthWords = (day) => new Date(at(day)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
export const trillion = (billions, digits = 1) => `$${number(billions / 1000, digits)}T`;
function monthsOf(block) {
    const names = Array.isArray(block.columns) ? block.columns : [], place = Object.fromEntries(Object.entries(COLUMNS).map(([key, name]) => [key, names.indexOf(name)]));
    if (Object.values(place).some((n) => n < 0) || !Array.isArray(block.rows))
        return [];
    const months = block.rows.flatMap((row) => {
        if (!Array.isArray(row))
            return [];
        const day = row[place.day], [fed, ecb, boj] = [row[place.fed], row[place.ecb], row[place.boj]];
        if (typeof day !== "string" || !ISO.test(day) || !finite(fed) || !finite(ecb) || !finite(boj))
            return [];
        return [{ x: at(day), day, fed, ecb, boj, all: fed + ecb + boj, grew: maybe(row[place.grew]), held: maybe(row[place.held]), industry: maybe(row[place.industry]) }];
    });
    // A month missing in between would move every later one against the clock: then nothing is drawn.
    return months.every((one, n) => !n || counted(one.day) === counted(months[n - 1].day) + 1) ? months : [];
}
/** The board's block as a case, or null when it does not hold one that can be drawn. */
export function read(block) {
    const months = block ? monthsOf(block) : [];
    if (!block || months.length < 120)
        return null;
    const shifts = (Array.isArray(block.lead?.shifts) ? block.lead.shifts : []).flatMap((one) => (Number.isInteger(one?.months) && finite(one.corr) && finite(one.ci95?.[0]) && finite(one.ci95?.[1]) && finite(one.n) ? [{ months: one.months, agree: one.corr, low: one.ci95[0], high: one.ci95[1], over: one.n }] : []));
    if (shifts.length < 2 || shifts.some((one, n) => one.months !== n))
        return null;
    const said = block.lead.stated_months, claimed = Array.isArray(said) && finite(said[0]) && finite(said[1]) ? [said[0], said[1]] : [12, 15], cycle = block.cycle ?? {};
    const days = (Array.isArray(cycle.peaks) ? cycle.peaks : []).filter((day) => typeof day === "string" && ISO.test(day));
    const wave = [cycle.stated_months, cycle.dominant_period_months, cycle.spectral_resolution_at_65m_pm_months, cycle.n_complete_cycles_in_sample_if_65m].every(finite) && days.length > 1
        ? { stated: cycle.stated_months, found: cycle.dominant_period_months, within: cycle.spectral_resolution_at_65m_pm_months, holds: cycle.n_complete_cycles_in_sample_if_65m, apart: maybe(cycle.peaks_apart_months), peaks: days.map((day, n) => ({ x: at(day), day, after: n ? counted(day) - counted(days[n - 1]) : null, grew: months.find((one) => one.day === day)?.grew ?? null })) } : null;
    return { months, shifts, claimed, wave };
}
/** Whether the whole range lies on one side of nought. */
export const sure = (one) => one.low > 0 || one.high < 0;
/** Of the months the story names, how many show a link that its own range does not call into question. */
export function answer(made) {
    const named = made.shifts.filter((one) => one.months >= made.claimed[0] && one.months <= made.claimed[1]);
    return { sure: named.filter(sure).length, of: named.length };
}
export const closest = (made) => made.shifts.reduce((best, one) => (one.agree > best.agree ? one : best), made.shifts[0]).months;
export const middle = (made) => Math.min(made.shifts.length - 1, Math.floor((made.claimed[0] + made.claimed[1]) / 2));
const many = (n) => `${n} month${n === 1 ? "" : "s"}`;
const few = (n) => ["none", "one", "two", "three", "four", "five", "six"][n] ?? String(n);
/** With one digit more where rounding would hide on which side of nought a figure lies. */
const sided = (value) => (value && Math.abs(value) < .005 ? signed(value, Math.abs(value) < .0005 ? 4 : 3) : signed(value, 2));
/** What moving the money by so many months shows. */
export function told(made, by) {
    const one = made.shifts[Math.max(0, Math.min(made.shifts.length - 1, by))], within = one.months >= made.claimed[0] && one.months <= made.claimed[1];
    const range = `The record puts the true figure between ${sided(one.low)} and ${sided(one.high)}. `;
    return {
        where: one.months ? `Moved ${many(one.months)} forward` : "Month for month",
        what: `the two agree by ${sided(one.agree)}, where 1 is always together and \u22121 always opposite.`,
        range: range + (!sure(one) ? "Nought lies inside, so there may be no link at all." : one.agree < 0 ? "Nought lies outside: the one tended to rise while the other fell." : within ? "Nought lies outside, so the record supports the story here." : `Nought lies outside, but the story names ${made.claimed[0]} to ${made.claimed[1]} months.`),
    };
}
const change = (value, more, less) => (value === null ? null : Math.abs(value) < .05 ? "as much as" : `${number(Math.abs(value), 1)}% ${value > 0 ? more : less} than`);
/** One month of industry, and the month of money that has been moved onto it. */
export function sides(made, i, by) {
    const now = made.months[i], then = made.months[i - by], industry = change(now?.industry ?? null, "more", "less"), money = change(then?.grew ?? null, "more", "less");
    return [industry ? `US industry made ${industry} a year before.` : "No figure for US industry yet.",
        !then || !money ? `For the money ${by ? `${many(by)} earlier` : "of that month"} the record has no year to compare with.` : `${by ? `${many(by).replace(/^./, (c) => c.toUpperCase())} earlier, in ${monthWords(then.day)}, the` : "The"} three banks held ${money} a year before.`];
}
/** Both as one text, with the month they are read at. */
export function pair(made, i, by) {
    const now = made.months[i], [industry, money] = sides(made, i, by);
    return now ? `${monthWords(now.day)}: ${industry.replace(/^No /, "no ")} ${money}` : "";
}
/** How long the waves were, and what so few of them can prove. */
export function waveWords(wave) {
    const gaps = wave.peaks.flatMap((one) => one.after ?? []), open = Math.abs(wave.found - wave.stated) <= wave.within, less = wave.peaks.filter((one) => one.grew !== null && one.grew < 0).length;
    return `The record has ${wave.peaks.length} peaks of growth, between ${Math.min(...gaps)} and ${Math.max(...gaps)} months apart.${wave.apart === null ? "" : ` No two can lie closer than ${wave.apart}: of two within that time only the higher one counts.`}${less ? ` At ${few(less)} of them there was less money than a year before.` : ""} The record is long enough for ${number(wave.holds, 1)} waves of ${wave.stated} months, and so few can tell a length only to within ${number(wave.within)} months. ${open ? `So it neither proves ${wave.stated} months nor rules them out.` : `Its strongest wave is ${number(wave.found)} months long, too far from ${wave.stated}.`}`;
}
/** The largest total, and the newest one against it. */
export function height(made) {
    const now = made.months.at(-1), top = made.months.reduce((best, one) => (one.all > best.all ? one : best), made.months[0]);
    return { top, now, below: (1 - now.all / top.all) * 100 };
}
