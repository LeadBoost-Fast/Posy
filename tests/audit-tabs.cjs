// Снимки всех разделов для разбора (этап 0 большой обновы): владелец, оператор, флорист, курьер; телефон, Bento.
// Печатает снимки в лог строками AUDITSHEET <имя> <часть> <base64>. Только для ветки разбора, в main не идёт.
const { chromium, serve, login } = require("./audit-lib.cjs");
const shot = async (pg, name) => {
  const h = await pg.evaluate(() => Math.min(2600, document.documentElement.scrollHeight));
  const b = (await pg.screenshot({ type: "jpeg", quality: 45, clip: { x: 0, y: 0, width: 390, height: h }, fullPage: true })).toString("base64");
  for (let i = 0; i < b.length; i += 6000) console.log(`AUDITSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`);
};
(async () => {
  serve(); const br = await chromium.launch();
  for (const role of ["owner", "operator", "florist", "courier"]) {
    const { ctx, pg, errors } = await login(br, role, { size: "phone" });
    const tabs = await pg.evaluate(() => { try { draw(); } catch (e) {} const T = [...document.querySelectorAll("[data-t]")].map(e => e.dataset.t); const all = Object.keys(tabViews()); return [...new Set(["home", "orders", ...all])].filter(t => t !== "shops" && t !== "live"); });
    console.log("ROLE", role, "tabs:", tabs.join(","));
    for (const t of tabs) {
      const ok = await pg.evaluate(async t => { try { modal(""); tab = t; draw(); scrollTo(0, 0); await new Promise(r => setTimeout(r, 900)); return tab === t; } catch (e) { return "err " + e.message; } }, t);
      if (ok !== true) { console.log("SKIP", role, t, ok); continue; }
      await shot(pg, role + "-" + t);
    }
    if (role === "owner") {
      const pts = await pg.evaluate(() => locs().map(l => l.id + ":" + l.name).join(","));
      console.log("POINTS", pts, "LOC=", JSON.stringify(typeof LOC === "undefined" ? null : LOC));
      for (const [nm, f] of [["all-stock", 'LOC="";tab="stock";sv="i"'], ["all-orders", 'LOC="";tab="orders"'], ["all-home", 'LOC="";tab="home"'], ["one-stock", 'LOC=locs()[0]?locs()[0].id:"";tab="stock";sv="i"'], ["hud", 'LOC="";tab="stock";sv="h"'], ["set-shop", 'tab="set";SETS="shop"'], ["set-look", 'tab="set";SETS="look"'], ["set-sec", 'tab="set";SETS="sec"']]) {
        const ok = await pg.evaluate(async f => { try { modal(""); eval(f); draw(); scrollTo(0, 0); await new Promise(r => setTimeout(r, 900)); return true; } catch (e) { return "err " + e.message; } }, f);
        if (ok !== true) { console.log("SKIP", nm, ok); continue; }
        await shot(pg, "zx-" + nm);
      }
      await pg.evaluate(async () => { modal(""); LOC = ""; tab = "stock"; sv = "i"; draw(); await new Promise(r => setTimeout(r, 400)); if (typeof supForm === "function") supForm(); await new Promise(r => setTimeout(r, 800)); });
      await shot(pg, "zx-supply");
      await pg.evaluate(async () => { modal(""); LOC = ""; draw(); });
    }
    if (role === "owner" || role === "operator") {
      await pg.evaluate(async () => { tab = "orders"; draw(); await new Promise(r => setTimeout(r, 500)); const b = document.querySelector('[data-a="new"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 900)); });
      await shot(pg, role + "-zz-new-order");
      await pg.evaluate(async () => { modal(""); const o = (O || [])[0]; if (o && typeof detail === "function") detail(o.id); await new Promise(r => setTimeout(r, 900)); });
      await shot(pg, role + "-zz-order-detail");
    }
    console.log("ERRORS", role, errors.length, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  await br.close(); process.exit(0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
