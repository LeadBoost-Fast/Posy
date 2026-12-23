// Заставка запуска и появление содержимого во всех дизайнах.
// Запуск: эмуляторы подняты, node tests/seed.cjs, затем node tests/boot.cjs. Код выхода 1, если что-то не прошло.
const L = require("./audit-lib.cjs");
let bad = 0;
const ok = (c, t, x) => { console.log((c ? "OK   " : "FAIL ") + t + (c || x === undefined ? "" : " — " + JSON.stringify(x))); if (!c) bad++ };
const gone = p => p.waitForFunction(() => !document.getElementById("bootov"), null, { timeout: 15000 });
/* сколько блоков раздела начали анимацию появления после действия. На загруженной машине кадр может прийти поздно, поэтому появления ждём до 5 с; отсутствие анимации (calm) проверяем 0,7 с */
const enters = (p, act, calm) => p.evaluate(async ([a, calm]) => {
  const hit = new Set(), h = e => { if (/^(mo2in|palrise|palrowin)$/.test(e.animationName)) hit.add(e.target) };
  document.addEventListener("animationstart", h, true); new Function(a)(); const t0 = performance.now(); while (performance.now() - t0 < (calm ? 700 : 5000) && (calm || !hit.size)) await new Promise(r => setTimeout(r, 60)); document.removeEventListener("animationstart", h, true); return hit.size;
}, [act, !!calm]);
/* дождаться, пока анимации прошлого перехода закончатся */
const settle = p => p.waitForFunction(() => !document.querySelector("#v .mo2") && !document.getAnimations().some(a => /^(mo2in|palrise|palrowin)$/.test(a.animationName) && a.playState === "running"), null, { timeout: 8000 });
/* открыть страницу заново и записать, что было на экране */
async function reload(p) {
  await p.reload({ waitUntil: "commit" }); const t0 = Date.now(), says = []; let ent = 0, left = 0, ready = 0, still = false;
  await p.waitForSelector("#bootov"); const t1 = Date.now();
  while (Date.now() - t0 < 15000) {
    const r = await p.evaluate(() => { const o = document.getElementById("bootov"); return { on: !!o, still: !!o && o.classList.contains("still"), ready: !document.querySelector("#v .boot,#v .ldv[aria-busy]"), out: !!o && o.classList.contains("out"), say: o ? o.querySelector(".mut").textContent : "", n: document.querySelectorAll("#v .mo2").length } });
    if (r.say && !says.includes(r.say)) says.push(r.say);
    if (r.still) still = true; if (r.ready && !ready) ready = Date.now() - t1;
    if (r.out || !r.on) ent = Math.max(ent, r.n);
    if (!r.on) { left = Date.now() - t1; break }
    await p.waitForTimeout(40);
  }
  return { ms: left, lag: left - ready, still, says, ent };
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
  await settle(p); ok(await enters(p, "draw()", true) === 0, name + ": обычное обновление данных экран не дёргает");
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
  const r = await reload(p); ok(r.still && r.ent === 0 && (r.ms < 1600 || r.lag < 1000)/* на медленной машине данные идут дольше самой заставки: тогда важно, что она ушла сразу после них */, "«меньше движения»: заставка короткая, без перемещений", r);
  ok(r.says.length > 0 && r.says.every(x => /Қосыл|Кіру|Дүкен|Тапсырыс|Дайын/.test(x)), "казахский: надписи на казахском", r.says);
  await s.ctx.close();
  /* вход без сети к базе: заставка не висит вечно, и под ней виден экран входа */
  const c = await br.newContext({ viewport: { width: 390, height: 844 } }), q = await c.newPage(); await q.goto(L.BASE); await gone(q);
  ok(await q.locator("input[type=email]").first().isVisible(), "до входа: заставка уходит, виден экран входа"); await c.close();
}
/* у каждой палитры Bento своя заставка: фото загрузилось, надпись и цветок читаются на фоне */
async function palettes(br) {
  const lum = h => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }, n = parseInt(h.slice(1), 16); return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
  const c0 = await br.newContext(), p0 = await c0.newPage(); await p0.goto(L.BASE); const [names, own] = await p0.evaluate(() => [PZN, Object.keys(BOOTP)]); await c0.close();
  ok(names.every(n => own.includes(n)), "заставка есть для каждой палитры", names.filter(n => !own.includes(n)));
  const seen = new Set(), one = async (n, t, v5) => {
    const c = await br.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), er = []; p.on("pageerror", e => er.push(e.message));
    await p.addInitScript(([p, t, v5]) => { localStorage.setItem("th", JSON.stringify({ p, v5, g1: 1, pz1: 1, ui: "g" })); localStorage.setItem("t", t) }, [n, t, v5]);
    await p.goto(L.BASE, { waitUntil: "commit" }); await p.waitForSelector("#bootov .bkf.in", { state: "attached", timeout: 15000 });
    const r = await p.evaluate(() => { const g = k => document.documentElement.style.getPropertyValue(k).trim(); return { src: document.querySelector("#bootov .bkf").getAttribute("src"), w: document.querySelector("#bootov .bkf").naturalWidth, bg: g("--bbg"), fg: g("--bfg"), ac: g("--bac"), art: document.querySelectorAll("#bootov .fl6 .pl").length } });
    await c.close(); return { ...r, er };
  };
  for (const n of names) for (const [t, x] of await Promise.all(["light", "dark"].map(async t => [t, await one(n, t)]))) {
    ok(x.w > 0 && x.art > 0 && !x.er.length && !seen.has(x.src) && cr(x.bg, x.fg) >= 7 && cr(x.bg, x.ac) >= 3 && (lum(x.bg) > .3) === (t === "light"), "заставка «" + n + "», " + (t === "light" ? "светлая" : "тёмная"), x); seen.add(x.src);
  }
  ok((await one("Мята", "light", "pal")).src.includes("lilies"), "дизайн «Палитра»: на заставке лилии");
}
(async () => {
  const br = await L.chromium.launch(); L.serve();
  await Promise.all([design(br, "", "Bento"), design(br, "b3", "Bento 3.0"), design(br, "pal", "Палитра")]); await calm(br); await palettes(br);
  await br.close(); console.log(bad ? "Не прошло: " + bad : "Всё прошло"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1) });
