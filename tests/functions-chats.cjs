// Чаты и сообщения клиентам в нескольких магазинах: подключение WhatsApp, входящие и ответы, ссылка на заказ, «готов», «курьер выехал»,
// отзыв, страница статуса, подсказки ИИ (права). Вместо сервера WhatsApp — заглушка, наружу ничего не уходит. Запуск (все эмуляторы, чистая база):
//   npx --prefix tests firebase emulators:exec --only firestore,auth,storage,functions --project mirflowersbase "node tests/functions-chats.cjs"
require("./bento-first.cjs");
const http = require("http"), PRJ = "mirflowersbase", AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:", FN = `http://127.0.0.1:5001/${PRJ}/asia-southeast1/`;
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080"; process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099"; process.env.FIREBASE_STORAGE_EMULATOR_HOST ||= "127.0.0.1:9199";
process.env.GCLOUD_PROJECT ||= PRJ; process.env.FIREBASE_CONFIG ||= JSON.stringify({ projectId: PRJ, storageBucket: PRJ + ".firebasestorage.app" });
const F = require("../functions/index.js"), admin = require("../functions/node_modules/firebase-admin"), db = admin.firestore(), { chromium, serve, BASE } = require("./audit-lib.cjs");
const N = [], ok = (c, m, x) => { N.push(!!c); console.log((c ? "OK   " : "FAIL ") + m + (c ? "" : " — " + JSON.stringify(x))); };
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r || Date.now() - t > ms) return r; await new Promise(r => setTimeout(r, 250)); } };
const post = async (u, b, h = {}) => { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => ({})) }; };
const call = async (n, who, data) => { const r = await post(FN + n, { data }, { Authorization: "Bearer " + who.tok }); return r.j.error ? { err: r.j.error.status, msg: r.j.error.message } : r.j.result; };
// заглушка сервера WhatsApp (Evolution API): запоминает запросы, «есть в WhatsApp» — любой номер
const evo = []; let wid = 0;
const srv = http.createServer((q, r) => { let b = ""; q.on("data", x => b += x); q.on("end", () => { const body = b ? JSON.parse(b) : {}; evo.push({ u: q.url, body }); r.setHeader("content-type", "application/json");
  r.end(JSON.stringify(/connectionState/.test(q.url) ? { instance: { state: "open" } } : /whatsappNumbers/.test(q.url) ? [{ exists: true }] : /send/.test(q.url) ? { key: { id: "W" + ++wid } } : {})); }); });

(async () => {
  await new Promise(r => srv.listen(5099, "127.0.0.1", r));
  const P = s => s ? `shops/${s}/` : "", get = async p => { const d = await db.doc(p).get(); return d.exists ? d.data() : null; }, msgs = async (s, c) => (await db.collection(P(s) + "chats/" + c + "/msgs").get()).docs.map(d => d.data());
  const person = async (s, email, role) => { const u = await admin.auth().createUser({ email, password: "secret12" }); await db.doc(P(s) + "staff/" + u.uid).set({ name: email, email, role, active: true }); if (s) await db.doc("members/" + u.uid).set({ shop: s, ts: 1, by: "seed" }); return { uid: u.uid, tok: (await post(AUTH + "signInWithPassword?key=x", { email, password: "secret12", returnSecureToken: true })).j.idToken }; };
  await db.doc("shops/allium").set({ name: "Allium" }); await db.doc("shops/blk").set({ name: "Blk", blocked: true });
  const own = await person("", "tilegen615@gmail.com", "admin"), aOwn = await person("allium", "own@a.test", "owner"), aCur = await person("allium", "cur@a.test", "courier"), aFl = await person("allium", "fl@a.test", "florist");
  const NAME = { "": "Mirflowers", allium: "Allium", blk: "Blk" }, WHO = { "": own, allium: aOwn }, INST = { "": "mirflowers", allium: "posy-allium__" }, TOK = {};
  for (const s of ["", "allium", "blk"]) { await db.doc(P(s) + "settings/main").set({ name: NAME[s], channels: { wa: { on: true, mode: "evo" }, tg: { on: true } } }); await db.doc(P(s) + "secrets/channels").set({ wa: { mode: "evo", evurl: "http://127.0.0.1:5099", evkey: "k", ...(s === "blk" ? { gHook: "blk" } : {}) }, tg: { token: "t", secret: "tg-" + (s || "root") } }); }
  let r;

  // 1. подключение номера: своё имя на сервере WhatsApp и свой адрес для входящих
  for (const s of ["", "allium"]) {
    evo.length = 0; r = await call("waGreenSetup", WHO[s], { sid: s, url: "https://asia-southeast1-x.cloudfunctions.net/waGreenHook" });
    const c = (evo.find(x => x.u === "/instance/create") || { body: {} }).body, u = new URL((c.webhook || {}).url || "http://x/"); TOK[s] = u.searchParams.get("k");
    ok(r.state === "authorized" && c.instanceName === INST[s] && u.pathname === "/waEvoHook" && u.searchParams.get("s") === (s || null) && TOK[s] && (await get(P(s) + "settings/main")).channels.wa.state === "authorized", `1.1 ${NAME[s]}: номер подключается`, { r, c });
  }
  r = [await call("waGreenSetup", aFl, { sid: "allium", url: "https://x.run.app/waGreenHook" }), await call("waGreenQr", aOwn, { sid: "" }), await call("waGreenSetup", aOwn, { sid: "allium", url: "https://evil.test/waGreenHook" })];
  ok(r[0].err === "PERMISSION_DENIED" && r[1].err === "PERMISSION_DENIED" && r[2].err === "INVALID_ARGUMENT", "1.2 флорист, чужой магазин и посторонний адрес отклонены", r);

  // 2. входящие попадают в свой магазин
  const inb = (q, id, t) => post(FN + "waEvoHook?" + q, { event: "messages.upsert", instance: "", data: { key: { id, remoteJid: "77010000001@s.whatsapp.net" }, pushName: "Клиент", message: { conversation: t } } });
  r = [await inb("k=" + TOK[""], "A1", "Привет, Mir"), await inb("k=" + TOK.allium + "&s=allium", "B1", "Привет, Allium")].map(x => x.st);
  const CH = "wa_77010000001", t = async s => (await msgs(s, CH)).map(m => m.t).join();
  ok(r.join() === "200,200" && await t("") === "Привет, Mir" && await t("allium") === "Привет, Allium", "2.1 один и тот же клиент пишет в два магазина: чаты раздельные", [r, await t(""), await t("allium")]);
  r = [await inb("k=" + TOK[""] + "&s=allium", "X1", "взлом"), await inb("k=" + TOK.allium, "X2", "взлом"), await inb("k=blk&s=blk", "X3", "x"), await inb("k=x&s=nope", "X4", "x"), await inb("k=x&s=..%2Fx", "X5", "x")].map(x => x.st);
  ok(r.join() === "403,403,404,404,404" && await t("allium") === "Привет, Allium" && !(await msgs("blk", CH)).length, "2.2 чужой ключ, заблокированный и несуществующий магазин отклонены", r);
  const tg = s => post(FN + "tgHook" + (s ? "?s=" + s : ""), { update_id: 1, message: { message_id: 1, chat: { id: 55, type: "private" }, from: { first_name: "Т" }, text: "tg " + s } }, { "x-telegram-bot-api-secret-token": "tg-" + (s || "root") });
  await tg("allium"); await tg("");
  ok((await msgs("allium", "tg_55")).map(m => m.t).join() === "tg allium" && (await msgs("", "tg_55")).map(m => m.t).join() === "tg ", "2.3 Telegram: у каждого магазина свои сообщения");

  // 3. ответ из CRM уходит с номера своего магазина
  evo.length = 0;
  for (const s of ["", "allium"]) await db.doc(P(s) + "chats/" + CH + "/msgs/out").set({ dir: "out", t: "Ответ " + NAME[s], st: "pending", ts: Date.now() });
  await until(async () => (await get("chats/" + CH + "/msgs/out")).st === "sent" && (await get("shops/allium/chats/" + CH + "/msgs/out")).st === "sent");
  r = evo.filter(x => /sendText/.test(x.u)).map(x => x.u.split("/").pop() + ":" + x.body.text).sort();
  ok(r.join("|") === "mirflowers:Ответ Mirflowers|posy-allium__:Ответ Allium" && (await get("shops/allium/chats/" + CH + "/msgs/out")).st === "sent", "3.1 ответ отправлен один раз и со своего номера", r);

  // 4. путь заказа: ссылка, «готов», «курьер выехал», отзыв
  const auto = async (s, a, c = "wa_77010000002") => (await until(async () => { const m = (await msgs(s, c)).find(x => x.auto === a); return m && m.st === "sent" && m; })) || {};
  const pubs = {};
  for (const s of ["", "allium"]) await db.doc(P(s) + "orders/z1").set({ bn: "Пионы", st: 0, p: 1000, dv: true, loc: "main", phone: "+7 701 000 00 02", client: "Аня", date: "2030-01-01" });
  for (const s of ["", "allium"]) {
    const m = await auto(s, "track"), o = await get(P(s) + "orders/z1"), ref = db.doc(P(s) + "orders/z1"); pubs[s] = o.pub;
    ok(String(m.t).endsWith("status.html?t=" + o.pub + (s ? "&s=" + s : "")) && m.t.includes(NAME[s]) && ((await get(P(s) + "pubOrders/" + o.pub)) || {}).shop === NAME[s] && o.no === 1, `4.1 ${NAME[s]}: клиенту ушла ссылка на его заказ`, [m, o]);
    await ref.update({ st: 2 }); const rd = await auto(s, "ready"); await ref.update({ st: 3 }); const wy = await auto(s, "way");
    ok(/готов/.test(rd.t) && /курьер выехал/.test(wy.t) && wy.t.includes(NAME[s]), `4.2 ${NAME[s]}: «готов» и «курьер выехал»`, [rd, wy]);
    await ref.update({ st: 4 }); const armed = await until(async () => (await get(P(s) + "orders/z1")).rvAskAt), pm = await until(async () => (await get(P(s) + "pubOrders/" + o.pub)).st === 4);
    ok(armed > Date.now() && pm, `4.3 ${NAME[s]}: просьба об отзыве назначена, страница статуса обновлена`, [armed, pm]);
    await ref.update({ rvAskAt: 1 });
  }
  await F.reviewAsk.run({});
  for (const s of ["", "allium"]) { const m = await auto(s, "review"); ok(String(m.t).endsWith("status.html?t=" + pubs[s] + (s ? "&s=" + s : "") + "&r=1"), `4.4 ${NAME[s]}: просьба об отзыве со ссылкой`, m); }

  // 5. страница статуса: клиент видит свой заказ и ставит оценку
  serve(); const br = await chromium.launch();
  for (const s of ["", "allium"]) {
    const pg = await br.newPage(), open = async q => { await pg.goto(BASE + "status.html?" + q); await pg.waitForFunction(() => document.querySelector("h1.st"), null, { timeout: 15000 }); return pg.locator("body").innerText(); };
    const q = "t=" + pubs[s] + (s ? "&s=" + s : "") + "&r=1", tx = await open(q);
    await pg.locator('.stars [data-s="2"]').click(); await pg.locator("#rsend").click(); await pg.waitForSelector("text=Спасибо за оценку", { timeout: 15000 }).catch(() => {});
    const rt = await until(async () => (await get(P(s) + "orders/z1")).rate);
    ok(tx.includes(NAME[s]) && tx.includes("Доставлен") && rt && rt.s === 2, `5.1 ${NAME[s]}: страница статуса и оценка`, [tx.slice(0, 200), rt]);
    if (s) ok(/не найден/.test(await open("t=" + pubs[s])), "5.2 без магазина в ссылке заказ второго магазина не находится");
    await pg.close();
  }
  await br.close();
  r = await Promise.all([`t=${pubs[""]}`, `t=${pubs.allium}&s=allium`, `t=${pubs.allium}`].map(async q => (await (await fetch(FN + "orderStatus?" + q)).json()).shop || "нет"));
  ok(r.join() === "Mirflowers,Allium,нет", "5.3 запрос статуса через функцию", r);

  // 6. подсказки ИИ: права (до самого ИИ не доходим — переписка пустая)
  r = [await call("aiReply", own, { sid: "" }), await call("aiReply", aOwn, { sid: "allium" }), await call("aiOrder", aFl, { sid: "allium", shop: { name: "Allium" } }), await call("aiReply", aCur, { sid: "allium" }), await call("aiReply", aOwn, { sid: "" })].map(x => x.err);
  ok(r.join() === "FAILED_PRECONDITION,FAILED_PRECONDITION,FAILED_PRECONDITION,PERMISSION_DENIED,PERMISSION_DENIED", "6.1 подсказки ИИ доступны во втором магазине, курьеру и в чужом магазине — нет", r);

  const bad = N.filter(x => !x).length; console.log(bad ? `ИТОГ: не прошло ${bad} из ${N.length}` : `ИТОГ: все ${N.length} проверок прошли`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1); });
