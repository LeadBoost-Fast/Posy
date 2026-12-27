// Заставка запуска, появление содержимого и фоны: одна картинка на заставке, входе и внутри.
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
/* оба дизайна: Bento (основной, v5 пусто) и «Палитра» */
const NAME = { "": "Bento", pal: "Палитра" };
async function sections(br, v5) {
  const name = NAME[v5], s = await L.login(br, "owner"), p = s.pg; await p.evaluate(k => setV5(k), v5); await p.waitForTimeout(500);
  await p.evaluate(() => sessionStorage.removeItem("bootShown"));
  const a = await reload(p); ok(a.ms >= 1600 && a.ms < 8000, name + ": первая заставка видна целиком и уходит", a);
  ok(a.ent > 0, name + ": главная появляется после заставки, а не под ней", a);
  ok(a.says.includes("Готово"), name + ": надпись доходит до «Готово»", a.says);
  const b = await reload(p); ok(b.ms >= 800 && b.ms < 8000, name + ": при обновлении страницы заставка тоже есть", b);
  await p.waitForTimeout(700);
  for (const t of ["orders", "chats", "stock", "fin", "sched", "set"/* «Сборку» проверяет palitra.cjs: у неё своё появление */, "home"]) { const n = await enters(p, `tab="${t}";draw()`); ok(n > 0, name + ", " + t + ": содержимое появляется при переходе", n) }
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
/* каждый фон, светлый и тёмный, на телефоне и мониторе: на заставке и на входе одно и то же фото, оно загрузилось, надпись и цветок читаются */
async function backgrounds(br) {
  const lum = h => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }, n = parseInt(h.slice(1), 16); return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) }, cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
  const c0 = await br.newContext(), p0 = await c0.newPage(); await p0.goto(L.BASE); const names = await p0.evaluate(() => Object.keys(FON).filter(k => k !== "own")); await c0.close();
  ok(names.length === 6, "фонов шесть", names);
  const seen = new Set(), one = async (n, t, viewport) => {
    const c = await br.newContext({ viewport }), p = await c.newPage(), er = []; p.on("pageerror", e => er.push(e.message));
    await p.addInitScript(([bg, t]) => { localStorage.setItem("th", JSON.stringify({ bg })); localStorage.setItem("t", t) }, [n, t]);
    await p.goto(L.BASE, { waitUntil: "commit" }); await p.waitForSelector("#bootov .bkf.in", { state: "attached", timeout: 15000 });
    const r = await p.evaluate(() => { const g = k => document.documentElement.style.getPropertyValue(k).trim(), i = document.querySelector("#bootov .bkf"); return { src: i.getAttribute("src"), w: i.naturalWidth, bg: g("--bbg"), fg: g("--bfg"), ac: g("--bac"), bt: g("--fbt"), art: document.querySelectorAll("#bootov .fl6 .pl").length } });
    await p.locator("#em").waitFor(); r.login = await p.evaluate(() => getComputedStyle(document.querySelector(".lgw")).backgroundImage);
    await c.close(); return { ...r, er };
  };
  for (const n of names) for (const [t, size, x] of await Promise.all([["light", { width: 390, height: 844 }], ["dark", { width: 390, height: 844 }], ["light", { width: 1440, height: 900 }], ["dark", { width: 1440, height: 900 }]].map(async ([t, z]) => [t, z.width, await one(n, t, z)]))) {
    ok(x.w >= (size > 900 ? 2400 : 1000) && x.art > 0 && !x.er.length && !seen.has(x.src) && x.login.includes(x.src) && cr(x.bg, x.fg) >= 7 && cr(x.bg, x.ac) >= 3 && cr(x.bt, "#ffffff") >= 5 && (lum(x.bg) > .3) === (t === "light"), "фон «" + n + "», " + (t === "light" ? "светлый" : "тёмный") + ", " + size, x); seen.add(x.src);
  }
}
const ok0 = ok, cr1 = h => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }, n = parseInt(h.slice(1), 16); return 1.05 / (.2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) + .05) };
/* внутри сайта то же фото; выбор, яркость и своё фото живут после перезагрузки */
async function choose(br, v5) {
  const s = await L.login(br, "owner"), p = s.pg, ok = (c, t, x) => ok0(c, NAME[v5] + ", " + t, x); await p.evaluate(k => setV5(k), v5); await p.waitForTimeout(500);
  const inside = () => p.evaluate(() => { const b = document.getElementById("palbg"); return (b ? getComputedStyle(b) : getComputedStyle(document.body, "::before")).backgroundImage });
  /* плотность вуали: у «Палитры» отдельный слой, у Bento цвет подложки поверх картинки (последнее число — непрозрачность самого светлого места) */
  const veil = () => p.evaluate(() => { const b = document.getElementById("palbg"); return b ? +getComputedStyle(b, "::after").opacity : Math.min(...[...getComputedStyle(document.body, "::before").backgroundImage.split("url(")[0].matchAll(/\/ ([\d.]+)\)/g)].map(m => +m[1])) });
  await p.evaluate(() => { tab = "set"; SETS = "look"; draw() }); await p.locator('[data-fon="gort"]').click(); await p.waitForTimeout(900);
  ok((await inside()).includes("gort-l") && await p.evaluate(() => document.querySelector('[data-fon="gort"]').getAttribute("aria-pressed") === "true"), "настройки: фон меняется сразу и отмечен", await inside());
  const btn = () => p.evaluate(() => { const e = document.createElement("button"); e.className = "btn"; document.getElementById("v").append(e); const c = getComputedStyle(e).backgroundColor, h = "#" + (c.match(/\d+/g) || []).slice(0, 3).map(x => (+x).toString(16).padStart(2, "0")).join(""); e.remove(); return [h, fonGet().c[4].toLowerCase()] });
  const b0 = await btn(); ok(b0[0] === b0[1], "кнопки в цвет фона", b0);
  const v0 = await veil(); await p.evaluate(() => { const r = document.getElementById("fonbr"); r.value = 30; r.dispatchEvent(new Event("input")) }); ok(await veil() > v0, "яркость: меньше яркость, плотнее вуаль");
  await p.evaluate(() => setTh("dark")); await p.waitForTimeout(600); ok((await inside()).includes("gort-d"), "тёмная тема: тёмный вид того же фона");
  await reload(p); ok(/fon\/gort-/.test(await inside())/* тему при каждом открытии задаёт сама проверка входа */ && await p.evaluate(() => thGet().br === 30), "после перезагрузки выбор на месте", [await inside(), await p.evaluate(() => STO.get("th"))]);
  await p.evaluate(() => { tab = "set"; SETS = "look"; draw() }); await p.locator("[data-fonph]").setInputFiles(require("path").join(__dirname, "..", "assets", "fon", "roza-l-s.webp")); await p.waitForFunction(() => thGet().bg === "own", null, { timeout: 8000 });
  ok((await inside()).includes("data:image/jpeg"), "своё фото стало фоном"); await p.waitForTimeout(500);
  const b1 = await btn(); ok(b1[0] === b1[1] && b1[0] !== b0[0] && cr1(b1[0]) >= 5, "кнопки в цвет своего фото, белая надпись читается", b1);
  await p.reload({ waitUntil: "commit" }); await p.waitForSelector("#bootov .bkf.in", { state: "attached" }); ok(await p.evaluate(() => document.querySelector("#bootov .bkf").src.startsWith("data:image/jpeg")), "своё фото и на заставке"); await gone(p);
  await p.waitForFunction(() => typeof S !== "undefined" && S && O.length); await p.evaluate(() => { tab = "set"; SETS = "look"; draw() }); await p.locator('[data-fon="-"]').click(); await p.waitForTimeout(500);
  ok(/fon\/pion-/.test(await inside()) && !await p.locator('[data-fon="own"]').count(), "своё фото удалено, снова первый фон", [(await inside()).slice(0, 90), await p.evaluate(() => STO.get("th")), await p.locator('[data-fon="own"]').count()]); ok(!s.errors.length, "выбор фона: нет ошибок страницы", s.errors); await s.ctx.close();
}
(async () => {
  const br = await L.chromium.launch(); L.serve();
  await Promise.all([sections(br, ""), sections(br, "pal")]); await Promise.all([choose(br, ""), choose(br, "pal")]); await calm(br); await backgrounds(br);
  await br.close(); console.log(bad ? "Не прошло: " + bad : "Всё прошло"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1) });
