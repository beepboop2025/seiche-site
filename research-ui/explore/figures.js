// Made from frontend/src/figures.ts by frontend/scripts/explore-days.mjs: change it there, then run that script.
/**
 * How a figure is written, on the desk and on the pages that load no app. The pages read the copy that
 * scripts/explore-days.mjs makes of this file: nothing may be imported here.
 */
export const finite = (value) => typeof value === "number" && Number.isFinite(value);
export const number = (value, digits = 0) => value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace("-", "\u2212");
export const signed = (value, digits = 0) => { const said = number(value, digits); return value > 0 && Number(value.toFixed(digits)) !== 0 ? `+${said}` : /^\u2212[0.]*$/.test(said) ? said.slice(1) : said; };
