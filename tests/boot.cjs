// Заставка запуска и появление содержимого во всех дизайнах.
// Запуск: эмуляторы подняты, node tests/seed.cjs, затем node tests/boot.cjs. Код выхода 1, если что-то не прошло.
const L = require("./audit-lib.cjs");
let bad = 0;
const ok = (c, t, x) => { console.log((c ? "OK   " : "FAIL ") + t + (c || x === undefined ? "" : " — " + JSON.stringify(x))); if (!c) bad++ };
const gone = p => p.waitForFunction(() => !document.getElementById("bootov"), null, { timeout: 15000 });
/* сколько блоков раздела начали анимацию появления за полсекунды после действия */
const enters = (p, act) => p.evaluate(async a => {
  const hit = new Set(), h = e => { if (/^(mo2in|palrise|palrowin)$/.test(e.animationName)) hit.add(e.target) };
  document.addEventListener("animationstart", h, true); new Function(a)(); await new Promise(r => setTimeout(r, 700)); document.removeEventListener("animationstart", h, true); return hit.size;
}, act);
/* открыть страницу заново и записать, что было на экране */
async function reload(p) {
  await p.reload({ waitUntil: "commit" }); const t0 = Date.now(), says = []; let ent = 0, left = 0;
  await p.waitForSelector("#bootov"); const t1 = Date.now();
  while (Date.now() - t0 < 15000) {
    const r = await p.evaluate(() => { const o = document.getElementById("bootov"); return { on: !!o, out: !!o && o.classList.contains("out"), say: o ? o.querySelector(".mut").textContent : "", n: document.querySelectorAll("#v .mo2").length } });
    if (r.say && !says.includes(r.say)) says.push(r.say);
    if (r.out || !r.on) ent = Math.max(ent, r.n);
    if (!r.on) { left = Date.now() - t1; break }
    await p.waitForTimeout(40);
  }
  return { ms: left, says, ent };
}
async function design(br, k, name) {
  const s = await L.login(br, "owner"), p = s.pg; await p.evaluate(x => setV5(x), k); await p.waitForTimeout(500);
  await p.evaluate(() => sessionStorage.removeItem("bootShown"));
  const a = await reload(p); ok(a.ms >= 1600 && a.ms < 8000, name + ": первая заставка видна целиком и уходит", a);
  ok(a.ent > 0, name + ": главная появляется после заставки, а не под ней", a);
  ok(a.says.includes("Готово"), name + ": надпись доходит до «Готово»", a.says);
  const b = await reload(p); ok(b.ms >= 800 && b.ms < 8000, name + ": при обновлении страницы заставка тоже есть", b);
  await p.waitForTimeout(700);
  for (const t of ["orders", "chats", "stock", "fin", "sched", "set", ...(k === "pal" ? [] : ["fl"])/* «Сборку» в «Палитре» проверяет palitra.cjs: у неё своё появление */, "home"]) { const n = await enters(p, `tab="${t}";draw()`); ok(n > 0, name + ", " + t + ": содержимое появляется при переходе", n) }
  ok(await enters(p, "draw()") === 0, name + ": обычное обновление данных экран не дёргает");
  await p.evaluate(() => { tab = "set"; SETS = "look"; draw() }); await p.waitForTimeout(900);
  ok(await enters(p, 'setSec((SETSEC().find(x => x[0] !== "look") || [])[0])') > 0, name + ": подраздел настроек появляется");
  await p.evaluate(() => { tab = "stock"; draw() }); await p.waitForTimeout(900);
  ok(await p.evaluate(async () => { tab = "show"; draw(); await new Promise(r => setTimeout(r, 120)); const g = document.querySelector("#v>.gtab"); return !!g && !g.classList.contains("mo2") }), name + ": переключатель вкладок стоит на месте");
  ok(!s.errors.length, name + ": нет ошибок страницы", s.errors); await s.ctx.close();
}
async function calm(br) {
  const s = await L.login(br, "owner"), p = s.pg; await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => { sessionStorage.removeItem("bootShown"); localStorage.setItem("lang", "kk") });
  await p.addInitScript(() => localStorage.setItem("lang", "kk"));
  const r = await reload(p); ok(r.ms < 1600 && r.ent === 0, "«меньше движения»: заставка короткая, без перемещений", r);
  ok(r.says.length > 0 && r.says.every(x => /Қосыл|Кіру|Дүкен|Тапсырыс|Дайын/.test(x)), "казахский: надписи на казахском", r.says);
  await s.ctx.close();
  /* вход без сети к базе: заставка не висит вечно, и под ней виден экран входа */
  const c = await br.newContext({ viewport: { width: 390, height: 844 } }), q = await c.newPage(); await q.goto(L.BASE); await gone(q);
  ok(await q.locator("input[type=email]").first().isVisible(), "до входа: заставка уходит, виден экран входа"); await c.close();
}
(async () => {
  const br = await L.chromium.launch(); L.serve();
  await Promise.all([design(br, "", "Bento"), design(br, "b3", "Bento 3.0"), design(br, "pal", "Палитра")]); await calm(br);
  await br.close(); console.log(bad ? "Не прошло: " + bad : "Всё прошло"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1) });
