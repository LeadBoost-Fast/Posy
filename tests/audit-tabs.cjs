// Снимки «матового стекла» для разбора (не для main): владелец — главные разделы, светлая и тёмная тема.
const { chromium, serve, login } = require("./audit-lib.cjs");
const out = (name, b) => { b = b.toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`AUDITSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`); };
const shot = async (pg, name) => { const h = await pg.evaluate(() => Math.min(1800, document.documentElement.scrollHeight)); out(name, await pg.screenshot({ type: "jpeg", quality: 55, clip: { x: 0, y: 0, width: 390, height: h }, fullPage: true })); };
(async () => {
  serve(); const br = await chromium.launch();
  const { ctx, pg, errors } = await login(br, "owner", { size: "phone" });
  console.log("DS", await pg.evaluate(() => [document.documentElement.dataset.ds, document.documentElement.dataset.pal, !!document.getElementById("b2g"), document.documentElement.classList.contains("lite")].join("|")));
  await pg.evaluate(async () => { try { setPal("Нежная роза"); } catch (e) {} await new Promise(r => setTimeout(r, 1200)); });
  for (const t of ["home", "orders", "stock"]) {
    await pg.evaluate(async t => { modal(""); tab = t; draw(); scrollTo(0, 0); await new Promise(r => setTimeout(r, 1400)); }, t);
    await shot(pg, "l-" + t);
  }
  await pg.evaluate(async () => { try { setPal("Мята"); setTh("dark"); } catch (e) {} tab = "home"; draw(); await new Promise(r => setTimeout(r, 1500)); });
  await shot(pg, "d-home");
  await pg.evaluate(async () => { tab = "orders"; draw(); await new Promise(r => setTimeout(r, 1400)); });
  await shot(pg, "d-orders");
  console.log("ERRORS", errors.length, errors.slice(0, 3).join(" | "));
  await ctx.close(); await br.close(); process.exit(0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
