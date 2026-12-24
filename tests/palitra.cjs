// Дизайн «Палитра»: выбор, главная флориста, окно сборки, возврат к Bento.
// Запуск: эмуляторы подняты, node tests/seed.cjs, затем node tests/palitra.cjs. Код выхода 1, если что-то не прошло.
const fs = require("fs"), path = require("path"), L = require("./audit-lib.cjs");
const SH = path.join(__dirname, "out", "palitra"); fs.mkdirSync(SH, { recursive: true });
let bad = 0;
const ok = (c, t) => { console.log((c ? "OK   " : "FAIL ") + t); if (!c) bad++ };
const noErr = (s, t) => ok(!s.errors.length, t + ": нет ошибок страницы" + (s.errors.length ? " — " + s.errors.join(" | ") : ""));
const pick = async p => { await p.evaluate(() => setV5("pal")); await p.waitForTimeout(700) };
/* каждый заказ проверки создаём сами, чтобы не зависеть от случайных данных стенда */
const add = (p, x) => p.evaluate(async x => { const r = sdb().collection("orders").doc(), t = new Date(Date.now() + 18e5); await db.collection("orders").doc(r.id).set({ client: "Проверка", phone: "+7 700 000 00 00", bn: "Палитра тест", comp: "Роза красная ×25, Эвкалипт ×5, Бумага крафт ×1", p: 27000, fee: 0, pre: 0, paid: false, st: 0, date: t.toLocaleDateString("sv-SE"), time: t.toTimeString().slice(0, 5), dv: false, by: U.uid, loc: "main", ts: Date.now(), src: "Звонок", note: "", ...x }); return r.id }, x);
const st = (p, id) => p.evaluate(id => { const o = O.find(x => x.id === id); return o ? { st: +o.st, me: o.takenBy === U.uid, rv: o.rv || "" } : null }, id);

async function florist(br) {
  const op = await L.login(br, "operator"), id = await add(op.pg, { card: "Мама, с днём рождения!" });
  const s = await L.login(br, "florist"), p = s.pg;
  ok(await p.evaluate(() => "palitra" in document.documentElement.dataset && !document.documentElement.dataset.b3), "по умолчанию у флориста «Палитра»");
  await p.locator(".palnew").waitFor({ timeout: 15000 }).catch(() => {}); ok(await p.locator(".palnew").count() === 1, "один раз говорим о новом виде");
  await p.locator(".palnew .btn.g").click(); await p.waitForTimeout(700); ok(await p.evaluate(() => !("palitra" in document.documentElement.dataset) && thGet().v5 === "b2" && !!document.documentElement.dataset.b3), "«Вернуть прежний» включает Bento");
  await p.reload(); await p.waitForFunction(() => typeof S !== "undefined" && S && O.length, null, { timeout: 20000 }); ok(await p.evaluate(() => !("palitra" in document.documentElement.dataset)), "выбор Bento пережил перезагрузку");
  await p.evaluate(() => thSet("reset")); await p.waitForTimeout(400); ok(await p.evaluate(() => thGet().v5 === "b2"), "сброс оформления не меняет дизайн");
  await pick(p); ok(await p.locator(".palnew").count() === 0, "после выбора подсказки больше нет");
  /* сразу после входа главная ещё грузит данные: ждём кнопку, а не время */
  await p.locator(".palsheet .palgo").first().waitFor({ timeout: 15000 }).catch(() => {});
  ok(await p.locator(".palsheet .palgo").count() === 1, "главная: одно главное действие");
  ok(await p.evaluate(() => getComputedStyle(document.getElementById("palbg")).backgroundImage.includes("gradient")), "главная: позади лепестки в цвет букета");
  /* «Начать сборку» спрашивает подтверждение, как в Bento, и берёт заказ на себя */
  await p.evaluate(id => { const b = document.createElement("button"); b.dataset.a = "adv"; b.dataset.id = id; document.getElementById("v").appendChild(b); b.click() }, id);
  await p.locator("#tcy").click(); await p.waitForFunction(id => { const o = O.find(x => x.id === id); return o && +o.st === 1 }, id, { timeout: 15000 }).catch(() => { });
  let o = await st(p, id); ok(o && o.st === 1 && o.me, "заказ взят в работу");
  await p.evaluate(id => detail(id), id); await p.waitForTimeout(700);
  ok(await p.locator(".palasm .paltk button").count() === 4, "сборка: состав и записка в списке");
  const done = () => p.evaluate(() => +document.querySelector(".palbars").style.getPropertyValue("--done")); ok(await done() === 0, "сборка: лепестки ещё бледные");
  ok(await p.locator(".palasm .palgo").isDisabled(), "сборка: «готов» закрыт, пока не всё отмечено");
  await p.locator(".paltk button").nth(0).click();
  ok(await done() === .25, "отметка добавляет лепесткам цвет");
  /* заказ изменился на сервере — окно обновилось, отметка осталась */
  await op.pg.evaluate(id => sdb().collection("orders").doc(id).update({ note: "Без шипов", updatedAt: TS() }), id);
  ok(await p.locator(".palasm").getByText("Без шипов").waitFor({ timeout: 10000 }).then(() => true, () => false), "чужая правка видна в открытом окне");
  ok(await p.locator('.paltk [aria-pressed="true"]').count() === 1, "отметки пережили обновление");
  await p.locator('[data-plb="full"]').click(); await p.waitForTimeout(500);
  ok(await p.locator("#m .dh").count() === 1, "«Весь заказ» открывает обычную карточку");
  await p.evaluate(() => modal("")); await p.waitForTimeout(400); await p.evaluate(id => detail(id), id); await p.waitForTimeout(500);
  await p.locator('[data-plb="short"]').click(); await p.waitForTimeout(400);
  ok((await p.locator("#cmf textarea").inputValue()).startsWith("Не хватает"), "«Не хватает цветов» готовит комментарий");
  await p.evaluate(() => modal("")); await p.waitForTimeout(400); await p.evaluate(id => detail(id), id); await p.waitForTimeout(500);
  await p.locator('.palasm [data-a="xf_start"]').click(); await p.waitForTimeout(400);
  ok(await p.getByText("Кому передать заказ?").count() === 1, "«Передать коллеге» работает");
  await p.evaluate(() => modal("")); await p.waitForTimeout(400); await p.evaluate(id => detail(id), id); await p.waitForTimeout(500);
  for (const b of await p.locator('.paltk [aria-pressed="false"]').elementHandles()) await b.click();
  ok(await p.locator(".palasm .palgo").isEnabled(), "всё отмечено — «готов» открыт");
  await p.locator(".palasm .palgo").click(); await p.waitForTimeout(2500);
  o = await st(p, id); ok(o && o.st === 2 && o.rv === "wait", "заказ готов и ушёл на приёмку");
  await p.evaluate(() => { modal(""); setV5("") }); await p.waitForTimeout(700);
  ok(await p.evaluate(() => PALS[document.documentElement.dataset.pal] !== undefined), "цвет Bento на месте: «Палитра» не занимает его признак");
  ok(await p.evaluate(() => !("palitra" in document.documentElement.dataset) && !document.getElementById("palbg") && !document.querySelector(".palsheet")), "возврат к Bento убирает всё");
  noErr(s, "флорист"); noErr(op, "оператор");
  await s.ctx.close(); await op.ctx.close();
}
/* курьер: свой экран доставки, те же права и подтверждения, что в Bento */
async function courier(br) {
  const cu = await L.login(br, "courier"), c = cu.pg, uid = await c.evaluate(() => U.uid), op = await L.login(br, "operator");
  const id = await add(op.pg, { st: 3, dv: true, addr: "Проверка курьера, 1", courier: uid, cAcc: Date.now(), paid: true, date: "2020-01-01" });
  await pick(c); await c.locator(`.palsheet h1 [data-id="${id}"]`).waitFor({ timeout: 15000 }).catch(() => { });
  ok((await c.locator(".palsheet h1").first().innerText()).includes("Проверка курьера"), "курьер: ближайший адрес крупно");
  ok(await c.locator('.palways a[href^="tel:+7"]').count() === 1 && await c.locator('.palways a[href*="2gis"]').count() === 1, "курьер: позвонить и маршрут");
  const all = await c.evaluate(() => ({ n: O.filter(o => o.dv && +o.st < 4 && o.courier === U.uid).length, r: document.querySelectorAll(".palsheet h1 [data-id],.palstop .palrow").length, f: O.filter(dvFree).length })); ok(all.r === all.n + all.f, "курьер: все свои и свободные доставки на экране (" + all.r + ")");
  await c.locator(".palsheet .palgo").click(); await c.waitForTimeout(600);
  if (await c.locator("#tcy").count()) await c.locator("#tcy").click(); await c.waitForTimeout(2000);
  const st4 = await op.pg.evaluate(id => sdb().collection("orders").doc(id).get().then(d => +d.data().st), id), box = await c.locator("#m .sh").count(); ok(st4 === 4 || box > 0, "курьер: «Доставлено» закрывает доставку или просит фото, как в Bento");
  await op.pg.evaluate(id => sdb().collection("orders").doc(id).update({ st: 5, updatedAt: TS() }), id).catch(() => { });
  noErr(cu, "курьер"); await cu.ctx.close(); await op.ctx.close();
}
/* главная, список, карточка и форма у оператора: те же действия, что в Bento */
async function office(br) {
  const s = await L.login(br, "operator"), p = s.pg, nm1 = "Палитра список " + Date.now(), id = await add(p, { bn: nm1 }); await pick(p);
  const kind = () => p.evaluate(() => document.documentElement.dataset.palkind), go = async t => { await p.evaluate(k => { tab = k; draw() }, t); await p.waitForTimeout(600) };
  await go("home"); ok(await kind() === "day" && await p.locator(".palday").count() === 1, "главная оператора: весь день");
  const asks = await p.evaluate(() => O.filter(rvMine).length); ok(!asks || await p.locator('.palask [data-a="det"]').count() > 0, "главная: вопросы ведут в заказ");
  ok(!(await p.locator(".palday").innerText()).includes("оплачено"), "оператор не видит выручку дня");
  if (await p.locator(".palax button").count()) {
    const b = p.locator(".palax button").last(), oid = await b.getAttribute("data-id"); await b.dispatchEvent("click"); await p.waitForTimeout(700);
    ok(await p.evaluate(id => !!document.querySelector(`#m [data-det="${id}"],#m [data-id="${id}"]`), oid), "линия дня: капля открывает свой заказ"); await p.evaluate(() => modal("")); await p.waitForTimeout(400);
  }
  await go("orders"); ok(await kind() === "orders", "заказы: свой список");
  const all = await p.evaluate(() => { const a = [...document.querySelectorAll("#v .palo .palrow")].map(x => x.dataset.id); return { n: a.length, u: new Set(a).size } }); ok(all.n > 0 && all.n === all.u, "заказы: ни один не повторяется (" + all.n + ")");
  await p.locator("#q").fill(nm1); await p.waitForTimeout(900);
  ok(await p.locator("#v .palo").count() === 1, "поиск находит заказ");
  ok(await p.locator('#v .palo [data-a="adv"]').count() === 1, "в строке заказа есть его следующий шаг");
  await p.locator("#v .palo .palrow").click(); await p.waitForTimeout(700);
  ok(await p.locator(".palord .palcomp span").count() === 3, "карточка: состав строками");
  ok(await p.locator('.palord [data-a="paid"]').count() > 0, "карточка: оплата на месте");
  await p.evaluate(() => modal("")); await p.waitForTimeout(400); await p.locator("#q").fill(""); await p.waitForTimeout(600);
  await p.locator('#v .palseg [data-id]').nth(1).click(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => { const s = [...document.querySelectorAll("#v .palo .palrow")].map(x => +O.find(o => o.id === x.dataset.id).st); return s.length > 0 && new Set(s).size === 1 }), "отбор по шагу заказа работает");
  await p.evaluate(() => form()); await p.waitForTimeout(600);
  const step = () => p.evaluate(() => document.getElementById("of").dataset.step), next = async () => { await p.locator(".palnext").click(); await p.waitForTimeout(150) };
  ok(await step() === "0" && await p.locator('#of [name="phone"]').isVisible() && !(await p.locator("#bqs").isVisible()), "новый заказ: на экране только первый шаг");
  await p.locator('#of .ofa button[type="submit"],#of .ofa .btn:not([type])').first().click(); await p.waitForTimeout(400); ok(await step() === "0", "без телефона заказ не создаётся и остаётся на шаге клиента");
  const nc = "Шаги " + Date.now(); await p.locator('#of [name="phone"]').fill("+7 70" + String(Date.now()).slice(-9)); await p.locator('#of [name="client"]').fill(nc); await next(); ok(await step() === "1" && await p.locator("#bqs").isVisible(), "«Дальше» открывает букет");
  const bars = () => p.evaluate(() => document.querySelector(".palform .palbars").style.backgroundImage), b0 = await bars();
  await p.evaluate(() => [...document.querySelectorAll("#bqs [data-bc]")].find(b => /роза/i.test(b.textContent)).click()); await p.waitForTimeout(400);
  ok(await bars() !== b0, "новый заказ: лепестки берут цвет выбранных цветов");
  ok(await p.locator(".palform #of .ofa button").count() >= 2, "новый заказ: кнопки сохранения на месте");
  await next(); ok(await p.locator('#of [name="date"]').isVisible(), "третий шаг: время и доставка"); await next(); ok(await step() === "3" && !(await p.locator(".palnext").isVisible()), "последний шаг: оплата");
  await p.locator('.palstep button').nth(0).click(); ok(await p.locator('#of [name="client"]').inputValue() === nc, "возврат к первому шагу ничего не стирает");
  await p.evaluate(() => { const f = document.getElementById("of"); f.requestSubmit() }); await p.waitForTimeout(3500);
  const made = await p.evaluate(c => (O.find(o => o.client === c) || {}).id, nc); ok(!!made, "заказ создан из шагов"); if (made) await p.evaluate(id => { modal(""); return sdb().collection("orders").doc(id).update({ st: 5, updatedAt: TS() }) }, made).catch(() => { });
  await p.evaluate(id => { modal(""); return sdb().collection("orders").doc(id).update({ st: 5, updatedAt: TS() }) }, id).catch(e => ok(false, "отмена проверочного заказа: " + e.message));
  noErr(s, "оператор"); await s.ctx.close();
}
/* остальные разделы: лепестки своего раздела, матовый лист, капля букета в карточках заказов */
async function sections(br) {
  const s = await L.login(br, "owner"), p = s.pg; await pick(p);
  const seen = {};
  for (const t of ["cur", "chats", "stock", "fin", "sched"]) {
    await p.evaluate(k => { tab = k; draw() }, t); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ view: document.documentElement.dataset.palview, bg: getComputedStyle(document.getElementById("palbg")).backgroundImage, glass: getComputedStyle(document.getElementById("v"), "::before").backdropFilter }));
    ok(r.view === "sec" && r.bg.includes("gradient") && r.glass.includes("blur"), t + ": лепестки раздела и матовый лист"); seen[r.bg] = 1;
  }
  ok(Object.keys(seen).length === 5, "у каждой группы разделов свои цвета");
  await p.evaluate(() => { tab = "cur"; draw() }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => { const a = document.querySelector("#v .oc[data-id] .oav"); return !a || getComputedStyle(a).backgroundImage.includes("gradient") }), "заказы: вместо буквы капля букета");
  await p.evaluate(() => setV5("")); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.documentElement.dataset.palview && getComputedStyle(document.getElementById("v"), "::before").content === "none"), "возврат к Bento снимает лист");
  noErr(s, "разделы"); await s.ctx.close();
}
async function looks(br, role, size, theme, lang) {
  const t = [role, size, theme, lang].join("-"), s = await L.login(br, role, { size, theme, lang }), p = s.pg; await pick(p);
  for (const tab of role === "owner" ? ["home", "fl", "orders", "set"] : role === "courier" ? ["home", "orders", "more"] : ["home", "orders", "stock", "sched"]) {
    await p.evaluate(k => { tab = k; draw(); scrollTo(0, 0) }, tab); await p.waitForTimeout(1100);
    const w = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(w <= 2, t + " " + tab + ": ничего не вылезает вбок");
    await p.screenshot({ path: path.join(SH, t + "-" + tab + ".png") });
  }
  if (role === "courier") { noErr(s, t); await s.ctx.close(); return }
  if (role !== "florist") {
    const c = await p.evaluate(() => (O.find(o => +o.st === 0 && compOf(o)) || {}).id); await p.evaluate(id => detail(id), c); await p.waitForTimeout(900); ok(await p.locator(".palord").count() === 1, t + ": карточка заказа"); await p.screenshot({ path: path.join(SH, t + "-card.png") });
    await p.evaluate(() => modal("")); await p.waitForTimeout(400); await p.evaluate(() => form()); await p.waitForTimeout(700); ok(await p.locator(".palform").count() === 1, t + ": форма заказа"); await p.screenshot({ path: path.join(SH, t + "-form.png") });
    noErr(s, t); await s.ctx.close(); return;
  }
  const id = await p.evaluate(() => (O.find(o => +o.st === 1 && /Роза|Тюльпан|Пион/.test(compOf(o))) || {}).id); await p.evaluate(id => detail(id), id); await p.waitForTimeout(900);
  ok(await p.locator(".palasm").count() === 1, t + ": окно сборки");
  await p.screenshot({ path: path.join(SH, t + "-asm.png") });
  noErr(s, t); await s.ctx.close();
}
(async () => {
  const br = await L.chromium.launch();
  await Promise.all([florist(br), sections(br)]);
  await Promise.all([office(br), courier(br)]);
  await Promise.all([looks(br, "florist", "small", "light", "kk"), looks(br, "florist", "laptop", "dark", "ru"), looks(br, "owner", "phone", "light", "ru"), looks(br, "owner", "laptop", "light", "ru"), looks(br, "operator", "phone", "dark", "kk"), looks(br, "courier", "small", "light", "kk")]);
  await br.close(); console.log("ошибок:", bad); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1) });
