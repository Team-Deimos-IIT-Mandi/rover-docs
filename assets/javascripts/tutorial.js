/* The interactive parts of the tutorial (docs/tutorial/). No dependencies.
 *
 *   .tut-check[data-lesson]   task list whose ticks are remembered in this browser
 *   .tut-course               lesson cards on the overview page, with progress
 *   .tut-quiz[data-answer]    a question, an ordered list of answers, an explanation
 *   .tut-screen               picture with parts to click, described by an ordered list
 *   .tut-yard                 driving practice with the rover's real wheel geometry
 *
 * Everything still reads as normal text when JavaScript is off.
 */
(function () {
  "use strict";

  const KEY = "rover-tutorial";

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private window */ }
  }
  function make(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function count(ticks) { return (ticks || []).filter(Boolean).length; }

  // ------------------------------------------------------------ check lists

  function setUpChecks(root) {
    root.querySelectorAll(".tut-check[data-lesson]").forEach((box) => {
      const lesson = box.dataset.lesson;
      const inputs = [...box.querySelectorAll("input[type=checkbox]")];
      const note = make("p", "tut-check__note");
      note.setAttribute("role", "status");
      box.append(note);

      function show(ticks) {
        const left = inputs.length - count(ticks);
        note.textContent = left === 0
          ? "Lesson complete. Go on to the next one."
          : left + (left === 1 ? " step" : " steps") + " to go. Your ticks are kept in this browser.";
        box.classList.toggle("tut-check--done", left === 0);
      }
      const ticks = (load()[lesson] || []).slice(0, inputs.length);
      inputs.forEach((input, i) => {
        input.disabled = false;
        input.checked = Boolean(ticks[i]);
        const item = input.closest("li");
        if (item) {
          input.setAttribute("aria-label", item.textContent.trim());
          item.addEventListener("click", (e) => { if (!e.target.closest("label, a")) input.click(); });
        }
        input.addEventListener("change", () => {
          const state = load();
          state[lesson] = inputs.map((x) => x.checked);
          save(state);
          show(state[lesson]);
        });
      });
      show(ticks);
    });
  }

  // ------------------------------------------------------------ overview page

  function setUpCourse(root) {
    root.querySelectorAll(".tut-course").forEach((course) => {
      const cards = [...course.querySelectorAll("a[data-lesson]")];
      const head = make("div", "tut-course__head");
      const text = make("p", "tut-course__text");
      const bar = make("progress", "tut-course__bar");
      bar.max = cards.reduce((sum, c) => sum + Number(c.dataset.steps), 0);
      bar.setAttribute("aria-label", "Progress through the tutorial");
      const go = make("a", "md-button md-button--primary");
      const reset = make("button", "tut-course__reset", "Start over");
      reset.type = "button";
      head.append(text, bar, go, reset);
      course.prepend(head);

      function show() {
        const state = load();
        let steps = 0, lessons = 0, next = null;
        cards.forEach((card) => {
          const total = Number(card.dataset.steps);
          const done = Math.min(total, count(state[card.dataset.lesson]));
          steps += done;
          if (done === total) lessons += 1; else if (!next) next = card;
          let badge = card.querySelector(".tut-card__state");
          if (!badge) { badge = make("span", "tut-card__state"); card.append(badge); }
          badge.textContent = done === total ? "Done" : done ? done + " of " + total + " steps" : "Not started";
          card.classList.toggle("tut-card--done", done === total);
        });
        bar.value = steps;
        text.textContent = lessons + " of " + cards.length + " lessons complete";
        const target = next || cards[0];
        go.href = target.href;
        go.textContent = !steps ? "Start lesson 1"
          : next ? "Continue with lesson " + next.dataset.lesson : "Read it again";
        reset.hidden = !steps;
      }
      reset.addEventListener("click", () => {
        if (window.confirm("Remove all ticks of this tutorial from this browser?")) { save({}); show(); }
      });
      show();
    });
  }

  // ------------------------------------------------------------ questions

  function setUpQuizzes(root) {
    root.querySelectorAll(".tut-quiz[data-answer]").forEach((quiz) => {
      const list = quiz.querySelector("ol");
      if (!list) return;
      const why = make("div", "tut-quiz__why");
      why.hidden = true;
      why.setAttribute("role", "status");
      const verdict = make("strong", "tut-quiz__verdict");
      why.append(verdict);
      while (list.nextSibling) why.append(list.nextSibling);
      const right = Number(quiz.dataset.answer) - 1;
      const buttons = [...list.children].map((item, i) => {
        const b = make("button", "tut-quiz__option");
        b.type = "button";
        while (item.firstChild) b.append(item.firstChild);
        item.append(b);
        b.addEventListener("click", () => {
          buttons.forEach((other) => other.classList.remove("is-wrong"));
          b.classList.add(i === right ? "is-right" : "is-wrong");
          verdict.textContent = i === right ? "Correct. " : "Not quite. Try another answer.";
          why.classList.toggle("tut-quiz__why--wrong", i !== right);
          why.hidden = false;
          if (i === right) buttons.forEach((other) => { other.disabled = true; });
        });
        return b;
      });
      quiz.append(why);
      quiz.classList.add("tut-quiz--live");
    });
  }

  // ------------------------------------------------------------ picture with parts

  function setUpScreens(root) {
    root.querySelectorAll(".tut-screen").forEach((screen) => {
      const img = screen.querySelector("img");
      const items = [...screen.querySelectorAll("li[data-box]")];
      if (!img || !items.length) return;
      const stage = make("div", "tut-screen__stage");
      img.replaceWith(stage);
      stage.append(img);
      const card = make("div", "tut-screen__card");
      card.setAttribute("role", "status");
      stage.after(card);
      const spots = items.map((item, i) => {
        // left, top, width, height in percent of the picture
        const [x, y, w, h] = item.dataset.box.split(",").map(Number);
        // The number stands beside its part, so that it does not cover it.
        const b = make("button", "tut-screen__spot" + (w > 40 ? " is-large" : x > 50 ? " is-right-half" : ""));
        b.type = "button";
        b.append(make("span", "", String(i + 1)));
        b.setAttribute("aria-label", item.querySelector("strong").textContent);
        Object.assign(b.style, { left: x + "%", top: y + "%", width: w + "%", height: h + "%" });
        b.addEventListener("click", () => pick(i));
        stage.append(b);
        return b;
      });
      function pick(i) {
        spots.forEach((s, k) => s.classList.toggle("is-on", k === i));
        card.replaceChildren(make("span", "tut-screen__number", String(i + 1)));
        const body = make("div");
        body.innerHTML = items[i].innerHTML;
        card.append(body);
      }
      pick(0);
      screen.classList.add("tut-screen--live");
    });
  }

  // ------------------------------------------------------------ practice yard

  // From swerve_drive_controller.py and teleop.py: change them together.
  const WHEELS = [[0.25109, 0.24775], [0.25109, -0.23554], [-0.34891, 0.24775], [-0.34891, -0.23564]];
  const STEER_LIMIT = 1.75, STEER_SPEED = 5.0, TIMEOUT = 0.5;
  const COMMANDS = {
    w: [1.5, 0, 0], s: [-1.5, 0, 0], a: [0, 0, 0.5], d: [0, 0, -0.5], q: [0, 0.5, 0], e: [0, -0.5, 0],
    " ": [0, 0, 0], k: [0, 0, 0],
  };
  const LABELS = { w: "forward", s: "back", a: "turn left", d: "turn right", q: "strafe left", e: "strafe right" };
  // Metres; the rover starts at 0, 0 and looks along +x (to the right).
  const YARD = { w: 12, h: 7, x0: -1.5, y0: -3.5 };
  const ROCKS = [[4.85, 1.1, 0.45], [7.3, 1.15, 0.5], [5.1, -1.6, 0.4], [7.6, -1.7, 0.55], [2.4, 2.3, 0.35], [2.2, -2.3, 0.4]];
  const TASKS = [
    { text: "Drive forward onto the first pad", x: 3.0, y: 0.0 },
    { text: "Go on to the second pad and stop on it", x: 6.05, y: 0.0, stop: true },
    { text: "Enter the gap between the rocks sideways, without turning", x: 6.05, y: 1.75, strafe: true },
    { text: "Come back out and drive to the pad on the right", x: 9.3, y: 0.0 },
  ];

  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

  // Same choice as SwerveKinematics.optimize: turn the wheel as little as
  // possible, and let it roll backwards when that is closer.
  function steer(angle, speed, now) {
    let best = null;
    [[0, 1], [1, -1], [-1, -1]].forEach(([k, sign]) => {
      const a = wrap(angle) + k * Math.PI;
      if (Math.abs(a) > STEER_LIMIT) return;
      const cost = Math.abs(a - now);
      if (!best || cost < best.cost) best = { cost, angle: a, speed: sign * speed };
    });
    return best;
  }

  // What the wheels really do -> motion of the rover (SwerveKinematics.forward:
  // least squares over all four, so a wheel that is still turning counts less).
  function motion(angles, speeds) {
    let a = 0, b = 0, c = 0, sx = 0, sy = 0, r2 = 0;
    WHEELS.forEach(([x, y], i) => {
      const vx = speeds[i] * Math.cos(angles[i]), vy = speeds[i] * Math.sin(angles[i]);
      a += vx; b += vy; c += x * vy - y * vx; sx += x; sy += y; r2 += x * x + y * y;
    });
    const n = WHEELS.length;
    const wz = (c - (sx * b - sy * a) / n) / (r2 - (sx * sx + sy * sy) / n);
    return [(a + wz * sy) / n, (b - wz * sx) / n, wz];
  }

  function setUpYards(root) {
    root.querySelectorAll(".tut-yard").forEach((yard) => {
      const canvas = make("canvas", "tut-yard__canvas");
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "application");
      canvas.setAttribute("aria-label", "Driving practice. Keys: W forward, S back, A and D turn, Q and E strafe, space stop.");
      const ctx = canvas.getContext("2d");
      const tasks = make("ol", "tut-yard__tasks");
      TASKS.forEach((t) => tasks.append(make("li", "", t.text)));
      const status = make("p", "tut-yard__status");
      status.setAttribute("role", "status");
      const pad = make("div", "tut-yard__pad");
      const numbers = make("p", "tut-yard__numbers");
      numbers.append(make("span"), make("span"), make("span"));
      yard.replaceChildren(canvas, numbers, pad, status, tasks);

      let rover, task, stopped, command, commandAt, held = null, last = 0, running = false, hint = "";

      function reset() {
        rover = { x: 0, y: 0, yaw: 0, v: [0, 0, 0], angles: [0, 0, 0, 0], speeds: [0, 0, 0, 0] };
        task = 0; stopped = false; command = [0, 0, 0]; commandAt = -9; held = null; hint = "";
        say();
        wake();
      }
      function say() {
        [...tasks.children].forEach((li, i) => {
          li.classList.toggle("is-done", i < task);
          li.classList.toggle("is-next", i === task);
        });
        status.textContent = stopped ? "STOPPED BY THE OPERATOR. Commands are ignored until you press Release."
          : hint || (task >= TASKS.length ? "All four done. You are ready for the simulator."
            : "Next: " + TASKS[task].text + ".");
        status.classList.toggle("is-stopped", stopped);
      }

      function button(text, cls, down, up) {
        const b = make("button", cls, text);
        b.type = "button";
        if (up) {
          b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); down(); });
          ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => b.addEventListener(n, up));
          b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); down(); } });
          b.addEventListener("keyup", up);
          b.addEventListener("contextmenu", (e) => e.preventDefault());
        } else {
          b.addEventListener("click", down);
        }
        pad.append(b);
      }
      const press = (key) => {
        held = key; hint = "";
        // Taken here and not only in step(): a quick tap ends before the next frame.
        if (!stopped) { command = COMMANDS[key]; commandAt = performance.now() / 1000; }
        say();
        wake();
      };
      const release = () => { held = null; };
      ["a", "w", "d", "q", "s", "e"].forEach((key) => {
        button(LABELS[key] + " (" + key.toUpperCase() + ")", "tut-yard__key", () => press(key), release);
      });
      button("STOP", "tut-yard__stop", () => { stopped = true; held = null; command = [0, 0, 0]; say(); wake(); });
      button("Release", "tut-yard__key", () => { stopped = false; hint = ""; say(); });
      button("Start again", "tut-yard__key", reset);

      canvas.addEventListener("keydown", (e) => {
        const key = e.key.toLowerCase();
        if (!(key in COMMANDS) || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        press(key);
      });
      canvas.addEventListener("keyup", (e) => { if (e.key.toLowerCase() === held) release(); });
      canvas.addEventListener("blur", release);
      canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));

      function step(dt, now) {
        if (held && !stopped) { command = COMMANDS[held]; commandAt = now; }
        // The wheels stop when no command came for half a second.
        const c = stopped || now - commandAt > TIMEOUT ? [0, 0, 0] : command;
        WHEELS.forEach(([x, y], i) => {
          const vx = c[0] - c[2] * y, vy = c[1] + c[2] * x, speed = Math.hypot(vx, vy);
          let goal = 0;
          if (speed > 1e-4) {
            const best = steer(Math.atan2(vy, vx), speed, rover.angles[i]);
            const off = best.angle - rover.angles[i];
            rover.angles[i] += Math.max(-STEER_SPEED * dt, Math.min(STEER_SPEED * dt, off));
            goal = best.speed * Math.cos(best.angle - rover.angles[i]);  // no pushing sideways
          }
          rover.speeds[i] += (goal - rover.speeds[i]) * Math.min(1, dt * 9);
        });
        const sum = rover.v = motion(rover.angles, rover.speeds);
        const cos = Math.cos(rover.yaw), sin = Math.sin(rover.yaw);
        const nx = rover.x + (sum[0] * cos - sum[1] * sin) * dt;
        const ny = rover.y + (sum[0] * sin + sum[1] * cos) * dt;
        const nyaw = rover.yaw + sum[2] * dt;
        if (free(nx, ny, nyaw)) {
          rover.x = nx; rover.y = ny; rover.yaw = wrap(nyaw);
        } else {
          rover.speeds = [0, 0, 0, 0]; rover.v = [0, 0, 0]; commandAt = -9;
          if (!hint) { hint = "Contact. Back off the way you came."; say(); }
        }
        const t = TASKS[task];
        if (t && Math.hypot(rover.x - t.x, rover.y - t.y) < 0.4 && (!t.strafe || Math.abs(rover.yaw) < 0.3)
            && (!t.stop || Math.hypot(sum[0], sum[1]) < 0.15)) {
          task += 1; hint = ""; say();
        }
      }
      // The rover's outline (0.70 x 0.64 m) against rocks and the edge.
      function free(x, y, yaw) {
        if (x < YARD.x0 + 0.4 || x > YARD.x0 + YARD.w - 0.4 || y < YARD.y0 + 0.4 || y > YARD.y0 + YARD.h - 0.4) return false;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        return ROCKS.every(([rx, ry, r]) => {
          const dx = rx - x, dy = ry - y;
          const lx = dx * c + dy * s, ly = -dx * s + dy * c;
          return Math.hypot(Math.max(Math.abs(lx) - 0.35, 0), Math.max(Math.abs(ly) - 0.32, 0)) > r;
        });
      }

      function draw() {
        const css = getComputedStyle(yard);
        const colour = (name) => css.getPropertyValue(name).trim();
        const width = canvas.clientWidth || 600, ratio = window.devicePixelRatio || 1;
        const k = width / YARD.w, height = Math.round(YARD.h * k);
        if (canvas.width !== Math.round(width * ratio)) {
          canvas.width = Math.round(width * ratio);
          canvas.height = Math.round(height * ratio);
        }
        ctx.setTransform(k * ratio, 0, 0, -k * ratio, -YARD.x0 * k * ratio, (YARD.y0 + YARD.h) * k * ratio);
        ctx.fillStyle = colour("--yard-ground");
        ctx.fillRect(YARD.x0, YARD.y0, YARD.w, YARD.h);
        ctx.strokeStyle = colour("--yard-line");
        ctx.lineWidth = 0.015;
        ctx.beginPath();
        for (let x = Math.ceil(YARD.x0); x < YARD.x0 + YARD.w; x++) { ctx.moveTo(x, YARD.y0); ctx.lineTo(x, YARD.y0 + YARD.h); }
        for (let y = Math.ceil(YARD.y0); y < YARD.y0 + YARD.h; y++) { ctx.moveTo(YARD.x0, y); ctx.lineTo(YARD.x0 + YARD.w, y); }
        ctx.stroke();
        TASKS.forEach((t, i) => {
          ctx.beginPath();
          ctx.arc(t.x, t.y, 0.42, 0, 7);
          ctx.fillStyle = colour(i < task ? "--yard-done" : i === task ? "--yard-next" : "--yard-line");
          ctx.globalAlpha = i === task ? 0.85 : 0.45;
          ctx.fill();
          ctx.globalAlpha = 1;
        });
        ctx.fillStyle = colour("--yard-rock");
        ROCKS.forEach(([x, y, r]) => {
          ctx.beginPath();
          for (let i = 0; i < 9; i++) {
            const a = i * 0.698, q = r * (0.9 + 0.1 * Math.sin(i * 2.3 + x));
            ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a));
          }
          ctx.closePath();
          ctx.fill();
        });
        ctx.save();
        ctx.translate(rover.x, rover.y);
        ctx.rotate(rover.yaw);
        WHEELS.forEach(([x, y], i) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rover.angles[i]);
          ctx.fillStyle = "#b3261e";
          ctx.fillRect(-0.13, -0.065, 0.26, 0.13);
          ctx.restore();
        });
        ctx.fillStyle = "#e4e2dc";
        ctx.fillRect(-0.27, -0.2, 0.54, 0.4);
        ctx.fillStyle = "#1a73e8";                 // the camera: this end is the front
        ctx.fillRect(0.2, -0.07, 0.08, 0.14);
        ctx.restore();
        [["forward", "m/s"], ["sideways", "m/s"], ["turning", "rad/s"]].forEach(([name, unit], i) => {
          const value = Math.abs(rover.v[i]) < 0.005 ? 0 : rover.v[i];      // no "-0.00"
          numbers.children[i].textContent = name + " " + value.toFixed(2) + " " + unit;
        });
      }

      function frame(ms) {
        if (!canvas.isConnected) { running = false; return; }
        const now = ms / 1000, dt = Math.min(0.05, last ? now - last : 0.016);
        last = now;
        step(dt, now);
        draw();
        // Sleep when nothing moves, so that an open page costs nothing.
        if (held || now - commandAt < 2) requestAnimationFrame(frame);
        else { running = false; last = 0; }
      }
      function wake() { if (!running) { running = true; requestAnimationFrame(frame); } }

      reset();
      new ResizeObserver(() => { canvas.width = 0; wake(); }).observe(canvas);
    });
  }

  // ------------------------------------------------------------ start

  function setUp() {
    const root = document.querySelector(".md-content") || document;
    if (root.querySelector("[data-tut-ready]")) return;
    const parts = root.querySelector(".tut-check, .tut-course, .tut-quiz, .tut-screen, .tut-yard");
    if (!parts) return;
    parts.setAttribute("data-tut-ready", "");
    setUpChecks(root);
    setUpCourse(root);
    setUpQuizzes(root);
    setUpScreens(root);
    setUpYards(root);
  }
  // The theme swaps pages without reloading them and tells us through document$.
  if (typeof document$ !== "undefined") document$.subscribe(setUp);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setUp);
  else setUp();
})();
