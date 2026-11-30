// Снимки для разбора новых экранов (не для main): «Как вы работаете», «Оплаты», WhatsApp, формы.
const { chromium, serve, login } = require("./audit-lib.cjs");
const out = (name, b) => { b = b.toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`AUDITSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`); };
const full = async (pg, name) => { const h = await pg.evaluate(() => Math.min(2600, document.documentElement.scrollHeight)); out(name, await pg.screenshot({ type: "jpeg", quality: 50, clip: { x: 0, y: 0, width: 390, height: h }, fullPage: true })); };
const view = async (pg, name) => out(name, await pg.screenshot({ type: "jpeg", quality: 50 }));
(async () => {
  serve(); const br = await chromium.launch();
  const { ctx, pg, errors } = await login(br, "owner", { size: "phone" });
  const go = async f => { await pg.evaluate(async f => { modal(""); eval(f); draw(); scrollTo(0, 0); await new Promise(r => setTimeout(r, 900)); }, f); };
  await go('tab="set";SETS="shop"'); await full(pg, "set-shop");
  await go('tab="pv"'); await full(pg, "pv");
  await go('tab="set";SETS="chn"'); await full(pg, "set-chn");
  await pg.evaluate(async () => { modal(""); form(); await new Promise(r => setTimeout(r, 900)); });
  await view(pg, "form-top");
  await pg.evaluate(async () => { const x = document.querySelector("#of .pmo"); if (x) x.scrollIntoView({ block: "center" }); await new Promise(r => setTimeout(r, 400)); });
  await view(pg, "form-pay");
  await pg.evaluate(async () => { const x = document.querySelector('#of .pmt:has([value=pre])'); if (x) x.click(); await new Promise(r => setTimeout(r, 400)); const y = document.querySelector("#of .pmo"); if (y) y.scrollIntoView({ block: "start" }); await new Promise(r => setTimeout(r, 300)); });
  await view(pg, "form-pre");
  await pg.evaluate(async () => { modal(""); lvForm(); await new Promise(r => setTimeout(r, 900)); });
  await view(pg, "walkin");
  console.log("ERRORS", errors.length, errors.slice(0, 3).join(" | "));
  await ctx.close(); await br.close(); process.exit(0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
