// Разбивка времени браузера при переходе в раздел: скрипт, стили, раскладка, отрисовка
const fs = require("fs"), path = require("path");
const { chromium, login } = require("./perf-lib.cjs");
const ROLE = process.argv[2] || "florist", OUT = path.join(__dirname, "out", "perf-trace.txt");
(async () => {
  const br = await chromium.launch(), { pg, ctx } = await login(br, ROLE, { size: "phone" });
  const info = await pg.evaluate(() => { const all = [...document.querySelectorAll("*")], bf = all.filter(e => { const s = getComputedStyle(e); return (s.backdropFilter && s.backdropFilter !== "none") || (s.webkitBackdropFilter && s.webkitBackdropFilter !== "none") }), fl = all.filter(e => { const s = getComputedStyle(e); return s.filter && s.filter !== "none" }), an = document.getAnimations().length; return { dom: all.length, backdrop: bf.length, filter: fl.length, anims: an, bfEx: bf.slice(0, 8).map(e => e.tagName + "." + String(e.className).slice(0, 25)), rules: [...document.styleSheets].reduce((n, s) => { try { return n + s.cssRules.length } catch (e) { return n } }, 0) } });
  await br.startTracing(pg, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline"] });
  for (const t of ["orders", "home", "stock", "home"]) { await pg.evaluate(t => { tab = t; draw() }, t); await pg.waitForTimeout(1200); }
  const buf = await br.stopTracing(), ev = JSON.parse(buf.toString()).traceEvents;
  const sum = {}; ev.filter(e => e.ph === "X" && e.dur).forEach(e => { sum[e.name] = (sum[e.name] || 0) + e.dur / 1000 });
  const keys = ["FunctionCall", "EvaluateScript", "UpdateLayoutTree", "Layout", "Paint", "PrePaint", "Layerize", "RasterTask", "ParseHTML", "HitTest", "IntersectionObserverController::computeIntersections", "MajorGC", "MinorGC", "Commit", "UpdateLayer", "ScheduleStyleRecalculation"];
  const txt = JSON.stringify(info) + "\n4 перехода, без замедления (мс):\n" + Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => v.toFixed(0).padStart(7) + "  " + k).join("\n");
  fs.writeFileSync(OUT, txt); console.log(txt); await br.close(); process.exit(0);
})();
