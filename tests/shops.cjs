// Несколько магазинов в одной базе: магазин в папке (shops/allium) и Mirflowers (корень) не видят данные друг друга,
// сотрудник попадает в свой магазин, создатель Posy заходит в любой. Запуск: эмуляторы + node tests/seed.cjs, затем node tests/shops.cjs
require("./bento-first.cjs");
const fs = require("fs"), path = require("path"), { chromium, login, OUT, BASE } = require("./audit-lib.cjs");
const PRJ = "mirflowersbase", FS = `http://127.0.0.1:8080/v1/projects/${PRJ}/databases/(default)/documents`, AUTH = "http://127.0.0.1:9099";
const H = { "content-type": "application/json", Authorization: "Bearer owner" };
const N = [], ok = (c, m, extra) => { N.push({ ok: !!c, m, extra }); console.log(new Date().toISOString().slice(11, 19) + " " + (c ? "OK   " : "FAIL ") + m + (extra && !c ? " — " + extra : "")); };
const val = v => v === null ? { nullValue: null } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === "string" ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
const put = async (p, d) => { const r = await fetch(`${FS}/${p}`, { method: "PATCH", headers: H, body: JSON.stringify({ fields: val(d).mapValue.fields }) }); if (!r.ok) throw new Error("put " + p + " " + r.status); };
const get = async p => { const r = await fetch(`${FS}/${p}`, { headers: H }); return r.ok ? r.json() : null; };
async function user(email) {
  const b = JSON.stringify({ email, password: "secret12", returnSecureToken: true });
  const r = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`, { method: "POST", headers: { "content-type": "application/json" }, body: b })).json();
  if (r.localId) return r.localId;
  return (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x`, { method: "POST", headers: { "content-type": "application/json" }, body: b })).json()).localId;
}
const today = () => new Date().toLocaleDateString("sv-SE");

(async () => {
  // тестовый магазин Allium Flowers в папке shops/allium
  const own = await user("owner@allium.test"), fl = await user("fl@allium.test");
  await put("shops/allium", { name: "Allium Flowers", city: "Актау", test: true, owner: "owner@allium.test", createdAt: Date.now() });
  await put(`shops/allium/staff/${own}`, { name: "Владелец Allium", email: "owner@allium.test", role: "owner", active: true });
  await put(`shops/allium/staff/${fl}`, { name: "Флорист Allium", email: "fl@allium.test", role: "florist", active: true, loc: "a1" });
  await put(`members/${own}`, { shop: "allium", ts: Date.now(), by: "seed" });
  await put(`members/${fl}`, { shop: "allium", ts: Date.now(), by: "seed" });
  const fl2 = await user("new@allium.test");
  await put(`shops/allium/staff/${fl2}`, { name: "Аружан Новая", email: "new@allium.test", role: "operator", active: true, loc: "a1", createdAt: Date.now() });
  await put(`members/${fl2}`, { shop: "allium", ts: Date.now(), by: "seed" });
  await put("shops/allium/settings/main", { name: "Allium Flowers", addr: "Актау, тестовый адрес", dayStart: "09:00", dayEnd: "22:00", fx: {} });
  await put("shops/allium/locations/a1", { name: "Тестовая точка", addr: "Актау, тестовый адрес", active: true });
  await put("shops/allium/orders/ao1", { bn: "Букет Allium", client: "Клиент Allium", phone: "+7 701 000 00 01", st: 0, date: today(), time: "18:00", p: 15000, loc: "a1", ts: Date.now(), by: own });

  const br = await chromium.launch(), errs = [];
  const run = async role => { const s = await login(br, role); s.pg.on("pageerror", e => errs.push(role + ": " + e.message)); return s; };
  const code = (pg, fn, arg) => pg.evaluate(fn, arg).catch(e => "ERR " + e.message);

  // 1. флорист Allium попадает в свой магазин и видит только его данные
  const f = await run("fl@allium.test");
  const fi = await f.pg.evaluate(() => ({ sid: SID, role: S.role, own: !!S.own, name: SH.name, orders: O.map(o => o.id), path: stPath("orders/") }));
  ok(fi.sid === "allium" && fi.role === "florist" && !fi.own, "1.1 флорист Allium вошёл в свой магазин (папка allium), не владелец", JSON.stringify(fi));
  ok(fi.name === "Allium Flowers", "1.2 название магазина из его настроек", fi.name);
  ok(fi.orders.length === 1 && fi.orders[0] === "ao1", "1.3 видит только заказы Allium", fi.orders.slice(0, 5).join(","));
  ok(fi.path === "shops/allium/orders/", "1.4 фото заказов идут в папку магазина", fi.path);
  const fd = await code(f.pg, async () => { const t = p => p.then(() => "ok", e => e.code); return [await t(db.collection("orders").limit(1).get()), await t(db.collection("settings").doc("main").get()), await t(db.collection("members").doc("zz").set({ shop: "allium", ts: 1, by: U.uid })), await t(db.collection("shops").doc("allium").update({ name: "x" }))]; });
  ok(Array.isArray(fd) && fd.every(x => x === "permission-denied"), "1.5 правила: флорист Allium не читает заказы и настройки Mirflowers, не пишет справочник и карточку магазина", JSON.stringify(fd));

  // 2. владелец Allium: владелец своего магазина, но не Mirflowers
  const o = await run("owner@allium.test");
  const oi = await o.pg.evaluate(() => ({ sid: SID, own: !!S.own, role: S.role }));
  ok(oi.sid === "allium" && oi.own && oi.role === "admin", "2.1 владелец Allium вошёл как владелец своего магазина", JSON.stringify(oi));
  const od = await code(o.pg, async uid => { const t = p => p.then(() => "ok", e => e.code); return {
    staff: await t(sdb().collection("staff").doc("tNew").set({ name: "Новый", role: "operator", active: true })),
    mem: await t(db.collection("members").doc("tNew").set({ shop: "allium", ts: Date.now(), by: U.uid })),
    memOther: await t(db.collection("members").doc("tNew2").set({ shop: "other", ts: Date.now(), by: U.uid })),
    memOver: await t(db.collection("members").doc("tNew").set({ shop: "allium", ts: Date.now() + 1, by: U.uid })),
    set: await t(sdb().collection("settings").doc("main").set({ name: "Allium Flowers" }, { merge: true })),
    root: await t(db.collection("orders").limit(1).get()), rootStaff: await t(db.collection("staff").limit(1).get()) }; });
  ok(od.staff === "ok" && od.mem === "ok" && od.set === "ok", "2.2 владелец Allium добавляет сотрудника (профиль + справочник) и меняет настройки", JSON.stringify(od));
  ok(od.memOther === "permission-denied" && od.memOver === "permission-denied", "2.3 справочник: нельзя записать сотрудника в чужой магазин и перезаписать запись", JSON.stringify(od));
  ok(od.root === "permission-denied" && od.rootStaff === "permission-denied", "2.4 владелец Allium не видит заказы и сотрудников Mirflowers", JSON.stringify(od));

  // 3. сотрудник Mirflowers работает как раньше и не видит Allium
  const m = await run("operator");
  const mi = await m.pg.evaluate(() => ({ sid: SID, n: O.length, a: O.some(x => x.id === "ao1") }));
  ok(mi.sid === "" && mi.n > 0 && !mi.a, "3.1 оператор Mirflowers в Mirflowers (корень базы), заказов Allium нет", JSON.stringify(mi));
  const md = await code(m.pg, async () => { const t = p => p.then(() => "ok", e => e.code); return [await t(db.collection("shops").doc("allium").collection("orders").limit(1).get()), await t(db.collection("shops").doc("allium").get()), await t(db.collection("shops").get())]; });
  ok(Array.isArray(md) && md.every(x => x === "permission-denied"), "3.2 правила: оператор Mirflowers не читает папку Allium и список магазинов", JSON.stringify(md));

  // 4. создатель Posy: Mirflowers по умолчанию, заходит в Allium и обратно
  const c = await run("mainadmin");
  await c.pg.waitForSelector(".crrow.on", { timeout: 15000 }).catch(() => {}); // список магазинов приходит с сервера отдельно от входа
  const c00 = await c.pg.evaluate(() => ({ tab, cont: (document.querySelector(".crrow.on") || {}).textContent || "", nav: getComputedStyle(document.querySelector("nav")).display, tb: document.getElementById("tb") ? getComputedStyle(document.getElementById("tb")).display : "none", back: !!document.querySelector('#v [data-a="back"]') }));
  { const b = (await c.pg.screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`SHOPSHEET shops ${i / 6000} ${b.slice(i, i + 6000)}`); }
  ok(c00.tab === "shops" && /Продолжить/.test(c00.cont) && /Вы остановились/.test(c00.cont) && c00.nav === "none" && c00.tb === "none" && !c00.back, "4.0 после входа — экран «Магазины» без меню и шапки магазина, у текущего «Продолжить»", JSON.stringify(c00));
  await c.pg.locator(".crrow.on").click(); await c.pg.waitForTimeout(800);
  ok(await c.pg.evaluate(() => tab !== "shops"), "4.0a «Продолжить» возвращает в магазин");
  const c0 = await c.pg.evaluate(() => ({ sid: SID, own: !!S.own }));
  ok(c0.sid === "" && c0.own, "4.1 создатель по умолчанию в Mirflowers, как раньше", JSON.stringify(c0));
  const mn = async p => p.evaluate(() => !!(draw.T || []).some(t => t[0] === "shops")), bars = [await mn(c.pg) ? 1 : 0, await mn(m.pg) ? 1 : 0, await mn(f.pg) ? 1 : 0, await c.pg.locator(".crbar").count()];
  ok(bars[0] === 1 && bars[1] === 0 && bars[2] === 0 && bars[3] === 0, "4.1a «Магазины на Posy» в меню только у создателя, тёмной строки нет", JSON.stringify(bars));
  // владелец магазина Mirflowers — не создатель Posy: чужих магазинов не видит
  const ow = await run("owner");
  const owb = await ow.pg.evaluate(() => (draw.T || []).some(t => t[0] === "shops") ? 1 : 0), owr = await code(ow.pg, async () => { const t = p => p.then(() => "ok", e => e.code); return [await t(db.collection("shops").limit(1).get()), await t(db.collection("shops").doc("allium").collection("orders").limit(1).get())]; });
  ok(owb === 0 && Array.isArray(owr) && owr.every(x => x === "permission-denied") && await ow.pg.evaluate(() => SID === "" && !CRT), "4.1c владелец Mirflowers не видит список магазинов и папку Allium", JSON.stringify({ owb, owr }));
  // создатель Posy не виден сотрудникам магазина: ни в команде, ни в «онлайн»
  await ow.pg.evaluate(() => { tab = "team"; draw(); }); await ow.pg.waitForTimeout(1200);
  const hid = await ow.pg.evaluate(() => ({ inSF: Object.values(SF).some(x => (x.email || "").toLowerCase() === "nash0082008@icloud.com"), shown: sfIds().some(id => (SF[id].email || "").toLowerCase() === "nash0082008@icloud.com"), txt: /Главный админ/.test(document.querySelector("#v").innerText) }));
  ok(hid.inSF && !hid.shown && !hid.txt, "4.1g создателя Posy нет в команде магазина (запись есть, но не показывается)", JSON.stringify(hid));
  await ow.ctx.close();
  // окно «Точка» сверху: подпись без «итоги», внизу кнопка «Все магазины» (только у создателя)
  const pb = c.pg.locator(".tbpt").first();
  if (await pb.count()) {
    const pt = (await pb.innerText()).trim();
    await pb.click(); await c.pg.waitForTimeout(600);
    const am = c.pg.locator('button.btn[data-a="cr_list"]').first(), has = await am.count();
    if (has) { await am.click(); await c.pg.waitForTimeout(1500); }
    const tb2 = await c.pg.evaluate(() => tab);
    ok(!/итог/i.test(pt) && has === 1 && tb2 === "shops", "4.1ab окно «Точка»: «Все точки» без «итоги», кнопка «Все магазины» открывает список", JSON.stringify({ pt, has, tb2 }));
    await c.pg.evaluate(() => { tab = "home"; draw(); }); await c.pg.waitForTimeout(500);
  } else ok(false, "4.1ab кнопка точки сверху не найдена");
  await c.pg.evaluate(() => { const b = document.createElement("button"); b.dataset.a = "cr_list"; document.body.append(b); b.click(); b.remove(); }); await c.pg.waitForTimeout(2500);
  const lt = await c.pg.locator("#v").innerText(), tb = await c.pg.evaluate(() => ({ tab, crt: CRT, shops: !!(CRS && CRS.list), err: CRS && CRS.err }));
  if (!/Магазины/.test(lt)) console.log("отладка 4.1b:", JSON.stringify(tb), "ошибки:", errs.slice(0, 3).join(" | "));
  ok(/Магазины/.test(lt) && /Allium Flowers/.test(lt) && /Mirflowers/.test(lt), "4.1b экран «Магазины»: Mirflowers и Allium Flowers", lt.slice(0, 200));
  if (!(await c.pg.locator('[data-a="cr_new"]').count())) await c.pg.evaluate(() => { tab = "shops"; draw(); }), await c.pg.waitForTimeout(2500);
  await c.pg.locator('[data-a="cr_new"]').click({ timeout: 10000 }).catch(() => {}); await c.pg.waitForTimeout(600);
  const step = () => c.pg.evaluate(() => document.getElementById("crf").dataset.ofst), next = () => c.pg.locator("#crf .ofnx").click(), er = () => c.pg.locator("#crf .crerr").allInnerTexts();
  // новый магазин по шагам: Магазин → Адрес → Связь → Владелец; ошибка показана под полем, шаг не меняется
  await next(); const e0 = [await step(), (await er()).join()];
  await c.pg.fill("#crf [name=n]", "Тест Цветы"); await c.pg.locator('#crf [data-c="Актау"]').click(); await c.pg.locator("#crf [name=test]").check();
  const mk0 = await c.pg.locator("#crf .ofmk").isVisible(); await next();
  await next(); const e1 = [await step(), (await er()).join()];
  await c.pg.fill("#crf [name=a]", "Актау, 1 мкр"); await c.pg.fill("#crf [name=p]", "Точка 1"); const mk1 = await c.pg.locator("#crf .ofmk").isVisible(); await next();
  ok(e0[0] === "0" && /название/.test(e0[1]) && e1[0] === "1" && /адрес/.test(e1[1]) && !mk0 && mk1, "4.1b1 без названия и адреса дальше не пускает, подсказка под полем; «Создать магазин» появляется, когда они есть", JSON.stringify({ e0, e1, mk0, mk1 }));
  await c.pg.fill("#crf [name=ph]", "123"); await next(); const e2 = [await step(), (await er()).join()]; await c.pg.fill("#crf [name=ph]", "+7 701 222 33 44");
  // окно закрыли и открыли: введённое на месте
  await c.pg.evaluate(() => { modal(""); }); await c.pg.waitForTimeout(500); await c.pg.locator('[data-a="cr_new"]').click(); await c.pg.waitForTimeout(500);
  const dr = await c.pg.evaluate(() => { const e = document.getElementById("crf").elements; return [e.n.value, e.a.value, e.ph.value, e.test.checked]; });
  ok(e2[0] === "2" && /Номер не распознан/.test(e2[1]) && dr.join("|") === "Тест Цветы|Актау, 1 мкр|+7 701 222 33 44|true", "4.1b2 неверный номер виден сразу; после закрытия окна введённое не пропало", JSON.stringify({ e2, dr }));
  await next(); await next(); await next();
  await c.pg.fill("#crf [name=o]", "own2@test.kz"); await c.pg.locator("#crf [name=s]").check();
  const rc = await c.pg.locator("#crf .ofrc").innerText();
  await c.pg.locator("#crf .ofmk").click();
  // рождение магазина: цветок раскрывается, видно название, потом экран уходит сам и открывает итог
  const bl = await c.pg.waitForSelector(".crborn.ok .crbornt b", { timeout: 20000 }).then(e => e.innerText(), () => ""), blo = await c.pg.waitForSelector(".crborn", { state: "detached", timeout: 8000 }).then(() => true, () => false);
  ok(/Тест Цветы/.test(bl) && blo, "4.1b5 при создании раскрывается цветок с названием магазина и экран уходит сам", JSON.stringify({ bl, blo }));
  await c.pg.waitForSelector(".crdone", { timeout: 20000 }).catch(() => {}); await c.pg.waitForTimeout(500);
  const dn = await c.pg.locator(".crdone").innerText().catch(() => "");
  ok(/Тест Цветы/.test(rc) && /1 мкр/.test(rc) && /Магазин создан/.test(dn) && /own2@test\.kz/.test(dn), "4.1b3 перед созданием видно, что получится; после — итог с почтой владельца", JSON.stringify({ rc, dn }));
  await c.pg.locator('#m .acts [data-a="x"]').click().catch(() => {}); await c.pg.waitForTimeout(500);
  const sh = await get("shops/test-tsvety"), st = await get("shops/test-tsvety/settings/main"), lc = st && st.fields.mainLoc && st.fields.mainLoc.stringValue === "Точка 1", iv = await get("shops/test-tsvety/inventory/p1");
  ok(sh && sh.fields.test && sh.fields.test.booleanValue === true, "4.1c0 тестовый магазин помечен «учебный»", JSON.stringify(sh && sh.fields.test));
  ok(sh && st && lc && iv, "4.1c «Создать тестовый магазин»: карточка, настройки, точка и товары записаны в папку test-tsvety", [!!sh, !!st, !!lc, !!iv].join(","));
  const mem = ((await (await fetch(`${FS}/members?pageSize=300`, { headers: H })).json()).documents || []).find(d => d.fields.shop && d.fields.shop.stringValue === "test-tsvety"), ownU = mem && mem.name.split("/").pop();
  const os = ownU && await get(`shops/test-tsvety/staff/${ownU}`), om = ownU && await get(`members/${ownU}`);
  ok(os && os.fields.role.stringValue === "owner" && om && om.fields.shop.stringValue === "test-tsvety", "4.1d владелец по почте добавлен в магазин и справочник", JSON.stringify([!!os, !!om]));
  // настоящий магазин Allium Flower: телефон, WhatsApp, часы, витрина (выключена)
  await c.pg.evaluate(() => { CRS = null; tab = "shops"; draw(); }); await c.pg.waitForTimeout(2500);
  await c.pg.locator('[data-a="cr_new"]').click({ timeout: 10000 }).catch(() => {}); await c.pg.waitForTimeout(600);
  await c.pg.fill("#crf [name=n]", "Allium Flower"); await c.pg.locator('#crf [data-c="Актау"]').click(); await next();
  await c.pg.fill("#crf [name=a]", "41-й микрорайон, 21"); await c.pg.fill("#crf [name=h1]", "10:00"); await c.pg.fill("#crf [name=h2]", "01:00");
  const gl = await c.pg.evaluate(() => { const a = document.getElementById("crgis"); return [a.hidden, decodeURIComponent(a.href)]; });
  ok(!gl[0] && gl[1] === "https://2gis.kz/aktau/search/Актау, 41-й микрорайон, 21", "4.1b4 адрес можно проверить в 2ГИС: ссылка с городом", JSON.stringify(gl));
  await next(); await c.pg.fill("#crf [name=ph]", "+7 777 186 9743"); await c.pg.fill("#crf [name=ig]", "https://instagram.com/allium.flower_aqtau");
  await c.pg.locator("#crf .ofmk").click(); await c.pg.waitForSelector(".crdone", { timeout: 20000 }).catch(() => {}); await c.pg.waitForTimeout(500);
  await c.pg.locator('#m .acts [data-a="x"]').click().catch(() => {}); await c.pg.waitForTimeout(1500);
  // владельца добавили позже через «⋯»; занятая почта — понятная ошибка, магазин не меняется
  await c.pg.locator('[data-a="cr_more"][data-id="allium-flower"]').click().catch(() => {}); await c.pg.waitForTimeout(600);
  await c.pg.fill("#crof [name=o]", "own2@test.kz"); await c.pg.locator("#crof .btn").click(); await c.pg.waitForTimeout(2500);
  const bz = await c.pg.locator("#crof .crerr").innerText().catch(() => ""), bo = await get("shops/allium-flower");
  await c.pg.fill("#crof [name=o]", "own3@test.kz"); await c.pg.locator("#crof .btn").click(); await c.pg.waitForSelector(".crdone", { timeout: 20000 }).catch(() => {});
  const ao = await get("shops/allium-flower"), am2 = ((await (await fetch(`${FS}/shops/allium-flower/staff`, { headers: H })).json()).documents || []).map(d => d.fields.email.stringValue + ":" + d.fields.role.stringValue).join();
  ok(/занята/.test(bz) && !bo.fields.owner.stringValue && ao.fields.owner.stringValue === "own3@test.kz" && am2 === "own3@test.kz:owner", "4.1f1 владельца можно добавить позже через «⋯», занятая почта не принимается", JSON.stringify({ bz, am2 }));
  await c.pg.locator('#m .acts [data-a="x"]').click().catch(() => {}); await c.pg.waitForTimeout(500);
  // один ключ 2ГИС на все магазины: ставит создатель, магазины читают и не могут изменить
  { await c.pg.locator('[data-a="cr_gis"]').click(); await c.pg.fill("#crgkv", "test-key-2gis"); await c.pg.locator("#crgk .btn:not(.g)").click(); await c.pg.waitForTimeout(1500);
    const f2 = await run("fl@allium.test"); await f2.pg.waitForTimeout(1500);
    const g = await f2.pg.evaluate(async () => { const t = p => p.then(() => "ok", e => e.code); return { on: mapOn(), k: gisK(), city: cityN(), wr: await t(db.collection("posyCfg").doc("main").set({ gisKey: "x", ts: 1 })), root: await t(db.collection("orders").limit(1).get()), own: SH.gisKey || "" }; });
    ok(g.on && g.k === "test-key-2gis" && !g.own && g.city === "Актау" && g.wr === "permission-denied" && g.root === "permission-denied", "4.1ж общий ключ 2ГИС работает в другом магазине; изменить его и увидеть чужие заказы нельзя", JSON.stringify(g)); await f2.ctx.close();
    // подсказки адреса в новом магазине: ответ 2ГИС подменён; выбранный адрес даёт место на карте, правка адреса его сбрасывает, ошибка 2ГИС полю не мешает
    let ask = "", code = 200; await c.pg.route("https://catalog.api.2gis.com/**", r => { ask = decodeURIComponent(r.request().url()); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(code === 200 ? { meta: { code }, result: { items: [{ name: "15-й микрорайон, 3", address_name: "Актау, 15-й микрорайон, 3", full_name: "Актау, 15-й микрорайон, 3", point: { lat: 43.66, lon: 51.15 } }] } } : { meta: { code } }) }); });
    await c.pg.evaluate(() => crDraft(null)); await c.pg.locator('[data-a="cr_new"]').click(); await c.pg.fill("#crf [name=n]", "Адресный"); await c.pg.locator('#crf [data-c="Актау"]').click(); await next();
    await c.pg.fill("#crf [name=a]", "15 мкр 3"); await c.pg.waitForSelector("#cradr .adri", { timeout: 5000 }).catch(() => {}); await c.pg.locator("#cradr .adri").first().click().catch(() => {});
    const gs = () => c.pg.evaluate(() => ({ a: document.querySelector("#crf [name=a]").value, note: !crgeo.hidden, list: !cradr.hidden, d: (crDraft() || {}).geo || null })), g1 = await gs();
    await c.pg.locator("#crf .ofmk").click(); await c.pg.waitForSelector(".crdone", { timeout: 20000 }).catch(() => {}); await c.pg.waitForTimeout(500);
    const ids = ((await (await fetch(`${FS}/shops`, { headers: H })).json()).documents || []).filter(d => d.fields.name.stringValue === "Адресный").map(d => d.name.split("/").pop()), lg = JSON.stringify(((await get(`shops/${ids[0]}/settings/main`)) || {}).fields?.locGeo || {});
    ok(g1.a === "15-й микрорайон, 3" && g1.note && !g1.list && /q=Актау, 15 мкр 3&/.test(ask) && lg.includes("43.66") && lg.includes("51.15"), "4.1и адрес из подсказки 2ГИС: город не повторяется, место на карте сохранено", JSON.stringify({ g1, ask, lg }));
    await c.pg.locator('#m .acts [data-a="x"]').click().catch(() => {}); await c.pg.waitForTimeout(800); await c.pg.locator('[data-a="cr_new"]').click(); await c.pg.fill("#crf [name=n]", "Без места"); await next();
    await c.pg.fill("#crf [name=a]", "15 мкр 3"); await c.pg.waitForSelector("#cradr .adri", { timeout: 5000 }).catch(() => {}); await c.pg.locator("#cradr .adri").first().click().catch(() => {});
    code = 403; await c.pg.fill("#crf [name=a]", "16 мкр 7"); await c.pg.waitForTimeout(900); const g2 = await gs();
    ok(g2.a === "16 мкр 7" && !g2.note && !g2.list && !g2.d, "4.1к адрес изменили или 2ГИС не ответил: место не сохраняется, поле работает", JSON.stringify(g2));
    await c.pg.evaluate(async id => { crDraft(null); modal(""); if (id) await db.collection("shops").doc(id).delete(); CRS = null; draw(); }, ids[0]); await c.pg.waitForTimeout(1200);
    await c.pg.locator('[data-a="cr_gis"]').click(); await c.pg.locator("#crgko").click(); await c.pg.waitForTimeout(1200);
    ok(((await get("posyCfg/main")).fields.gisKey || {}).stringValue === "" && await c.pg.evaluate(() => !mapOn()), "4.1з создатель может отключить 2ГИС"); }
  // удаление магазина: два подтверждения, данные остаются, магазин можно вернуть
  { const sid = "test-tsvety", mo = () => c.pg.locator(`[data-a="cr_more"][data-id="${sid}"]`), st = async () => (await get("shops/" + sid)).fields;
    await put(`shops/${sid}/pubShop/main`, { on: true, name: "Тест Цветы" });
    await mo().click(); await c.pg.locator('[data-a="cr_del"]').click(); await c.pg.locator('[data-a="cr_del2"]').click();
    const d0 = await c.pg.locator("#crdf .crrm").isDisabled(); await c.pg.fill("#crdn", "Другой"); const d1 = await c.pg.locator("#crdf .crrm").isDisabled(), b0 = await st();
    await c.pg.fill("#crdn", "тест цветы"); await c.pg.locator("#crdf .crrm").click(); await c.pg.waitForSelector('[data-a="cr_dels"]', { timeout: 15000 }).catch(() => {});
    const b1 = await st(), v1 = (await get(`shops/${sid}/pubShop/main`)).fields, gone = await mo().count(), set = await get(`shops/${sid}/settings/main`);
    ok(d0 && d1 && !b0.deletedAt && b1.deletedAt && b1.blocked.booleanValue === true && v1.on.booleanValue === false && gone === 0 && !!set, "4.1д удалить магазин: два подтверждения и название, витрина закрыта, данные на месте", JSON.stringify({ d0, d1, gone, b1: !!b1.deletedAt }));
    await c.pg.locator('[data-a="cr_dels"]').click(); await c.pg.locator(`[data-a="cr_back"][data-id="${sid}"]`).click(); await mo().waitFor({ timeout: 15000 }).catch(() => {});
    const b2 = await st(), v2 = (await get(`shops/${sid}/pubShop/main`)).fields;
    ok(b2.blocked.booleanValue === false && v2.on.booleanValue === true && await mo().count() === 1, "4.1е удалённый магазин можно вернуть, витрина снова открыта"); await c.pg.waitForTimeout(500); }
  // цвета экрана берутся из темы: в тёмной теме текст читается
  const con = await c.pg.evaluate(async () => { const t0 = STO.get("t"), o = {}; for (const m of ["dark", "light"]) { STO.set("t", m); applyTheme(); await new Promise(r => setTimeout(r, 500)); const l = e => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); c.fillStyle = getComputedStyle(e).color; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return d[0] * .3 + d[1] * .59 + d[2] * .11; }; o[m] = [".crh1", ".crlead", ".crnm b", ".crsub"].map(q => Math.round(l(document.querySelector("#v " + q)))); } STO.set("t", t0 || "auto"); applyTheme(); return o; });
  ok(con.dark.every(x => x > 140) && con.light.every(x => x < 120), "4.1f2 «Магазины на Posy»: в тёмной теме светлый текст, в светлой тёмный", JSON.stringify(con));
  const ash = await get("shops/allium-flower"), ast = await get("shops/allium-flower/settings/main"), apb = await get("shops/allium-flower/pubShop/main"), F = d => (d && d.fields) || {};
  const sv = (d, k) => (F(d)[k] || {}).stringValue;
  { const pf = F(ash).plan && F(ash).plan.mapValue.fields, left = pf ? (Number(pf.until.integerValue || pf.until.doubleValue) - Date.now()) / 864e5 : 0; ok(pf && pf.id.stringValue === "trial" && left > 29 && left <= 30 && !(await get("shops/test-tsvety")).fields.plan, "4.1и обычный магазин получает пробный месяц, учебный без тарифа и бесплатный", String(left)); }
  ok(ash && F(ash).test.booleanValue === false && (sv(ast, "phone") || "").replace(/\D/g, "") === "77771869743" && sv(ast, "dayStart") === "10:00" && sv(ast, "dayEnd") === "01:00" && /41/.test(sv(ast, "mainLoc") || "") && apb && sv(apb, "ig") === "allium.flower_aqtau" && /77771869743/.test(sv(apb, "wa") || "") && F(apb).on.booleanValue === false,
    "4.1f настоящий магазин Allium Flower: телефон, часы 10:00–01:00, точка из адреса, витрина с WhatsApp и Instagram", JSON.stringify({ test: ash && F(ash).test, phone: sv(ast, "phone"), ds: sv(ast, "dayStart"), de: sv(ast, "dayEnd"), wa: sv(apb, "wa"), ig: sv(apb, "ig") }));
  await c.pg.evaluate(() => crGo("test-tsvety")); await c.pg.waitForTimeout(1500);
  await c.pg.waitForFunction(() => typeof S !== "undefined" && S && SID === "test-tsvety", null, { timeout: 25000 }).catch(() => {});
  await c.pg.waitForTimeout(2000);
  const tn = await c.pg.evaluate(() => ({ sid: SID, name: SH.name, locs: locs().length, ln: lname("main"), inv: INV.length, bar: (document.querySelector(".crbar") || {}).textContent || "" }));
  ok(tn.sid === "test-tsvety" && tn.name === "Тест Цветы" && tn.locs === 1 && tn.ln === "Точка 1" && tn.inv === 6 , "4.1e в новом магазине: его название, одна точка, 6 товаров, строка «Проверка магазина · Тест Цветы»", JSON.stringify(tn));
  // раздел сохраняется: был в «Заказах», открыл список магазинов, зашёл в Allium — снова «Заказы»
  await c.pg.evaluate(() => { tab = "orders"; draw(); }); await c.pg.waitForTimeout(500);
  await c.pg.evaluate(() => { const b = document.createElement("button"); b.dataset.a = "cr_list"; document.body.append(b); b.click(); b.remove(); }); await c.pg.waitForTimeout(800);
  await c.pg.evaluate(() => crGo("allium")); await c.pg.waitForTimeout(1500);
  await c.pg.waitForFunction(() => typeof S !== "undefined" && S && typeof SID !== "undefined" && SID === "allium", null, { timeout: 25000 }).catch(() => {});
  await c.pg.waitForTimeout(1500);
  const c1 = await c.pg.evaluate(() => ({ sid: SID, cr: !!S.creator, own: !!S.own, orders: O.map(o => o.id), name: SH.name }));
  const ctab = await c.pg.evaluate(() => tab);
  ok(ctab === "orders", "4.2a после перехода в другой магазин открыт тот же раздел («Заказы»), а не Главная", ctab);
  ok(c1.sid === "allium" && c1.cr && c1.own && c1.orders.includes("ao1") && c1.name === "Allium Flowers", "4.2 создатель зашёл в Allium: видит его заказы и настройки", JSON.stringify(c1).slice(0, 200));
  const cw = await code(c.pg, async () => { const t = p => p.then(() => "ok", e => e.code); return [await t(sdb().collection("orders").doc("ao1").update({ note: "проверил создатель" })), await t(db.collection("shops").get())]; });
  ok(Array.isArray(cw) && cw.every(x => x === "ok"), "4.3 создатель может проверить магазин: менять данные и видеть список магазинов", JSON.stringify(cw));
  await c.pg.evaluate(() => crGo("")); await c.pg.waitForTimeout(1500);
  await c.pg.waitForFunction(() => typeof S !== "undefined" && S && SID === "", null, { timeout: 25000 }).catch(() => {});
  await c.pg.waitForTimeout(1200);
  const c2 = await c.pg.evaluate(() => ({ sid: SID, a: O.some(x => x.id === "ao1"), n: O.length }));
  ok(c2.sid === "" && !c2.a && c2.n > 0, "4.4 создатель вернулся в Mirflowers, заказов Allium в памяти нет", JSON.stringify(c2));
  // профиль создателя: он не сотрудник магазина — нет точки, смены, «Моя работа» и «Мой график»
  await c.pg.evaluate(() => { tab = "me"; draw(); scrollTo(0, 0); }); await c.pg.waitForTimeout(800);
  const mt = await c.pg.locator("#v").innerText();
  ok(/Владелец Posy/.test(mt) && !/Моя работа/.test(mt) && !/Мой график/.test(mt) && !/Смена сейчас/.test(mt), "4.5 профиль создателя без смены, точки, «Моя работа» и «Мой график»", mt.slice(0, 300));
  // смена дизайна: V5 → Bento не оставляет «голую» страницу (атрибут data-v5 убран)
  await c.pg.evaluate(() => setV5("pal")); await c.pg.waitForTimeout(800);
  await c.pg.evaluate(() => setV5("")); await c.pg.waitForTimeout(800);
  const v5 = await c.pg.evaluate(() => ({ has: document.documentElement.hasAttribute("data-v5"), font: getComputedStyle(document.body).fontFamily, bg: getComputedStyle(document.querySelector("nav")).backgroundColor }));
  ok(!v5.has && !/^"?Times|^serif/i.test(v5.font), "4.6 после возврата в Bento нет следов V5: шрифт и фон на месте", JSON.stringify(v5));
  // выход из аккаунта: экран входа без шапки магазина и без сообщения «Недостаточно прав»
  await c.pg.evaluate(() => { tab = "me"; draw(); }); await c.pg.waitForTimeout(600);
  await c.pg.locator('[data-a="out"]').click(); await c.pg.waitForTimeout(2500);
  const lo = await c.pg.evaluate(() => ({ login: !!document.querySelector("#lf"), tb: !!document.getElementById("tb"), bar: !!document.querySelector(".crbar"), toast: (document.getElementById("toast") || {}).hidden === false ? document.getElementById("toast").textContent : "" }));
  ok(lo.login && !lo.tb && !lo.bar && !/Недостаточно прав/.test(lo.toast), "4.7 после «Выйти из аккаунта» — чистый экран входа", JSON.stringify(lo));
  // новый экран входа Posy и «Добро пожаловать» для нового сотрудника
  await c.pg.waitForTimeout(2800);
  const lg = await c.pg.evaluate(() => ({ logo: !!document.querySelector(".lglogo"), form: !!document.querySelector(".lgf #em"), note: /Аккаунт выдаёт его владелец/.test(document.body.innerText) && !!document.querySelector("#sgup") }));
  { const b = (await c.pg.screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`SHOPSHEET login ${i / 6000} ${b.slice(i, i + 6000)}`); }
  ok(lg.logo && lg.form && lg.note, "4.8 экран входа Posy: знак, форма, подсказка и «Открыть свой магазин»", JSON.stringify(lg));
  // число магазинов на экране входа: видно всем без входа, сам список закрыт, чужая запись числа отклоняется
  const pub = await code(c.pg, async () => { const t = p => p.then(() => "ok", e => e.code), n = (await db.collection("pubStats").doc("main").get()).data(); return { n: n && n.shops, keys: Object.keys(n || {}).sort().join(), txt: (document.getElementById("lgcnt") || {}).innerText || "", list: await t(db.collection("shops").limit(1).get()), wr: await t(db.collection("pubStats").doc("main").set({ shops: 999, ts: 1 })) }; });
  ok(pub.n >= 1 && pub.keys === "shops,ts" && new RegExp("^" + pub.n + "\\s+магазин\\S* пользу\\S+ Posy$").test(pub.txt.trim()), "4.8а на входе видно, сколько магазинов пользуются Posy", JSON.stringify(pub));
  ok(pub.list === "permission-denied" && pub.wr === "permission-denied", "4.8б до входа нельзя прочитать список магазинов и изменить число", JSON.stringify(pub));
  await c.pg.evaluate(() => localStorage.removeItem("wlSkip"));
  await c.pg.fill("#em", "new@allium.test"); await c.pg.fill("#pw", "secret12"); await c.pg.locator(".lgbtn").click();
  await c.pg.waitForSelector(".wlw", { timeout: 20000 }).catch(() => {}); await c.pg.waitForTimeout(3200);
  const wl = await c.pg.evaluate(() => ({ on: !!document.querySelector(".wlw"), t: (document.querySelector(".wlw") || {}).innerText || "" }));
  { const b = (await c.pg.screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`SHOPSHEET welcome ${i / 6000} ${b.slice(i, i + 6000)}`); }
  if (wl.on) { await c.pg.locator(".wlgo").click(); await c.pg.waitForTimeout(600); }
  const wl2 = await c.pg.evaluate(() => !document.querySelector(".wlw") && typeof SID !== "undefined" && SID === "allium");
  ok(wl.on && /Добро пожаловать/.test(wl.t) && /Аружан/.test(wl.t) && /Allium Flowers/.test(wl.t) && wl2, "4.9 новый сотрудник видит «Добро пожаловать в Posy» один раз, «Начать работу» открывает его магазин", JSON.stringify(wl).slice(0, 200));

  // 5. заказ в Allium через форму сайта попадает в папку Allium, а не в Mirflowers
  await o.pg.evaluate(() => { modal(""); tab = "orders"; draw(); }); await o.pg.waitForTimeout(500);
  let opened = false;
  for (let k = 0; k < 3 && !opened; k++) {
    await o.pg.locator('[data-a="new"]:visible').first().click().catch(() => {}); await o.pg.waitForTimeout(800);
    if (await o.pg.locator("#of [name=phone]").count()) opened = true;
    else { const ch = o.pg.locator("#m button, #m [data-a]").filter({ hasText: /^Заказ/ }).first(); if (await ch.count()) { await ch.click(); await o.pg.waitForTimeout(900); opened = !!(await o.pg.locator("#of [name=phone]").count()); } }
  }
  if (opened) {
    const nm = "Allium " + Date.now() % 100000;
    await o.pg.fill("#of [name=phone]", "+7 701 555 77 66"); await o.pg.click("#of [name=client]"); await o.pg.keyboard.type(nm, { delay: 15 });
    await o.pg.evaluate(() => { const e = document.querySelector("#of [name=bn]"); if (e) e.value = "Тест Allium 9 роз"; const p = document.querySelector("#of .bqp"); if (p) { p.value = "12000"; p.dispatchEvent(new Event("input", { bubbles: true })); } });
    await o.pg.locator("#of .ofmk").last().click(); await o.pg.waitForTimeout(2500);
    const q = async col => (await (await fetch(`${FS}${col}:runQuery`, { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "orders" }], where: { fieldFilter: { field: { fieldPath: "client" }, op: "EQUAL", value: { stringValue: nm } } } } }) })).json()).filter(x => x.document).length;
    const inA = await q("/shops/allium"), inRoot = await q("");
    ok(inA === 1 && inRoot === 0, "5.1 заказ из формы Allium записан в папку Allium, в Mirflowers его нет", "в Allium " + inA + ", в корне " + inRoot);
  } else ok(false, "5.1 форма заказа у владельца Allium не открылась");
  // серверные функции: номер заказа и смена пароля во втором магазине (кнопки сайта сами передают, в каком магазине человек)
  // эмулятор выполняет функции по очереди, а заливка базы создаёт сотни заказов: на медленной машине номер приходит не сразу
  let ano = 0; for (let k = 0; k < 360 && !ano; k++) { const d = await get("shops/allium/orders/ao1"); ano = +((((d || {}).fields || {}).no || {}).integerValue || 0); if (!ano) await o.pg.waitForTimeout(250); }
  ok(ano > 0, "5.2 заказ Allium получил номер", String(ano));
  const spw = async (pg, uid) => code(pg, u => FNC("setStaffPassword")({ uid: u, password: "secret12" }).then(r => r.data.ok, e => e.code), uid);
  const sp = [await spw(o.pg, fl), await spw(m.pg, fl), await spw(f.pg, own)];
  ok(sp[0] === true && sp[1] === "permission-denied" && sp[2] === "permission-denied", "5.3 владелец Allium меняет пароль своему сотруднику, оператор Mirflowers и флорист — нет", JSON.stringify(sp));

  ok(!errs.length, "ошибок JS: " + errs.length, errs.slice(0, 3).join(" | "));
  fs.writeFileSync(path.join(OUT, "shops.json"), JSON.stringify({ N, errs }, null, 1));
  // онлайн-витрина: у каждого магазина своя; покупатель без входа видит её букеты, заявка попадает в её папку
  {
    const shop = (name, item) => ({ on: true, name, slogan: name, wa: "77771234567", items: [{ id: "x1", name: item, price: 9000, tag: "", desc: "", img: "https://example.com/a.png", ts: 1 }] });
    await put("pubShop/main", shop("Mirflowers", "Букет Mirflowers")); await put("shops/allium/pubShop/main", shop("Allium Flowers", "Букет Allium"));
    const cx = await br.newContext({ viewport: { width: 390, height: 844 } }), PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await cx.route("https://example.com/**", r => r.fulfill({ body: PNG, contentType: "image/png" }));
    for (const [q, want] of [["", "Букет Mirflowers"], ["?s=allium", "Букет Allium"]]) {
      const p = await cx.newPage(); await p.goto(BASE + "vitrina.html" + q); await p.waitForSelector("#main .it", { timeout: 15000 }).catch(() => {});
      const names = await p.locator("#main .it .n").allInnerTexts(); ok(names.join() === want, "6.1 витрина" + (q || " без магазина в ссылке") + ": свои букеты", names.join());
      if (q) {
        await p.locator("#main .it").first().click(); await p.locator("#o_n").fill("Покупатель"); await p.locator("#o_go").evaluate(a => { a.removeAttribute("target"); a.addEventListener("click", e => e.preventDefault()); }); await p.locator("#o_go").click(); await p.waitForTimeout(2000);
        const L = async d => ((await get(d + "webLeads")) || {}).documents || [], a = await L("shops/allium/"), m = await L("");
        ok(a.length === 1 && a[0].fields.name.stringValue === "Покупатель" && !m.some(x => (x.fields.name || {}).stringValue === "Покупатель"), "6.2 заявка с витрины Allium записана только в её папку", a.length + "/" + m.length);
      }
      await p.close();
    }
    await cx.close();
    const u = await c.pg.evaluate(() => { const was = SID, r = []; try { for (const s of [null, "allium"]) { SID = s; r.push(vtUrl()); } } finally { SID = was; } return r; });
    ok(/vitrina\.html$/.test(u[0]) && /vitrina\.html\?s=allium$/.test(u[1]), "6.3 ссылка на витрину в настройках ведёт в свой магазин", u.join(" "));
  }

  const failed = N.filter(x => !x.ok).length; console.log(failed ? "ИТОГ: не прошло " + failed + " из " + N.length : "ИТОГ: все " + N.length + " проверок прошли");
  await br.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
