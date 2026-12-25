/* Easter egg: click the flag seven times quickly. The SCPD chases a cheese. Then the cheese chases the SCPD. */
(function () {
  "use strict";
  const flag = document.querySelector(".top img");
  if (!flag) return;
  let clicks = [], busy = false;
  flag.draggable = false;
  flag.addEventListener("click", () => {
    const n = performance.now();
    clicks = clicks.filter((t) => n - t < 2500);
    clicks.push(n);
    if (clicks.length >= 7 && !busy) { clicks = []; chase(); }
  });

  const CHEESE = `<svg viewBox="0 0 100 100"><path d="M50 50L92 26A48 48 0 1 0 92 74Z" fill="#f5c542" stroke="#b97c14" stroke-width="4" stroke-linejoin="round"/>
    <g fill="#dda022"><circle cx="30" cy="30" r="8"/><circle cx="58" cy="20" r="5"/><circle cx="24" cy="60" r="6"/><circle cx="50" cy="78" r="9"/><circle cx="74" cy="78" r="4"/></g>
    <g fill="#2a1d08"><circle cx="42" cy="44" r="4.5"/><circle cx="60" cy="38" r="4.5"/></g><path d="M40 58q9 8 16 0" fill="none" stroke="#2a1d08" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  const CAR = `<svg viewBox="0 0 170 90"><path d="M50 40L64 16h46l20 24z" fill="#bcd6f5" stroke="#0d1730" stroke-width="4" stroke-linejoin="round"/>
    <g><circle cx="98" cy="30" r="10" fill="#a9a9b4"/><circle cx="91" cy="20" r="5.5" fill="#a9a9b4"/><circle cx="104" cy="19" r="5.5" fill="#a9a9b4"/><circle cx="91" cy="20" r="2.6" fill="#ff9fb0"/><circle cx="104" cy="19" r="2.6" fill="#ff9fb0"/><circle cx="102" cy="28" r="1.8" fill="#111"/><circle cx="108" cy="32" r="2.2" fill="#ff9fb0"/></g>
    <path d="M84 16v24" stroke="#0d1730" stroke-width="4"/><rect x="6" y="39" width="158" height="30" rx="7" fill="#fff" stroke="#0d1730" stroke-width="4"/><path d="M8 55h154v6a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="#1d3f9c"/>
    <text x="84" y="53" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="13" fill="#0d1730" class="t">SCPD</text>
    <rect class="r" x="74" y="8" width="13" height="8" rx="2" fill="#e11d2e"/><rect class="b" x="88" y="8" width="13" height="8" rx="2" fill="#2f5bd1"/><rect x="156" y="44" width="8" height="8" rx="2" fill="#ffe28a"/>
    <g class="w"><circle cx="40" cy="70" r="14" fill="#161a24"/><path d="M40 60v20M30 70h20" stroke="#9aa3b5" stroke-width="4"/></g><g class="w"><circle cx="130" cy="70" r="14" fill="#161a24"/><path d="M130 60v20M120 70h20" stroke="#9aa3b5" stroke-width="4"/></g></svg>`;

  // little cartoon bounces, only when sounds are on
  function boing(at, hz) {
    try {
      if (typeof SND_MODE !== "undefined" && SND_MODE !== "all") return;
      const ac = typeof sndCtx === "function" ? sndCtx() : null;
      if (!ac) return;
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.type = "triangle"; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 2.1, t + .07); o.frequency.exponentialRampToValueAtTime(hz * .9, t + .2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + .22);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .25);
    } catch (e) {}
  }

  async function chase() {
    busy = true;
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, box = document.createElement("div");
    box.id = "cheese";
    box.innerHTML = `<style>#cheese{position:fixed;inset:auto 0 0 0;height:230px;z-index:99990;pointer-events:none;overflow:hidden}
      #cheese>div{position:absolute;left:0;bottom:8px;will-change:transform}#cheese svg{display:block;width:100%;overflow:visible;filter:drop-shadow(0 5px 6px rgba(0,0,0,.45))}
      #cheese .w{transform-box:fill-box;transform-origin:center}
      #cheese p{position:absolute;z-index:1;left:50%;top:0;transform:translateX(-50%);margin:0;padding:10px 18px;border-radius:10px;background:#f5c542;color:#2a1d08;font-weight:700;width:max-content;max-width:calc(100vw - 28px);text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.4)}</style>
      <p role="status"></p><div class="c">${CHEESE}</div><div class="k">${CAR}</div>`;
    document.body.appendChild(box);
    const say = box.querySelector("p"), c = box.querySelector(".c"), k = box.querySelector(".k"), W = innerWidth, small = Math.min(1, .62 + W / 2600);
    const size = (d, w) => { d.style.width = w + "px"; };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    if (calm) {
      size(c, 80); size(k, 140); c.style.transform = `translateX(${W / 2 + 20}px)`; k.style.transform = `translateX(${W / 2 - 150}px)`;
      say.textContent = "SCPD has arrested a suspicious cheese."; await wait(4500);
    } else {
      // from x1 to x2 with small hops; dir -1 = to the left
      const run = (d, x1, x2, ms, hop, flip) => { const f = [], n = 28; for (let i = 0; i <= n; i++) f.push({ transform: `translate(${x1 + (x2 - x1) * i / n}px,${-Math.abs(Math.sin(i / n * Math.PI * 7)) * hop}px)${flip ? " scaleX(-1)" : ""}` }); return d.animate(f, { duration: ms, fill: "both" }).finished; };
      const spin = (el, turns, ms) => el.animate([{ transform: "rotate(0)" }, { transform: `rotate(${turns * 360}deg)` }], { duration: ms, fill: "both" });
      const lights = [box.querySelector(".r").animate({ opacity: [1, .25, 1] }, { duration: 900, iterations: 99 }), box.querySelector(".b").animate({ opacity: [.25, 1, .25] }, { duration: 900, iterations: 99 })];
      const cw = 92 * small, kw = 175 * small, gap = 70 * small, ms = 4200;
      size(c, cw); size(k, kw);
      say.textContent = "SCPD is in pursuit of a suspicious cheese.";
      spin(c.firstChild, 5, ms); box.querySelectorAll(".w").forEach((w) => spin(w, 9, ms));
      for (let i = 0; i < 7; i++) boing(i * ms / 7000 + .05, 210);
      await Promise.all([run(c, 0, W + kw + gap, ms, 34), run(k, -kw - gap, W, ms, 5)]);
      await wait(700);
      const big = Math.min(210, W * .42);
      size(c, big);
      say.textContent = "Update: the cheese is now in pursuit of SCPD.";
      box.querySelector(".t").setAttribute("transform", "translate(168 0) scale(-1 1)");      // keep SCPD readable while the car is mirrored
      spin(c.firstChild, -4, ms); box.querySelectorAll(".w").forEach((w) => spin(w, 12, ms));
      for (let i = 0; i < 7; i++) boing(i * ms / 7000 + .05, 95);
      await Promise.all([run(k, W, -kw - gap - big, ms, 9, true), run(c, W + kw + gap, -big, ms, 26)]);
      lights.forEach((a) => a.cancel());
    }
    box.remove(); busy = false;
  }
})();
