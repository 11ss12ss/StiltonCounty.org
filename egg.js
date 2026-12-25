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
    if (clicks.length >= 7 && !busy) { clicks = []; busy = true; load().then(chase).catch(() => { busy = false; }); }
  });

  const CHEESE = '<img src="egg-cheese.webp" alt="">';
  const CAR = '<img src="egg-car.webp" alt=""><i class="b"></i><i class="r"></i>';
  const load = () => Promise.all(["egg-cheese.webp", "egg-car.webp"].map((u) => { const m = new Image(); m.src = u; return m.decode(); }));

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
      #cheese>div{position:absolute;left:0;bottom:8px;will-change:transform}#cheese img{display:block;width:100%}#cheese .k img{filter:drop-shadow(0 0 1.5px #b9cdf0) drop-shadow(0 5px 6px rgba(0,0,0,.5))}
      #cheese i{position:absolute;width:26%;aspect-ratio:1;top:-20%;border-radius:50%}#cheese .b{left:19%;background:radial-gradient(circle,rgba(70,130,255,.85),transparent 65%)}#cheese .r{left:33%;background:radial-gradient(circle,rgba(255,60,70,.85),transparent 65%)}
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
      const run = (d, x1, x2, ms, hop) => { const f = [], n = 28; for (let i = 0; i <= n; i++) f.push({ transform: `translate(${x1 + (x2 - x1) * i / n}px,${-Math.abs(Math.sin(i / n * Math.PI * 7)) * hop}px)` }); return d.animate(f, { duration: ms, fill: "both" }).finished; };
      const spin = (el, turns, ms) => el.animate([{ transform: "rotate(0)" }, { transform: `rotate(${turns * 360}deg)` }], { duration: ms, fill: "both" });
      const lights = [box.querySelector(".r").animate({ opacity: [1, .1, 1] }, { duration: 900, iterations: 99 }), box.querySelector(".b").animate({ opacity: [.1, 1, .1] }, { duration: 900, iterations: 99 })];
      const cw = 110 * small, kw = 215 * small, gap = 70 * small, ms = 4200;
      size(c, cw); size(k, kw);
      say.textContent = "SCPD is in pursuit of a suspicious cheese.";
      spin(c.firstChild, 5, ms);
      for (let i = 0; i < 7; i++) boing(i * ms / 7000 + .05, 210);
      await Promise.all([run(c, 0, W + kw + gap, ms, 34), run(k, -kw - gap, W, ms, 5)]);
      await wait(700);
      const big = Math.min(210, W * .42);
      size(c, big);
      say.textContent = "Update: the cheese is now in pursuit of SCPD.";
      spin(c.firstChild, -4, ms);
      for (let i = 0; i < 7; i++) boing(i * ms / 7000 + .05, 95);
      await Promise.all([run(k, W, -kw - gap - big, ms, 9), run(c, W + kw + gap, -big, ms, 26)]);
      lights.forEach((a) => a.cancel());
    }
    box.remove(); busy = false;
  }
})();
