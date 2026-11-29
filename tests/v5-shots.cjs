// Проверка дизайнов V5 (Herbarium, Atelier, Signal, Tide, Nocturne) на стенде с эмуляторами.
// Владелец включает каждый дизайн в Настройках → Оформление и проходит все разделы на телефоне и ноутбуке:
// дизайн применился, нет ошибок JS, нет горизонтальной прокрутки, все кнопки Bento на месте, на Главной и в «Заказах» есть свой блок дизайна.
// Сотрудник (оператор) дизайн V5 включить не может. Снимки — tests/out/v5/, отчёт — tests/out/v5/report.json.
// Запуск (эмуляторы подняты, база залита seed.cjs, сайт собран): node tests/v5-shots.cjs
const fs = require("fs"), path = require("path");
const { chromium, login, layoutIssues } = require("./audit-lib.cjs");
const OUT = path.join(__dirname, "out", "v5"); fs.mkdirSync(OUT, { recursive: true });
const DES = ["herb", "atel", "sig", "tide", "noct"];
const TABS = (process.env.V5_TABS || "home,orders,stock,chats,crm,leads,deals,fin,an,sched,team,set,map,show,bq,gal,cur,fl,tpl,st,rep,pv,jr,me,more").split(",");
const WIDE = ["home", "orders", "stock", "chats", "fin", "set"];
const rep = { ok: 0, fail: [], designs: {} };
const bad = (d, m) => { rep.fail.push(d + ": " + m); console.log("FAIL", d, m); };

async function visit(pg, t) {
  return pg.evaluate(async t => {
    if (typeof tabViews === "function" && !tabViews()[t]) return null;
    tab = t; draw(); scrollTo(0, 0);
    await new Promise(r => setTimeout(r, 650));
    const keys = [...document.querySelectorAll("#v [data-a], #v [data-t], nav [data-t], nav [data-a]")].filter(e => e.getClientRects().length > 0).map(e => (e.dataset.a || "") + ":" + (e.dataset.t || "")).sort();
    return { keys, v5: document.documentElement.dataset.v5 || "", tabNow: tab };
  }, t);
}

(async () => {
  const br = await chromium.launch();
  // 1) Bento — эталон набора кнопок по разделам (телефон, владелец)
  const base = {};
  {
    const { ctx, pg, errors } = await login(br, "owner", { size: "phone" });
    await pg.evaluate(() => setV5(""));
    for (const t of TABS) { const r = await visit(pg, t); if (r) base[t] = r.keys.join("|"); }
    if (errors.length) bad("Bento", "ошибки JS: " + errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  // 2) каждый дизайн V5: телефон — все разделы, ноутбук — главные
  for (const size of ["phone", "laptop"]) {
    const { ctx, pg, errors } = await login(br, "owner", { size });
    for (const d of DES) {
      const dr = rep.designs[d] = rep.designs[d] || { tabs: {} };
      await pg.evaluate(k => setV5(k), d);
      await pg.waitForFunction(k => document.documentElement.dataset.v5 === k, d, { timeout: 15000 }).catch(() => bad(d, "дизайн не включился (" + size + ")"));
      const css = await pg.evaluate(k => !!document.getElementById("v5s-" + k), d);
      if (!css) bad(d, "файл стилей не загрузился");
      for (const t of size === "phone" ? TABS : WIDE) {
        const e0 = errors.length;
        let ref = null;
        if (size === "phone") { await pg.evaluate(() => setV5("")); const b = await visit(pg, t); ref = b && b.keys.join("|"); await pg.evaluate(k => setV5(k), d); await pg.waitForFunction(k => document.documentElement.dataset.v5 === k, d, { timeout: 8000 }).catch(() => {}); }
        const r = await visit(pg, t);
        if (!r) continue;
        if (r.v5 !== d) bad(d, t + ": дизайн сбросился");
        if (size === "phone" && ref != null) { const have = new Set(r.keys), lost = [...new Set(ref.split("|").filter(Boolean))].filter(x => !have.has(x)); if (lost.length) bad(d, t + ": пропали кнопки Bento: " + lost.slice(0, 5).join(", ")); }
        if (t === "home" || t === "orders") { const own = await pg.evaluate(t => t === "home" ? !!document.querySelector("#v .v5-today") : !!document.querySelector("#v :is(.v5-stem,.v5-tags,.v5-orbit,.v5-vials,.v5-ledger)"), t); if (!own) bad(d, t + " (" + size + "): нет своего блока дизайна"); }
        const li = await layoutIssues(pg);
        if (li.some(x => /горизонтальная прокрутка/.test(x))) bad(d, t + " (" + size + "): " + li.join("; "));
        if (errors.length > e0) bad(d, t + " (" + size + "): ошибки JS: " + errors.slice(e0, e0 + 2).join(" | "));
        await pg.screenshot({ path: path.join(OUT, `${d}-${size}-${t}.png`), fullPage: false });
        dr.tabs[t + "-" + size] = li; rep.ok++;
      }
      // окно (лист снизу) в дизайне
      if (size === "phone") { await visit(pg, "orders"); await pg.evaluate(() => { const b = document.querySelector("#v [data-a=new], nav [data-a=new]"); if (b) b.click(); }); await pg.waitForTimeout(700); await pg.screenshot({ path: path.join(OUT, `${d}-phone-sheet.png`) }); await pg.evaluate(() => modal("")); }
    }
    // назад в Bento
    await pg.evaluate(() => setV5(""));
    await pg.waitForTimeout(300);
    if (await pg.evaluate(() => document.documentElement.dataset.v5 || "")) bad("Bento", "не вернулся из V5");
    await ctx.close();
  }
  // 3) оператор: выбора V5 нет, даже если в памяти телефона записан дизайн — работает Bento
  {
    const { ctx, pg } = await login(br, "operator", { size: "phone" });
    const r = await pg.evaluate(async () => { const th = thGet(); th.v5 = "noct"; STO.set("th", JSON.stringify(th)); applyTheme(); tab = "set"; draw(); await new Promise(r => setTimeout(r, 600)); return { v5: document.documentElement.dataset.v5 || "", pick: !!document.querySelector(".v5pk"), file: !!document.getElementById("v5s-noct") }; });
    if (r.v5 || r.pick || r.file) bad("оператор", "видит V5: " + JSON.stringify(r)); else rep.ok++;
    await ctx.close();
  }
  // сводные листы: телефон, по дизайну; печатаются в журнал запуска как base64 (V5SHEET), чтобы их можно было посмотреть без вложений
  if (process.env.V5_SHEETS !== "0") {
    const pg = await (await br.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    for (const d of DES) for (const part of [0, 1]) {
      const list = TABS.filter(t => fs.existsSync(path.join(OUT, `${d}-phone-${t}.png`))).concat(["sheet"]).slice(part * 13, part * 13 + 13);
      if (!list.length) continue;
      const imgs = list.map(t => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(OUT, `${d}-phone-${t}.png`)).toString("base64")}"><figcaption>${t}</figcaption></figure>`).join("");
      await pg.setContent(`<style>body{margin:0;background:#222;display:flex;flex-wrap:wrap;gap:6px;padding:6px;width:1188px;font:12px sans-serif;color:#fff}figure{margin:0}img{width:180px;height:390px;object-fit:cover;object-position:top;display:block}</style>${imgs}`);
      await pg.waitForTimeout(300);
      const b64 = (await pg.screenshot({ type: "jpeg", quality: 58, fullPage: true })).toString("base64");
      for (let i = 0; i < b64.length; i += 6000) console.log(`V5SHEET ${d}-${part} ${i / 6000} ${b64.slice(i, i + 6000)}`);
    }
    for (const t of WIDE) { const f = path.join(OUT, `atel-laptop-${t}.png`); if (!fs.existsSync(f)) continue; }
    const wide = DES.map(d => `<figure><img style="width:580px;height:362px" src="data:image/png;base64,${fs.readFileSync(path.join(OUT, `${d}-laptop-home.png`)).toString("base64")}"><figcaption>${d}</figcaption></figure>`).join("");
    await pg.setContent(`<style>body{margin:0;background:#222;display:flex;flex-wrap:wrap;gap:6px;padding:6px;width:1188px;font:12px sans-serif;color:#fff}figure{margin:0}img{object-fit:cover;object-position:top;display:block}</style>${wide}`);
    const w64 = (await pg.screenshot({ type: "jpeg", quality: 58, fullPage: true })).toString("base64");
    for (let i = 0; i < w64.length; i += 6000) console.log(`V5SHEET laptop-0 ${i / 6000} ${w64.slice(i, i + 6000)}`);
  }
  await br.close();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(rep, null, 1));
  console.log("V5 OK", rep.ok, "FAIL", rep.fail.length);
  process.exit(rep.fail.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
