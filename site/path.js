// ENGMODEL-OWNER-UNIT: FU-FAM-GOVERNANCE
// The signal path in the opening: a plucked string (Karplus-Strong), a clipper, an echo and a room, computed here and only drawn.
"use strict";
(() => {
  const RATE = 6000, LEN = RATE * 4, stages = [...document.querySelectorAll(".stage")];
  if (!stages.length) return;
  const on = { drive: true, delay: true, reverb: true };
  const string = (() => { // four plucks, each with a small, fixed noise, so that every visit shows the same picture
    const out = new Float32Array(LEN); let seed = 7;
    // TRLC-LINKS: REQ-FAM-004
    const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
    [[0.08, 82], [1.02, 110], [1.55, 147], [2.5, 98]].forEach(([t, hz], k, all) => {
      const n = Math.round(RATE / hz), ring = Float32Array.from({ length: n }, noise), from = Math.round(t * RATE);
      const to = k + 1 < all.length ? Math.round(all[k + 1][0] * RATE) : Math.round(3.2 * RATE);
      for (let i = from, p = 0; i < to; i++, p = (p + 1) % n) { out[i] = ring[p] * 0.9; ring[p] = (ring[p] + ring[(p + 1) % n]) * 0.4975; }
    });
    return out;
  })();
  const make = {
    // TRLC-LINKS: REQ-FAM-004
    drive: (x) => x.map((v) => Math.tanh(v * 9) * 0.5),
    // TRLC-LINKS: REQ-FAM-004
    delay: (x) => { const y = Float32Array.from(x), d = Math.round(0.31 * RATE); for (let i = d; i < LEN; i++) y[i] += y[i - d] * 0.45; return y; },
    // TRLC-LINKS: REQ-FAM-004
    reverb: (x) => {
      const y = new Float32Array(LEN);
      for (const [d, g] of [[173, 0.86], [211, 0.85], [263, 0.83], [307, 0.81]]) { const c = new Float32Array(LEN); for (let i = 0; i < LEN; i++) { c[i] = x[i] + (i >= d ? c[i - d] * g : 0); y[i] += c[i] * 0.105; } }
      return y.map((v, i) => v + x[i] * 0.45);
    },
  };
  let waves = [];
  // TRLC-LINKS: REQ-FAM-004
  const work = () => { let x = string; waves = stages.map((s) => { const k = s.dataset.kind; if (k !== "string" && on[k]) x = make[k](x); return x; }); };
  // TRLC-LINKS: REQ-FAM-004
  const css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
  // TRLC-LINKS: REQ-FAM-004
  const fit = (cv) => { // the canvas at the screen's own resolution, cleared
    const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio, 2), g = cv.getContext("2d");
    if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
    return { g, w, h };
  };
  // TRLC-LINKS: REQ-FAM-004
  const colour = (s) => { const k = s.dataset.kind; if (k === "string") return "#eef1f0"; return on[k] ? css(s, "--c") : "#5d6766"; };
  // TRLC-LINKS: REQ-FAM-004
  const peak = (x, from, to) => x.subarray(Math.floor(from * LEN), Math.floor(to * LEN)).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  // TRLC-LINKS: REQ-FAM-004
  const draw = (at) => stages.forEach((s, n) => {
    const { g, w, h } = fit(s.querySelector("canvas")), bars = Math.floor(w / 5);
    g.fillStyle = colour(s);
    for (let b = 0; b < bars; b++) {
      const v = Math.max(1, Math.min(1, peak(waves[n], b / bars, (b + 1) / bars) * 0.8) * h);
      g.globalAlpha = b / bars <= at ? 1 : 0.32; g.fillRect(b * 5, (h - v) / 2, 3, v);
    }
  });
  const still = matchMedia("(prefers-reduced-motion: reduce)"); let start = 0, frame = 0;
  // TRLC-LINKS: REQ-FAM-004
  const tick = (t) => { const at = (t - start) / 6000; draw(at); frame = at < 1 ? requestAnimationFrame(tick) : 0; };
  // TRLC-LINKS: REQ-FAM-004
  const play = () => { // once from left to right, then it stands still
    cancelAnimationFrame(frame); frame = 0;
    if (still.matches) { draw(1); return; }
    start = performance.now(); frame = requestAnimationFrame(tick);
  };
  const status = document.querySelector(".path [role='status']");
  stages.forEach((s) => {
    const b = s.querySelector("button"), sm = s.querySelector("small"), was = sm ? sm.textContent : "";
    if (!b) return;
    const name = s.querySelector("strong").textContent;
    b.addEventListener("click", () => {
      const k = s.dataset.kind; on[k] = !on[k]; b.setAttribute("aria-pressed", String(on[k]));
      if (sm) sm.textContent = on[k] ? was : "Taken out";
      if (status) status.textContent = `${name} is ${on[k] ? "on" : "taken out"}`;
      work(); play();
    });
  });
  still.addEventListener("change", play); addEventListener("resize", () => { if (!frame) draw(1); });
  work(); play();
})();
