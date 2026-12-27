// Сколько записей сайт читает из базы (бесплатно Firebase отдаёт 50 000 в сутки на все магазины).
// Запуск (эмуляторы подняты, база залита node tests/seed.cjs):  node tests/quota.cjs [measure]
//   measure — только показать цифры, ничего не проверять. Без него — проверки; код выхода 1, если что-то не прошло.
// Считаем так же, как Firebase: каждая запись, пришедшая с сервера в ответ на запрос или подписку, и не меньше одной за запрос.
const L = require("./audit-lib.cjs"), fs = require("fs"), path = require("path");
const { put, flush } = require("./seed.cjs");
const ONLY = process.argv.includes("measure"), DAY = 864e5, now = Date.now();
const LV = "live" + now; // своё имя на каждый запуск
const day = n => new Date(now + n * DAY).toLocaleDateString("sv-SE");
let bad = 0, good = 0; const ok = (v, n, d) => { if (v) good++; else bad++; console.log((v ? "OK   " : "FAIL ") + n + (d === undefined ? "" : " — " + d)); };
const H = { "content-type": "application/json", Authorization: "Bearer owner" }, DB = "http://127.0.0.1:8080/v1/projects/mirflowersbase/databases/(default)/documents/";
const del = p => fetch(DB + p, { method: "DELETE", headers: H });

// магазин, который работает год: 2 400 заказов, 1 200 клиентов, собранные букеты, проданное с витрины
async function big() {
  for (let i = 1; i <= 2400; i++) { const ts = now - 61 * DAY - i * 3 * 36e5; put("orders/h" + i, { client: "Клиент " + i, phone: "+7702" + (1000000 + i % 1200), bn: "Букет " + i % 40, p: 15000, fee: 0, paid: i % 60 !== 0, st: 4, date: new Date(ts).toLocaleDateString("sv-SE"), time: "12:00", dv: false, by: "x", loc: "main", ts, no: 10000 + i, updatedAt: new Date(ts + 36e5) }); }
  for (let i = 1; i <= 1200; i++) put("customers/7702" + (1000000 + i), { name: "Клиент " + i, phone: "+7702" + (1000000 + i), ...(i % 3 ? { updatedAt: new Date(now - i * 36e5) } : {}) });
  for (let i = 1; i <= 900; i++) put("builds/z" + i, { name: "Букет", by: "x", loc: "main", ts: now - i * 4 * 36e5 });
  for (let i = 1; i <= 600; i++) put("showcase/z" + i, { name: "Букет", price: 12000, st: i % 9 ? "sold" : "wo", at: now - i * 12 * 36e5, loc: "main" });
  // давний предзаказ: после него приняли больше 300 заказов
  put("orders/pre14", { client: "Предзаказ", phone: "+77011112233", bn: "101 роза", p: 90000, fee: 0, paid: true, st: 0, date: day(40), time: "10:00", dv: false, by: "x", loc: "main", ts: now - 90 * DAY, no: 9001 });
  for (const i of [1, 2, 3, 4]) put("orders/q" + i, { client: "Заказ q" + i, phone: "+7701555000" + i, bn: "Букет", p: 20000, fee: 0, paid: true, st: 1, date: day(0), time: "20:00", dv: false, by: "x", loc: "main", ts: now - 36e5 - i, no: 9100 + i, updatedAt: new Date(now - 36e5) });
  await flush();
  // номера у залитых заказов есть, иначе сайт раздавал бы их прямо во время проверки
  await Promise.all(Array.from({ length: 300 }, (_, i) => patch("orders/o" + (i + 1), { no: i + 1 }))); await patch("counters/orders", { n: 13000 });
}
// счётчик внутри страницы, под кодом сайта: считает то, что пришло от Firebase
const COUNT = `;(()=>{const R=window.__R={},F=firebase.firestore,add=(q,n)=>{let k="?";try{const p=(q._delegate._query||q._delegate._key).path.segments;k=p[p.length-1-(q._delegate._query?0:1)]}catch(e){}R[k]=(R[k]||0)+n};
for(const C of [F.Query,F.DocumentReference]){const o=C.prototype.onSnapshot,g=C.prototype.get;
C.prototype.onSnapshot=function(...a){const i=a.findIndex(x=>typeof x==="function"),f=a[i],q=this;let first=1;if(i>=0)a[i]=s=>{const n=s.docChanges?s.docChanges().filter(c=>c.type!=="removed").length:s.metadata.fromCache?0:1;if(n)add(q,n);else if(first&&!s.metadata.fromCache)add(q,1);if(n||!s.metadata.fromCache)first=0;return f(s)};return o.apply(this,a)};
C.prototype.get=function(...a){return g.apply(this,a).then(s=>{add(this,s.docs?Math.max(1,s.docs.length):1);return s})}}
const fe=window.fetch;window.fetch=function(u,o){if(/:runAggregationQuery/.test(String(u)))R.count=(R.count||0)+1;return fe.apply(this,arguments)}})();`;
async function ctxOf(br) {
  L.serve(); const ctx = await br.newContext({ viewport: L.SIZES.phone, isMobile: true });
  await ctx.route(u => u.hostname !== "127.0.0.1", r => r.abort()); // внешние адреса не нужны, а без сети страница ждала бы их минутами
  await ctx.route("**/fb/firebase-firestore-compat.js", r => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(__dirname, "node_modules/firebase/firebase-firestore-compat.js"), "utf8") + COUNT }));
  await ctx.addInitScript(() => { try { localStorage.setItem("wlSkip", "1"); localStorage.setItem("lang", "ru"); } catch (e) {} });
  return ctx;
}
const ready = async pg => { await pg.waitForFunction(() => typeof S !== "undefined" && S && window.TALL && LDS.orders === "ok" && !Object.values(LDS).some(x => x === "wait" || x === "cache") && !HPN, null, { timeout: 40000 }); await pg.waitForTimeout(1500); };
async function signIn(pg, role) { await pg.locator("input[type=email]").first().fill(L.ROLES[role]); await pg.locator("input[type=password]").first().fill("secret12"); await pg.locator("form button[type=submit]").first().click(); }
async function enter(ctx, role) {
  const pg = await ctx.newPage(); pg.errs = []; pg.on("pageerror", e => pg.errs.push(e.message)); pg.on("dialog", d => d.accept()); await pg.goto(L.BASE); await pg.waitForFunction(() => document.querySelector("input[type=email]"));
  await signIn(pg, role); await ready(pg); return pg;
}
const take = (pg, zero) => pg.evaluate(z => { const r = { ...__R }; if (z) for (const k in __R) delete __R[k]; return r; }, zero);
const sum = r => Object.values(r).reduce((a, b) => a + b, 0), top = r => sum(r) + " (" + Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => x.join(" ")).join(", ") + ")";
const all = pg => pg.evaluate(() => { const st = o => { const f = v => v && typeof v.toMillis === "function" ? v.toMillis() : v && typeof v === "object" ? Array.isArray(v) ? v.map(f) : Object.fromEntries(Object.keys(v).sort().map(k => [k, f(v[k])])) : v; return JSON.stringify(f(o)); };
  return { o: O.map(st).sort(), cu: Object.keys(CU).sort().map(k => k + st(CU[k])), sc: SC.map(st).sort(), bl: BL.map(st).sort() }; });
const same = (a, b) => Object.keys(a).filter(k => a[k].length !== b[k].length || a[k].some((x, i) => x !== b[k][i])).map(k => k + " " + a[k].length + "/" + b[k].length + " " + (a[k].find((x, i) => x !== b[k][i]) || "").slice(0, 160)).join("; ");
const re = async pg => { await pg.reload({ waitUntil: "commit" }); await ready(pg); };
const patch = (p, f) => fetch(DB + p + "?" + Object.keys(f).map(k => "updateMask.fieldPaths=" + k).join("&"), { method: "PATCH", headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === "number" ? { integerValue: String(v) } : typeof v === "boolean" ? { booleanValue: v } : v instanceof Date ? { timestampValue: v.toISOString() } : { stringValue: v }])) }) });
const has = (pg, id, f = "true") => pg.waitForFunction(([id, f]) => { const o = O.find(x => x.id === id); return !!o && new Function("o", "return " + f)(o); }, [id, f], { timeout: 12000 }).then(() => true, () => false);
const no = (pg, id) => pg.waitForFunction(id => !O.some(x => x.id === id) && !OX.has(id), id, { timeout: 12000 }).then(() => true, () => false);

async function checks(br) {
  const c1 = await ctxOf(br), a = await enter(c1, "owner"), c2 = await ctxOf(br), b = await enter(c2, "operator"), c3 = await ctxOf(br);
  // тот же сайт без памяти устройства: читает всё с сервера, с ним сравниваем
  await c3.addInitScript(() => { IDBFactory.prototype.open = () => { throw new Error("нет памяти"); }; }); const z = await enter(c3, "owner");
  // у «a» к последним 300 добавлены давние незавершённые, поэтому заказы сравниваем так: всё, что видит «z», есть и у «a»
  const eq = async n => { let d = "?"; for (let i = 0; i < 8 && d; i++) { const x = await all(a), y = await all(z), s = new Set(x.o); d = [y.o.filter(v => !s.has(v)).slice(0, 1).map(v => { const w = JSON.parse(v), q = x.o.map(t => JSON.parse(t)).find(t => t.id === w.id); return q ? w.id + ": " + Object.keys({ ...w, ...q }).filter(k => JSON.stringify(w[k]) !== JSON.stringify(q[k])).map(k => k + " " + JSON.stringify(q[k]) + " ждали " + JSON.stringify(w[k])).join(", ") : "нет " + w.id; }).join(""), same({ ...x, o: [] }, { ...y, o: [] })].filter(Boolean).join("; "); if (d) await a.waitForTimeout(1000); } ok(!d, n, d || undefined); };
  ok((await z.evaluate(() => Object.keys(DC.run).length)) === 0 && (await z.evaluate(() => O.length)) === 300, "памяти нет (частный режим): обычные подписки, как раньше");
  ok(await has(a, "pre14") && await has(b, "pre14"), "давний предзаказ виден и после 300 новых заказов");
  await b.waitForFunction(() => !O.some(o => !o.no && o.ts > Date.now() - 2 * 864e5), null, { timeout: 60000 }); // сайт раздал номера залитым заказам
  let r = await take(a, 1); await re(a); r = await take(a, 1); ok((r.orders || 0) + (r.customers || 0) + (r.showcase || 0) + (r.builds || 0) < 60, "повторный вход владельца: заказы, клиенты, витрина и сборки не читаются заново", top(r)); await eq("после повторного входа данные те же, что без памяти");
  // живые изменения с другого телефона
  await b.evaluate(LV => sdb().collection("orders").doc(LV).set({ client: "Живой", phone: "+77010000077", bn: "Букет", p: 1000, fee: 0, paid: false, st: 0, date: today(), time: "21:00", dv: false, by: U.uid, loc: "main", ts: Date.now() }), LV);
  ok(await has(a, LV), "новый заказ с другого телефона пришёл сразу"); await b.evaluate(LV => sdb().collection("orders").doc(LV).update({ p: 7000 }), LV); ok(await has(a, LV, "o.p===7000"), "изменение заказа пришло сразу");
  await b.evaluate(LV => db.runTransaction(async t => { const r = sdb().collection("orders").doc(LV); await t.get(r); t.update(r, { note: "из транзакции" }); }), LV); ok(await has(a, LV, "o.note==='из транзакции'"), "изменение внутри транзакции пришло сразу");
  await a.evaluate(() => sdb().collection("orders").doc("q1").delete()); ok(await no(a, "q1"), "удалил заказ: у себя исчез"); ok(await no(b, "q1"), "удалённый заказ сразу исчез и на другом телефоне");
  // пока сайт закрыт
  await a.goto("about:blank"); await b.evaluate(() => sdb().collection("orders").doc("q2").update({ st: 2 })); await b.evaluate(() => sdb().collection("customers").doc("77021000005").set({ name: "Новое имя" }, { merge: true })); await b.waitForTimeout(500);
  await a.goto(L.BASE, { waitUntil: "commit" }); await ready(a); await take(a); ok(await has(a, "q2", "o.st===2") && await a.evaluate(() => CU["77021000005"].name === "Новое имя"), "изменённое, пока сайт был закрыт, видно при входе");
  // удаление и запись в обход сайта, без отметки времени: ловит сверка числа записей
  await a.goto("about:blank"); await del("orders/q3"); await del("customers/77021000006"); await a.goto(L.BASE, { waitUntil: "commit" }); await ready(a);
  ok(await no(a, "q3") && await a.waitForFunction(() => !CU["77021000006"], null, { timeout: 12000 }).then(() => true, () => false), "удалённое в обход сайта исчезает после сверки"); await ready(a); await eq("после сверки данные те же, что без памяти");
  const er = [a, b, z].flatMap(p => p.errs); ok(!er.length, "живые изменения и сверка: без ошибок JS", er.slice(0, 3).join("; "));
}
async function checks2(br) {
  const c1 = await ctxOf(br), a = await enter(c1, "mainadmin"), c3 = await ctxOf(br); await c3.addInitScript(() => { IDBFactory.prototype.open = () => { throw new Error("нет памяти"); }; }); const z = await enter(c3, "mainadmin"); let r;
  // история
  await a.evaluate(() => clients()); await a.waitForFunction(() => !HPN); const h = pg => pg.evaluate(() => { const l = oH().filter(o => /^h/.test(o.id)); return l.length + "/" + l.reduce((q, o) => q + (+o.p || 0), 0); }); await z.evaluate(() => clients()); await z.waitForFunction(() => !HPN); const h1 = await h(a), h0 = await h(z);
  ok(h1 === h0, "история: число и сумма заказов те же, что без памяти", h1 + " и " + h0); await re(a); await take(a, 1); await a.evaluate(() => clients()); await a.waitForFunction(() => !HPN); r = await take(a, 1); ok(await h(a) === h1 && (r.orders || 0) < 20, "история второй раз берётся с устройства", top(r));
  await patch("orders/h77", { p: 1 }); await patch("settings/main", { dcAt: 5 }); await a.waitForFunction(() => LDS.orders === "ok" && DC.run.orders.m.ep === 5, null, { timeout: 15000 }).catch(() => {}); await re(a); await a.evaluate(() => clients()); await a.waitForFunction(() => !HPN); ok(await a.evaluate(() => (oH().find(o => o.id === "h77") || {}).p === 1), "базу вернули из копии: всё прочитано заново");
  // связи нет: старое за новое не выдаём
  const NET = /127\.0\.0\.1:8080/; await c1.route(NET, x => x.abort()); await a.reload({ waitUntil: "commit" }).catch(() => {}); await a.waitForTimeout(3000); ok(await a.evaluate(() => typeof O === "undefined" || !O.length), "нет связи: старые заказы не выдаются за свежие"); await c1.unroute(NET); await a.goto(L.BASE, { waitUntil: "commit" }); await a.waitForFunction(() => document.querySelector("input[type=email]") || (typeof S !== "undefined" && S), null, { timeout: 15000 }); await a.waitForTimeout(1500); if (await a.evaluate(() => typeof S === "undefined" || !S)) await signIn(a, "mainadmin"); await ready(a); r = await take(a); ok(await has(a, "q4") && (r.orders || 0) < 60, "связь вернулась: заказы на месте и не читались заново", top(r));
  // «в сети»
  const f = await enter(await ctxOf(br), "florist"); ok(!(await take(f)).presence, "флорист на главной: отметки «в сети» не читаются"); await f.evaluate(() => { tab = "tc"; draw(); }); await f.waitForFunction(() => LDS.presence === "ok", null, { timeout: 10000 }).catch(() => {}); ok(await f.evaluate(() => onl().some(p => p.uid === U.uid)), "открыл чат команды: видно, кто в сети");
  // выход
  await a.evaluate(() => auth.signOut()); await a.waitForFunction(() => document.querySelector("input[type=email]")); await a.waitForTimeout(1500);
  ok(await a.evaluate(() => new Promise(y => { const q = indexedDB.open("posyDC", 1); q.onsuccess = () => { const c = q.result.transaction("docs").objectStore("docs").count(); c.onsuccess = () => y(c.result); }; })) === 0, "после выхода на устройстве ничего не осталось");
  const er = [a, z, f].flatMap(p => p.errs); ok(!er.length, "история и выход: без ошибок JS", er.slice(0, 3).join("; "));
}
module.exports = { L, put, flush, del, ok, ctxOf, enter, ready, take, sum, top, big };

if (require.main === module) (async () => {
  await big(); const br = await L.chromium.launch();
  if (!ONLY) { await Promise.all([checks, checks2].map(f => f(br).catch(e => ok(false, "проверка прервалась", String(e.stack).slice(0, 500))))); console.log(`Прошло ${good}, не прошло ${bad}`); process.exit(bad ? 1 : 0); }
  await Promise.all(["owner", "operator", "florist", "courier"].map(async role => {
    const ctx = await ctxOf(br), pg = await enter(ctx, role), out = [];
    out.push("первый вход " + top(await take(pg)));
    await pg.reload({ waitUntil: "commit" }); await ready(pg); out.push("открыли ещё раз " + top(await take(pg, 1)));
    if (role !== "courier") { await pg.evaluate(() => { try { clients(); } catch (e) { console.log(e); } }); await pg.waitForFunction(() => !HPN); await pg.waitForTimeout(500); out.push("новый заказ или поиск клиента " + top(await take(pg, 1))); }
    await pg.waitForTimeout(20000); out.push("20 с сайт просто открыт " + top(await take(pg, 1)));
    console.log(role + "\n  " + out.join("\n  ") + (pg.errs.length ? "\n  ОШИБКИ " + pg.errs.slice(0, 3).join("; ") : "")); await ctx.close();
  }));
  await br.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
