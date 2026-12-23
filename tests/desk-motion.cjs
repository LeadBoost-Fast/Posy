// Ноутбук: анимации при «меньше движения» в системе, отклик на курсор и чаты, которые помещаются в окно.
// Запуск: эмуляторы + node tests/seed.cjs, затем node tests/desk-motion.cjs
require("./bento-first.cjs");
const { chromium, login } = require("./audit-lib.cjs");
const N = [], ok = (c, m, extra) => { N.push(!!c); console.log((c ? "OK   " : "FAIL ") + m + (extra !== undefined && !c ? " — " + JSON.stringify(extra) : "")); };
const go = async (pg, f) => { await pg.evaluate(f); await pg.waitForTimeout(1200); };
const print = (name, buf) => { const b = buf.toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`DESKSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`); };

/* lift: подъёма ждём до 5 с и при необходимости наводим заново. Почему: пришли данные, карточка перерисована, а курсор браузер на новую карточку ещё не «положил» */
async function hoverLift(pg, lift) {
  const sel = "#v :is(.tile,.card,.bt,.wgt,.kpi)[data-a]";
  const el = pg.locator(sel).first();
  if (!(await el.count())) return { found: false };
  await el.scrollIntoViewIfNeeded();
  await pg.mouse.move(2, 2); await pg.waitForTimeout(300);
  const a = await el.evaluate(e => getComputedStyle(e).translate);
  await el.hover(); await pg.waitForTimeout(400);
  let b = await el.evaluate(e => getComputedStyle(e).translate);
  for (let i = 0; lift && i < 10 && !(parseFloat(String(b).split(" ")[1]) < -1.9); i++) { await pg.mouse.move(2, 2); await el.hover(); await pg.waitForTimeout(450); b = await el.evaluate(e => getComputedStyle(e).translate); }
  return { found: true, a, b };
}

(async () => {
  const br = await chromium.launch();
  for (const [name, size] of [["1366x660", { width: 1366, height: 660 }], ["1440x900", "laptop"]]) {
    const { ctx, pg, errors } = await login(br, "owner", { size });
    pg.setDefaultTimeout(8000);
    // 1. Система просит меньше движения: по умолчанию Posy слушается, кнопка включает анимации на устройстве
    await pg.emulateMedia({ reducedMotion: "reduce" });
    await pg.evaluate(() => setMo(0)); await pg.waitForTimeout(300);
    ok(await pg.evaluate(() => RM() === true), `${name}: «меньше движения» замечено`);
    await go(pg, () => { tab = "set"; SETS = "look"; draw(); scrollTo(0, 0); });
    const why = await pg.locator(".mowhy").textContent().catch(() => "");
    ok(/меньше движения/.test(why), `${name}: в «Вид» объяснено, почему анимаций нет`, why);
    if (name === "1366x660") print(`${name}-look`, await pg.screenshot({ type: "jpeg", quality: 60 }));
    await pg.locator('.mowhy button:has-text("Всё равно включить")').click();
    await pg.waitForTimeout(500);
    ok(await pg.evaluate(() => document.documentElement.classList.contains("mvon") && RM() === false && fxOk()), `${name}: кнопка включила анимации на этом устройстве`);
    // 2. Отклик на курсор (анимации включены вручную)
    await go(pg, () => { tab = "home"; draw(); scrollTo(0, 0); });
    const h = await hoverLift(pg, true);
    ok(h.found && h.a !== h.b && Math.abs(parseFloat(String(h.b).split(" ")[1]) + 2) < 0.1, `${name}: карточка приподнимается при наведении`, h);/* -1.99966px в середине перехода тоже считается */
    // без ручного включения при «меньше движения» — без сдвига
    await pg.evaluate(() => setMo(0)); await pg.waitForTimeout(500);
    const h2 = await hoverLift(pg);
    ok(h2.found && !/-2px/.test(h2.b), `${name}: при «меньше движения» карточка не прыгает`, h2);
    await pg.emulateMedia({ reducedMotion: "no-preference" });
    // движение Bento: числа доходят до итога, блоки ниже экрана появляются при прокрутке
    await pg.evaluate(() => { tab = "orders"; draw(); }); await pg.waitForTimeout(400);
    await pg.evaluate(() => { tab = "home"; draw(); scrollTo(0, 0); }); await pg.waitForTimeout(1800);
    const mv = await pg.evaluate(async () => { const mc = document.querySelectorAll("#v [data-mc]").length, rv = document.querySelectorAll("#v .rv").length; scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => setTimeout(r, 1200)); const left = document.querySelectorAll("#v .rv:not(.rv-in)").length; scrollTo(0, 0); return { mc, rv, left }; });
    ok(mv.mc === 0 && mv.left === 0, `${name}: числа дошли до итога, блоки при прокрутке появились`, mv);
    // 3. Чаты помещаются в окно
    await go(pg, () => { tab = "chats"; draw(); scrollTo(0, 0); });
    const first = pg.locator(".chw .chl .chi").first();
    if (await first.count()) { await first.click(); await pg.waitForTimeout(1200); }
    const m = await pg.evaluate(() => {
      const c = document.querySelector(".chw .chc"), l = document.querySelector(".chw .chl"), inp = document.querySelector(".chw.open .chc textarea, .chw.open .chc input[type=text]");
      const r = el => el ? Math.round(el.getBoundingClientRect().bottom) : null;
      return { open: !!document.querySelector(".chw.open"), page: document.documentElement.scrollHeight, win: innerHeight, chc: r(c), chl: r(l), input: r(inp) };
    });
    ok(m.page <= m.win + 2, `${name}: страница чатов не длиннее окна`, m);
    ok(m.chl !== null && m.chl <= m.win, `${name}: список чатов виден целиком`, m);
    if (m.open) ok(m.input !== null && m.input <= m.win, `${name}: строка ввода видна`, m);
    print(`${name}-chats`, await pg.screenshot({ type: "jpeg", quality: 60 }));
    ok(!errors.length, `${name}: без ошибок в консоли`, errors.slice(0, 3));
    await ctx.close();
  }
  await br.close();
  const bad = N.filter(x => !x).length;
  console.log(`ИТОГ: ${N.length - bad}/${N.length}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
