// An orthographic globe drawn on canvas. Drag to rotate, wheel or buttons to
// zoom, click a country to select it and click it again to deselect it. Arrow
// keys rotate and +/- zoom when the globe has focus; countries are also
// reachable from the search box on the page.
//
// Options for a decorative use (the home page): `autoRotate` turns the globe
// slowly (degrees per second) until the visitor takes over, and
// `controls: false` drops the zoom buttons and wheel zoom (so scrolling the
// page is never captured) and keeps the canvas out of the tab order (the page
// then offers a link instead).

import * as d3 from "../../_npm/d3@7.9.2/172963d6.js";
import {worldFeatures, POINT_PLACES} from "./charts.bfda5e51.js";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function globe({world, worldLow, countries, width, fill, label, onSelect, autoRotate = 0, controls = true, ariaLabel}) {
  const height = Math.min(width, 640);
  const size = Math.min(width, height);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const wrap = document.createElement("div");
  wrap.className = "globe-wrap";
  const canvas = document.createElement("canvas");
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.tabIndex = controls ? 0 : -1;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", ariaLabel ?? "Interactive globe. Use the country search to select a country; arrow keys rotate, plus and minus zoom.");
  // Without controls a vertical swipe still scrolls the page.
  if (!controls) canvas.style.touchAction = "pan-y";
  const tooltip = document.createElement("div");
  tooltip.className = "globe-tooltip";
  tooltip.hidden = true;
  const zoomBox = document.createElement("div");
  zoomBox.className = "globe-zoom";
  const zoomIn = Object.assign(document.createElement("button"), {type: "button", textContent: "+", title: "Zoom in"});
  const zoomOut = Object.assign(document.createElement("button"), {type: "button", textContent: "−", title: "Zoom out"});
  const reset = Object.assign(document.createElement("button"), {type: "button", textContent: "⟲", title: "Reset view"});
  zoomIn.setAttribute("aria-label", "Zoom in");
  zoomOut.setAttribute("aria-label", "Zoom out");
  reset.setAttribute("aria-label", "Reset view");
  zoomBox.append(zoomIn, zoomOut, reset);
  wrap.append(canvas, ...(controls ? [zoomBox] : []), tooltip);

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const features = worldFeatures(world, countries).filter((f) => f.properties.name !== "Antarctica");
  const lowFeatures = worldLow ? worldFeatures(worldLow, countries).filter((f) => f.properties.name !== "Antarctica") : features;
  const byIso3 = d3.group(features.filter((f) => f.properties.iso3), (f) => f.properties.iso3);
  const names = new Map(countries.map((c) => [c.iso3, c.name]));
  const points = Object.entries(POINT_PLACES).map(([iso3, coordinates]) => ({iso3, coordinates}));

  const baseScale = size / 2 - 8;
  let zoom = 1;
  let rotation = [-15, -20, 0];
  let selected = null;
  let fillFn = fill;
  let dragging = false;

  const projection = d3.geoOrthographic().translate([width / 2, height / 2]).clipAngle(90).precision(0.6);
  const path = d3.geoPath(projection, ctx);
  const graticule = d3.geoGraticule10();
  const sphere = {type: "Sphere"};

  function draw() {
    projection.scale(baseScale * zoom).rotate(rotation);
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    path(sphere);
    ctx.fillStyle = "#eef4f9";
    ctx.fill();
    ctx.beginPath();
    path(graticule);
    ctx.strokeStyle = "rgba(18,53,91,.08)";
    ctx.lineWidth = 0.6;
    ctx.stroke();
    const list = dragging ? lowFeatures : features;
    for (const f of list) {
      ctx.beginPath();
      path(f);
      ctx.fillStyle = fillFn(f.properties.iso3) ?? "#e9ecef";
      ctx.fill();
    }
    ctx.beginPath();
    for (const f of list) path(f);
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.lineWidth = 0.5;
    ctx.stroke();
    for (const p of points) {
      const xy = visible(p.coordinates) && projection(p.coordinates);
      if (!xy) continue;
      ctx.beginPath();
      ctx.arc(xy[0], xy[1], 3.2, 0, 2 * Math.PI);
      ctx.fillStyle = fillFn(p.iso3) ?? "#e9ecef";
      ctx.fill();
      ctx.strokeStyle = "#556";
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    if (selected) {
      ctx.beginPath();
      for (const f of byIso3.get(selected) ?? []) path(f);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const point = points.find((p) => p.iso3 === selected);
      const xy = point && visible(point.coordinates) && projection(point.coordinates);
      if (xy) {
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], 6, 0, 2 * Math.PI);
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    ctx.beginPath();
    path(sphere);
    ctx.strokeStyle = "#9fb1c2";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function visible(coordinates) {
    return d3.geoDistance(coordinates, [-rotation[0], -rotation[1]]) < Math.PI / 2;
  }

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    for (const p of points) {
      const xy = visible(p.coordinates) && projection(p.coordinates);
      if (xy && Math.hypot(xy[0] - x, xy[1] - y) < 7) return {iso3: p.iso3, x, y};
    }
    const lonlat = projection.invert([x, y]);
    if (!lonlat || !visible(lonlat) || d3.geoDistance(lonlat, [-rotation[0], -rotation[1]]) > Math.PI / 2) return null;
    for (const f of features) if (d3.geoContains(f, lonlat)) return {iso3: f.properties.iso3, name: f.properties.name, x, y};
    return null;
  }

  let frame = null;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      draw();
    });
  };

  function rotateTo(iso3) {
    const fs = byIso3.get(iso3);
    const point = points.find((p) => p.iso3 === iso3);
    const target = fs?.length ? d3.geoCentroid({type: "FeatureCollection", features: fs}) : point?.coordinates;
    if (!target) return;
    const end = [-target[0], -target[1] * 0.8, 0];
    // Turn the short way round.
    while (end[0] - rotation[0] > 180) end[0] -= 360;
    while (end[0] - rotation[0] < -180) end[0] += 360;
    if (reducedMotion()) {
      rotation = end;
      schedule();
      return;
    }
    const interp = d3.interpolate(rotation, end);
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 700);
      rotation = interp(d3.easeCubicInOut(t));
      draw();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Gentle auto-rotation: the globe turns until the visitor takes over. It
  // pauses under the pointer, stops for good after a drag, idles while off
  // screen or in a hidden tab, and never runs when reduced motion is asked for.
  let spinning = autoRotate > 0 && !reducedMotion();
  let hovering = false;
  let onScreen = true;
  let spinFrame = null;
  let lastTick = null;
  function spinStep(now) {
    spinFrame = null;
    if (lastTick != null) {
      rotation = [rotation[0] + (autoRotate * Math.min(now - lastTick, 100)) / 1000, rotation[1], 0];
      draw();
    }
    lastTick = now;
    updateSpin();
  }
  function updateSpin() {
    const run = spinning && !hovering && !dragging && onScreen && !document.hidden;
    if (run && !spinFrame) spinFrame = requestAnimationFrame(spinStep);
    if (!run) {
      if (spinFrame) cancelAnimationFrame(spinFrame);
      spinFrame = null;
      lastTick = null;
    }
  }
  const onVisibility = () => updateSpin();
  let observer = null;
  if (spinning) {
    canvas.addEventListener("pointerenter", () => ((hovering = true), updateSpin()));
    canvas.addEventListener("pointerleave", () => ((hovering = false), updateSpin()));
    document.addEventListener("visibilitychange", onVisibility);
    observer = new IntersectionObserver(([entry]) => ((onScreen = entry.isIntersecting), updateSpin()));
    observer.observe(wrap);
  }

  // Drag to rotate; a press without movement is a click.
  let start = null;
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    start = {x: event.clientX, y: event.clientY, rotation: [...rotation], moved: false};
  });
  canvas.addEventListener("pointermove", (event) => {
    if (start) {
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.moved && Math.hypot(dx, dy) < 4) return;
      start.moved = true;
      dragging = true;
      spinning = false; // the visitor has taken over
      updateSpin();
      tooltip.hidden = true;
      const k = 0.35 / zoom;
      rotation = [start.rotation[0] + dx * k, Math.max(-85, Math.min(85, start.rotation[1] - dy * k)), 0];
      schedule();
      return;
    }
    const found = hit(event);
    if (found?.iso3 || found?.name) {
      tooltip.hidden = false;
      tooltip.style.left = `${found.x}px`;
      tooltip.style.top = `${found.y}px`;
      tooltip.textContent = label ? label(found.iso3, found.name) : names.get(found.iso3) ?? found.name;
    } else {
      tooltip.hidden = true;
    }
  });
  const end = (event) => {
    if (!start) return;
    const wasClick = !start.moved;
    start = null;
    if (dragging) {
      dragging = false;
      schedule();
    }
    if (wasClick) {
      const found = hit(event);
      if (found?.iso3) {
        // A second click on the selected country deselects it.
        const next = found.iso3 === selected ? null : found.iso3;
        select(next, {rotate: false});
        onSelect?.(next);
      }
    }
  };
  canvas.addEventListener("pointerup", end);
  // A cancelled pointer (say, the page scrolled under a swipe) is never a click.
  canvas.addEventListener("pointercancel", () => {
    start = null;
    if (dragging) {
      dragging = false;
      schedule();
    }
  });
  canvas.addEventListener("pointerleave", () => (tooltip.hidden = true));
  if (controls) {
    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      zoom = Math.max(1, Math.min(10, zoom * Math.exp(-event.deltaY * 0.0015)));
      schedule();
    }, {passive: false});
  }
  canvas.addEventListener("keydown", (event) => {
    const k = 8 / zoom;
    const moves = {ArrowLeft: [k, 0], ArrowRight: [-k, 0], ArrowUp: [0, -k], ArrowDown: [0, k]};
    if (moves[event.key]) {
      event.preventDefault();
      rotation = [rotation[0] + moves[event.key][0], Math.max(-85, Math.min(85, rotation[1] + moves[event.key][1])), 0];
      schedule();
    } else if (event.key === "+" || event.key === "=") {
      zoom = Math.min(10, zoom * 1.3);
      schedule();
    } else if (event.key === "-") {
      zoom = Math.max(1, zoom / 1.3);
      schedule();
    }
  });
  zoomIn.addEventListener("click", () => ((zoom = Math.min(10, zoom * 1.4)), schedule()));
  zoomOut.addEventListener("click", () => ((zoom = Math.max(1, zoom / 1.4)), schedule()));
  reset.addEventListener("click", () => ((zoom = 1), (rotation = [-15, -20, 0]), schedule()));

  function select(iso3, {rotate = true} = {}) {
    selected = iso3;
    if (rotate && iso3) rotateTo(iso3);
    else schedule();
  }

  draw();
  updateSpin();
  return {
    node: wrap,
    select,
    setFill(fn) {
      fillFn = fn;
      schedule();
    },
    redraw: schedule,
    /** Stop the auto-rotation and its listeners (call when the page cell is invalidated). */
    destroy() {
      spinning = false;
      updateSpin();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}
