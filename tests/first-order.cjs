// Новый магазин без серверных функций: «Первые шаги» → букет на витрине → заявка покупателя → заказ с доставкой, адресом и временем;
// создатель на любом экране видит, что магазин просит счёт. Запуск: эмуляторы firestore,auth + node tests/seed.cjs, затем этот файл.
const { chromium, serve, login, BASE, OUT } = require("./audit-lib.cjs"), path = require("path");
const N = [], ok = (c, m, x) => { N.push(!!c); console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? " — " + JSON.stringify(x) : "")); };
const PIC = path.join(__dirname, "../icon-192.png"), H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
(async () => {
  serve(); const br = await chromium.launch(), errs = [], phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  const ctx = await br.newContext(phone); // хранилище фото отвечает отказом, как у проекта без оплаты: фото остаётся в базе
  await ctx.route("http://127.0.0.1:9199/**", r => r.fulfill({ status: 403, contentType: "application/json", headers: H, body: '{"error":{"code":403,"message":"Permission denied."}}' }));
  await ctx.addInitScript(() => { try { localStorage.setItem("wlSkip", "1"); } catch (e) {} });
  const pg = await ctx.newPage(); pg.setDefaultTimeout(15000); pg.on("pageerror", e => errs.push("владелец: " + e.message)); pg.on("dialog", d => d.accept());
  const mail = "fo" + Date.now() % 1e6 + "@shop.test";
  await pg.goto(BASE); await pg.click("#sgup"); await pg.fill("#sgn", "Айгерим"); await pg.fill("#sge", mail); await pg.fill("#sgw", "secret123"); await pg.click('[data-sg="next"]');
  await pg.fill("#sgs", "Новая Роза"); await pg.fill("#sgwa", "+7 701 222 33 44"); await pg.waitForTimeout(3100); await pg.click('[data-sg="make"]'); await pg.waitForSelector('[data-sg="vok"]');
  const cd = await (await fetch("http://127.0.0.1:9099/emulator/v1/projects/mirflowersbase/oobCodes")).json(); await fetch(cd.oobCodes.filter(x => x.email === mail).pop().oobLink);
  await Promise.all([pg.waitForNavigation().catch(() => {}), pg.click('[data-sg="vok"]')]);
  await pg.waitForSelector(".fsc"); const sid = await pg.evaluate(() => SID), n = () => pg.locator(".fsc li.ok").count();
  ok(await n() === 0 && await pg.locator(".fsc li").count() === 4, "1.1 на главной нового магазина «Первые шаги», сделано 0 из 4");
  ok(!/без места на карте|Не подключено/.test(await pg.locator("#v").innerText()), "1.2 пока идут первые шаги, напоминаний про карту и чаты нет");
  await pg.waitForTimeout(1500); await pg.screenshot({ path: path.join(OUT, "first-steps.png") });
  await pg.click('[data-a="fs_ln"]'); await pg.waitForTimeout(400); ok(await n() === 0, "1.3 ссылку на пустую витрину не раздаём");
  await pg.click('[data-a="fs_wz"]'); await pg.waitForSelector("#wzf"); await pg.fill("#wzf [name=ph]", "+7 701 222 33 44"); await pg.click("#wzf .btn:not(.g)"); await pg.waitForFunction(() => document.querySelectorAll(".fsc li.ok").length === 1);
  ok(true, "1.4 мастер настройки отмечает первый шаг");
  await pg.click('[data-a="fs_vt"]'); await pg.setInputFiles("#fsp", PIC); await pg.fill("#fsf [name=name]", "Букет Утро"); await pg.fill("#fsf [name=price]", "15000"); await pg.waitForTimeout(3000); await pg.screenshot({ path: path.join(OUT, "first-item.png") }); await pg.click("#fsf .btn:not(.g)");
  await pg.waitForFunction(() => document.querySelectorAll(".fsc li.ok").length === 2);
  const vt = await pg.evaluate(async () => (await vtDoc().get()).data()); ok(vt.on && vt.wa === "77012223344" && vt.items.length === 1 && vt.items[0].price === 15000 && vt.name === "Новая Роза", "1.5 букет на витрине, витрина включена", { ...vt, items: vt.items.length });
  await pg.click('[data-a="fs_ln"]'); await pg.waitForFunction(() => document.querySelectorAll(".fsc li.ok").length === 3); ok(true, "1.6 ссылка скопирована, шаг отмечен");

  // покупатель
  const c2 = await br.newContext(phone); await c2.route("https://wa.me/**", r => r.fulfill({ body: "wa" }));
  const b = await c2.newPage(); b.on("pageerror", e => errs.push("витрина: " + e.message)); await b.goto(BASE + "vitrina.html?s=" + sid); await b.locator("#main .it").first().click(); await b.waitForSelector("#of");
  const go = async () => { await b.click("#o_go"); await b.waitForTimeout(1200); await b.bringToFront(); }, leads = () => pg.evaluate(async () => (await sdb().collection("leads").get()).docs.map(d => ({ id: d.id, ...d.data() })));
  await go(); ok((await leads()).length === 0, "2.1 пустая форма: WhatsApp открывается, заявка не создаётся");
  const day = await pg.evaluate(() => addD(today(), 2));
  await b.fill("#o_n", "Динара"); await b.fill("#o_p", "+7 705 111 22 33"); await b.fill("#o_d", day); await b.fill("#o_t", "15:30"); await b.click("#o_dv"); await b.fill("#o_a", "ул. Абая 1"); await b.fill("#o_w", "Без лилий"); await go();
  await pg.bringToFront(); await pg.waitForFunction(() => LD.length === 1); const l = (await leads())[0];
  ok(l.dv === true && l.addr === "ул. Абая 1" && l.date === day && l.time === "15:30" && l.wish === "Без лилий", "2.2 заявка хранит доставку, адрес, дату, время и пожелания", l);
  await pg.evaluate(() => { tab = "leads"; draw(); }); await pg.locator('[data-a="l_c"]').first().click(); await pg.waitForSelector("#of [name=addr]", { state: "attached" }); await pg.waitForTimeout(600);
  const f = await pg.evaluate(() => Object.fromEntries(["dv", "addr", "date", "time", "note", "phone", "client"].map(k => [k, document.querySelector("#of [name=" + k + "]").value])));
  ok(f.dv === "1" && f.addr === "ул. Абая 1" && f.date === day && f.time === "15:30" && f.note === "Без лилий" && await pg.evaluate(() => !document.querySelector("#dvb").hidden), "2.3 «Создать заказ»: всё в своих полях", f);
  await pg.locator("#of .ofmk").last().click(); await pg.waitForFunction(() => O.length === 1 && !O[0]._pend, null, { timeout: 20000 });
  const o = await pg.evaluate(() => ({ ...O[0] })); ok(o.dv && o.addr === "ул. Абая 1" && o.date === day && o.time === "15:30" && +o.p === 15000, "2.4 заказ сохранён с доставкой на нужные день и время", o);
  // запасные случаи: дата прошла, доставка выключена, заявка старого вида
  const w = await pg.evaluate(() => { const b = { web: "x", dv: true, addr: "А", date: "2020-01-01", time: "10:00", wish: "В" }, r = { old: leadWhen(b), manual: leadWhen({ note: "n" }), prev: leadWhen({ web: "x", note: "n" }) }; const fx = SH.fx; SH.fx = { ...fx, delivery: false }; r.off = leadWhen({ ...b, date: addD(today(), 1) }); SH.fx = fx; r.tu = leadWhen({ ...b, date: addD(today(), 1), time: "" }); r.nod = leadWhen({ ...b, date: "" }); return r; });
  ok(!w.old.date && w.old.note === undefined && !w.off.dv && w.off.note === undefined && !Object.keys(w.manual).length && !Object.keys(w.prev).length && w.tu.tu === 1 && !w.nod.date && w.nod.note === undefined, "2.5 без даты, прошедшая дата, выключенная доставка и старые заявки: текст остаётся в комментарии", w);
  await pg.evaluate(() => { modal(""); tab = "home"; draw(); }); await pg.waitForTimeout(500); ok(await pg.locator(".fsc").count() === 0, "2.6 все шаги сделаны: карточка исчезла");

  // оплата: создатель на другом экране
  const c = await login(br, "mainadmin"); c.pg.on("pageerror", e => errs.push("создатель: " + e.message));
  await c.pg.evaluate(() => { tab = "orders"; draw(); }); await c.pg.waitForFunction(() => window.PLX);
  await pg.evaluate(() => { tab = "set"; SETS = "trf"; draw(); }); await pg.click("#plbuy"); await pg.fill("#plk", "8 701 222 33 44"); await pg.locator("#plf .btn:not(.g)").click();
  await pg.waitForSelector('#plpay a[href^="https://wa.me/"]'); const wa = decodeURIComponent(await pg.locator('#plpay a[href^="https://wa.me/"]').getAttribute("href"));
  ok(/wa\.me\/77071362009\?/.test(wa) && /Нужен счёт/.test(wa) && /Новая Роза/.test(wa) && /24 900/.test(wa.replace(/\s/g, " ")), "3.1 владельцу предлагают написать Posy в WhatsApp, текст готов", wa);
  await pg.screenshot({ path: path.join(OUT, "pay-wa.png") });
  const see = t => c.pg.waitForFunction(t => [...document.querySelectorAll("#nfs .nfb")].some(x => x.textContent.includes(t)), t, { timeout: 10000 }).then(() => true, () => false);
  ok(await see("просит счёт"), "3.2 создатель в «Заказах» сразу видит «Магазин просит счёт»"); ok(await c.pg.evaluate(() => nbN("shops")) === 1, "3.3 у «Магазинов на Posy» цифра 1");
  await c.pg.screenshot({ path: path.join(OUT, "pay-alert.png") });
  await pg.click('#plpay [data-pl="paid"]'); ok(await see("оплатил тариф"), "3.4 «Я оплатил» тоже приходит создателю");
  await c.pg.locator("#nfs .nfb").first().click(); await c.pg.waitForSelector(".pl-pay article"); ok(await c.pg.evaluate(() => tab) === "shops", "3.5 нажатие открывает «Магазины на Posy» с оплатой");
  ok(!errs.length, "ошибок JS нет", errs);
  const bad = N.filter(x => !x).length; console.log(bad ? "ИТОГ: не прошло " + bad + " из " + N.length : "ИТОГ: все " + N.length + " проверок прошли"); await br.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
