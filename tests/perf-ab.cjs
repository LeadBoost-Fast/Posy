// Сравнение вариантов: как есть / без body:has / без размытия на карточках / оба. Процессор замедлен в 4 раза.
const fs = require("fs"), path = require("path");
const { chromium, login } = require("./perf-lib.cjs");
const ROLE = process.argv[2] || "florist", RATE = +(process.argv[3] || 4), OUT = path.join(__dirname, "out", "perf-ab.txt");
const VAR = {
  "как есть": () => {},
  "без body:has": () => { for (const s of document.styleSheets) { let r; try { r = s.cssRules } catch (e) { continue } for (let i = r.length - 1; i >= 0; i--) if (r[i].selectorText && /body:has|html:has|:root:has/.test(r[i].selectorText)) s.deleteRule(i) } },
  "без размытия карточек": () => { const st = document.createElement("style"); st.textContent = "#v *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}"; document.head.appendChild(st) },
};
if (!process.env.ONLY) VAR["оба"] = new Function(`(${VAR["без body:has"]})();(${VAR["без размытия карточек"]})()`);
(async () => {
  const res = [];
  for (const [name, fn] of Object.entries(VAR).filter(([k]) => !process.env.ONLY || k === process.env.ONLY)) {
    const br = await chromium.launch(), { pg, ctx } = await login(br, ROLE, { size: "phone" });
    await pg.evaluate(`(${fn})()`); const cdp = await ctx.newCDPSession(pg); await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
    await pg.evaluate(() => { tab = "orders"; draw() }); await pg.waitForTimeout(1500);
    await br.startTracing(pg, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline"] });
    const fr = [];
    for (const t of ["home", "orders", "stock", "home", "orders", "home"]) { fr.push(await pg.evaluate(async t => { const s = performance.now(); tab = t; draw(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return performance.now() - s }, t)); await pg.waitForTimeout(1300); }
    const ev = JSON.parse((await br.stopTracing()).toString()).traceEvents, sum = k => ev.filter(e => e.ph === "X" && e.name === k).reduce((a, e) => a + e.dur / 1000, 0) / 6;
    const r = { name, "до кадра": fr.reduce((a, b) => a + b) / 6, "стили": sum("UpdateLayoutTree"), "раскладка": sum("Layout"), "отрисовка": sum("Paint") + sum("PrePaint") + sum("Layerize"), "растр": sum("RasterTask") };
    res.push(r); await br.close();
  }
  const txt = `${ROLE}, процессор ×${RATE}, среднее на один переход (мс):\n` + res.map(r => r.name.padEnd(24) + Object.entries(r).slice(1).map(([k, v]) => k + " " + v.toFixed(0)).join(" | ")).join("\n");
  fs.appendFileSync(OUT, (process.env.TAG || "") + " " + txt + "\n"); console.log(txt); process.exit(0);
})();
