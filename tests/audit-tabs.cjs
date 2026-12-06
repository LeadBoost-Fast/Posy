// Снимки «как сейчас» для предложений (ветка разбора, не в main). Ширина снимка = ширина страницы.
const { chromium, serve, login } = require("./audit-lib.cjs");
const shot = async (pg, name, H) => {
  const w = await pg.evaluate(() => innerWidth), h = await pg.evaluate(H => Math.min(H || 1700, document.documentElement.scrollHeight), H);
  const b = (await pg.screenshot({ type: "jpeg", quality: 62, clip: { x: 0, y: 0, width: w, height: h }, fullPage: true })).toString("base64");
  for (let i = 0; i < b.length; i += 6000) console.log(`AUDITSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`);
};
const go = (pg, f) => pg.evaluate(async f => { modal(""); eval(f); draw(); scrollTo(0, 0); await new Promise(r => setTimeout(r, 1300)); }, f);
(async () => {
  serve(); const br = await chromium.launch();
  { const { ctx, pg } = await login(br, "owner", { size: "phone" });
    await go(pg, 'LOC="";tab="stock";sv="i"'); await shot(pg, "stock-all");
    await go(pg, 'LOC="p10";tab="stock";sv="i"'); await shot(pg, "stock-one");
    await go(pg, 'LOC="";tab="show"'); await shot(pg, "show");
    await go(pg, 'tab="bq"'); await shot(pg, "bq");
    await go(pg, 'tab="chats"'); await shot(pg, "chats");
    await go(pg, 'tab="orders"'); await pg.evaluate(async () => { const o = (O || []).find(x => +x.st < 4) || O[0]; detail(o.id); await new Promise(r => setTimeout(r, 1000)); }); await shot(pg, "detail", 1300);
    await go(pg, 'LOC="";tab="home"'); await shot(pg, "home");
    await ctx.close(); }
  for (const role of ["florist", "courier"]) { const { ctx, pg } = await login(br, role, { size: "phone" }); await go(pg, 'tab="home"'); await shot(pg, role + "-home"); await ctx.close(); }
  await br.close(); process.exit(0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
