"use strict";

/* Before and after: the range input does pointer, touch and keys, the picture follows its value. */
for (const box of document.querySelectorAll("[data-compare]")) {
  const input = box.querySelector("input");
  const show = () => {
    box.style.setProperty("--v", input.value / 100);
    input.setAttribute("aria-valuetext", `${input.value} percent old label`);
  };
  input.addEventListener("input", show);
  show();
}

/* The flat sheets: one drawing in millimetres, moved by its viewBox. */
(() => {
  const section = document.querySelector(".sheets"), stage = document.getElementById("stage"), svg = document.getElementById("board");
  const tip = document.getElementById("tip"), where = document.getElementById("where");
  const packs = Object.fromEntries(["tin", "jar"].map(name => {          // the tin and the label each have their own part of the board
    const g = document.getElementById(`pack-${name}`);
    return [name, { g, box: g.dataset.box.split(" ").map(Number), panels: [...g.querySelectorAll(".panel")] }];
  }));
  let { panels, box: [bx, by, bw, bh] } = packs.tin;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let v = { x: bx, y: by, w: bw }, frame = 0, current = -1, home = true;

  const boxOf = el => {                                    // the place of a sheet or panel on the whole board
    const b = el.getBBox(), m = el.closest(".sheet").transform.baseVal[0].matrix;
    return { x: b.x + m.e, y: b.y + m.f, width: b.width, height: b.height };
  };
  const ratio = () => svg.clientHeight / Math.max(1, svg.clientWidth);
  const around = (b, pad = 1.1) => {                       // the smallest view that shows a box
    const w = Math.max(b.width, b.height / ratio()) * pad;
    return { x: b.x + b.width / 2 - w / 2, y: b.y + b.height / 2 - w * ratio() / 2, w };
  };
  const all = () => around({ x: bx, y: by, width: bw, height: bh }, 1);
  const start = () => {                                    // a phone begins with the lid and its name, a wide screen with everything
    if (svg.clientWidth >= 700 || section.dataset.pack === "jar") return all();
    const lid = boxOf(svg.querySelector(".sheet .steel"));
    return around({ ...lid, height: lid.height + 9 }, section.dataset.mode === "dim" ? 1.46 : 1.12);
  };
  const draw = () => {
    svg.setAttribute("viewBox", `${v.x} ${v.y} ${v.w} ${v.w * ratio()}`);
    svg.style.setProperty("--u", v.w / Math.max(1, svg.clientWidth));
    stage.classList.toggle("near", v.w < start().w * .98);
  };
  const limit = t => {
    const most = all().w, w = Math.min(most, Math.max(9, t.w)), k = w / t.w;
    const cx = Math.min(bx + bw, Math.max(bx, t.x + t.w / 2)), cy = Math.min(by + bh, Math.max(by, t.y + t.w * ratio() / 2));
    return k === 1 ? { x: cx - w / 2, y: cy - w * ratio() / 2, w } : { x: cx - w / 2, y: cy - w * ratio() / 2, w };
  };
  const go = (target, ms = 420) => {
    cancelAnimationFrame(frame);
    const from = { ...v }, to = limit(target), t0 = performance.now();
    if (calm.matches || !ms) { v = to; draw(); return; }
    const tick = now => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      v = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e };
      draw();
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  const zoom = (f, px = .5, py = .5, ms = 220) => {        // f < 1 goes nearer; px, py stay where they are
    const w = Math.min(all().w, Math.max(9, v.w * f));
    home = false;
    go({ x: v.x + (v.w - w) * px, y: v.y + (v.w - w) * ratio() * py, w }, ms);
  };

  const mark = i => {
    panels.forEach((p, k) => p.classList.toggle("on", k === i));
    if (i >= 0) { current = i; where.textContent = panels[i].getAttribute("aria-label"); }
  };
  const step = d => {
    const i = (current + d + panels.length) % panels.length;
    mark(i);
    home = false;
    go(around(boxOf(panels[i]), 1.45));
  };
  document.getElementById("next").addEventListener("click", () => step(1));
  document.getElementById("prev").addEventListener("click", () => step(current < 0 ? 0 : -1));
  section.querySelector(".zoom").addEventListener("click", e => {
    const what = e.target.dataset.zoom;
    if (what === "in") zoom(.6);
    if (what === "out") zoom(1 / .6);
    if (what === "fit") { home = true; mark(-1); go(all()); }
  });

  /* pointer: one finger or the mouse moves, two fingers zoom, a tap names the panel */
  const fingers = new Map();
  let moved = 0, spread = 0;
  const label = e => {
    const p = e.target.closest?.(".panel"), i = panels.indexOf(p);
    if (i < 0) { tip.hidden = true; panels.forEach(q => q.classList.remove("on")); return; }
    mark(i);
    tip.textContent = p.getAttribute("aria-label");
    tip.hidden = false;
    const r = stage.getBoundingClientRect();
    const x = Math.min(r.width - tip.offsetWidth - 8, Math.max(8, e.clientX - r.left + 16)), y = Math.max(8, e.clientY - r.top - tip.offsetHeight - 12);
    tip.style.transform = `translate(${x}px, ${y}px)`;
  };
  svg.addEventListener("pointerdown", e => {
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0; spread = 0;
    cancelAnimationFrame(frame);
  });
  svg.addEventListener("pointermove", e => {
    const old = fingers.get(e.pointerId);
    if (!old) { label(e); return; }
    const dx = e.clientX - old[0], dy = e.clientY - old[1], u = v.w / svg.clientWidth;
    moved += Math.hypot(dx, dy);
    if (moved < 4) return;
    if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
    stage.classList.add("drag");
    tip.hidden = true;
    home = false;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    const n = fingers.size;
    v = limit({ x: v.x - dx * u / n, y: v.y - dy * u / n, w: v.w });
    if (n === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = svg.getBoundingClientRect();
      if (spread) zoom(spread / d, ((a[0] + b[0]) / 2 - r.left) / r.width, ((a[1] + b[1]) / 2 - r.top) / r.height, 0);
      spread = d;
    }
    draw();
  });
  const up = e => {
    if (fingers.delete(e.pointerId) && moved < 4 && e.type === "pointerup" && e.pointerType !== "mouse") label(e);
    spread = 0;
    if (!fingers.size) stage.classList.remove("drag");
  };
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !fingers.size) { tip.hidden = true; panels.forEach(q => q.classList.remove("on")); } });
  svg.addEventListener("dblclick", e => { const r = svg.getBoundingClientRect(); zoom(.5, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
  stage.addEventListener("wheel", e => {                    // the page scrolls as usual until the drawing was clicked
    if (!e.ctrlKey && !e.metaKey && document.activeElement !== stage) return;
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    zoom(Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * .004), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 0);
  }, { passive: false });
  stage.addEventListener("pointerleave", () => { if (!fingers.size && document.activeElement === stage && !stage.matches(":focus-visible")) stage.blur(); });
  stage.addEventListener("keydown", e => {
    if (e.target !== stage || e.ctrlKey || e.metaKey || e.altKey) return;
    const s = v.w * .15, move = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (move) { home = false; go({ x: v.x + move[0], y: v.y + move[1], w: v.w }, 160); }
    else if (e.key === "+" || e.key === "=") zoom(.7);
    else if (e.key === "-") zoom(1 / .7);
    else if (e.key === "0") { home = true; go(all()); }
    else return;
    e.preventDefault();
  });

  for (const input of section.querySelectorAll("input")) {
    input.addEventListener("change", () => {
      section.dataset[input.name] = input.value;
      if (input.name === "pack") {
        mark(-1);
        ({ panels, box: [bx, by, bw, bh] } = packs[input.value]);
        current = -1;
        home = true;
        where.textContent = `Step through all ${panels.length} panels, or point at one to see its name.`;
        v = start();
        draw();
        return;
      }
      if (home) go(start());
      if (input.name === "variety") for (const im of svg.querySelectorAll("image")) im.setAttribute("href", `assets/sheets/${input.value}-${im.dataset.sheet}.svg`);
    });
  }
  const fresh = () => { if (home) { v = start(); } draw(); };
  new ResizeObserver(fresh).observe(svg);
  fresh();
})();
