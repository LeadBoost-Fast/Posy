// Сколько стоит «фоновая» перерисовка (тот же раздел, данные пришли из базы) на слабом телефоне
const fs = require("fs"), path = require("path");
const { chromium, login } = require("./perf-lib.cjs");
const ROLE = process.argv[2] || "florist", RATE = +(process.argv[3] || 4), OUT = path.join(__dirname, "out", "perf-idle.txt");
const log = t => { console.log(t); fs.appendFileSync(OUT, t + "\n") };
(async () => {
  const br = await chromium.launch(), { pg, ctx } = await login(br, ROLE, { size: "phone" });
  const cdp = await ctx.newCDPSession(pg); await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  for (const t of (process.env.TABS || "home,orders,stock").split(",")) {
    const r = await pg.evaluate(async t => { tab = t; draw(); await new Promise(r => setTimeout(r, 1500)); const ms = []; for (let i = 0; i < 5; i++) { const s = performance.now(); draw(); document.body.offsetHeight; ms.push(performance.now() - s); await new Promise(r => setTimeout(r, 200)) } return ms }, t);
    log(`${ROLE} x${RATE} ${t}: фоновая перерисовка ${r.map(x => x.toFixed(0)).join(", ")} мс`);
  }
  await br.close(); process.exit(0);
})();
