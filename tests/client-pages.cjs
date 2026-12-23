/* Страницы для клиентов: витрина (vitrina.html) и статус заказа (status.html). База подменена, эмуляторы не нужны.
   Запуск: node tests/client-pages.cjs [папка для снимков] */
const http = require("http"), fs = require("fs"), path = require("path"), { chromium, devices } = require("playwright");
const ROOT = path.resolve(__dirname, ".."), OUT = process.argv[2] || "", TOK = "a1b2c3d4e5f6a1b2c3d4e5f6";
const N = [], ok = (c, m, x) => { N.push(!!c); console.log((c ? "ok   " : "НЕТ  ") + m + (c || x === undefined ? "" : " → " + JSON.stringify(x))); };
const MIME = { html: "text/html", webp: "image/webp", js: "text/javascript" };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(q.url.split("?")[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", MIME[f.split(".").pop()] || "text/plain"); r.end(fs.readFileSync(f)); });
const IMG = ["boot/rose-l", "boot/mint-d", "boot/dusk-d", "boot/peach-l", "boot/lilies", "boot/mist-d", "boot/rose-d", "boot/dusk-l"];
const SHOP = { on: true, name: "Mirflowers", slogan: "Свежие букеты с доставкой по Актау", city: "Актау", wa: "77771234567", ig: "mirflowers", addr: "19А мкр, 107/1", hours: "Ежедневно 10:00–02:00", accent: "#a35a6b",
  items: ["Нежность|18000|Романтика", "Белое облако|24000|Свадьба", "Тюльпаны в вазе|15000|Весна", "Пионы в крафте|21000|Романтика", "Лилии|30000|Свадьба", "Каллы и орхидея|0|Свадьба", "Пионовый букет с эвкалиптом и розой|42000|Романтика", "Ирис|9000|Весна"].map((x, i) => { const [name, price, tag] = x.split("|"); return { id: "i" + i, name, price: +price, tag, desc: "Свежие цветы, упаковка и лента", img: "https://img.test/" + IMG[i] + ".webp", ts: 1e12 - i, hit: i === 0 || i === 3 || i === 6, out: i === 4 }; }),
  reviews: [{ name: "Айгерим", text: "Букет оказался даже красивее, чем на фото. Привезли ровно к назначенному времени." }, { name: "Марат", text: "Заказал жене на годовщину, всё свежее." }] };
const today = new Date().toLocaleDateString("sv-SE"), ORD = { bn: "Нежный рассвет", st: 1, dv: true, shop: "Mirflowers", phone: "777 102 72 92", date: today, time: "15:00", rev: "https://2gis.kz/aktau" };
/* mode: ok | hang (ответа нет) | off (ошибка связи) | none (документа нет) */
const stub = (docs, mode) => `window.__mode=${JSON.stringify(mode)};window.__docs=${JSON.stringify(docs)};window.__sent=[];window.firebase={initializeApp(){},firestore(){const c=n=>({doc:i=>({get:()=>__mode==="hang"?new Promise(()=>{}):__mode==="off"?Promise.reject(new Error("offline")):Promise.resolve({exists:__mode!=="none"&&!!__docs[n+"/"+i],data:()=>__docs[n+"/"+i]}),set:async d=>{__sent.push([n,d])},collection:c}),add:async d=>{__sent.push([n,d])}});return{collection:c}}};`;
(async () => {
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const BASE = "http://127.0.0.1:" + srv.address().port + "/", br = await chromium.launch(), errs = [];
  const open = async (url, { docs = {}, mode = "ok", ctx = devices["iPhone 13"], init, noFb } = {}) => {
    const c = await br.newContext({ ...ctx, reducedMotion: "reduce" }); if (init) await c.addInitScript(init);
    await c.route("https://www.gstatic.com/**", r => noFb ? r.abort() : r.fulfill({ contentType: "text/javascript", body: r.request().url().includes("app-compat") ? stub(docs, mode) : "" }));
    await c.route("https://img.test/**", r => r.fulfill({ path: path.join(ROOT, "assets", new URL(r.request().url()).pathname), contentType: "image/webp" }));
    const p = await c.newPage(); p.on("pageerror", e => errs.push(url + ": " + e.message)); await p.goto(BASE + url, { waitUntil: "domcontentloaded" }); return p; };
  const shot = async (p, n, full) => { if (OUT) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: !!full }); } };
  const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const small = p => p.evaluate(() => [...document.querySelectorAll("button,a,input,select")].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map(e => e.id || e.className || e.textContent));
  const V = { "pubShop/main": SHOP }, S = o => ({ ["pubOrders/" + TOK]: { ...ORD, ...o } });
  const PH = devices["iPhone 13"], SM = { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, DK = { viewport: { width: 1280, height: 820 } };

  for (const [n, ctx] of [["phone", PH], ["small", SM], ["dark", { ...PH, colorScheme: "dark" }], ["desk", DK]]) {
    const p = await open("vitrina.html", { docs: V, ctx }); await p.waitForSelector("#main .it"); await shot(p, "v-" + n, n === "phone"); if (n === "phone") await shot(p, "v-phone-top");
    ok(await wide(p) <= 0, `витрина ${n}: нет прокрутки вбок`, await wide(p)); const sm = await small(p); ok(!sm.length, `витрина ${n}: всё нажимается пальцем (от 44 px)`, sm);
    await p.locator('.chip[data-tag="Весна"]').click(); ok(await p.locator("#main .it").count() === 2 && await p.locator("#pop .it").count() === 0, `витрина ${n}: раздел фильтрует`);
    await p.locator('.chip[data-tag="all"]').click(); await p.locator("#srch").fill("лилии"); ok(await p.locator("#main .it").count() === 1, `витрина ${n}: поиск`); await p.locator("#srch").fill("");
    await p.locator("#main").evaluate(e => scrollTo(0, e.offsetTop + 500)); await p.waitForTimeout(100); await shot(p, "v-" + n + "-scroll");
    await p.locator("#main .it").nth(3).click(); ok(await p.evaluate(() => document.activeElement.id) === "cl", `витрина ${n}: фокус в окне букета`); await shot(p, "v-" + n + "-sheet"); ok(!(await small(p)).length, `букет ${n}: всё нажимается пальцем`, await small(p));
    await p.locator("#o_n").fill("Айгерим"); await p.locator("#o_dv").click(); await p.locator("#o_a").fill("15 мкр"); const h = decodeURIComponent(await p.locator("#o_go").getAttribute("href")); ok(/Айгерим/.test(h) && /15 мкр/.test(h), `букет ${n}: сообщение собрано`);
    await p.locator("#o_go").scrollIntoViewIfNeeded(); await shot(p, "v-" + n + "-form"); if (n === "desk") await p.keyboard.press("Escape"); else await p.locator("#cl").click(); ok(!await p.locator("#sh").isVisible(), `букет ${n}: закрывается`); await p.context().close(); }
  { const p = await open("vitrina.html", { docs: { "pubShop/main": { ...SHOP, accent: "#ffd84d", holOn: true, hol: [{ n: "Новый год", f: "01-01", o: 365 }], banners: [{ img: "https://img.test/boot/peach-d.webp", t: "Новогодняя коллекция", s: "Принимаем предзаказы" }, { img: "https://img.test/boot/rose-d.webp" }] } }, init: () => { localStorage.vl = "kk"; } }); await p.waitForSelector("#main .it");
    ok(await p.locator(".chip").first().innerText() === "Барлығы" && await p.locator(".hol").count() === 1 && await p.locator(".dots i").count() === 2, "витрина: казахский, праздник, баннеры"); ok(await p.locator(".pill.wa").first().evaluate(e => getComputedStyle(e).color) === "rgb(19, 36, 29)", "витрина: на светлом цвете магазина подпись тёмная"); await shot(p, "v-kk"); await p.context().close(); }
  for (const [mode, noFb, n] of [["hang", 0, "нет ответа"], ["off", 0, "нет связи"], ["ok", 1, "база не загрузилась"], ["none", 0, "витрины нет"]]) {
    const p = await open("vitrina.html", { docs: V, mode, noFb }); await p.waitForTimeout(mode === "hang" ? 6500 : 700); const t = await p.locator("body").innerText();
    ok(mode === "hang" ? /ещё загружаются/.test(t) && !/скоро откроется/.test(t) : mode === "none" ? /скоро откроется/.test(t) : /не загрузилась/.test(t) && await p.locator("#again").isVisible(), "витрина, " + n, t.slice(0, 200)); await shot(p, "v-net-" + (noFb ? "nofb" : mode)); await p.context().close(); }

  for (const [n, o, q, ctx] of [["0", { st: 0 }, "", PH], ["1", { st: 1 }, "", PH], ["2-pick", { st: 2, dv: false }, "", SM], ["3-dark", { st: 3 }, "", { ...PH, colorScheme: "dark" }], ["4-rate", { st: 4 }, "&r=1", PH], ["5", { st: 5 }, "", PH], ["1-desk", { st: 1 }, "", DK]]) {
    const p = await open("status.html?t=" + TOK + q, { docs: S(o), ctx }); await p.waitForSelector("h1.st"); await shot(p, "s-" + n); const sm = await small(p);
    ok(await wide(p) <= 0 && !sm.length, `статус ${n}: ширина и кнопки`, [await wide(p), sm]); ok(await p.locator('a.call[href="tel:+77771027292"]').count() === 1, `статус ${n}: «Позвонить»`);
    if (q) { await p.locator('.stars [data-s="5"]').click(); await shot(p, "s-4-stars"); await p.locator("#rsend").click(); await p.waitForSelector("text=Спасибо за оценку"); ok((await p.evaluate(() => __sent))[0][1].s === 5, "статус: оценка отправлена"); await shot(p, "s-4-done"); }
    await p.context().close(); }
  { const p = await open("status.html?t=" + TOK, { docs: S({ st: 1 }) }); await p.waitForSelector("li.c"); await p.evaluate(() => { __mode = "off"; return load(); });
    ok(/Собираем букет/.test(await p.locator("h1.st").innerText()) && /Нет связи/.test(await p.locator("#upd").innerText()), "статус: обрыв связи не стирает показанный статус");
    await p.evaluate(t => { __mode = "ok"; __docs["pubOrders/" + t].st = 2; return load(); }, TOK); ok(/Букет готов/.test(await p.locator("h1.st").innerText()), "статус: новый шаг появляется сам"); await p.context().close(); }
  for (const [mode, noFb, re, n] of [["off", 0, /не загрузился/, "нет связи"], ["ok", 1, /не загрузился/, "база не загрузилась"], ["none", 0, /не найден/, "заказа нет"], ["hang", 0, /ещё загружается/, "нет ответа"]]) {
    const p = await open("status.html?t=" + TOK, { docs: S({}), mode, noFb }); await p.waitForTimeout(mode === "hang" ? 6500 : 700); const t = await p.locator(".sheet").innerText(); ok(re.test(t), "статус, " + n, t); await shot(p, "s-net-" + (noFb ? "nofb" : mode)); await p.context().close(); }
  ok(!errs.length, "ошибок на страницах нет", errs);
  const bad = N.filter(x => !x).length; console.log(bad ? `ИТОГ: не прошло ${bad} из ${N.length}` : `ИТОГ: все ${N.length} проверок прошли`); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("СБОЙ", e.message); process.exit(1); });
