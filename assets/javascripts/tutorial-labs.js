/* The two experiments of the tutorial that run in the browser.
   <div class="tut-lab" data-lab="mix">   lesson 12: how much to trust wheels and GPS
   <div class="tut-lab" data-lab="plan">  lesson 13: what the safety distance does to the way
   The text inside the div is shown when scripts are off. Styles in assets/stylesheets/tutorial.css. */
(function () {
  "use strict";

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /** Canvas with the size of the page, a slider row and a line of results. */
  function frame(root, label, aspect) {
    root.textContent = "";
    const canvas = el("canvas", "tut-lab__canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    canvas.style.aspectRatio = aspect;
    const key = el("p", "tut-lab__key");
    const result = el("p", "tut-lab__result");
    result.setAttribute("role", "status");
    const controls = el("div", "tut-lab__controls");
    root.append(canvas, key, result, controls);
    return { canvas, key, result, controls };
  }

  /** One entry of the legend: a sample of the colour and what it means. */
  function explain(key, cls, text) {
    const entry = el("span", "tut-lab__entry");
    entry.append(el("span", `tut-lab__swatch is-${cls}`), text);
    key.append(entry, " ");
  }

  function slider(controls, text, unit, min, max, step, value, changed) {
    const row = el("label", "tut-lab__slider");
    const name = el("span", null, text);
    const input = el("input");
    Object.assign(input, { type: "range", min, max, step, value });
    const shown = el("output");
    const show = () => { shown.textContent = `${input.value}${unit}`; };
    input.addEventListener("input", () => { show(); changed(); });
    show();
    row.append(name, input, shown);
    controls.append(row);
    return { get value() { return Number(input.value); },
             set value(v) { input.value = v; show(); } };
  }

  /** Clears the canvas and sets it up so that one unit is one metre, y up. */
  function begin(canvas, x0, y0, width) {
    const ratio = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const c = canvas.getContext("2d");
    const s = canvas.width / width;
    c.setTransform(s, 0, 0, -s, -x0 * s, canvas.height + y0 * s);
    c.lineJoin = c.lineCap = "round";
    return { c, px: width / w, height: h * width / w };
  }

  function line(c, points, colour, width, dash) {
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.setLineDash(dash || []);
    c.stroke();
    c.setLineDash([]);
  }

  /** The same random numbers each time, so that only the sliders change the picture. */
  function randomNumbers(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const bell = (random) =>
    Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

  // ---------------------------------------------------- wheels and GPS

  const STEP = 0.2;                                   // seconds
  const track = [];                                   // a loop of about 40 m at 0.5 m/s
  for (let i = 0; i <= 400; i++) {
    const a = (i / 400) * 2 * Math.PI;
    track.push([7 * Math.sin(a), 4.2 * Math.sin(a) * Math.cos(a) * 1.6]);
  }

  /** Mixes wheels and GPS. trust: part of the GPS error that is taken over per second. */
  function drive(slip, noise, trust) {
    const random = randomNumbers(4);
    const wheels = [track[0]], mixed = [track[0]], gps = [];
    const gain = 1 - Math.pow(1 - trust, STEP);
    let sum = 0, worst = 0;
    for (let i = 1; i < track.length; i++) {
      const slipping = i > 120 && i < 220;             // soft sand in this part
      const k = 1 + (slipping ? slip : 0.02);
      const step = [0, 1].map((j) => (track[i][j] - track[i - 1][j]) * k);
      const fix = [0, 1].map((j) => track[i][j] + noise * bell(random));
      const last = mixed[i - 1];
      wheels.push([0, 1].map((j) => wheels[i - 1][j] + step[j]));
      mixed.push([0, 1].map((j) => {
        const guess = last[j] + step[j];
        return guess + gain * (fix[j] - guess);
      }));
      if (i % 5 === 0) gps.push(fix);
      const off = Math.hypot(mixed[i][0] - track[i][0], mixed[i][1] - track[i][1]);
      sum += off;
      worst = Math.max(worst, off);
    }
    return { wheels, mixed, gps, mean: sum / (track.length - 1), worst };
  }

  function mixLab(root) {
    const { canvas, key, result, controls } = frame(root,
      "Seen from above: the true way of the rover, the GPS fixes, and two estimates", "16 / 10");
    for (const [cls, text] of [["truth", "the true way"], ["gps", "GPS"],
      ["wheels", "wheels only"], ["mixed", "wheels and GPS mixed"]])
      explain(key, cls, text);
    const slip = slider(controls, "Wheel slip in the sand", " %", 0, 100, 5, 40, draw);
    const noise = slider(controls, "GPS error", " m", 0, 3, 0.1, 1, draw);
    const trust = slider(controls, "Trust in GPS", " %", 0, 100, 1, 0, draw);

    function draw() {
      const r = drive(slip.value / 100, noise.value, trust.value / 100);
      const style = getComputedStyle(root);
      const colour = (n) => style.getPropertyValue(`--lab-${n}`).trim();
      const { c, px } = begin(canvas, -11, -6.9, 22);
      line(c, track, colour("truth"), 9 * px);
      c.fillStyle = colour("gps");
      for (const p of r.gps) { c.beginPath(); c.arc(p[0], p[1], 2.2 * px, 0, 7); c.fill(); }
      line(c, r.wheels, colour("wheels"), 2 * px, [6 * px, 5 * px]);
      line(c, r.mixed, colour("mixed"), 2.5 * px);
      result.textContent = `Mixed estimate: ${r.mean.toFixed(2)} m wrong on average, ` +
        `${r.worst.toFixed(2)} m at worst`;
    }
    return draw;
  }

  // ---------------------------------------------------- the way around rocks

  const CELL = 0.1, NX = 120, NY = 70;                 // 12 x 7 m, like a real costmap
  const INNER = 0.37;                                  // half the width of the rover, with margin
  const START = [10, 35], GOAL = [109, 35];

  /** Distance of each cell from the nearest rock, in metres. */
  function distances(rocks) {
    const d = new Float32Array(NX * NY);
    for (let y = 0; y < NY; y++)
      for (let x = 0; x < NX; x++) {
        let best = 99;
        for (const r of rocks)
          best = Math.min(best, Math.hypot((x + 0.5) * CELL - r[0], (y + 0.5) * CELL - r[1]) - r[2]);
        d[y * NX + x] = Math.max(0, best);
      }
    return d;
  }

  /** Costs from 0 to 1 as Nav2's inflation layer computes them; 2 = the rover would touch. */
  function costs(d, radius, falloff) {
    return d.map((m) => (m <= INNER ? 2 : m > radius ? 0 : Math.exp(-falloff * (m - INNER))));
  }

  /** Cheapest way (Dijkstra): a metre costs 1, and up to 3 where it is expensive. */
  function findWay(cost) {
    const total = new Float64Array(NX * NY).fill(Infinity);
    const from = new Int32Array(NX * NY).fill(-1);
    const start = START[1] * NX + START[0], goal = GOAL[1] * NX + GOAL[0];
    const buckets = [[start]];                         // cells by rounded cost: a simple queue
    total[start] = 0;
    for (let b = 0; b < buckets.length; b++)
      for (const at of buckets[b] || []) {
        if (Math.floor(total[at] * 10) !== b) continue;    // found a cheaper way meanwhile
        const x = at % NX, y = (at - x) / NX;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy, n = ny * NX + nx;
            if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= NX || ny >= NY || cost[n] > 1) continue;
            const t = total[at] + Math.hypot(dx, dy) * (1 + 2 * cost[n]);
            if (t < total[n] - 1e-4) {
              total[n] = t;
              from[n] = at;
              const k = Math.floor(t * 10);
              (buckets[k] = buckets[k] || []).push(n);
            }
          }
      }
    if (from[goal] < 0) return null;
    const way = [];
    for (let at = goal; at >= 0; at = from[at]) way.push(at);
    return way.reverse();
  }

  function planLab(root) {
    const { canvas, key, result, controls } = frame(root,
      "Seen from above: rocks, the cost around them and the way of the rover", "12 / 7");
    canvas.classList.add("is-clickable");
    for (const [cls, text] of [["rock", "rock"], ["touch", "the middle of the rover must not go here"],
      ["cost", "expensive"], ["mixed", "the way"]])
      explain(key, cls, text);
    const first = [[5, 2.3, 0.45], [5, 4.7, 0.45], [7.6, 3.3, 0.5]];
    let rocks = first.map((r) => r.slice());
    const radius = slider(controls, "inflation_radius", " m", 0.4, 2, 0.1, 0.7, draw);
    const falloff = slider(controls, "cost_scaling_factor", "", 0.5, 10, 0.5, 3, draw);
    const buttons = el("div", "tut-lab__buttons");
    for (const [text, action] of [
      ["Close the gap a little", () => { rocks[0][1] += 0.1; rocks[1][1] -= 0.1; }],
      ["Start again", () => { rocks = first.map((r) => r.slice()); radius.value = 0.7; falloff.value = 3; }],
    ]) {
      const b = el("button", null, text);
      b.type = "button";
      b.addEventListener("click", () => { action(); draw(); });
      buttons.append(b);
    }
    controls.append(buttons);
    canvas.addEventListener("click", (e) => {
      const x = e.offsetX / canvas.clientWidth * NX * CELL;
      const y = (1 - e.offsetY / canvas.clientHeight) * NY * CELL;
      const hit = rocks.findIndex((r) => Math.hypot(r[0] - x, r[1] - y) < r[2]);
      if (hit >= 0) rocks.splice(hit, 1);
      else if (Math.min(Math.hypot(x - 1, y - 3.5), Math.hypot(x - 11, y - 3.5)) > 0.9)
        rocks.push([x, y, 0.4]);
      draw();
    });

    function draw() {
      const d = distances(rocks);
      const cost = costs(d, radius.value, falloff.value);
      const way = findWay(cost);
      const style = getComputedStyle(root);
      const colour = (n) => style.getPropertyValue(`--lab-${n}`).trim();
      const { c, px } = begin(canvas, 0, 0, NX * CELL);
      for (let i = 0; i < cost.length; i++) {
        if (!cost[i]) continue;
        const x = i % NX, y = (i - x) / NX;
        c.globalAlpha = cost[i] > 1 ? 1 : 0.08 + 0.72 * cost[i];
        c.fillStyle = colour(cost[i] > 1 ? "touch" : "cost");
        c.fillRect(x * CELL, y * CELL, CELL + px / 2, CELL + px / 2);
      }
      c.globalAlpha = 1;
      c.fillStyle = colour("rock");
      for (const r of rocks) { c.beginPath(); c.arc(r[0], r[1], r[2], 0, 7); c.fill(); }
      const middle = (i) => [(i % NX + 0.5) * CELL, (Math.floor(i / NX) + 0.5) * CELL];
      for (const [p, name] of [[START, "start"], [GOAL, "goal"]]) {
        const [x, y] = middle(p[1] * NX + p[0]);
        c.fillStyle = colour("mixed");
        c.beginPath(); c.arc(x, y, 6 * px, 0, 7); c.fill();
        c.save();                                   // letters in pixels, not in metres
        c.setTransform(1, 0, 0, 1, 0, 0);
        const dot = canvas.width / (NX * CELL);
        c.fillStyle = colour("ink");
        c.font = `${13 * px * dot}px sans-serif`;
        c.textAlign = "center";
        c.fillText(name, x * dot, canvas.height - y * dot + 22 * px * dot);
        c.restore();
      }
      if (!way) {
        result.textContent = "No way through: the rover would touch a rock everywhere";
        return;
      }
      line(c, way.map(middle), colour("mixed"), 3 * px);
      let metres = 0;
      for (let i = 1; i < way.length; i++) {
        const a = middle(way[i - 1]), b = middle(way[i]);
        metres += Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
      const near = Math.min(...way.map((i) => d[i]));
      result.textContent = rocks.length
        ? `Way ${metres.toFixed(1)} m. Its middle passes the nearest rock at ${near.toFixed(1)} m`
        : `Way ${metres.toFixed(1)} m, no rocks`;
    }
    return draw;
  }

  // ------------------------------------------------------------ start

  const LABS = { mix: mixLab, plan: planLab };

  function setUp() {
    for (const root of document.querySelectorAll(".tut-lab[data-lab]")) {
      if (root.hasAttribute("data-tut-ready")) continue;
      root.setAttribute("data-tut-ready", "");
      const draw = LABS[root.dataset.lab](root);
      new ResizeObserver(draw).observe(root.querySelector("canvas"));
      // The colours change with the light and dark theme.
      new MutationObserver(draw).observe(document.body,
        { attributes: true, attributeFilter: ["data-md-color-scheme"] });
    }
  }
  if (typeof document$ !== "undefined") document$.subscribe(setUp);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setUp);
  else setUp();
})();
