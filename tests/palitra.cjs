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
  ok(!(await p.evaluate(() => "palitra" in document.documentElement.dataset)), "по умолчанию у флориста Bento");
  await pick(p);
  ok(await p.locator(".palsheet .palgo").count() === 1, "главная: одно главное действие");
  ok(await p.evaluate(() => getComputedStyle(document.getElementById("palbg")).backgroundImage.includes("gradient")), "главная: позади полоски букета");
  /* «Начать сборку» спрашивает подтверждение, как в Bento, и берёт заказ на себя */
  await p.evaluate(id => { const b = document.createElement("button"); b.dataset.a = "adv"; b.dataset.id = id; document.getElementById("v").appendChild(b); b.click() }, id);
  await p.locator("#tcy").click(); await p.waitForTimeout(1500);
  let o = await st(p, id); ok(o && o.st === 1 && o.me, "заказ взят в работу");
  await p.evaluate(id => detail(id), id); await p.waitForTimeout(700);
  ok(await p.locator(".palasm .paltk button").count() === 4, "сборка: состав и записка в списке");
  ok(await p.locator(".palbars i").count() === 2, "сборка: две группы полосок (розы, эвкалипт)");
  ok(await p.locator(".palasm .palgo").isDisabled(), "сборка: «готов» закрыт, пока не всё отмечено");
  await p.locator(".paltk button").nth(0).click();
  ok(await p.locator(".palbars i.on").count() === 1, "отметка проявляет свои полоски");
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
  ok(!(await op.pg.evaluate(() => { setV5("pal"); return "palitra" in document.documentElement.dataset })), "оператору «Палитра» пока недоступна");
  await s.ctx.close(); await op.ctx.close();
}
async function looks(br, role, size, theme, lang) {
  const t = [role, size, theme, lang].join("-"), s = await L.login(br, role, { size, theme, lang }), p = s.pg; await pick(p);
  for (const tab of role === "owner" ? ["home", "fl", "orders", "set"] : ["home", "orders", "stock", "sched"]) {
    await p.evaluate(k => { tab = k; draw(); scrollTo(0, 0) }, tab); await p.waitForTimeout(1100);
    const w = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(w <= 2, t + " " + tab + ": ничего не вылезает вбок");
    await p.screenshot({ path: path.join(SH, t + "-" + tab + ".png") });
  }
  const id = await p.evaluate(() => (O.find(o => +o.st === 1 && /Роза|Тюльпан|Пион/.test(compOf(o))) || {}).id); await p.evaluate(id => detail(id), id); await p.waitForTimeout(900);
  ok(await p.locator(".palasm").count() === 1, t + ": окно сборки");
  await p.screenshot({ path: path.join(SH, t + "-asm.png") });
  noErr(s, t); await s.ctx.close();
}
(async () => {
  const br = await L.chromium.launch();
  await florist(br);
  await Promise.all([looks(br, "florist", "small", "light", "kk"), looks(br, "florist", "laptop", "dark", "ru"), looks(br, "owner", "phone", "light", "ru"), looks(br, "owner", "laptop", "light", "ru")]);
  await br.close(); console.log("ошибок:", bad); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1) });
