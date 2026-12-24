// Свой магазин и тарифы: регистрация нового владельца с сайта, правила базы (тариф меняет только создатель),
// «Настройки → Тариф», закрытые разделы на «Бесплатном», оплата через Kaspi и подтверждение создателем.
// Запуск: эмуляторы + node tests/seed.cjs, затем node tests/plans.cjs
require("./bento-first.cjs");
const fs = require("fs"), path = require("path"), { chromium, serve, login, BASE, OUT } = require("./audit-lib.cjs");
const PRJ = "mirflowersbase", FS = `http://127.0.0.1:8080/v1/projects/${PRJ}/databases/(default)/documents`;
const H = { "content-type": "application/json", Authorization: "Bearer owner" };
const N = [], ok = (c, m, extra) => { N.push({ ok: !!c, m, extra }); console.log(new Date().toISOString().slice(11, 19) + " " + (c ? "OK   " : "FAIL ") + m + (extra && !c ? " — " + extra : "")); };
const val = v => v === null ? { nullValue: null } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === "string" ? { stringValue: v } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
const unval = f => f.integerValue !== undefined ? +f.integerValue : f.stringValue !== undefined ? f.stringValue : f.booleanValue !== undefined ? f.booleanValue : f.mapValue ? Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, x]) => [k, unval(x)])) : f.doubleValue;
const get = async p => { const r = await fetch(`${FS}/${p}`, { headers: H }); if (!r.ok) return null; const j = await r.json(); return Object.fromEntries(Object.entries(j.fields || {}).map(([k, x]) => [k, unval(x)])); };
const patch = async (p, d, mask) => { const q = mask.map(m => "updateMask.fieldPaths=" + m).join("&"); const r = await fetch(`${FS}/${p}?${q}`, { method: "PATCH", headers: H, body: JSON.stringify({ fields: val(d).mapValue.fields }) }); if (!r.ok) throw new Error("patch " + p + " " + r.status); };
const shot = async (pg, name) => { const b = (await pg.screenshot({ type: "jpeg", quality: 60 })).toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`PLANSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`); };

(async () => {
  serve();
  const br = await chromium.launch(), errs = [];
  // 1. регистрация с экрана входа
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); pg.on("pageerror", e => errs.push("owner: " + e.message)); pg.on("dialog", d => d.accept());
  await pg.addInitScript(() => { try { localStorage.setItem("wlSkip", "1"); } catch (e) {} });
  await pg.goto(BASE); await pg.waitForSelector("#sgup", { timeout: 20000 });
  ok(await pg.locator("#sgup").isVisible(), "1.1 на экране входа есть «Открыть свой магазин»");
  await pg.click("#sgup"); await pg.waitForSelector("#sgn", { timeout: 15000 }); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => document.activeElement.id === "sgn"), "1.1а курсор стоит в поле имени, а не в скрытой ловушке для ботов");
  await shot(pg, "signup1");
  await pg.click('[data-sg="next"]'); await pg.waitForTimeout(300);
  ok(/имя/i.test(await pg.locator(".sgerr").innerText().catch(() => "")), "1.2 пустая форма: просит вписать имя");
  await pg.click('[data-sg="next"]'); await pg.focus("#sgw"); await pg.waitForTimeout(600);
  ok(await pg.evaluate(() => document.activeElement.id === "sgw"), "1.2а автофокус не забирает поле, в которое человек уже печатает");
  const mail = "self" + (Date.now() % 1e6) + "@shop.test";
  await pg.fill("#sgn", "Айгерим"); await pg.fill("#sgp", "+7 701 222 33 44"); await pg.fill("#sge", mail); await pg.fill("#sgw", "secret123");
  await pg.click('[data-sg="next"]'); await pg.waitForSelector("#sgs", { timeout: 15000 });
  ok(await pg.locator(".sgpr i.on").count() === 2, "1.3 шаг 2: полоска заполнена на оба шага");
  await pg.fill("#sgs", "Цветы www.spam.kz"); await pg.waitForTimeout(3200); await pg.click('[data-sg="make"]'); await pg.waitForTimeout(400);
  ok(/ссылок/.test(await pg.locator(".sgerr").innerText().catch(() => "")), "1.3а в названии нельзя ссылку: понятная ошибка");
  await pg.fill("#sgs", "Тест Цветы"); await pg.fill("#sgad", "мкр 14, дом 3"); await pg.fill("#sgwa", "+7 701 222 33 44"); await pg.waitForTimeout(500);
  await shot(pg, "signup2");
  await pg.click('[data-sg="make"]');
  // подтверждение почты: сначала письмо, магазин ещё не создан
  await pg.waitForSelector('[data-sg="vok"]', { timeout: 20000 }).catch(() => {});
  const pv = await pg.evaluate(async () => { const u = auth.currentUser; const t = p => p.then(() => "ok", e => e.code || String(e)); const id = "nover-" + Date.now() % 1e5, b = db.batch();
    b.set(db.collection("shops").doc(id), { name: "Без письма", city: "", phone: "", test: false, createdAt: Date.now(), createdBy: u.uid, owner: String(u.email).toLowerCase(), plan: { id: "trial", until: Date.now() + 864e5 }, self: true });
    b.set(db.collection("shops").doc(id).collection("staff").doc(u.uid), { name: "x", email: String(u.email).toLowerCase(), role: "owner", active: true, createdAt: 1, phone: "" });
    b.set(db.collection("members").doc(u.uid), { shop: id, ts: Date.now(), by: u.uid });
    return { uid: u && u.uid, ver: u && u.emailVerified, txt: (document.querySelector(".sgpn h1") || {}).textContent || "", direct: await t(b.commit()) }; });
  ok(pv.uid && !pv.ver && /Подтвердите почту/.test(pv.txt), "1.3б после «Открыть магазин» — экран «Подтвердите почту»", JSON.stringify(pv));
  ok(pv.direct === "permission-denied" && !(await get(`members/${pv.uid}`)), "1.3в без подтверждения почты магазин не создать (правила базы)", JSON.stringify(pv));
  await shot(pg, "verify");
  const oob = await (await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PRJ}/oobCodes`)).json().catch(() => ({}));
  const vc = (oob.oobCodes || []).filter(x => x.email === mail && x.requestType === "VERIFY_EMAIL").pop();
  ok(!!vc, "1.3г письмо с подтверждением отправлено на " + mail);
  if (vc) await fetch(vc.oobLink).catch(() => {});
  await Promise.all([pg.waitForNavigation({ timeout: 30000 }).catch(() => {}), pg.click('[data-sg="vok"]')]);
  await pg.waitForFunction(() => typeof S !== "undefined" && S && typeof SHOP !== "undefined" && SHOP.plan && (SH || {}).name, null, { timeout: 30000 }).catch(() => {});
  await pg.waitForTimeout(1500);
  const me = await pg.evaluate(() => ({ sid: SID, own: !!(S && S.own), plan: (SHOP.plan || {}).id, pid: plId(), set: (SH || {}).name, err: (document.querySelector(".sgerr") || {}).textContent || "" }));
  ok(me.sid && /^test-tsvety-[a-z0-9]{4}$/.test(me.sid) && me.own, "1.4 магазин создан, владелец вошёл в него сам", JSON.stringify(me));
  ok(me.plan === "trial" && me.pid === "biz", "1.5 пробный месяц: открыто всё из «Бизнеса»", JSON.stringify(me));
  ok(me.set === "Тест Цветы", "1.6 настройки магазина записаны (название)", JSON.stringify(me));
  const SIDN = me.sid;

  // 2. правила базы для нового владельца
  const rr = await pg.evaluate(async () => {
    const t = p => p.then(() => "ok", e => e.code || String(e));
    const shop = db.collection("shops").doc(SID);
    const second = db.batch(); const id2 = "drugoy-" + Date.now() % 1e5;
    second.set(db.collection("shops").doc(id2), { name: "Второй", city: "", phone: "", test: false, createdAt: Date.now(), createdBy: U.uid, owner: String(U.email).toLowerCase(), plan: { id: "trial", until: Date.now() + 864e5 }, self: true });
    second.set(db.collection("shops").doc(id2).collection("staff").doc(U.uid), { name: "x", email: String(U.email).toLowerCase(), role: "owner", active: true, createdAt: 1, phone: "" });
    const R = {
      plan: await t(shop.update({ plan: { id: "net", until: 9e12 } })),
      partner: await t(shop.update({ partner: true })),
      second: await t(second.commit()),
      bad: await t(db.collection("payReqs").add({ shop: SID, shopName: "x", plan: "biz", per: "m", sum: 100, kphone: "+77012223344", uid: U.uid, email: "", ts: Date.now(), st: "new" })),
      old: await t(db.collection("payReqs").add({ shop: SID, shopName: "x", plan: "biz", per: "m", sum: 29900, kphone: "+77012223344", uid: U.uid, email: "", ts: Date.now(), st: "new" })),
      okSt: await t(db.collection("payReqs").add({ shop: SID, shopName: "x", plan: "biz", per: "m", sum: 24900, kphone: "+77012223344", uid: U.uid, email: "", ts: Date.now(), st: "ok" })),
      foreign: await t(db.collection("payReqs").add({ shop: "allium", shopName: "x", plan: "biz", per: "m", sum: 24900, kphone: "+77012223344", uid: U.uid, email: "", ts: Date.now(), st: "new" }))
    };
    return R;
  });
  ok(rr.plan === "permission-denied" && rr.partner === "permission-denied", "2.1 владелец не может сам поменять тариф или стать партнёром", JSON.stringify(rr));
  ok(rr.second === "permission-denied", "2.2 второй магазин на тот же аккаунт создать нельзя", JSON.stringify(rr));
  ok(rr.bad === "permission-denied" && rr.old === "permission-denied" && rr.okSt === "permission-denied" && rr.foreign === "permission-denied", "2.3 оплата: нельзя неверную сумму, старую цену «Бизнеса», сразу «оплачено» и чужой магазин", JSON.stringify(rr));

  // 3. «Настройки → Тариф» и оплата
  await pg.evaluate(() => { tab = "set"; SETS = "trf"; draw(); }); await pg.waitForSelector(".pl-now", { timeout: 15000 }).catch(() => {});
  ok(/Пробный месяц/.test(await pg.locator(".pl-now").innerText().catch(() => "")), "3.1 «Настройки → Тариф»: пробный месяц и сколько дней осталось");
  await shot(pg, "tariff");
  await pg.click('[data-pl="sel"][data-v="start"]'); await pg.click('[data-pl="per"][data-v="y"]');
  ok(/149 000/.test(await pg.locator("#plbuy").innerText()), "3.2 выбрали «Старт» за год: кнопка «Оплатить через Kaspi · 149 000 ₸»");
  await pg.click("#plbuy"); await pg.waitForSelector("#plk", { timeout: 8000 });
  await pg.fill("#plk", "8 701 222 33 44"); await pg.locator("#plf .btn:not(.g)").click();
  await pg.waitForSelector('#plpay [data-pl="paid"]', { timeout: 10000 }).catch(() => {});
  ok(await pg.locator('#plpay [data-pl="paid"]').count() === 1, "3.3 запрос счёта отправлен, в окне шаги и «Я оплатил»");
  await pg.click('#plpay [data-pl="paid"]'); await pg.waitForTimeout(1500);
  const req = await pg.evaluate(async () => { const q = await db.collection("payReqs").where("uid", "==", U.uid).get(); return q.docs.map(d => ({ id: d.id, ...d.data() })); });
  ok(req.length === 1 && req[0].st === "paid" && req[0].sum === 149000 && req[0].kphone === "+77012223344" && req[0].per === "y", "3.4 в базе: «Старт», год, 149 000 ₸, номер Kaspi, статус «оплатил»", JSON.stringify(req));
  const hack = await pg.evaluate(async id => db.collection("payReqs").doc(id).update({ st: "ok" }).then(() => "ok", e => e.code), req[0] && req[0].id);
  ok(hack === "permission-denied", "3.5 владелец не может сам отметить «оплата пришла»", hack);
  await shot(pg, "pay");

  // 4. «Бесплатный»: пробный месяц закончился — чаты и смены закрыты, окно объясняет почему
  await patch(`shops/${SIDN}`, { plan: { id: "trial", until: Date.now() - 864e5 } }, ["plan"]);
  await pg.waitForFunction(() => plId() === "free", null, { timeout: 10000 }).catch(() => {});
  await pg.evaluate(() => { modal(""); tab = "chats"; draw(); }); await pg.waitForTimeout(1200);
  const fr = await pg.evaluate(() => ({ pid: plId(), tab, m: (document.getElementById("m") || {}).innerText || "" }));
  ok(fr.pid === "free" && fr.tab !== "chats" && /на «Бизнес»/.test(fr.m), "4.1 «Бесплатный»: «Чаты» не открываются, окно «… — на «Бизнес»»", JSON.stringify(fr).slice(0, 300));
  await shot(pg, "limit");
  await pg.evaluate(() => { modal(""); tab = "sched"; draw(); }); await pg.waitForTimeout(1000);
  const fr2 = await pg.evaluate(() => ({ tab, m: (document.getElementById("m") || {}).innerText || "" }));
  ok(fr2.tab !== "sched" && /на «Старт»/.test(fr2.m), "4.2 «График» закрыт до «Старта»", JSON.stringify(fr2).slice(0, 200));
  const lim = await pg.evaluate(() => { const was = SF; SF = { a: { active: true }, b: { active: true } }; const n = plNeed("staff"); SF = was; return n; });
  ok(lim === "start", "4.3 третьего сотрудника на «Бесплатном» добавить нельзя — нужен «Старт»", lim);
  await pg.evaluate(() => modal(""));

  // 4а. витрина, её красота и заявки открыты и на «Бесплатном»: стиль, напоминание о дате от покупателя, дата в карточке клиента
  const lk = await pg.evaluate(() => { const o = { leads: plLock("leads"), deals: plLock("deals") }; tab = "deals"; draw(); return { ...o, tab }; });
  ok(!lk.leads && lk.deals && lk.tab === "leads", "4.4 «Бесплатный»: «Заявки» открыты, «Воронка» закрыта и ведёт в «Заявки»", JSON.stringify(lk));
  await pg.evaluate(() => { modal(""); tab = "set"; SETS = "cl"; draw(); }); await pg.waitForSelector("#vtf", { timeout: 10000 });
  await pg.locator('#vtf [name=style][value=iris]').check(); await pg.locator("#vtf [name=on]").check(); await pg.locator("#vtf [name=wa]").fill("+7 701 222 33 44"); await pg.locator("#vtf [name=petGift]").fill("Лента в подарок");
  if (OUT) await pg.locator("#vtf").screenshot({ path: path.join(OUT, "vtf.png") });
  await pg.evaluate(() => document.getElementById("vtf").requestSubmit()); await pg.waitForTimeout(2000);
  const ps = await get(`shops/${SIDN}/pubShop/main`) || {};
  ok(ps.style === "iris" && ps.accent === "#d9a5f2" && ps.pick === true && ps.card === true && ps.petal === true && ps.rem === true && ps.petGift === "Лента в подарок", "4.5 стиль «Ирис» сохранён вместе со своим цветом, новое для покупателей включено", JSON.stringify(ps));
  { const vc = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }), v = await vc.newPage(); v.on("pageerror", e => errs.push("vitrina: " + e.message));
    await v.goto(BASE + "vitrina.html?s=" + SIDN); await v.waitForSelector('[data-fun="rem"]', { timeout: 15000 }).catch(() => {});
    ok(await v.evaluate(() => document.documentElement.dataset.st) === "iris", "4.6 покупатель видит витрину в стиле «Ирис»");
    await v.click('[data-fun="rem"]'); await v.click('[data-rw="r3"]'); await v.fill("#r_n", "Сауле"); await v.fill("#r_p", "8 701 555 66 77"); await v.click("#r_go"); await v.waitForSelector("#sh [data-cl]", { timeout: 15000 }).catch(() => {});
    ok(/Дата у магазина/.test(await v.locator("#sh").innerText()), "4.7 «Напомнить о дате»: правила базы приняли заявку без входа"); await vc.close(); }
  await pg.evaluate(() => { tab = "leads"; draw(); }); await pg.waitForSelector('[data-a="l_r"]', { timeout: 15000 }).catch(() => {});
  ok(/Напомнить о дате: 8 Марта, 08\.03\.20\d\d/.test(await pg.locator("body").innerText()), "4.8 магазин видит заявку «Напомнить о дате: 8 Марта»");
  await pg.locator('[data-a="l_r"]').first().click(); await pg.waitForTimeout(2000);
  const cu = await pg.evaluate(async () => { const d = await sdb().collection("customers").doc("77015556677").get(); return d.exists ? d.data() : null; });
  ok(cu && cu.name === "Сауле" && cu.dates.length === 1 && cu.dates[0].n === "8 Марта" && /-03-08$/.test(cu.dates[0].d), "4.9 «Сохранить дату в карточку»: дата у клиента, дальше напомнит сайт", JSON.stringify(cu));
  const rl = await pg.evaluate(() => { const k = "77015556677", was = CU[k]; CU = { ...CU, [k]: { ...was, bday: today(), dates: [{ ...was.dates[0], d: addD(today(), 3) }, { n: "x", d: today() }] } }; const l = remList().map(x => x.kind + ":" + x.why); const fx = FX("remind"); CU = { ...CU, [k]: was }; return { l, fx }; });
  ok(!rl.fx && rl.l.join() === "d:8 Марта", "4.10 о дате с витрины сайт напомнит за неделю, даже если остальные напоминания выключены", JSON.stringify(rl));

  // 5. создатель видит оплату и включает тариф
  const c = await login(br, "mainadmin"); c.pg.on("pageerror", e => errs.push("creator: " + e.message));
  await c.pg.evaluate(() => { tab = "shops"; CRS = null; draw(); }); await c.pg.waitForSelector(".pl-pay article", { timeout: 20000 }).catch(() => {});
  const art = c.pg.locator(".pl-pay article").filter({ hasText: "Тест Цветы" });
  {const n1 = await art.count(), dg = n1 ? "" : JSON.stringify(await c.pg.evaluate(async () => { let q = ""; try { q = (await db.collection("payReqs").where("st", "in", ["new", "inv", "paid"]).get()).size } catch (e) { q = "ERR " + e.code } return { CRT: !!CRT, tab, plx: !!window.PLX, q, pay: ((document.querySelector(".pl-pay") || {}).innerText || "").slice(0, 120), err: (window.ERRL || []).slice(-5).map(x => x[1]) } }));
  ok(n1 === 1 && /\+77012223344/.test(await art.innerText()), "5.1 создатель видит оплату «Тест Цветы» и номер для счёта Kaspi " + dg);}
  await shot(c.pg, "creator");
  await art.locator('[data-pl="cr_ok"]').click(); await c.pg.waitForTimeout(2500);
  const sd = await get(`shops/${SIDN}`), rq = await get(`payReqs/${req[0] && req[0].id}`);
  const days = sd && sd.plan ? Math.round((sd.plan.until - Date.now()) / 864e5) : 0;
  ok(sd && sd.plan && sd.plan.id === "start" && days >= 364 && days <= 366 && rq && rq.st === "ok", "5.2 «Оплата пришла»: тариф «Старт» на год, оплата отмечена", JSON.stringify({ plan: sd && sd.plan, st: rq && rq.st }));
  await pg.waitForFunction(() => plId() === "start", null, { timeout: 10000 }).catch(() => {});
  await pg.evaluate(() => { modal(""); tab = "sched"; draw(); }); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => plId() === "start" && tab === "sched"), "5.3 у владельца сразу «Старт»: «График» открылся");

  // 6. Mirflowers и магазины без тарифа — всё как раньше
  const op = await login(br, "operator"); op.pg.on("pageerror", e => errs.push("op: " + e.message));
  ok(await op.pg.evaluate(() => plId() === "full" && !plLock("chats")), "6.1 Mirflowers: все разделы открыты, тарифы его не касаются");

  // 7. одна почта — один магазин: понятные подсказки
  {const c2 = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p2 = await c2.newPage(); p2.on("pageerror", e => errs.push("sg2: " + e.message));
   await p2.addInitScript(() => { try { localStorage.setItem("wlSkip", "1"); } catch (e) {} });
   await p2.goto(BASE); await p2.waitForSelector("#sgup", { timeout: 20000 }); await p2.click("#sgup"); await p2.waitForSelector("#sgn", { timeout: 15000 });
   await p2.fill("#sgn", "Аружан"); await p2.fill("#sge", "op1@x.kz"); await p2.fill("#sgw", "secret12"); await p2.click('[data-sg="next"]'); await p2.waitForSelector("#sgs", { timeout: 15000 });
   await p2.fill("#sgs", "Мой магазин"); await p2.waitForTimeout(3200); await p2.click('[data-sg="make"]');
   await p2.waitForFunction(() => /работает в магазине/.test((document.querySelector(".sgerr") || {}).textContent || ""), null, { timeout: 20000 }).catch(() => {});
   const t2 = await p2.evaluate(() => (document.querySelector(".sgerr") || {}).textContent || "");
   ok(/уже работает в магазине «Mirflowers»/.test(t2) && /другую почту/.test(t2), "7.1 сотрудник Mirflowers открывает свой магазин той же почтой — понятная подсказка", t2);
   await c2.close();}
  {await pg.evaluate(() => { modal(""); tab = "team"; draw(); }); await pg.waitForTimeout(900);
   const has = await pg.evaluate(() => !!document.getElementById("tf"));
   if (has) { await pg.evaluate(() => { const d = document.querySelector(".tfnew"); if (d) d.open = true; const f = document.getElementById("tf"); f.name.value = "Чужой"; f.email.value = "op2@x.kz"; f.pass.value = "secret12"; f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", { cancelable: true })); });
    await pg.waitForTimeout(4000);
    const tt = await pg.evaluate(async () => ({ toast: [...document.querySelectorAll(".toast,#toast,[role=status]")].map(x => x.textContent).join(" | "), staff: (await sdb().collection("staff").where("email", "==", "op2@x.kz").get()).size }));
    ok(/другом магазине/.test(tt.toast) && tt.staff === 0, "7.2 сотрудника из другого магазина не добавить: подсказка, профиль не создан", JSON.stringify(tt)); }
   else ok(false, "7.2 форма «Новый сотрудник» не найдена");}

  // 8. блокировка магазина создателем
  await c.pg.evaluate(() => { tab = "shops"; CRS = null; draw(); }); await c.pg.waitForSelector(`[data-a="cr_more"][data-id="${SIDN}"]`, { timeout: 15000 }).catch(() => {});
  const more = async () => { await c.pg.locator(`[data-a="cr_more"][data-id="${SIDN}"]`).click().catch(() => {}); await c.pg.waitForTimeout(700); };
  await more();
  ok(await c.pg.locator(`[data-a="cr_blk"][data-id="${SIDN}"]`).count() === 1, "8.1 в «Магазинах на Posy» в окне «⋯» у магазина есть «Заблокировать»");
  await c.pg.locator(`[data-a="cr_blk"][data-id="${SIDN}"]`).click(); await c.pg.waitForTimeout(2500);
  ok((await get(`shops/${SIDN}`) || {}).blocked === true, "8.2 магазин заблокирован в базе");
  await pg.waitForFunction(() => !S, null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(1200);
  const bl = await pg.evaluate(() => ({ S: !!S, msg: document.body.innerText.slice(0, 2000) }));
  ok(!bl.S, "8.3 владелец заблокированного магазина вышел из сайта", JSON.stringify(bl).slice(0, 200));
  {const c3 = await br.newContext({ viewport: { width: 390, height: 844 } }); const p3 = await c3.newPage(); await p3.addInitScript(() => { try { localStorage.setItem("wlSkip", "1"); } catch (e) {} });
   await p3.goto(BASE); await p3.waitForTimeout(900); await p3.locator("input[type=email]").first().fill(mail); await p3.locator("input[type=password]").first().fill("secret123");
   await p3.locator("form button[type=submit], button:has-text('Войти')").first().click(); await p3.waitForTimeout(5000);
   const r3 = await p3.evaluate(async () => ({ S: typeof S !== "undefined" && !!S, txt: document.body.innerText.slice(0, 3000) }));
   ok(!r3.S && /заблокирован/.test(r3.txt), "8.4 войти в заблокированный магазин нельзя: «Магазин временно заблокирован»", JSON.stringify(r3).slice(0, 240));
   const rr3 = await p3.evaluate(async ([m, sid]) => { await auth.signInWithEmailAndPassword(m, "secret123"); return db.collection("shops").doc(sid).collection("settings").doc("main").get({ source: "server" }).then(() => "ok", e => e.code || String(e)); }, [mail, SIDN]);
   ok(rr3 === "permission-denied", "8.4а правила базы: данные заблокированного магазина не читаются", rr3);
   await c3.close();}
  await more(); await c.pg.locator(`[data-a="cr_blk"][data-id="${SIDN}"]`).click().catch(() => {}); await c.pg.waitForTimeout(2500);
  ok((await get(`shops/${SIDN}`) || {}).blocked === false, "8.5 «Разблокировать» снимает блокировку");

  ok(!errs.length, "ошибок JS: " + errs.length, errs.slice(0, 3).join(" | "));
  fs.writeFileSync(path.join(OUT, "plans.json"), JSON.stringify({ N, errs }, null, 1));
  const failed = N.filter(x => !x.ok).length; console.log(failed ? "ИТОГ: не прошло " + failed + " из " + N.length : "ИТОГ: все " + N.length + " проверок прошли");
  await br.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
