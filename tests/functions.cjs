// Серверные функции в нескольких магазинах: Mirflowers (корень базы) работает как раньше, магазины в папках (shops/<магазин>)
// получают то же самое, и никто не трогает чужие данные. Браузер не нужен. Запуск (нужны все эмуляторы, чистая база):
//   npx --prefix tests firebase emulators:exec --only firestore,auth,storage,functions --project mirflowersbase "node tests/functions.cjs"
// Кнопки и события идут через эмулятор функций, расписания и push вызываются здесь же (push не уходит: отправка подменена и записывается).
const PRJ = "mirflowersbase", AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:", FN = `http://127.0.0.1:5001/${PRJ}/asia-southeast1/`;
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080"; process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099"; process.env.FIREBASE_STORAGE_EMULATOR_HOST ||= "127.0.0.1:9199";
process.env.GCLOUD_PROJECT ||= PRJ; process.env.FIREBASE_CONFIG ||= JSON.stringify({ projectId: PRJ, storageBucket: PRJ + ".firebasestorage.app" });
const F = require("../functions/index.js"), admin = require("../functions/node_modules/firebase-admin"), db = admin.firestore();
let sent = []; admin.messaging().sendEachForMulticast = async m => { sent.push(m); return { successCount: m.tokens.length, responses: m.tokens.map(() => ({ success: true })) }; };
const N = [], ok = (c, m, x) => { N.push(!!c); console.log((c ? "OK   " : "FAIL ") + m + (c ? "" : " — " + JSON.stringify(x))); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r || Date.now() - t > ms) return r; await sleep(250); } };
const post = async (u, b, h = {}) => { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => ({})) }; };
const signIn = async (email, password = "secret12") => (await post(AUTH + "signInWithPassword?key=x", { email, password, returnSecureToken: true })).j.idToken;
const call = async (n, who, data) => { const r = await post(FN + n, { data }, who ? { Authorization: "Bearer " + who.tok } : {}); return r.j.error ? { err: r.j.error.status, msg: r.j.error.message } : r.j.result; };
const no = r => !!r && r.err === "PERMISSION_DENIED";
const day = (t = Date.now()) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Asia/Aqtau" }), hm = t => new Date(t).toLocaleTimeString("ru-RU", { timeZone: "Asia/Aqtau", hour: "2-digit", minute: "2-digit", hour12: false });
const MIN = 6e4, H = 36e5;

(async () => {
  const P = s => s ? `shops/${s}/` : "", get = async p => { const d = await db.doc(p).get(); return d.exists ? d.data() : null; };
  const all = async p => (await db.collection(p).get()).docs.map(d => ({ id: d.id, ...d.data() }));
  // человек: аккаунт, карточка сотрудника и запись в справочнике (для папок)
  const person = async (s, email, role, x = {}) => {
    const u = await admin.auth().createUser({ email, password: "secret12" });
    await db.doc(P(s) + "staff/" + u.uid).set({ name: email.split("@")[0], email, role, active: true, ...x });
    if (s) await db.doc("members/" + u.uid).set({ shop: s, ts: 1, by: "seed" });
    return { uid: u.uid, email, tok: await signIn(email) };
  };
  await db.doc("shops/allium").set({ name: "Allium" }); await db.doc("shops/beta").set({ name: "Beta" }); await db.doc("shops/blk").set({ name: "Blk", blocked: true });
  for (const s of ["", "allium", "beta", "blk"]) await db.doc(P(s) + "settings/main").set({ name: s || "Mirflowers" });
  const top = await person("", "tilegen615@gmail.com", "admin"), cr = await person("", "nash0082008@icloud.com", "admin");
  const mAdm = await person("", "adm@m.test", "admin"), mAdm2 = await person("", "adm2@m.test", "admin"), mFl = await person("", "fl@m.test", "florist"), mFl2 = await person("", "fl2@m.test", "florist");
  const aOwn = await person("allium", "own@a.test", "owner"), aAdm = await person("allium", "adm@a.test", "admin"), aAdm2 = await person("allium", "adm2@a.test", "admin"), aFl = await person("allium", "fl@a.test", "florist"), aFl2 = await person("allium", "fl2@a.test", "florist");
  const bOwn = await person("beta", "own@b.test", "owner"), bFl = await person("beta", "fl@b.test", "florist"), kOwn = await person("blk", "own@k.test", "owner"), kFl = await person("blk", "fl@k.test", "florist");

  // 1. номера заказов: у каждого магазина свой счёт, без повторов при одновременном создании
  const mk = (s, id, x = {}) => db.doc(P(s) + "orders/" + id).set({ bn: "Розы", st: 0, p: 1000, loc: "main", date: day(), ...x });
  await Promise.all([mk("", "o1"), mk("", "o2"), mk("allium", "o1"), mk("allium", "o2"), mk("allium", "o3"), mk("beta", "o1")]);
  const nos = async (s, n) => { const L = await until(async () => { const l = await all(P(s) + "orders"); return l.length >= n && l.every(o => o.no) && l; }); return (L || await all(P(s) + "orders")).map(o => o.no || 0).sort().join(","); };
  ok(await nos("", 2) === "1,2", "1.1 Mirflowers: заказы №1 и №2", await nos("", 2));
  ok(await nos("allium", 3) === "1,2,3", "1.2 второй магазин: свои №1, №2, №3", await nos("allium", 3));
  ok(await nos("beta", 1) === "1", "1.3 третий магазин начинает с №1", await nos("beta", 1));

  // 2. смена пароля
  const pw = (who, uid, sid, password = "newpass1") => call("setStaffPassword", who, { uid, password, ...(sid === undefined ? {} : { sid }) });
  ok((await pw(aOwn, aFl.uid, "allium")).ok && await signIn(aFl.email, "newpass1"), "2.1 владелец второго магазина меняет пароль, сотрудник входит с новым");
  ok((await pw(aOwn, aFl.uid, undefined, "newpass2")).ok && await signIn(aFl.email, "newpass2"), "2.2 то же со старой версией сайта (магазин не передан)");
  ok((await pw(cr, aFl.uid, "allium")).ok, "2.3 создатель Posy меняет пароль в папке магазина");
  ok((await pw(aAdm, aFl.uid, "allium")).ok, "2.4 админ второго магазина меняет пароль флористу");
  ok((await pw(mAdm, mFl.uid, "")).ok && (await pw(mAdm, mFl.uid)).ok && await signIn(mFl.email, "newpass1"), "2.5 Mirflowers: админ меняет пароль, как раньше");
  ok((await pw(top, mAdm2.uid, "")).ok && no(await pw(mAdm, mAdm2.uid, "")) && no(await pw(mAdm, top.uid, "")), "2.6 Mirflowers: пароль админа меняет только владелец");
  let r = [await pw(aAdm, aAdm2.uid, "allium"), await pw(aAdm, aOwn.uid, "allium"), await pw(aFl2, aFl.uid, "allium"), await pw(null, aFl.uid, "allium")];
  ok(no(r[0]) && no(r[1]) && no(r[2]) && r[3].err === "UNAUTHENTICATED", "2.7 второй магазин: админ не меняет пароль админу и владельцу, флорист и посторонний — никому", r);
  r = [await pw(aOwn, bFl.uid, "allium"), await pw(aOwn, bFl.uid, "beta"), await pw(aOwn, mFl.uid, ""), await pw(top, aFl.uid, "allium"), await pw(mAdm, aFl.uid, ""), await pw(aOwn, aFl.uid, "../x")];
  ok(r.slice(0, 5).every(no) && r[5].err === "INVALID_ARGUMENT", "2.8 чужой магазин недоступен, в том числе из Mirflowers", r);
  // захват аккаунта: владелец записал себе в команду чужой uid (правила базы это позволяют)
  for (const v of [mFl2, bFl, cr]) await db.doc("shops/allium/staff/" + v.uid).set({ name: "x", email: "x@x.x", role: "florist", active: true });
  await db.doc("members/" + mFl2.uid).set({ shop: "allium", ts: 1, by: aOwn.uid }); await db.doc("members/" + cr.uid).set({ shop: "allium", ts: 1, by: aOwn.uid });
  r = [await pw(aOwn, mFl2.uid, "allium", "hacked1"), await pw(aOwn, bFl.uid, "allium", "hacked1"), await pw(aOwn, cr.uid, "allium", "hacked1")];
  ok(r.every(no) && await signIn(mFl2.email) && await signIn(bFl.email) && await signIn(cr.email), "2.9 нельзя сменить пароль чужому сотруднику, записав его к себе", r);
  ok(no(await pw(kOwn, kFl.uid, "blk")) && (await pw(cr, kFl.uid, "blk")).ok, "2.10 в заблокированном магазине функции отвечают только создателю");

  // 3. удаление сотрудника
  await db.doc("shops/allium/shifts/s1").set({ uid: aFl2.uid, date: "2020-01-01" }); await db.doc("shifts/s1").set({ uid: aFl2.uid, date: "2020-01-01" });
  r = await call("deleteStaff", aOwn, { uid: aFl2.uid, sid: "allium" });
  ok(r.account === true && !await signIn(aFl2.email) && !await get("shops/allium/staff/" + aFl2.uid) && !await get("members/" + aFl2.uid) && !await get("shops/allium/shifts/s1") && !!await get("shifts/s1"), "3.1 удаление во втором магазине: аккаунт, карточка, справочник и его смены, смены Mirflowers целы", r);
  r = await call("deleteStaff", aOwn, { uid: bFl.uid, sid: "allium" });
  ok(r.account === false && await signIn(bFl.email) && !!await get("shops/beta/staff/" + bFl.uid) && !await get("shops/allium/staff/" + bFl.uid) && !!await get("members/" + bFl.uid), "3.2 чужой аккаунт не удаляется, убирается только лишняя карточка", r);
  ok(no(await call("deleteStaff", mAdm, { uid: bFl.uid, sid: "" })) && await signIn(bFl.email), "3.3 админ Mirflowers не удаляет сотрудника другого магазина");
  r = await call("deleteStaff", mAdm, { uid: mFl2.uid, sid: "" });
  ok(r.ok && !await signIn(mFl2.email) && !await get("staff/" + mFl2.uid), "3.4 Mirflowers: удаление работает, как раньше", r);

  // 4. push: только устройства своего магазина
  await db.doc("pushTokens/tM").set({ uid: mFl.uid }); await db.doc("pushTokens/tTop").set({ uid: top.uid });
  await db.doc("shops/allium/pushTokens/tA").set({ uid: aFl.uid }); await db.doc("shops/allium/pushTokens/tOwn").set({ uid: aOwn.uid }); await db.doc("shops/beta/pushTokens/tB").set({ uid: bFl.uid }); await db.doc("shops/blk/pushTokens/tK").set({ uid: kFl.uid });
  for (const [s, p] of [["", mFl], ["allium", aFl], ["beta", bFl], ["blk", kFl]]) await db.doc(P(s) + "shiftLog/now").set({ uid: p.uid, start: Date.now() - H, loc: "main" });
  const fire = async (fn, s, col, x, y) => { sent = []; const p = { id: "zz", ...(s ? { shop: s } : {}) }, snap = d => ({ exists: !!d, data: () => d, ref: db.doc(P(s) + col + "/zz") }); await F[fn].run({ params: p, data: y ? { before: snap(x), after: snap(y) } : snap(x) }); return sent.flatMap(m => m.tokens).sort().join(); };
  const L = { name: "Лид", loc: "main" };
  r = [await fire("pushNewLead", "", "leads", L), await fire("shopLeadNew", "allium", "leads", L), await fire("shopLeadNew", "beta", "leads", L), await fire("shopLeadNew", "blk", "leads", L)];
  ok(r.join("|") === "tM|tA|tB|", "4.1 новая заявка: push сотруднику на смене в своём магазине, заблокированному — нет", r);
  const q0 = { name: "Роза", qty: 5, min: 2 }, q1 = { name: "Роза", qty: 0, min: 2 };
  r = [await fire("pushLowStock", "", "inventory", q0, q1), await fire("shopStockUpd", "allium", "inventory", q0, q1)];
  ok(r.join("|") === "tM,tTop|tA,tOwn", "4.2 важное (товар закончился) получает и владелец своего магазина", r);
  const od = { bn: "Розы", loc: "main" };
  r = [await fire("pushOrderChange", "", "orders", od, { ...od, rv: "wait" }), await fire("shopOrderUpd", "allium", "orders", od, { ...od, rv: "wait" })];
  ok(r.join("|") === "tM|tA", "4.3 «Заказ готов»: каждому магазину своё", r);
  sent = []; await F.shopOrderNew.run({ params: { shop: "allium", id: "o1" }, data: await db.doc("shops/allium/orders/o1").get() });
  ok(sent.length === 1 && sent[0].tokens.join() === "tA" && (await get("shops/allium/orders/o1")).no <= 3, "4.4 новый заказ: push есть, номер повторно не выдаётся", sent);

  // 5. расписания: автозакрытие смен и напоминание об отчётах во всех незаблокированных магазинах
  for (const s of ["", "allium", "blk"]) {
    await db.doc(P(s) + "shiftLog/old").set({ uid: "u-old", start: Date.now() - 17 * H });
    const e = Date.now() + 45 * MIN; await db.doc(P(s) + "shifts/rem").set({ uid: { "": mFl, allium: aFl, blk: kFl }[s].uid, t: "work", date: day(e - 8 * H), from: hm(e - 8 * H), to: hm(e) });
  }
  await F.shiftAutoClose.run({});
  r = await Promise.all(["", "allium", "blk"].map(async s => [!!(await get(P(s) + "shiftLog/old")).end, !!(await get(P(s) + "shiftLog/now")).end]));
  ok(r.join("|") === "true,false|true,false|false,false", "5.1 забытая смена закрыта в обоих магазинах, текущая — нет", r);
  sent = []; await F.pushReportReminder.run({});
  r = sent.map(m => m.tokens.join()).sort().join("|");
  ok(r === "tA|tM", "5.2 напоминание об отчётах приходит в обоих магазинах", r);

  // 6. журнал изменений пишется в свой магазин
  await db.doc("orders/o1").update({ p: 500 }); await db.doc("shops/allium/orders/o1").update({ p: 400 });
  await db.doc("shops/allium/inventory/i1").set({ name: "Роза", qty: 9 }); await db.doc("shops/allium/inventory/i1").update({ qty: 3 });
  const au = async (s, col, v) => await until(async () => (await all(P(s) + "audit")).some(x => x.col === col && x.kind === "update" && x.flag && JSON.stringify(Object.values(x.ch)).includes(v)));
  ok(await au("", "orders", "500") && await au("allium", "orders", "400") && !(await all("audit")).some(x => JSON.stringify(x.ch).includes("400")), "6.1 снижение цены — в журнале своего магазина");
  ok(await au("allium", "inventory", "[9,3]"), "6.2 правка остатка без истории отмечена во втором магазине");

  // 7. копии: отдельно по магазинам, чужие не видны
  if (process.env.PS_FILES) { const box = require("../server/app/worker.js").disk(process.env.PS_FILES, ""); admin.storage().bucket = () => box; } /* свой сервер хранит копии на диске */
  const bk = admin.storage().bucket(), names = async p => (await bk.getFiles({ prefix: p }))[0].map(f => f.name);
  await db.doc("inventory/i1").set({ name: "Тюльпан Mir", qty: 1 });
  await bk.file("backups/shops/allium/2020-01-01/orders.json").save("[]"); await bk.file("backups/shops/beta/2020-01-01/orders.json").save("[]"); await bk.file("backups/2020-01-01/orders.json").save("[]");
  ok((await call("backupNow", aOwn, { sid: "allium" })).ok, "7.1 владелец второго магазина делает копию");
  let nn = await names("backups/");
  ok(nn.includes(`backups/shops/allium/${day()}/orders.json`) && !nn.some(n => n.startsWith("backups/" + day())) && !nn.includes("backups/shops/allium/2020-01-01/orders.json") && nn.includes("backups/shops/beta/2020-01-01/orders.json") && nn.includes("backups/2020-01-01/orders.json"), "7.2 копия в своей папке, старая удалена, чужие не тронуты", nn);
  ok(!!((await get("shops/allium/settings/main")).lastBackup || {}).ok && !(await get("settings/main")).lastBackup, "7.3 отметка о копии — в настройках своего магазина");
  await F.dailyBackup.run({}); nn = await names("backups/");
  ok(nn.includes(`backups/${day()}/orders.json`) && nn.includes(`backups/shops/beta/${day()}/orders.json`) && !nn.some(n => n.startsWith("backups/shops/blk/")), "7.4 ночная копия всех незаблокированных магазинов", nn);
  r = [await call("invBackup", mAdm, { sid: "" }), await call("invBackup", aAdm, { sid: "allium" })].map(x => (x.items || []).map(i => i.doc.name).join());
  ok(r[0] === "Тюльпан Mir" && r[1] === "Роза", "7.5 поиск в копиях показывает склад только своего магазина", r);
  ok(/PERMISSION_DENIED|UNAUTHENTICATED/.test((await call("invBackup", aFl, { sid: "allium" })).err) && no(await call("backupNow", aOwn, { sid: "beta" })) && no(await call("backupNow", aOwn, { sid: "" })), "7.6 копии: флористу и чужому владельцу отказано");

  const bad = N.filter(x => !x).length; console.log(bad ? `ИТОГ: не прошло ${bad} из ${N.length}` : `ИТОГ: все ${N.length} проверок прошли`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1); });
