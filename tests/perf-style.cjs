// Сколько раз за один переход браузер пересчитывает стили и сколько элементов каждый раз
const fs = require("fs"), path = require("path");
const { chromium, login } = require("./perf-lib.cjs");
const ROLE = process.argv[2] || "florist", OUT = path.join(__dirname, "out", "perf-style.txt");
(async () => {
  const br = await chromium.launch(), { pg } = await login(br, ROLE, { size: "phone" });
  await pg.evaluate(() => { tab = "orders"; draw() }); await pg.waitForTimeout(2000);
  await br.startTracing(pg, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.stack"] });
  await pg.evaluate(() => { performance.mark("go"); tab = "home"; draw() }); await pg.waitForTimeout(2500);
  const ev = JSON.parse((await br.stopTracing()).toString()).traceEvents;
  const t0 = Math.min(...ev.filter(e => e.name === "FunctionCall" || e.name === "EvaluateScript").map(e => e.ts));
  const st = ev.filter(e => e.name === "UpdateLayoutTree" && e.ph === "X").map(e => ({ at: ((e.ts - t0) / 1000).toFixed(0), ms: (e.dur / 1000).toFixed(1), n: e.args && e.args.elementCount, src: (e.args && e.args.beginData && e.args.beginData.stackTrace || []).slice(0, 3).map(f => f.functionName + ":" + f.lineNumber).join(" < ") }));
  const X = ev.filter(e => e.ph === "X" && e.dur), par = e => { const c = X.filter(p => p !== e && p.tid === e.tid && p.ts <= e.ts && p.ts + p.dur >= e.ts + e.dur && /FunctionCall|FireAnimationFrame|TimerFire|EventDispatch|RunTask|ParseHTML|Animation/.test(p.name)).sort((a, b) => a.dur - b.dur); return c.slice(0, 2).map(p => p.name + (p.args && p.args.data && (p.args.data.functionName || p.args.data.type) ? "(" + (p.args.data.functionName || p.args.data.type) + ")" : "")).join("<") };
  ev.filter(e => e.name === "UpdateLayoutTree" && e.ph === "X").forEach((e, i) => { if (st[i]) st[i].src += "  [" + par(e) + "]" });
  const inv = {}; ev.filter(e => /StyleInvalidator|ScheduleStyleInvalidationTracking|StyleRecalcInvalidationTracking/.test(e.name)).forEach(e => { const d = e.args && e.args.data || {}; const k = (d.reason || e.name) + " " + (d.nodeName || ""); inv[k] = (inv[k] || 0) + 1 });
  const txt = "пересчётов стилей: " + st.length + "\n" + st.map(s => `+${s.at} мс  ${s.ms} мс  элементов ${s.n}  ${s.src}`).join("\n") + "\n";
  fs.writeFileSync(OUT, txt); console.log(txt); await br.close(); process.exit(0);
})();
