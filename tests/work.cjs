// Рабочие экраны сотрудников: размеры на телефоне, короткая главная, список заказов по дням, новый заказ по шагам.
// Запуск на эмуляторах после seed.cjs: node tests/work.cjs
require("./bento-first.cjs");
const fs = require("fs"), path = require("path"), { chromium, login } = require("./audit-lib.cjs");
const OUT = path.join(__dirname, "out", "work"); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) bad++; };
const go = async (pg, f, a) => { await pg.evaluate(f, a); await pg.waitForTimeout(700); };

// кнопки ниже 44px и текст мельче 12px в области root (с учётом невидимого поля нажатия вокруг кнопки)
const SMALL = root => {
  const R = document.querySelector(root), vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; };
  const pad = e => { const a = getComputedStyle(e, "::after"); return a.content !== "none" && a.position === "absolute" ? Math.max(0, -parseFloat(a.top) || 0) * 2 : 0; };
  const btn = [...R.querySelectorAll(".btn,.chip,summary,.sx,.scr-ic")].filter(vis).filter(e => e.getBoundingClientRect().height + pad(e) < 43.5).map(e => (e.dataset.a || e.className) + "@" + Math.round(e.getBoundingClientRect().height));
  const txt = [...R.querySelectorAll(".btn,.chip,.pill,.mut,label,.oc5 *")].filter(vis).filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.trim().slice(0, 20));
  return { btn: [...new Set(btn)], txt: [...new Set(txt)] };
};
// экран появляется с лёгким увеличением: пока оно идёт, все размеры чуть меньше настоящих
const still = pg => pg.waitForFunction(() => document.getAnimations().every(a => a.playState !== "running" || a.effect.getComputedTiming().endTime === Infinity), null, { timeout: 8000, polling: 50 }).catch(() => {});
const sizes = async (pg, root, nm) => { await still(pg); const r = await pg.evaluate(SMALL, root); ok(!r.btn.length, nm + ": все кнопки не ниже 44px " + r.btn.slice(0, 4).join(", ")); ok(!r.txt.length, nm + ": нет текста мельче 12px " + r.txt.slice(0, 4).join(", ")); };
const step = pg => pg.evaluate(() => document.getElementById("of").dataset.ofst);

async function home(br, role) {
  const { ctx, pg, errors } = await login(br, role); await go(pg, () => { tab = "home"; draw(); });
  ok(await pg.evaluate(() => !/Здравствуйте/.test(document.body.innerText)), role + ": баннер приветствия не закрывает шапку");
  if (role !== "courier") {
    const h = await pg.evaluate(() => document.getElementById("v").scrollHeight / innerHeight); ok(h < 8, role + ": главная короче 8 экранов: " + h.toFixed(1));
    ok(await pg.evaluate(() => { const y = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : 1e9; }; return y('#v [data-wg="next"]') < y('#v [data-wg="todo"]') && y('#v [data-wg="todo"]') < y('#v [data-wg="main"]') && y('#v [data-wg="main"]') < y('#v [data-wg="more"]'); }), role + ": порядок — следующий заказ, дела, очередь, остальное");
    await pg.locator('#v [data-id="more"]').click(); await pg.waitForTimeout(700);
    ok(await pg.locator('#v [data-wg="plan"]').count() === 1 && await pg.locator('#v [data-id="more"][aria-expanded=true]').count() === 1, role + ": «Ещё на сегодня» открывает план дня и продажи");
    const n = await pg.locator("#v .cki").count(); await pg.locator('#v [data-a=fold][data-id="ck"]').click(); await pg.waitForTimeout(600); ok(await pg.locator("#v .cki").count() > n, role + ": «Показать ещё» раскрывает задачи смены");
  }
  await sizes(pg, "#v", role + ", главная"); await pg.screenshot({ path: path.join(OUT, role + "-home.png") });
  await go(pg, () => { tab = "orders"; fs = ""; draw(); }); await sizes(pg, "#v", role + ", заказы"); await pg.screenshot({ path: path.join(OUT, role + "-orders.png") });
  ok(!errors.length, role + ": без ошибок в консоли " + errors.slice(0, 2).join(" | ")); await ctx.close();
}

async function orders(br) {
  const { ctx, pg, errors } = await login(br, "operator"), st = () => pg.evaluate(() => [...document.querySelectorAll("#v .og .oc")].map(e => { const o = O.find(x => x.id === e.dataset.id); return { st: +o.st, d: o.date || "", t: o.time || "" }; }));
  await go(pg, () => { tab = "orders"; fs = ""; fq = ""; fdt = ""; fz2 = ""; draw(); });
  let L = await st(); const td = await pg.evaluate(() => today());
  ok(L.length > 3 && L.every(o => o.st < 4), "заказы: в «Активных» нет выданных и отменённых");
  ok(L[0].d === td, "заказы: сверху сегодняшние"); const T = L.filter(o => o.d === td && o.t).map(o => o.t); ok(T.join() === [...T].sort().join() || T.length < 2, "заказы: сегодняшние по времени " + T.slice(0, 5).join(" "));
  ok((await pg.locator("#v .ogh").allInnerTexts())[0] === "Сегодня", "заказы: разбиты по дням");
  ok((await pg.locator("#v .ogh").allInnerTexts()).includes("Не закрыты с прошлых дней") && await pg.locator('#v [data-a=fold][data-id="old"]').count() === 1, "заказы: незакрытые с прошлых дней видны и свёрнуты");
  await pg.locator('#v .chip[data-a=f][data-id="5"]').click(); await pg.waitForTimeout(600); L = await st(); ok(L.length && L.every(o => o.st === 5), "заказы: отменённые в своей вкладке");
  await go(pg, () => { fs = ""; const o = O.find(x => +x.st === 4 && x.client); fq = o.client; draw(); }); L = await st(); ok(L.some(o => o.st === 4), "заказы: поиск находит и выданные");
  ok(L.findIndex(o => o.st > 3) >= L.filter(o => o.st < 4).length, "заказы: в поиске активные выше завершённых");
  // настройка экрана пришла с сервера, когда «Заказы» уже открыты (медленная связь или другое устройство)
  await go(pg, () => { fq = ""; draw(); }); const me = await pg.evaluate(() => ({ uid: U.uid })), LY = "http://127.0.0.1:8080/v1/projects/mirflowersbase/databases/(default)/documents/layouts/" + me.uid, H = { Authorization: "Bearer owner", "content-type": "application/json" }, arr = a => ({ arrayValue: { values: a.map(x => ({ stringValue: x })) } });
  const put = await fetch(LY, { method: "PATCH", headers: H, body: JSON.stringify({ fields: { scr: { mapValue: { fields: { orders: { mapValue: { fields: { o: arr(["input_q_1"]), h: arr(["input_q_mo2_1"]) } } } } } } } }) });
  ok(put.ok && await pg.waitForFunction(() => { const q = document.querySelector("#q"); return !q || q.offsetParent === null; }, null, { timeout: 5000 }).then(() => true, () => false), "заказы: личная настройка экрана применяется, как только пришла");
  await pg.waitForTimeout(1800); ok(await pg.evaluate(() => document.querySelector("#q").offsetParent === null), "заказы: блок остаётся скрытым и после анимации");
  const ids = await pg.evaluate(async () => { const f = () => scrBlocks($("v")).map(b => b.id).join(), a = f(); tab = "home"; draw(); await new Promise(r => setTimeout(r, 300)); tab = "orders"; draw(); await new Promise(r => setTimeout(r, 200)); const mo = !!document.querySelector("#v .mo2"), b = f(); return { a, b, mo, hid: document.querySelector("#q").offsetParent === null }; });
  ok(ids.a === ids.b && ids.hid, "заказы: имена блоков одинаковы во время анимации, скрытый блок не мелькает " + (ids.a === ids.b ? "" : JSON.stringify(ids)));
  await fetch(LY, { method: "DELETE", headers: H });
  ok(!errors.length, "заказы: без ошибок " + errors[0]); await ctx.close();
}

async function form1(br, size, lang) {
  const nm = `новый заказ, ${size}, ${lang}: `, { ctx, pg, errors } = await login(br, "operator", { size, lang }); await go(pg, () => form());
  ok(await step(pg) === "0" && await pg.locator("#of [name=phone]").isVisible() && !await pg.locator("#of .bqp").isVisible(), nm + "открыт только шаг «Клиент»");
  await pg.locator(".ofnx").click(); ok(await step(pg) === "0", nm + "без телефона дальше не пускает");
  await pg.locator("#of [name=phone]").fill("+7 701 555 90 " + (size === "phone" ? "11" : "22")); await pg.waitForTimeout(600); await pg.locator("#of [name=client]").fill("Шаги " + size); await pg.keyboard.press("Enter"); await pg.waitForTimeout(300);
  ok(await step(pg) === "1", nm + "Enter ведёт на следующий шаг, а не отправляет заказ");
  ok(!await pg.locator(".ofmk").isVisible(), nm + "«Создать» не видна, пока нет цены"); await pg.locator("#of .bqp").fill("9000"); await pg.waitForTimeout(200); ok(await pg.locator(".ofmk").isVisible(), nm + "обязательное заполнено — «Создать» видна");
  if (size === "phone") await sizes(pg, "#m", nm + "букет");
  await pg.locator(".ofnx").click(); await pg.waitForTimeout(200); if (size === "phone") await sizes(pg, "#m", nm + "когда");
  await pg.locator('#of .segc [data-sv="1"]').first().click(); await pg.locator('.ofsteps [data-ofs="3"]').click(); await pg.waitForTimeout(200);
  ok(await pg.locator(".ofrc button").count() === 3, nm + "на последнем шаге видна сводка заказа"); await pg.screenshot({ path: path.join(OUT, `form-${size}-${lang}.png`) });
  await pg.locator(".ofmk").click(); await pg.waitForTimeout(400); ok(await step(pg) === "2", nm + "нет адреса — открылся шаг с адресом");
  await pg.locator("#of [name=addr]").fill("мкр 7, дом 1"); await pg.locator(".ofnx").click(); await pg.waitForTimeout(200); await pg.locator(".ofmk").click(); await pg.waitForTimeout(2500);
  const o = await pg.evaluate(c => { const x = O.find(o => o.client === c); return x && { p: x.p, dv: x.dv, addr: x.addr }; }, "Шаги " + size); ok(o && o.p === 9000 && o.dv === true && o.addr === "мкр 7, дом 1", nm + "заказ записан " + JSON.stringify(o));
  await go(pg, () => { const o = O.find(x => +x.st === 0); form(o); }); ok(await pg.locator(".ofsteps").count() === 0 && await pg.locator("#of .bqp,#of [name=p]").first().isVisible(), nm + "изменение заказа — прежняя форма целиком");
  ok(!errors.length, nm + "без ошибок " + errors.slice(0, 2).join(" | ")); await ctx.close();
}

(async () => {
  const br = await chromium.launch();
  for (const J of [["operator", "florist"].map(r => () => home(br, r)), [() => home(br, "courier"), () => orders(br)], [() => form1(br, "phone", "ru"), () => form1(br, "laptop", "kk")]]) await Promise.all(J.map(f => f().catch(e => ok(false, "сценарий оборвался: " + e.message.slice(0, 300)))));
  console.log("ошибок:", bad); await br.close(); process.exit(bad ? 1 : 0);
})();
