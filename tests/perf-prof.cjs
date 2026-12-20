// Профиль процессора: что именно тормозит при переходе на раздел (по умолчанию «Главная»)
const fs = require("fs"), path = require("path");
const perf = fs.readFileSync(path.join(__dirname, "perf.cjs"), "utf8");
const { chromium, login } = require("./perf-lib.cjs");
const ROLE = process.argv[2] || "florist", TAB = process.argv[3] || "home", OUT = path.join(__dirname, "out", "prof-" + ROLE + "-" + TAB + ".txt");
(async () => {
  const br = await chromium.launch(), { pg, ctx } = await login(br, ROLE, { size: "phone" });
  const cdp = await ctx.newCDPSession(pg); await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
  await cdp.send("Profiler.start");
  for (let i = 0; i < 4; i++) { await pg.evaluate(t => { tab = t === "home" ? "orders" : "home"; draw() }, TAB); await pg.waitForTimeout(300); await pg.evaluate(t => { tab = t; draw() }, TAB); await pg.waitForTimeout(600); }
  const { profile } = await cdp.send("Profiler.stop");
  const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n])), dt = profile.timeDeltas; let tot = 0;
  const cnt = new Map(); profile.samples.forEach((id, i) => { cnt.set(id, (cnt.get(id) || 0) + (dt[i] || 0)); tot += dt[i] || 0 });
  // собственное время и общее (с вложенными) по функциям
  const parent = new Map(); profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
  const incl = new Map();
  for (const [id, t] of cnt) { const n = byId.get(id), k = n.callFrame.functionName + " @" + n.callFrame.lineNumber + ":" + n.callFrame.columnNumber; self.set(k, (self.get(k) || 0) + t);
    const seen = new Set(); let p = id; while (p) { const q = byId.get(p), kk = q.callFrame.functionName + " @" + q.callFrame.lineNumber + ":" + q.callFrame.columnNumber; if (!seen.has(kk)) { seen.add(kk); incl.set(kk, (incl.get(kk) || 0) + t) } p = parent.get(p) } }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => (t / 1000).toFixed(0).padStart(6) + " мс  " + k).join("\n");
  const txt = "Всего " + (tot / 1000).toFixed(0) + " мс\n--- собственное время ---\n" + top(self, 25) + "\n--- вместе с вложенными ---\n" + top(incl, 40);
  fs.writeFileSync(OUT, txt); console.log(txt); await br.close(); process.exit(0);
})();
