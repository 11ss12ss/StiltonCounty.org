/* Easter egg: click the flag seven times quickly. A little brick cat spins and sings. */
(function () {
  "use strict";
  const flag = document.querySelector(".top img");
  if (!flag) return;
  let clicks = [], stop = null;
  flag.draggable = false;
  flag.addEventListener("click", () => {
    const n = performance.now();
    clicks = clicks.filter((t) => n - t < 2500);
    clicks.push(n);
    if (clicks.length >= 7 && !stop) { clicks = []; start(); }
  });

  // [x, y, z, width, height, depth, colour]; y is up, the cat looks towards +z
  const FUR = [242, 178, 74], DARK = [205, 128, 38], CREAM = [255, 240, 214], INK = [34, 28, 40], PINK = [255, 150, 160], BLUE = [47, 91, 209], RED = [225, 29, 46];
  const CAT = [
    [0, 1.5, 0, 2, 1.7, 3.2, FUR], [0, 2.38, -.7, 2.02, .1, .4, DARK], [0, 2.38, .1, 2.02, .1, .4, DARK], [0, 2.38, -1.4, 2.02, .1, .3, DARK],
    [0, .72, 0, 1.6, .16, 2.6, CREAM],
    [-.62, .35, 1.1, .56, .7, .56, FUR], [.62, .35, 1.1, .56, .7, .56, FUR], [-.62, .35, -1.1, .56, .7, .56, FUR], [.62, .35, -1.1, .56, .7, .56, FUR],
    [-.62, .05, 1.2, .6, .2, .7, CREAM], [.62, .05, 1.2, .6, .2, .7, CREAM], [-.62, .05, -1.05, .6, .2, .7, CREAM], [.62, .05, -1.05, .6, .2, .7, CREAM],
    [0, 2.35, 1.75, 1.5, .3, .9, RED], [0, 2.1, 2.24, .34, .34, .14, BLUE],
    [0, 3.4, 1.9, 2.3, 1.9, 1.8, FUR], [0, 4.4, 1.7, .4, .12, 1.2, DARK], [-.6, 4.4, 1.7, .3, .12, .8, DARK], [.6, 4.4, 1.7, .3, .12, .8, DARK],
    [-.8, 4.6, 1.8, .6, .6, .4, FUR], [.8, 4.6, 1.8, .6, .6, .4, FUR], [-.8, 5, 1.8, .3, .3, .3, DARK], [.8, 5, 1.8, .3, .3, .3, DARK],
    [-.8, 4.58, 2.02, .32, .36, .06, PINK], [.8, 4.58, 2.02, .32, .36, .06, PINK],
    [-.58, 3.6, 2.83, .52, .62, .08, INK], [.58, 3.6, 2.83, .52, .62, .08, INK], [-.5, 3.74, 2.89, .18, .2, .06, [255, 255, 255]], [.66, 3.74, 2.89, .18, .2, .06, [255, 255, 255]],
    [0, 2.95, 2.88, 1, .66, .2, CREAM], [0, 3.18, 3.0, .28, .18, .08, PINK], [0, 2.86, 3.0, .36, .26, .06, INK],
    [0, 2.2, -1.8, .4, .5, .5, FUR], [0, 2.8, -2.05, .4, .9, .4, FUR], [0, 3.45, -2.05, .42, .5, .42, DARK],
  ];
  const F = [[[0, 0, 1], [0, 1, 5, 4]], [[0, 0, -1], [3, 2, 6, 7]], [[1, 0, 0], [1, 2, 6, 5]], [[-1, 0, 0], [0, 3, 7, 4]], [[0, 1, 0], [4, 5, 6, 7]], [[0, -1, 0], [0, 1, 2, 3]]];

  function cat(g, cx, cy, size, a, bob) {
    const c = Math.cos(a), s = Math.sin(a), tilt = .22, tc = Math.cos(tilt), ts = Math.sin(tilt), q = [];
    const turn = (x, y, z) => { const X = x * c + z * s, Z = -x * s + z * c, Y = y - 2.4; return [X, Y * tc - Z * ts, Y * ts + Z * tc]; };
    for (const [x, y, z, w, h, d, col] of CAT) {
      const v = [];
      for (const Y of [y - h / 2, y + h / 2]) for (const [X, Z] of [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]]) v.push(turn(X, Y + 0, Z));
      for (const [n, ix] of F) {
        const nz = turn(n[0], n[1] + 2.4, n[2]);
        if (nz[2] <= .001) continue;
        const l = .62 + .3 * Math.max(0, nz[1]) + .16 * Math.max(0, nz[2]) + .06 * nz[0];
        // cut big faces into small ones, so sorting by depth is right
        const [A, B, C, D] = ix.map((i) => v[i]), nu = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / .55)), nv = Math.max(1, Math.round(Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]) / .55));
        const at = (u, w2) => [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - w2) + (D[k] * (1 - u) + C[k] * u) * w2);
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const p = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)];
          q.push([(p[0][2] + p[2][2]) / 2, p, col, l]);
        }
      }
    }
    q.sort((m, n) => m[0] - n[0]);
    g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(cx, cy + size * 2.75, size * 2.4, size * .6, 0, 0, 7); g.fill();
    for (const [, p, col, l] of q) {
      g.fillStyle = g.strokeStyle = "rgb(" + col.map((k) => Math.min(255, k * l) | 0) + ")";
      g.beginPath(); p.forEach((k, i) => { const f = 14 / (14 - k[2]); g[i ? "lineTo" : "moveTo"](cx + k[0] * size * f, cy - k[1] * size * f - bob); }); g.closePath(); g.fill(); g.stroke();
    }
  }

  // The song is made here in the browser: a buzzing voice with the vowels O, I, I, A.
  const V = { O: [480, 860], I: [310, 2350], A: [820, 1250] }, WORD = ["O", "I", "I", "A"];
  function sing(times) {
    try {
      if (typeof SND_MODE !== "undefined" && SND_MODE !== "all") return () => {};
      const ac = typeof sndCtx === "function" ? sndCtx() : new (window.AudioContext || window.webkitAudioContext)();
      if (!ac) return () => {};
      if (ac.state === "suspended") ac.resume().catch(() => {});
      const o = ac.createOscillator(), out = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(), t0 = ac.currentTime + .05;
      o.type = "sawtooth"; vib.frequency.value = 7; vg.gain.value = 9; vib.connect(vg).connect(o.frequency);
      const bands = [0, 1].map((i) => { const b = ac.createBiquadFilter(), k = ac.createGain(); b.type = "bandpass"; b.Q.value = i ? 11 : 7; k.gain.value = i ? .8 : 1; o.connect(b).connect(k).connect(out); return b; });
      out.gain.setValueAtTime(0, t0); out.connect(ac.destination);
      times.forEach(([t, d, n]) => {
        const v = WORD[n % 4], at = t0 + t, hz = [392, 523, 523, 440][n % 4];
        o.frequency.setTargetAtTime(hz, at, .012);
        bands.forEach((b, i) => b.frequency.setTargetAtTime(V[v][i], at, .012));
        out.gain.setTargetAtTime(.32, at, .008); out.gain.setTargetAtTime(0, at + d * .72, .018);
      });
      const end = t0 + times[times.length - 1][0] + .8;
      o.start(t0); vib.start(t0); o.stop(end); vib.stop(end);
      return () => { try { out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(0, ac.currentTime, .02); o.stop(ac.currentTime + .15); vib.stop(ac.currentTime + .15); } catch (e) {} };
    } catch (e) { return () => {}; }
  }

  function start() {
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, box = document.createElement("div");
    box.id = "oiia"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "OIIA OIIA. Press Escape to close.");
    box.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(4,10,24,.88);cursor:pointer";
    box.innerHTML = '<canvas style="width:100%;height:100%;display:block"></canvas>';
    document.body.appendChild(box);
    const cv = box.firstChild, g = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }; fit(); addEventListener("resize", fit);
    // slow, then fast, then very fast
    const times = []; let t = .35, n = 0;
    for (const [words, d] of [[2, .26], [4, .17], [9, .115]]) for (let i = 0; i < words * 4; i++) { times.push([t, d, n++]); t += d; }
    const LEN = t + .7, quiet = sing(times), t0 = performance.now(); let raf = 0, ang = .5, last = t0;
    const draw = (now) => {
      const s = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
      if (s > LEN) return stop();
      const singing = s > .35 && s < LEN - .7, k = times.reduce((m, q, i) => (q[0] <= s ? i : m), -1), beat = k < 0 ? 0 : Math.max(0, 1 - (s - times[k][0]) / times[k][1]);
      ang += dt * (calm ? .6 : singing ? 5 + 9 * Math.min(1, s / 4) : 1.5);
      const w = cv.width, h = cv.height, u = Math.min(w, h * 1.1) / 13;
      g.clearRect(0, 0, w, h); g.lineWidth = 1;
      const party = !calm && k >= 24;
      if (party) for (const [x, y, dir] of [[.16, .3, 1], [.84, .3, -1], [.16, .74, -1], [.84, .74, 1]]) cat(g, w * x, h * y, u * .34, ang * dir + x * 9, beat * u * .3);
      cat(g, w / 2, h * .46, u, ang, calm ? 0 : beat * u * .5);
      const word = WORD.concat(WORD), f = Math.min(w / 9, h / 8);
      g.font = "900 " + f + "px system-ui,'Segoe UI',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      word.forEach((c, i) => {
        const on = singing && k % 8 === i, x = w / 2 + (i - 3.5 + (i > 3 ? .35 : -.35)) * f * .78;
        g.fillStyle = on ? "#f5c15c" : "#eef3fb"; g.fillText(c, x, h * .87 - (on && !calm ? beat * f * .3 : 0));
      });
      raf = requestAnimationFrame(draw);
    };
    const key = (e) => { if (e.key === "Escape") stop(); };
    stop = () => { cancelAnimationFrame(raf); quiet(); removeEventListener("resize", fit); removeEventListener("keydown", key); box.remove(); stop = null; clicks = []; };
    addEventListener("keydown", key);
    setTimeout(() => box.addEventListener("click", () => stop && stop()), 900);     // the last clicks on the flag must not close it
    raf = requestAnimationFrame(draw);
  }
})();
