// Программа для своего сервера (server/app/worker.js) вместо Firebase Functions. Эмулятор функций не нужен. Запуск на чистой базе:
//   E="npx --prefix tests firebase emulators:exec --only firestore,auth,storage --project mirflowersbase"
//   $E "node tests/ps-server.cjs"                       — номера, пароли, чат, файлы, копии, догон после перезапуска
//   $E "node tests/ps-server.cjs functions.cjs"         — весь набор серверных функций поверх этой программы
//   $E "node tests/ps-server.cjs functions-chats.cjs"   — то же для чатов
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path"), http = require("http");
const PRJ = "mirflowersbase", ROOT = path.resolve(__dirname, ".."), suite = process.argv[2] || "", DATA = fs.mkdtempSync(path.join(os.tmpdir(), "posy-"));
const EMU = { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199" };
for (const [k, v] of Object.entries(EMU)) process.env[k] ||= v;
const PUB = "https://crm.test", API = "http://127.0.0.1:5001/api/", sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 20000) => { const t = Date.now(); for (;;) { const r = await f(); if (r || Date.now() - t > ms) return r; await sleep(250); } };
let W = null;
async function up(x = {}) {
  W = spawn(process.execPath, [path.join(ROOT, "server/app/worker.js")], { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, GCLOUD_PROJECT: PRJ, FUNCTIONS_DIR: path.join(ROOT, "functions"), DATA_DIR: DATA, PORT: "5001", PUBLIC_URL: PUB, ANTHROPIC_API_KEY: "x", ...x } });
  if (!await until(async () => { try { return (await fetch(API + "health")).ok; } catch (e) { return false; } })) throw new Error("сервер не поднялся");
}
const down = () => new Promise(r => { W.once("exit", r); W.kill("SIGTERM"); });
let bad = 0, n = 0; const ok = (c, m, x) => { n++; if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + m + (c ? "" : " — " + JSON.stringify(x))); };

(async () => {
  if (suite) {
    if (!/^[\w-]+\.cjs$/.test(suite)) throw new Error("неверное имя набора");
    await up({ WATCH_ALL: "1" }); await sleep(1500);
    const code = await new Promise(r => spawn(process.execPath, [path.join(__dirname, suite)], { stdio: "inherit", env: { ...process.env, PS_FILES: path.join(DATA, "files") } }).once("exit", r));
    await down(); process.exit(code);
  }
  process.env.GCLOUD_PROJECT = PRJ;
  const admin = require("../functions/node_modules/firebase-admin"); admin.initializeApp({ projectId: PRJ }); const db = admin.firestore();
  const get = async p => { const d = await db.doc(p).get(); return d.exists ? d.data() : null; };
  const post = async (fn, data, tok) => { const r = await fetch(API + fn, { method: "POST", headers: { "content-type": "application/json", Origin: "https://site.test", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: JSON.stringify({ data }) }); return { st: r.status, cors: r.headers.get("access-control-allow-origin"), ...(await r.json().catch(() => ({}))) }; };
  const person = async (s, email, role) => { const u = await admin.auth().createUser({ email, password: "secret12" }); await db.doc(`shops/${s}/staff/${u.uid}`).set({ name: email, email, role, active: true }); await db.doc("members/" + u.uid).set({ shop: s, ts: 1, by: "seed" }); return u.uid; };
  const login = async (email, password) => (await (await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }) })).json()).idToken;
  const sent = []; let wid = 0;
  const wa = http.createServer((q, r) => { let b = ""; q.on("data", x => b += x); q.on("end", () => { sent.push({ u: q.url, body: b ? JSON.parse(b) : {} }); r.setHeader("content-type", "application/json"); r.end(JSON.stringify(/connectionState/.test(q.url) ? { instance: { state: "open" } } : /send/.test(q.url) ? { key: { id: "W" + ++wid } } : {})); }); });
  await new Promise(r => wa.listen(5099, "127.0.0.1", r));

  const now = Date.now(), O = "shops/allium/orders/", CH = "shops/allium/chats/wa_77010000001";
  await db.doc("shops/allium").set({ name: "Allium" }); await db.doc("shops/blk").set({ name: "Blk", blocked: true });
  await db.doc("shops/allium/settings/main").set({ name: "Allium", channels: { wa: { on: true, mode: "evo" } } }); await db.doc("settings/main").set({ name: "Mirflowers" });
  await db.doc("shops/allium/secrets/channels").set({ wa: { mode: "evo", evurl: "http://127.0.0.1:5099", evkey: "k" } });
  await person("allium", "own@a.test", "owner"); const fl = await person("allium", "fl@a.test", "florist"); await person("allium", "op@a.test", "operator");
  await db.doc(O + "before").set({ bn: "Старый", st: 0, ts: now - 1000 });
  await sleep(1200); await up(); await sleep(1500);

  // 1. события базы
  const mk = (p, x = {}) => db.doc(p).set({ bn: "Розы", st: 0, p: 1000, loc: "main", ts: Date.now(), ...x });
  await Promise.all([mk(O + "a1"), mk(O + "a2"), mk("orders/m1"), mk("shops/blk/orders/b1")]);
  await until(async () => (await get(O + "a1")).no && (await get(O + "a2")).no && (await get("orders/m1")).no);
  ok([(await get(O + "a1")).no, (await get(O + "a2")).no].sort().join() === "1,2" && (await get("orders/m1")).no === 1, "1.1 новые заказы получают номера, у каждого магазина свой счёт");
  ok(!(await get(O + "before")).no && !(await get("shops/blk/orders/b1")).no, "1.2 старые заказы и заблокированный магазин не трогаем");
  await db.doc("shops/newone").set({ name: "Новый" }); await sleep(1500); await mk("shops/newone/orders/n1");
  ok(await until(async () => (await get("shops/newone/orders/n1")).no === 1), "1.3 новый магазин подхватывается без перезапуска");
  await db.doc(O + "a1").update({ p: 500 });
  const aud = await until(async () => { const l = (await db.collection("shops/allium/audit").get()).docs.map(d => d.data()).filter(x => x.kind === "update" && x.id === "a1"); return l.length && l; }) || [];
  ok(aud.length === 1 && aud[0].flag && aud[0].ch.p.join() === "1000,500" && aud[0].who === "автор не определён", "1.4 снижение цены попало в журнал", aud);

  // 2. запросы с сайта
  const own = await login("own@a.test", "secret12"), op = await login("op@a.test", "secret12");
  let r = await post("setStaffPassword", { sid: "allium", uid: fl, password: "newpass1" }, own);
  ok(r.st === 200 && r.cors && await login("fl@a.test", "newpass1"), "2.1 владелец меняет пароль сотруднику", r);
  r = [await post("setStaffPassword", { sid: "allium", uid: fl, password: "hack1234" }, op), await post("setStaffPassword", { sid: "allium", uid: fl, password: "hack1234" })];
  ok(r[0].st === 403 && r[1].st === 401 && !(await login("fl@a.test", "hack1234")), "2.2 оператор и посторонний не могут", r);
  ok((await fetch(API + "nope")).status === 404 && (await fetch(API + "pushNewOrder", { method: "POST" })).status === 404, "2.3 внутренние обработчики снаружи не вызвать");
  r = [await post("waGreenSetup", { sid: "allium", url: PUB + "/api/waGreenHook" }, own), await post("waGreenSetup", { sid: "allium", url: "https://crm.test.evil.kz/api/waGreenHook" }, own)];
  const hook = ((sent.find(x => /instance\/create|webhook/.test(x.u)) || { body: {} }).body.webhook || {}).url || "";
  ok(r[0].st === 200 && hook.startsWith(PUB + "/api/waEvoHook?") && r[1].st === 400, "2.4 WhatsApp пишет на адрес своего сервера, чужой адрес отклонён", [r, hook]);

  // 3. чат: текст и фото уходят один раз, файл лежит на диске и открывается только по своей ссылке
  const say = async (id, x) => { const ts = Date.now(); await db.doc(CH).set({ ch: "wa", phone: "+77010000001", name: "Аня", lastTs: ts, last: "x" }, { merge: true }); await db.doc(CH + "/msgs/" + id).set({ dir: "out", st: "pending", ts, ...x }); };
  sent.length = 0; await say("t1", { t: "Букет готов" }); await say("t2", { t: "Фото", img: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==" });
  await until(async () => (await get(CH + "/msgs/t1")).st === "sent" && (await get(CH + "/msgs/t2")).st === "sent"); await sleep(1500);
  const S = sent.filter(x => /send/.test(x.u)); ok(S.length === 2, "3.1 оба сообщения ушли по одному разу", [S.map(x => x.u), await get(CH + "/msgs/t1"), await get(CH + "/msgs/t2")]);
  const link = (JSON.stringify(S).match(/https:\/\/crm\.test\/api\/files\/[^"\\]+/) || [""])[0], loc = link.replace(PUB + "/api/", API);
  r = link ? [await fetch(loc), await fetch(loc.replace(/token=.*/, "token=x")), await fetch(loc.replace(/\?.*/, ""))] : [];
  ok(r.length && r[0].status === 200 && r[0].headers.get("content-type") === "image/png" && r[1].status === 404 && r[2].status === 404, "3.2 фото открывается только с ключом", [link, r.map(x => x.status)]);

  // 4. копия базы на диске, наружу не отдаётся
  r = await post("backupNow", { sid: "allium" }, own); const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Aqtau" }), bf = `backups/shops/allium/${day}/orders.json`;
  ok(r.st === 200 && JSON.parse(fs.readFileSync(path.join(DATA, "files", bf), "utf8")).length === 3, "4.1 копия магазина сохранена", r);
  const leak = await Promise.all([bf, "../state.json", "..%2Fstate.json", "chmedia/..%2F..%2Fstate.json", "chmedia/../" + bf].map(async x => (await fetch(API + "files/" + x + "?token=")).status));
  ok(leak.every(x => x === 404), "4.2 копии и служебные файлы снаружи не открыть", leak);

  // 5. перезапуск: созданное за время остановки обработано один раз
  await down(); sent.length = 0; await mk(O + "off"); await say("t3", { t: "Пока сервер спал" }); await up();
  ok(await until(async () => (await get(O + "off")).no === 3), "5.1 заказ, созданный во время остановки, получил номер", await get(O + "off"));
  await until(async () => (await get(CH + "/msgs/t3")).st === "sent"); await sleep(1500);
  ok(sent.filter(x => /send/.test(x.u)).length === 1 && (await get(O + "a1")).no + (await get(O + "a2")).no === 3, "5.2 сообщение ушло один раз, старые не повторились", sent.map(x => x.u));

  // 6. расписание: полночь и минуты по времени Актау (UTC+5)
  const { due } = require("../server/app/worker.js"), t = x => new Date("2026-12-23T" + x + ":00Z");
  ok(due("0 3 * * *", t("22:00")) && !due("0 3 * * *", t("03:00")) && due("*/30 * * * *", t("10:30")) && !due("*/30 * * * *", t("10:15")) && due("*/15 * * * *", t("10:45")), "6.1 расписание по времени Актау");

  await down(); wa.close(); fs.rmSync(DATA, { recursive: true, force: true });
  console.log(bad ? `ИТОГ: не прошло ${bad} из ${n}` : `ИТОГ: все ${n} проверок прошли`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("CRASH", e.message.slice(0, 400)); if (W) W.kill("SIGKILL"); process.exit(1); });
