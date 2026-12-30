// Made from frontend/src/frames.ts by frontend/scripts/explore-days.mjs: change it there, then run that script.
/**
 * Tables that stand in a text, each in its frame (.table-scroll). Where one is wider than its column it slides inside the
 * frame, and only then the frame takes a stop of the keyboard and a name: one that cannot move needs neither.
 */
export function slide(text) {
    const frames = [...text.querySelectorAll(".table-scroll")];
    if (!frames.length || typeof ResizeObserver !== "function")
        return () => { };
    const fit = (one) => {
        const cut = one.scrollWidth > one.clientWidth + 1;
        one.classList.toggle("is-cut", cut);
        if (!cut) {
            for (const name of ["tabindex", "role", "aria-label"])
                one.removeAttribute(name);
            return;
        }
        one.tabIndex = 0;
        one.setAttribute("role", "region");
        one.setAttribute("aria-label", `Table: ${[...one.querySelectorAll("th")].map((name) => name.textContent).join(", ")}`);
    };
    const watch = new ResizeObserver((seen) => seen.forEach(({ target }) => fit(target)));
    // The edge a cut table shows takes room inside the frame. Its outer size stays, so that is what is watched.
    frames.forEach((one) => watch.observe(one, { box: "border-box" }));
    return () => watch.disconnect();
}
