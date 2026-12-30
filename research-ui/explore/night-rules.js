// Made from frontend/src/nightRules.ts by frontend/scripts/explore-days.mjs: change it there, then run that script.
export const DAY = 86400000;
const TAX = new Set([3, 4, 6, 9, 12]);
export const iso = (x) => new Date(x).toISOString().slice(0, 10);
export const time = (day) => Date.parse(`${day}T00:00:00Z`);
/* ---- the days without a market ---- */
/** The n-th Monday, or another day of the week, in a month. */
const nth = (year, month, weekday, n) => { const first = Date.UTC(year, month, 1); return first + ((weekday - new Date(first).getUTCDay() + 7) % 7 + (n - 1) * 7) * DAY; };
/** Easter Sunday of the Gregorian calendar, by the reckoning of Meeus, Jones and Butcher. */
function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return Date.UTC(year, Math.floor(n / 31) - 1, n % 31 + 1);
}
const shut = new Map();
/**
 * The weekdays of a year on which no repo is traded: the public holidays and Good Friday. A holiday on a Sunday is kept on the
 * Monday, one on a Saturday on the Friday, but not New Year’s Day and not Veterans Day. The engines go by the same rule, in
 * backend/seiche/market_days.py; both are held to the record of every night since April 2018.
 */
export function closures(year) {
    const held = shut.get(year);
    if (held)
        return held;
    const days = new Set([nth(year, 0, 1, 3), nth(year, 1, 1, 3), easter(year) - 2 * DAY, nth(year, 5, 1, 1) - 7 * DAY, nth(year, 8, 1, 1), nth(year, 9, 1, 2), nth(year, 10, 4, 4)]);
    const fixed = [[0, 1, false], ...(year >= 2022 ? [[5, 19, true]] : []), [6, 4, true], [10, 11, false], [11, 25, true]];
    for (const [month, day, moves] of fixed) {
        const x = Date.UTC(year, month, day), weekday = new Date(x).getUTCDay();
        if (weekday === 0)
            days.add(x + DAY);
        else if (weekday < 6)
            days.add(x);
        else if (moves)
            days.add(x - DAY);
    }
    shut.set(year, days);
    return days;
}
export const weekend = (x) => new Date(x).getUTCDay() % 6 === 0;
/** Whether repo is traded on this day. */
export const trades = (x) => !weekend(x) && !closures(new Date(x).getUTCFullYear()).has(x);
const forward = (x) => { let day = x; while (!trades(day))
    day += DAY; return day; };
/** The day it is in New York, where these nights are: five hours behind Greenwich, and four in summer, from two in the morning of March's second Sunday to that of November's first. */
const summer = (now) => { const year = new Date(now).getUTCFullYear(); return now >= nth(year, 2, 0, 2) + 7 * 3600000 && now < nth(year, 10, 0, 1) + 6 * 3600000; };
export const inNewYork = (now) => time(iso(now - (summer(now) ? 4 : 5) * 3600000));
/** For a night that is over the day on which its rate comes, the next day of trading; null for a night still ahead. */
export const rateComes = (x, now) => (x < inNewYork(now) ? forward(x + DAY) : null);
export const endOf = (year, month) => { let day = Date.UTC(year, month + 1, 0); while (!trades(day))
    day -= DAY; return day; };
export const middleOf = (year, month) => forward(Date.UTC(year, month, 15));
export const middle = (list) => { const all = [...list].sort((a, b) => a - b), half = all.length >> 1; return all.length % 2 ? all[half] : (all[half - 1] + all[half]) / 2; };
export const round = (value) => Math.round(value * 10) / 10 || 0;
/** The engine's own rule: a month's last trading day, and its first trading day from the fifteenth on. */
export function dayKind(x) {
    const day = new Date(x), year = day.getUTCFullYear(), month = day.getUTCMonth();
    if (x === endOf(year, month))
        return month === 11 ? "year" : month % 3 === 2 ? "quarter" : "month";
    return x === middleOf(year, month) ? (TAX.has(month + 1) ? "tax" : "middle") : null;
}
/* ---- the nights on which it jumped ---- */
export const JUMP = 10, NEAR = 5;
/** What was usual before a night: the middle value of ten nights, the last of them three nights earlier. */
export const usual = (nights, i) => (i >= 12 ? middle(nights.slice(i - 12, i - 2).map((one) => one.y)) : null);
/** A date of the calendar on which such nights gather: a month's end, its middle, or the night after one of them. */
export function placeOf(nights, i) {
    const kindAt = (n) => { const kind = n >= 0 ? dayKind(nights[n].x) : null; return kind === null ? null : kind === "tax" || kind === "middle" ? "middle" : "end"; }, here = kindAt(i), before = kindAt(i - 1);
    return here ?? (before === "end" ? "after-end" : before === "middle" ? "after-middle" : null);
}
/** A squeeze begins on a night that costs ten basis points more than the middle of the five before; nights within five of one another are one squeeze. */
export function squeezes(nights) {
    const hot = nights.flatMap((one, i) => (i >= NEAR && round(one.y - middle(nights.slice(i - NEAR, i).map((each) => each.y))) >= JUMP ? [i] : [])), groups = [];
    for (const i of hot)
        if (groups.length && i - groups.at(-1).at(-1) <= NEAR)
            groups.at(-1).push(i);
        else
            groups.push([i]);
    return groups.flatMap((group) => {
        const from = group[0], to = group.at(-1), base = usual(nights, from);
        if (base === null)
            return [];
        let at = from;
        for (let i = from; i <= to; i += 1)
            if (nights[i].y > nights[at].y)
                at = i;
        const over = round(nights[at].y - base), left = nights.slice(at + 1).findIndex((one) => one.y - base <= over / 2);
        return [{ from, to, at, x: nights[at].x, day: iso(nights[at].x), gap: nights[at].y, over, nights: to - from + 1, half: left < 0 ? null : left + 1, place: placeOf(nights, at) }];
    });
}
/** How many of them had their dearest night on one of those dates, and how many of as many nights drawn at random would. */
export function byDate(nights, list) {
    const all = nights.filter((_, i) => i >= NEAR && placeOf(nights, i) !== null).length;
    return { on: list.filter((one) => one.place !== null).length, of: list.length, chance: list.length * all / Math.max(1, nights.length - NEAR) };
}
/** The longest stretch without one, between two of them. */
export function calmest(list) {
    let best = null;
    list.slice(1).forEach((one, i) => { if (!best || one.x - list[i].x > best.to - best.from)
        best = { from: list[i].x, to: one.x }; });
    return best;
}
const WEEK = 5, MONTHS = 40;
/** How the week before a night stood against the two months before that week, in basis points. */
export const lately = (nights, i) => (i >= WEEK + MONTHS ? round(middle(nights.slice(i - WEEK, i).map((one) => one.y)) - middle(nights.slice(i - WEEK - MONTHS, i - WEEK).map((one) => one.y))) : null);
export const CLEAR = 2;
/** Did the week before show it? Every squeeze, and the same measure on all nights, so the answer has something to stand against. */
export function warned(nights, list) {
    const each = list.flatMap((one, at) => { const by = lately(nights, one.from); return by === null ? [] : [{ at, by }]; }), all = nights.flatMap((_, i) => { const by = lately(nights, i); return by === null ? [] : [by]; }).sort((a, b) => a - b);
    if (!each.length || all.length < 100)
        return null;
    const where = (share) => all[Math.round(share * (all.length - 1))];
    return { each, higher: each.filter((one) => one.by > CLEAR).length, usual: all.filter((by) => by > CLEAR).length / all.length, low: where(.1), high: where(.9) };
}
export function around(nights, i, base, side) {
    return nights.slice(Math.max(0, i - side), i + side + 1).map((one, k) => ({ n: Math.max(0, i - side) + k - i, x: one.x, y: round(one.y - base) }));
}
/** The night on file on a day, or the last one before it. */
export function nightOn(nights, day) {
    const x = time(day);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(x) || !nights.length || x < nights[0].x)
        return null;
    let low = 0, high = nights.length - 1;
    while (low < high) {
        const half = (low + high + 1) >> 1;
        if (nights[half].x <= x)
            low = half;
        else
            high = half - 1;
    }
    return low;
}
