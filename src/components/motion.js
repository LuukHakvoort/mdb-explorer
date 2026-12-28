// Gentle motion for the home page: blocks fade up as they first scroll into
// view, and the headline numbers count up once. Nothing runs when the visitor
// asks for reduced motion. The hidden start states are only ever set from
// here, so if this script never runs the page simply reads as it is.

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const canAnimate = () => !reducedMotion() && typeof IntersectionObserver !== "undefined";

function inView(el) {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight;
}

/** Fade each of `nodes` up 12px the first time it scrolls into view. */
export function reveal(nodes, {invalidation} = {}) {
  if (!canAnimate()) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    }
  }, {rootMargin: "0px 0px -8% 0px"});
  for (const node of nodes) {
    // What is already on screen stays put: nothing being read is ever hidden.
    if (inView(node)) continue;
    node.classList.add("reveal");
    observer.observe(node);
  }
  invalidation?.then(() => {
    observer.disconnect();
    for (const node of nodes) node.classList.remove("reveal", "is-revealed");
  });
}

/**
 * Count `el` up from zero to `to` once it is first seen (about 0.9 s, easing
 * out), showing `format(value)` on the way and ending on `final`. Until then
 * `el` shows `final` as it is. Give `el` aria-hidden and put the final value
 * in a visually hidden copy beside it, so screen readers never hear the count.
 */
export function countUp(el, {to, format, final, duration = 900, invalidation}) {
  if (!canAnimate()) return;
  let frame = null;
  const finish = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = null;
    el.textContent = final;
  };
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    // Hold the final width, so the text around it does not move as digits change.
    el.style.minWidth = `${el.getBoundingClientRect().width}px`;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      if (t === 1) return finish();
      el.textContent = format(to * (1 - (1 - t) ** 3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }, {threshold: 0.6});
  observer.observe(el);
  invalidation?.then(() => {
    observer.disconnect();
    finish();
  });
}
