// Скорость: переход между разделами не заставляет браузер много раз пересчитывать страницу, длинный список клиентов идёт частями,
// повторное нажатие не проходит, а кнопка другого заказа работает сразу, выручка по дням совпадает с простым пересчётом.
// Считаются действия, а не миллисекунды, поэтому на загруженной машине проверка не падает.
// Запуск: эмуляторы подняты, node tests/seed.cjs, затем node tests/speed.cjs. Код выхода 1, если что-то не прошло.
const L = require("./audit-lib.cjs");
let bad = 0;
const ok = (c, t, x) => { console.log((c ? "OK   " : "FAIL ") + t + (c || x === undefined ? "" : " — " + JSON.stringify(x))); if (!c) bad++ };
(async () => {
  const br = await L.chromium.launch(), s = await L.login(br, "owner"), p = s.pg;
  await p.waitForFunction(() => window.TALL && LDS.orders === "ok" && !document.getElementById("bootov"), null, { timeout: 30000 });

  /* переходы: сколько раз скрипт заставил браузер пересчитать раскладку прямо во время работы (чтение размеров после правки) */
  const c = await s.ctx.newCDPSession(p); await c.send("Performance.enable");
  const layouts = async () => (await c.send("Performance.getMetrics")).metrics.find(m => m.name === "LayoutCount").value;
  for (const t of ["orders", "stock", "crm", "fin", "home"]) {
    await p.waitForTimeout(1000); const a = await layouts();
    await p.evaluate(async t => { tab = t; draw(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))) }, t);
    const n = await layouts() - a; ok(n <= 12, `переход в «${t}»: пересчётов раскладки не больше 12`, n); console.log("     " + t + ": " + n);
    ok(await p.evaluate(() => !/--m(dx|dy|sc|oi|bl)/.test(document.documentElement.getAttribute("style") || "")), `переход в «${t}»: переменные перехода не на всей странице`);
  }

  /* длинный список клиентов */
  const many = await p.evaluate(async () => {
    const old = CU; CU = Object.fromEntries(Array.from({ length: 150 }, (_, i) => ["7703" + (1000000 + i), { name: "Клиент " + i, phone: "+7703" + (1000000 + i) }]));
    tab = "crm"; draw(); const rows = () => document.querySelectorAll("#v .tr[data-a=\"c_d\"]").length, more = () => document.querySelector('#v [data-a="cl_more"]');
    const a = rows(), m = !!more(); if (m) more().click(); await new Promise(r => setTimeout(r, 400)); const b = rows(); CU = old; draw(); return { a, m, b };
  });
  ok(many.a > 0 && many.a <= 60 && many.m, "клиенты: сразу не больше 60, есть «Показать ещё»", many);
  ok(many.b > many.a && many.b <= 120, "клиенты: «Показать ещё» добавляет следующих", many);

  /* нажатия, пока сервер отвечает */
  const taps = await p.evaluate(async () => {
    const got = [], btn = id => { const b = document.createElement("button"); b.dataset.a = "st"; b.dataset.id = id; return b };
    const tap = (b, n) => { lastBtnEl = b; lastBtnAt = Date.now(); run(() => { got.push(n); return new Promise(r => setTimeout(r, 300)) }) };
    const a = btn("t1"), b = btn("t2"); tap(a, "1"); tap(a, "1 ещё раз"); tap(b, "2"); tap(a, "1 после 2"); await new Promise(r => setTimeout(r, 700)); tap(a, "1 потом"); await new Promise(r => setTimeout(r, 400)); return got;
  });
  ok(taps.join() === "1,2,1 потом", "нажатия: повтор не проходит, другой заказ работает сразу", taps);

  /* слабый телефон: стекло отключается само, но не с первого рывка и не против выбора человека */
  const fro = await p.evaluate(() => {
    const has = () => document.documentElement.classList.contains("nofrost"), slow = Array(40).fill(60), fine = Array(40).fill(33), r = [];
    setLite("auto"); [1, 2, 3, 4].forEach(() => froJudge(fine)); r.push(has()); froJudge(slow); froJudge(slow); froJudge(fine); froJudge(slow); froJudge(slow); r.push(has()); froJudge(slow); r.push(has());
    setLite("off"); r.push(has()); [1, 2, 3].forEach(() => froJudge(slow)); r.push(has()); setLite("auto"); r.push(has()); return r;
  });
  ok(fro.join() === "false,false,true,false,false,false", "стекло: отключается после трёх медленных прокруток подряд и только в «Авто»", fro);

  /* выручка по дням: быстрый счёт против простого */
  const prem = await p.evaluate(() => {
    const slow = (d, loc) => { const inLc = x => !loc || (x.loc || "main") === loc; return oH().filter(o => +o.st !== 5 && wdOf(o) === d && inLc(o)).reduce((s, o) => s + (+o.p || 0) + (+o.fee || 0), 0) + SC.filter(x => x.st === "sold" && inLc(x) && dayOfMs(+x.at || 0) === d && !O.some(o => o.sc === x.id)).reduce((s, x) => s + (+x.price || 0), 0) };
    const days = [...new Set(oH().map(wdOf))], bad = []; let sum = 0; for (const d of days) for (const l of ["", "main", "net-takoy"]) { const a = slow(d, l), b = premRev(d, l); sum += a; if (a !== b) bad.push([d, l, a, b]) } return { n: days.length, sum, bad: bad.slice(0, 3) };
  });
  ok(prem.n > 3 && prem.sum > 0 && !prem.bad.length, "премии: выручка по дням совпадает с простым пересчётом", prem);

  ok(!s.errors.length, "нет ошибок страницы", s.errors);
  await br.close(); console.log(bad ? "Не прошло: " + bad : "Всё прошло"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1) });
