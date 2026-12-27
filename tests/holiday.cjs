// Режим праздника: заказы по часам, предупреждение о перегрузке, список цветов, давние предзаказы сверх последних 300.
// Запуск на эмуляторах после seed.cjs: node tests/holiday.cjs
const fs = require("fs"), path = require("path"), { chromium, login, layoutIssues } = require("./audit-lib.cjs"), { put, flush } = require("./seed.cjs");
const OUT = path.join(__dirname, "out", "holiday"); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, m, d) => { console.log((c ? "OK   " : "FAIL ") + m + (c || d === undefined ? "" : " — " + JSON.stringify(d))); if (!c) bad++; };
const day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const go = async (pg, f, a) => { await pg.evaluate(f, a); await pg.waitForTimeout(700); };
const shot = (pg, n) => pg.screenshot({ path: path.join(OUT, n + ".png"), fullPage: true });
const SOON = day(1), FAR = day(40), names = ["Аружан", "Дана", "Мадина", "Сергей", "Ерлан", "Алия"];
const settings = async x => { const v = y => y === null ? { nullValue: null } : typeof y === "boolean" ? { booleanValue: y } : typeof y === "number" ? { integerValue: String(y) } : typeof y === "string" ? { stringValue: y } : Array.isArray(y) ? { arrayValue: { values: y.map(v) } } : { mapValue: { fields: Object.fromEntries(Object.entries(y).map(([k, z]) => [k, v(z)])) } };
  const r = await fetch("http://127.0.0.1:8080/v1/projects/mirflowersbase/databases/(default)/documents/settings/main?" + Object.keys(x).map(k => "updateMask.fieldPaths=" + k).join("&"), { method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer owner" }, body: JSON.stringify({ fields: v(x).mapValue.fields }) }); if (!r.ok) throw new Error("settings " + r.status); };
const hol = (n, d, x = {}) => ({ n, f: d.slice(5), t: d.slice(5), l: 0, o: 30, on: true, note: "", ...x });

async function data() {
  // завтрашний праздник: 12:00 перегружен, 13:00 почти; все заказы созданы давно и оплачены, поэтому в последние 300 не попадают
  const R = "http://127.0.0.1:8080/v1/", DOC = "projects/mirflowersbase/databases/(default)/documents", H = { "content-type": "application/json", Authorization: "Bearer owner" };
  const q = await (await fetch(R + DOC + ":runQuery", { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "orders" }], where: { fieldFilter: { field: { fieldPath: "date" }, op: "EQUAL", value: { stringValue: SOON } } } } }) })).json();
  for (const x of q) if (x.document) await fetch(R + x.document.name + "?updateMask.fieldPaths=date", { method: "PATCH", headers: H, body: JSON.stringify({ fields: { date: { stringValue: day(9) } } }) }); // заказы стенда не мешают счёту
  const plan = [[9, 3], [10, 5], [11, 6], [12, 11], [13, 8], [14, 4], [16, 2], [18, 5]], old = Date.now() - 200 * 864e5; let n = 0;
  for (const [h, c] of plan) for (let k = 0; k < c; k++) { n++; put("orders/hd" + n, { client: names[n % 6], phone: "+7 701 000 00 " + String(n).padStart(2, "0"), bn: "Розы", comp: "Роза красная ×25, Эвкалипт ×1", qty: 1, p: 20000, paid: true, st: 0, date: SOON, time: String(h).padStart(2, "0") + ":" + (k % 2 ? "30" : "00"), dv: k % 3 === 0, addr: "мкр 5", by: "x", loc: "main", ts: old + n, no: 5000 + n, trkAsked: "seed" }); }
  const o = (id, x) => put("orders/" + id, { client: "Клиент", phone: "+7 701 111 11 11", p: 1000, paid: true, st: 0, date: FAR, time: "12:00", dv: false, by: "x", loc: "main", ts: Date.now(), trkAsked: "seed", ...x });
  o("hf1", { bn: "Роза красная, Эвкалипт ×2 + Пионы", comp: "Роза красная, Эвкалипт: Роза красная ×11, Эвкалипт ×½; Пионы: Пион розовый ×7", qty: 3, bqs: [{ n: "Роза красная, Эвкалипт", q: 2 }, { n: "Пионы", q: 1 }] });
  o("hf2", { bn: "Микс ×3", comp: "Роза красная ×5", qty: 3 });
  o("hf3", { bn: "Особый", comp: "51 роза без зелени" });
  o("hf4", { bn: "Неизвестный букет" });
  o("hf5", { bn: "Роза", comp: "Роза красная ×100", st: 5 });
  o("hf6", { bn: "Роза", comp: "Роза красная ×100", st: 2 });
  o("hf7", { bn: "Роза", comp: "Роза красная ×9", tu: true, time: "" });
  await flush(); await settings({ fx: { holidays: true }, holidays: [hol("14 февраля", SOON, { h: 10 }), hol("8 марта", FAR)] });
}

async function screen(br) {
  const { ctx, pg, errors } = await login(br, "owner"); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => ON >= 300 && !HO0.slice(0, 300).some(o => o.id.startsWith("hd"))), "давних предзаказов нет среди последних 300");
  const n = await pg.evaluate(d => O.filter(o => o.date === d && o.id.startsWith("hd")).length, SOON); ok(n === 44, "завтра праздник: все 44 давних предзаказа всё равно видны сайту", n);
  ok(await pg.evaluate(() => TALL.some(t => t[0] === "hol")), "раздел «Праздник» появился сам");
  await go(pg, () => { tab = "hol"; draw(); }); await pg.waitForFunction(() => !HOLW.size && !HPN, null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(500); const t = await pg.evaluate(() => $("v").innerText);
  ok(/14 февраля/.test(t) && /44/.test(t) && /На 12:00 уже много/.test(t), "экран: праздник, число заказов и предупреждение", t.slice(0, 300));
  ok(!/Загружаем/.test(t), "экран: надпись о загрузке не остаётся");
  const row = h => pg.evaluate(h => { const e = document.querySelector(`#v .hhb[data-id="${h}"]`); return [e.querySelector(".hhn").textContent, e.querySelector(".hhs").textContent]; }, h);
  ok((await row(12)).join() === "11,много" && (await row(13)).join() === "8,почти занято" && (await row(14)).join() === "4,", "часы: 12 много, 13 почти, 14 свободно", [await row(12), await row(13), await row(14)]);
  const rose = await pg.evaluate(() => [...document.querySelectorAll("#v .hfr")].map(e => e.innerText.replace(/\s+/g, " ")));
  ok(rose.some(x => /Роза красная/.test(x) && /1\s?100 шт/.test(x) && /на складе/.test(x)), "цветы: 44 × 25 = 1100 роз и сравнение со складом", rose);
  await shot(pg, "telefon"); const li = await layoutIssues(pg); ok(!li.length, "телефон: ничего не вылезает", li);
  ok(await pg.evaluate(() => [...document.querySelectorAll("#v .hhb,#v .hoo,#v .chip")].every(e => e.getBoundingClientRect().height >= 43.5)), "кнопки не ниже 44px");
  await pg.locator('#v .hhb[data-id="12"]').click(); await pg.waitForTimeout(500); ok(await pg.locator("#v .hoo[data-id^=hd]").count() === 11, "нажали на час: видны его 11 заказов"); await shot(pg, "telefon-chas");
  // выдали один заказ: счёт меняется без перезагрузки, заказ не пропадает из общего числа
  await pg.evaluate(async () => { const o = O.find(x => x.id.startsWith("hd") && x.time === "14:00"); await sdb().collection("orders").doc(o.id).update({ st: 5 }); }); await pg.waitForTimeout(1500);
  ok((await row(14))[0] === "3", "отменённый заказ ушёл из счёта сразу", await row(14));
  // дальний праздник: состав разных видов
  await pg.locator(`#v [data-a="hol_d"][data-id="${FAR}"]`).click(); await pg.waitForTimeout(1500);
  const need = await pg.evaluate(() => { const o = {}; document.querySelectorAll("#v .hfr").forEach(e => o[e.querySelector("span").firstChild.textContent] = e.querySelector(".hfq b").textContent); return o; });
  ok(/^46 /.test(need["Роза красная"]) && /^1 /.test(need["Эвкалипт"]) && /^7 /.test(need["Пион розовый"]), "состав: несколько букетов, количество, половина пачки; отменённые и собранные не считаются", need);
  const f = await pg.evaluate(() => $("v").innerText); ok(/Посчитайте сами[\s\S]*51 роза/.test(f) && /Без состава[\s\S]*Неизвестный букет/.test(f) && /Без времени/.test(f) && /завянут/.test(f) && !/докупить/.test(f), "состав без количества, без состава и без времени показаны отдельно; со складом рано сравнивать");
  // новый заказ
  await go(pg, d => { form(); const E = $("of").elements; E.date.value = d; E.time.value = "12:15"; E.time.dispatchEvent(new Event("input", { bubbles: true })); }, SOON);
  await pg.evaluate(() => { document.querySelector('.ofsteps [data-ofs="2"]')?.click(); }); await pg.waitForTimeout(400);
  const h = await pg.evaluate(() => $("holh").innerText); ok(/На 12:00 уже много/.test(h) && /11 из 10/.test(h) && /11:00 · 6 из 10/.test(h) && !/13:00/.test(h), "новый заказ на 12:15: предупреждение и часы, где свободнее", h);
  await pg.screenshot({ path: path.join(OUT, "zakaz.png") });
  await pg.locator('#holh [data-v="11:00"]').click(); await pg.waitForTimeout(300); ok(await pg.evaluate(() => $("of").elements.time.value === "11:00" && !/много/.test($("holh").innerText)), "нажали 11:00: время поставлено, предупреждение ушло");
  await pg.evaluate(() => { $("of").elements.date.value = addD(today(), 20); $("of").dispatchEvent(new Event("input", { bubbles: true })); }); ok(await pg.evaluate(() => !$("holh").innerText.trim()), "обычный день: подсказки нет");
  await go(pg, () => { modal(""); tab = "orders"; fs = ""; fdt = "n"; draw(); }); ok(await pg.evaluate(() => O.filter(o => o.id.startsWith("hd")).length === 43), "«Заказы» видят давние предзаказы");
  ok(!errors.length, "без ошибок в консоли", errors.slice(0, 3)); await ctx.close();
}
async function look(br, nm, role, o) {
  const { ctx, pg, errors } = await login(br, role, o); await pg.waitForTimeout(1200); if (o.pal) { await pg.evaluate(() => setV5("pal")); await pg.waitForTimeout(1500); } await go(pg, d => { tab = "hol"; HLD = d; draw(); }, SOON); await pg.waitForTimeout(900); await shot(pg, nm);
  const li = await layoutIssues(pg); ok(!li.length && !errors.length && await pg.locator("#v .hhb").count() > 5, nm + ": открывается без ошибок", [li, errors.slice(0, 2)]);
  if (o.lang === "kk") { const ru = await pg.evaluate(() => $("v").innerText.split("\n").filter(x => /[ыэъё]|много|уже|день|склад|заказ|час/i.test(x) && !/[әғқңөұүһі]/i.test(x))); console.log("     похоже на русский:", ru.slice(0, 12).join(" | ")); }
  await ctx.close();
}
async function off(br) { // включить одной галочкой: готовые праздники уже в списке
  await settings({ fx: { holidays: false }, holidays: null });
  const { ctx, pg } = await login(br, "owner"); await pg.waitForTimeout(800); ok(await pg.evaluate(() => !TALL.some(t => t[0] === "hol") && !Object.keys(HOLS).length), "выключено: раздела и лишних чтений нет");
  await go(pg, () => { tab = "set"; SETS = "cl"; draw(); }); const v = await pg.evaluate(() => [...document.querySelectorAll("#holf [name=n]")].map(e => e.value)); ok(v.includes("14 февраля") && v.includes("8 марта"), "в настройках уже стоят готовые праздники", v);
  await pg.evaluate(() => { const f = $("holf"); f.elements.hon.checked = true; f.requestSubmit(); }); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => FX("holidays") && SH.holidays.length === 5 && SH.holidays.every(h => h.h === 10)), "одна галочка включает режим и сохраняет даты"); await ctx.close();
}
(async () => {
  await data(); const br = await chromium.launch(), run = f => f.catch(e => ok(false, "сценарий оборвался: " + e.message.slice(0, 300)));
  await run(screen(br)); await Promise.all([look(br, "noutbuk", "owner", { size: "laptop" }), look(br, "telefon-kk", "florist", { lang: "kk" }), look(br, "telefon-temnaya", "operator", { theme: "dark" }), look(br, "palitra", "owner", { pal: 1 })].map(run)); await run(off(br));
  console.log("ошибок:", bad); await br.close(); process.exit(bad ? 1 : 0);
})();
