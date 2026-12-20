// Замер скорости: вход под ролью на «слабом телефоне» (процессор в 4 раза медленнее),
// считаем перерисовки draw(), долгие задачи и время переходов между разделами.
const { chromium, login } = require("./perf-lib.cjs");
const ROLE = process.argv[2] || "florist", RATE = +(process.argv[3] || 4), SIZE = process.argv[4] || "phone";
const LOG = require("path").join(__dirname, "out", "perf.txt"); require("fs").mkdirSync(require("path").dirname(LOG), { recursive: true });
const log = (...a) => { const t = a.join(" "); console.log(t); require("fs").appendFileSync(LOG, t + "\n"); };
(async () => {
  const br = await chromium.launch();
  const t0 = Date.now();
  const { pg, ctx, errors } = await login(br, ROLE, { size: SIZE });
  const loginMs = Date.now() - t0; log("вошли", ROLE, SIZE, "x" + RATE, loginMs + " мс");
  const cdp = await ctx.newCDPSession(pg);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  await pg.evaluate(() => {
    window.__P = { draws: 0, drawMs: 0, maxDraw: 0, long: 0, longMs: 0, longMax: 0 };
    const od = window.draw; window.draw = function () { const t = performance.now(); try { return od.apply(this, arguments) } finally { const d = performance.now() - t; __P.draws++; __P.drawMs += d; __P.maxDraw = Math.max(__P.maxDraw, d) } };
    for (const k in od) window.draw[k] = od[k];
    new PerformanceObserver(l => l.getEntries().forEach(e => { __P.long++; __P.longMs += e.duration; __P.longMax = Math.max(__P.longMax, e.duration) })).observe({ entryTypes: ["longtask"] });
  });
  const snap = async label => { const p = await pg.evaluate(() => { const r = { ...__P, dom: document.getElementsByTagName("*").length }; Object.keys(__P).forEach(k => __P[k] = 0); return r }); log(label.padEnd(26), `draw ${p.draws}× всего ${p.drawMs.toFixed(0)} мс, макс ${p.maxDraw.toFixed(0)} | долгих задач ${p.long}, ${p.longMs.toFixed(0)} мс, макс ${p.longMax.toFixed(0)} | DOM ${p.dom}`); };
  await pg.waitForTimeout(10000); await snap("простой 10 с на главной");
  const tabs = process.env.TABS ? process.env.TABS.split(",") : ["orders", "stock", "home", "orders", "sched", "home"];
  for (const t of tabs) {
    const ms = await pg.evaluate(async t => { const s = performance.now(); tab = t; draw(); scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); return performance.now() - s }, t).catch(e => -1);
    await pg.waitForTimeout(1500); await snap(`→ ${t} (${ms.toFixed(0)} мс до кадра)`);
  }
  // открыть заказ
  log("вход", loginMs, "мс; ошибок", errors.length, errors.slice(0, 3).join(" | "));
  await br.close();
})();
