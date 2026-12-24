// Загрузка и пустота: пока база не ответила, ни один раздел не показывает ложный ноль или «пусто».
// Запуск (эмуляторы подняты, база залита node tests/seed.cjs):  node tests/loading.cjs [silent|slow|offline|cache|empty|one|kk ...]
//   silent — база молчит; slow — отвечает через 5 с; offline — связи нет; cache — показано сохранённое, сервер ещё не ответил;
//   empty — новый магазин, данных правда нет; one — не пришла только одна подписка. Без параметров — все. Код выхода 1, если что-то не прошло.
require("./bento-first.cjs");
const L = require("./audit-lib.cjs"), fs = require("fs"), path = require("path");
const { user, put, flush } = require("./seed.cjs");
const SH = path.join(L.OUT, "loading"); fs.mkdirSync(SH, { recursive: true });
let bad = 0, good = 0; const ok = (v, n, d) => { if (v) good++; else bad++; console.log((v ? "OK   " : "FAIL ") + n + (v || !d ? "" : " — " + d)); };
const ROLES = ["owner", "admin", "operator", "florist", "assistant", "courier"], FSRE = /(127\.0\.0\.1|localhost):8080/;
// Утверждения «пусто» и нули ищем своим списком, а не списком сайта: иначе проверка повторит его ошибку
const lies = t => t.split(/\n|\t/).map(x => x.trim()).filter(x => /(^|[\s·(:])0([\s\u00a0]?(₸|мин|позиц\S*|ед\.?))?(?=$|[\s\u00a0·).])/.test(x) || /(пока|ещё|данных|заказов|доставок|дел|диалогов|отчётов) (нет|не было)\b|нет (данных|заказов|доставок|неуспешных|принятых)|не (найден|нашл)|пуст[оаы]?([\s.!]|$)|вс[её] (сделано|спокойно|в порядке)|^никого|появятся|пока тихо|не подключено:|без места на карте|выключена$/i.test(x));
// тексты-подсказки, которые не говорят о данных магазина
const HINT = /Вернуть|Нажмите на клетку|цифры внизу|Как только связь появится|Курьеру видны/;

async function open(br, role, o = {}) {
  L.serve();
  const ctx = o.ctx || await br.newContext({ viewport: L.SIZES[o.size || "phone"], isMobile: (o.size || "phone") === "phone" }), pg = await ctx.newPage(), errs = [], net = { ms: 0 };
  /* сайт сам перезагрузил страницу посреди проверки: пишем причину, иначе в журнале остаётся только «context was destroyed» */
  let opened = 0; pg.on("framenavigated", async f => { if (f === pg.mainFrame() && opened++) console.log("страница перезагружена, " + role + ": " + await pg.evaluate(() => JSON.stringify({ fsReset: localStorage.fsReset, autoRl: localStorage.autoRl, bootRl: sessionStorage.bootRl, diag: localStorage.hangDiag })).catch(e => e.message)); });
  pg.on("pageerror", e => errs.push(e.message)); pg.on("dialog", d => d.accept());
  await ctx.route(FSRE, async r => { if (net.ms) await new Promise(x => setTimeout(x, net.ms)); r.continue().catch(() => {}); });
  await pg.addInitScript(lang => { try { localStorage.setItem("wlSkip", "1"); localStorage.setItem("lang", lang); } catch (e) {} }, o.lang || "ru");
  await pg.goto(L.BASE); await pg.waitForFunction(() => document.querySelector("input[type=email]"), null, { timeout: 20000 });
  if (o.before) await pg.evaluate(o.before, o.arg);
  await pg.locator("input[type=email]").first().fill(L.ROLES[role] || role); await pg.locator("input[type=password]").first().fill("secret12");
  await pg.locator("form button[type=submit], button:has-text('Войти'), button:has-text('Кіру')").first().click();
  await pg.waitForFunction(() => typeof S !== "undefined" && S && window.TALL, null, { timeout: 25000 });
  return { ctx, pg, errs, net };
}
const tabs = pg => pg.evaluate(() => TALL.map(t => t[0]));
const see = (pg, t) => pg.evaluate(async t => { tab = t; draw(); await new Promise(r => setTimeout(r, 60)); const v = document.getElementById("v"); return { t: v.innerText, sk: v.querySelectorAll(".ldsk").length, wait: !!v.querySelector("[aria-busy]"), st: !!v.querySelector(".ldst"), off: !!v.querySelector(".ldoff") }; }, t);
const FREE = ["help", "set", "tpl", "me"];

const T = {
  // база молчит
  async silent(br) {
    await Promise.all([...ROLES.map(r => [r, "phone"]), ["owner", "laptop"]].map(async ([role, size]) => {
      const { ctx, pg, errs } = await open(br, role, { size, before: () => { for (const C of [firebase.firestore.Query, firebase.firestore.DocumentReference]) C.prototype.onSnapshot = () => () => {}; } });
      const out = [];
      for (const t of await tabs(pg)) { const s = await see(pg, t), l = lies(s.t).filter(x => !HINT.test(x)); if (l.length) out.push(t + ": " + l.slice(0, 3).join(" / ")); else if (!s.sk && !FREE.includes(t)) out.push(t + ": нет заготовки"); if (role === "owner" && ["home", "orders", "fin", "stock"].includes(t)) { await pg.waitForTimeout(450); await pg.screenshot({ path: path.join(SH, `silent-${size}-${t}.png`) }); } }
      // подразделы настроек: там переключатели, и неверное «выключено» опаснее нуля
      if (["owner", "admin"].includes(role)) for (const k of await pg.evaluate(() => SETSEC().map(x => x[0]))) { await pg.evaluate(k => { SETS = k; }, k); const s = await see(pg, "set"); if (!["look", "notif"].includes(k) && !s.wait) out.push("настройки/" + k + ": нет заготовки"); }
      ok(!out.length, `база молчит, ${role} (${size})`, out.join("; ")); ok(!errs.length, `без ошибок JS, ${role} (${size})`, errs.slice(0, 2).join("; ")); await ctx.close();
    }));
  },
  // база отвечает через 5 секунд
  async slow(br) {
    await Promise.all(["owner", "florist", "courier"].map(async role => {
      const { ctx, pg, net } = await open(br, role, { before: () => { window.__h = []; const q = new MutationObserver(() => { const v = document.getElementById("v"); if (v) window.__h.push([v.innerText, typeof O !== "undefined" && LDS.orders]); }); q.observe(document.body, { childList: true, subtree: true, characterData: true }); } });
      net.ms = 5000; await pg.waitForFunction(() => LDS.orders === "ok" && !Object.values(LDS).includes("wait"), null, { timeout: 45000 }); net.ms = 0; await pg.waitForTimeout(900);
      const h = await pg.evaluate(() => window.__h.filter(x => x[1] === "wait").map(x => x[0])), l = [...new Set(h.flatMap(lies))].filter(x => !HINT.test(x));
      ok(h.length > 0 && !l.length, `медленно, ${role}: до ответа ложного нет (кадров ${h.length})`, l.slice(0, 4).join(" / "));
      const left = []; for (const t of await tabs(pg)) { const s = await see(pg, t); if (s.sk || s.wait || s.st || s.off) { let z = s; for (let i = 0; i < 25 && (z.sk || z.wait || z.st || z.off); i++) { await pg.waitForTimeout(800); z = await see(pg, t); } if (z.sk || z.wait || z.st || z.off) left.push(t + " " + await pg.evaluate(() => Object.entries(LDS).filter(x => x[1] !== "ok").join(" "))); } }
      ok(!left.length, `медленно, ${role}: после ответа заготовок не осталось`, left.join(", ")); await ctx.close();
    }));
  },
  // казахский: тексты загрузки переведены
  async kk(br) {
    const { ctx, pg } = await open(br, "owner", { lang: "kk", before: () => { for (const C of [firebase.firestore.Query, firebase.firestore.DocumentReference]) C.prototype.onSnapshot = () => () => {}; } });
    const s = await see(pg, "stock"); ok(/Деректер жүктелуде/.test(s.t) && !/Загружаем/.test(s.t), "казахский: «Загружаем данные…» переведено", s.t.slice(0, 80)); await ctx.close();
  },
  // связи нет, на телефоне ничего не сохранено; потом связь вернулась
  async offline(br) {
    const { ctx: c2, pg: p2 } = await open(br, "operator", { before: () => { for (const C of [firebase.firestore.Query, firebase.firestore.DocumentReference]) { const o = C.prototype.onSnapshot; C.prototype.onSnapshot = function (...a) { if (!window.__cut) { window.__cut = 1; firebase.firestore().disableNetwork(); } return o.apply(this, a); }; } } });
    await p2.waitForFunction(() => LDS.orders === "off", null, { timeout: 20000 }); await p2.waitForTimeout(400);
    const out = []; for (const t of await tabs(p2)) { const s = await see(p2, t), l = lies(s.t).filter(x => !HINT.test(x)); if (l.length) out.push(t + ": " + l.slice(0, 3).join(" / ")); }
    ok(!out.length, "нет связи: ложных нулей и «пусто» нет", out.join("; "));
    const s = await see(p2, "orders"); ok(s.off, "нет связи: «Заказы» говорят об этом прямо"); await p2.waitForTimeout(900); await p2.screenshot({ path: path.join(SH, "offline-orders.png") });
    await p2.evaluate(() => firebase.firestore().enableNetwork()); await p2.waitForFunction(() => LDS.orders === "ok" && !Object.values(LDS).some(x => x === "off" || x === "wait"), null, { timeout: 30000 }).catch(() => {}); await p2.waitForTimeout(600);
    const b = await p2.evaluate(() => Object.entries(LDS).filter(x => x[1] !== "ok").map(x => x.join("="))); ok(!b.length, "связь вернулась: все подписки ожили сами, и пустые тоже", b.join(", "));
    const z = await see(p2, "orders"); ok(!z.off && !z.sk, "связь вернулась: «Заказы» показаны"); await c2.close();
  },
  // Firestore показал сохранённое, сервер ещё не подтвердил. На сайте память телефона выключена (cacheV=3), поэтому состояние ставим сами:
  // вчерашние заказы есть, сегодняшних ещё нет — «0 сегодня» нельзя выдавать за правду
  async cache(br) {
    const { ctx, pg } = await open(br, "operator"); await pg.waitForFunction(() => LDS.orders === "ok" && !Object.values(LDS).includes("wait"), null, { timeout: 30000 }); await pg.waitForTimeout(1200);
    await pg.evaluate(() => { subs.forEach(f => f()); subs = []; for (const k in LDS) LDS[k] = "cache"; const t = today(); O = O.filter(o => o.date < t); });
    const s = await see(pg, "orders"); ok(s.st && /Обновляем данные/.test(s.t) && await pg.evaluate(() => !!document.querySelector("#v .og .card,#v .og [data-id]")), "сохранённые заказы видны, с пометкой «Обновляем данные…»", s.t.slice(0, 120));
    const h = await see(pg, "home"), l = lies(h.t).filter(x => !HINT.test(x)); await pg.waitForTimeout(900); ok(h.st && !l.length, "главная по сохранённым данным: ложных нулей нет", l.slice(0, 4).join(" / ")); await pg.screenshot({ path: path.join(SH, "cache-home.png") });
    await pg.evaluate(() => { for (const k in LDS) LDS[k] = "ok"; }); const z = await see(pg, "home"); ok(!z.st && !z.sk, "после ответа сервера пометка исчезла"); await ctx.close();
  },
  // новый магазин: данных правда нет — «пусто» должно быть, заготовок быть не должно
  async empty(br) {
    const u = await user("pusto@x.kz"); put("members/" + u, { shop: "pusto" }); put("shops/pusto", { name: "Пустой", ownerUid: u, owner: u }); put("shops/pusto/staff/" + u, { name: "Новый", email: "pusto@x.kz", role: "owner", active: true }); put("shops/pusto/settings/main", { name: "Пустой", setupDone: true }); await flush();
    const { ctx, pg } = await open(br, "pusto@x.kz"); await pg.waitForFunction(() => !Object.values(LDS).includes("wait"), null, { timeout: 30000 }).catch(() => {}); await pg.waitForTimeout(700);
    const left = [], st = await pg.evaluate(() => Object.entries(LDS).filter(x => x[1] !== "ok").map(x => x.join("="))); // «Финансы» при первом открытии сами запрашивают период: заготовка на миг честная, но обязана исчезнуть
    for (const t of await tabs(pg)) { let s = await see(pg, t); for (let i = 0; i < 15 && (s.sk || s.wait || s.st || s.off); i++) { await pg.waitForTimeout(400); s = await see(pg, t); } if (s.sk || s.wait || s.st || s.off) left.push(t); }
    ok(!left.length && !st.length, "пустой магазин: заготовок нет", left.join(", ") + " | " + st.join(", "));
    ok(/Ничего не найдено/.test((await see(pg, "orders")).t), "пустой магазин: «Заказы» честно пустые"); ok(/0 ₸/.test((await see(pg, "fin")).t.replace(/\u00a0/g, " ")), "пустой магазин: «Финансы» честно 0 ₸"); await ctx.close();
  },
  // «Финансы»: списания грузятся отдельно и раздел не держат; «Связь медленная» считается от начала ожидания, а не от входа; уход заготовки
  async fin(br) {
    const { ctx, pg, errs } = await open(br, "owner"); await pg.waitForFunction(() => LDS.orders === "ok" && !Object.values(LDS).includes("wait") && !document.querySelector("#bootov"), null, { timeout: 30000 }); await pg.waitForTimeout(600);
    const look = () => pg.evaluate(() => { const v = document.getElementById("v"), row = n => { const e = [...v.querySelectorAll(".ln")].find(x => x.innerText.includes(n)); return e ? e.querySelector("b").innerText.trim() : null; }; return { busy: !!v.querySelector("[aria-busy]"), rev: row("Выручка (полученные"), net: row("Чистая прибыль"), wo: row("Списано со склада"), t: v.innerText }; });
    await pg.evaluate(() => { const f = window.__st = {}; const G = firebase.firestore.Query.prototype.get; firebase.firestore.Query.prototype.get = function () { return f.hang ? new Promise((y, n) => { f.no = n; f.yes = () => G.call(this).then(y, n); }) : G.call(this); }; tab = "fin"; draw(); });
    await pg.waitForFunction(() => HPN === 0 && !FWO.ld && !document.querySelector("#v [aria-busy]"), null, { timeout: 15000 }); await pg.evaluate(() => { window.__st.hang = 1; FWO.k = ""; draw(); });
    await pg.waitForTimeout(300); let s = await look(); ok(!s.busy && /\d/.test(s.rev || ""), "списания не ответили: «Финансы» всё равно показаны", JSON.stringify([s.busy, s.rev])); ok(s.net === "" && s.wo === "", "чистая прибыль ждёт списаний, неверного числа нет", s.net + " / " + s.wo);
    await pg.evaluate(() => { window.__st.no(new Error("нет ответа")); }); await pg.waitForTimeout(300); s = await look(); ok(s.net === "—" && /не загрузилось/.test(s.wo || ""), "списания не загрузились: так и сказано", s.net + " / " + s.wo);
    await pg.evaluate(() => { window.__st.hang = 0; document.querySelector('[data-a="fin_wo"]').click(); }); await pg.waitForFunction(() => !FWO.ld && !FWO.err, null, { timeout: 10000 }); await pg.waitForTimeout(200); s = await look(); ok(/\d/.test(s.net || ""), "повтор: чистая прибыль посчитана", s.net);
    const say = async (ms, h) => { await pg.evaluate(([ms, h]) => { LDT = Date.now() - 6e5; for (const k in LDA) LDA[k] = Date.now() - 6e5; HPN = 1; HPT = Date.now() - ms; draw(); }, [ms, h]); await pg.waitForTimeout(150); return look(); };
    s = await say(0); ok(s.busy && /Загружаем данные/.test(s.t) && !/Связь медленная/.test(s.t), "давно вошли, история грузится только что: связь медленной не названа"); s = await say(8000); ok(/Связь медленная/.test(s.t) && !/Повторить/.test(s.t), "ждём 8 с: связь медленная"); s = await say(16000); ok(/Связь медленная/.test(s.t) && /Повторить/.test(s.t), "ждём 16 с: есть «Повторить»");
    const g = await pg.evaluate(async () => { HPN = 0; draw(); const x = document.querySelector("#v>.ldx"), r = { on: !!x, hid: x && x.getAttribute("aria-hidden") === "true" && !x.hasAttribute("aria-busy") && !x.querySelector("[id],[role]"), h: [...document.querySelectorAll("#v>*")].some(e => !e.classList.contains("ldx") && e.innerText.includes("Выручка")) }; await new Promise(r => setTimeout(r, 650)); r.left = !!document.querySelector(".ldx"); return r; });
    ok(g.on && g.hid && g.h && !g.left, "данные пришли: заготовка растворяется и убирается", JSON.stringify(g));
    const still = await pg.evaluate(() => { const t = thGet(); t.anim = 0; STO.set("th", JSON.stringify(t)); HPN = 1; HPT = Date.now(); draw(); HPN = 0; draw(); return !document.querySelector(".ldx"); }); ok(still, "анимации выключены: замена сразу"); ok(!errs.length, "«Финансы»: без ошибок JS", errs.join("; ")); await ctx.close();
  },
  // бесплатный лимит базы: при входе не читаем полный журнал, отметки и посетителей, они грузятся в своих разделах
  async reads(br) {
    const old = Date.now() - 3 * 864e5;
    await Promise.all(Array.from({ length: 30 }, (_, i) => fetch(`http://127.0.0.1:8080/v1/projects/mirflowersbase/databases/(default)/documents/activityLogs/rd${i}`, { method: "PATCH", headers: { "content-type": "application/json", Authorization: "Bearer owner" }, body: JSON.stringify({ fields: { ts: { timestampValue: new Date(old + i).toISOString() }, act: { stringValue: "Старая запись" }, by: { stringValue: "x" } } }) })));
    const { ctx, pg, errs } = await open(br, "owner"); await pg.waitForFunction(() => LDS.logs === "ok" && LDS.orders === "ok", null, { timeout: 30000 }); await pg.waitForTimeout(800);
    const cnt = () => pg.evaluate(() => ({ old: LG.filter(x => x.act === "Старая запись").length, seen: LDS.jrSeen || "", vis: LDS.visits || "" })), a = await cnt();
    ok(a.old === 0 && !a.seen && !a.vis, "вход владельца: старый журнал, отметки и посетители не читаются", JSON.stringify(a));
    await pg.evaluate(() => { tab = "jr"; draw(); }); await pg.waitForFunction(() => LDS.jrSeen === "ok" && LG.some(x => x.act === "Старая запись"), null, { timeout: 15000 }).catch(() => {});
    await pg.evaluate(() => { tab = "show"; draw(); }); await pg.waitForFunction(() => LDS.visits === "ok", null, { timeout: 15000 }).catch(() => {}); const b = await cnt();
    ok(b.old > 0 && b.seen === "ok" && b.vis === "ok" && !errs.length, "«Журнал» и «Витрина» догружают своё, когда их открыли", JSON.stringify(b) + errs.join("|")); await ctx.close();
  },
  // не пришла только одна подписка: раздел, которому она нужна, не выдаёт её отсутствие за пустоту
  async one(br) {
    const VARS = { staff: "SF={}", orders: "O=[],OX=new Map()", inventory: "INV=[],INV0=[]", gallery: "GLR=[]", bouquets: "BQ=[]", customers: "CU={}", showcase: "SC=[]", invcost: "CST={},INV=invM()", presence: "PRS=[]", deals: "DL=[]", leads: "LD=[]", logs: "LG=[]", expenses: "EX=[]", locations: "LC=[]", shiftLog: "SLG=[]", shifts: "SHL=[]", stockReqs: "SQ=[]", settings: "SH={}", team: "TCM=[]", reports: "RP=[]", chats: "CHS=[]" };
    await Promise.all(ROLES.map(async role => {
      const { ctx, pg } = await open(br, role); await pg.waitForFunction(() => LDS.orders === "ok" && !Object.values(LDS).includes("wait"), null, { timeout: 30000 }); await pg.waitForTimeout(1500);
      const miss = await pg.evaluate(V => {
        const vs = ["SF", "O", "OX", "INV", "INV0", "GLR", "BQ", "CU", "SC", "CST", "PRS", "DL", "LD", "LG", "EX", "LC", "SLG", "SHL", "SQ", "SH", "TCM", "RP", "CHS"], get = (0, eval)("()=>[" + vs + "]"), set = (0, eval)("a=>{[" + vs + "]=a}"), full = get(), out = [];
        const rn = t => { tab = t; try { return scoped(() => tabViews()[t]()).replace(/<[^>]+>/g, "|"); } catch (e) { return "ERR"; } };
        for (const t of TALL.map(x => x[0])) { const b = rn(t); for (const k in V) { if (!LDS[k]) continue; (0, eval)(V[k]); const x = rn(t); set(full); if (x !== b && !String(LDN[t] || "").split(/[ |]/).includes(k)) out.push(t + "←" + k); } }
        return out;
      }, VARS);
      await pg.waitForFunction(() => !Object.values(LDS).includes("wait"), null, { timeout: 15000 }).catch(() => {});
      const er = await pg.evaluate(() => Object.entries(LDS).filter(x => x[1] !== "ok").map(x => x.join("="))); ok(!er.length, `все подписки отвечают, ${role}`, er.join(", "));
      ok(!miss.length, `зависимости разделов учтены, ${role}`, miss.join(", ")); await ctx.close();
    }));
  }
};
(async () => {
  const br = await L.chromium.launch(), q = process.argv.slice(2).filter(x => T[x]);
  for (const k of q.length ? q : Object.keys(T)) { try { await T[k](br); } catch (e) { ok(false, k, String(e).slice(0, 300)); } }
  await br.close(); console.log(`Прошло ${good}, не прошло ${bad}`); process.exit(bad ? 1 : 0);
})();
