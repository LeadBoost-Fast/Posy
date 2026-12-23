// Posy на своём сервере: те же функции, что лежат в functions/, но без Firebase Functions и без платного тарифа Google.
// База, вход и push остаются в Firebase (бесплатный тариф), а этот процесс:
//   1) отвечает сайту по адресу https://домен/api/<функция> (пароли, каналы связи, ИИ, webhook WhatsApp, Instagram, Telegram);
//   2) следит за базой и вызывает обработчики новых и изменённых записей (номера, push, отправка сообщений, журнал);
//   3) запускает расписания (автозакрытие смен, напоминания, отзывы, ночная копия);
//   4) хранит файлы переписки и копии на диске сервера вместо Firebase Storage.
// Настройка в server/app/README.md. Одновременно с Firebase Functions не запускать: сообщения и push уйдут дважды.
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { createRequire } = require("module");
const FDIR = path.resolve(process.env.FUNCTIONS_DIR || path.join(__dirname, "functions")), req = createRequire(path.join(FDIR, "index.js"));
const DATA = path.resolve(process.env.DATA_DIR || "/data"), PORT = +process.env.PORT || 3000, PUB = (process.env.PUBLIC_URL || "").replace(/\/+$/, "");
const TZ = "Asia/Aqtau", DAY = 864e5, FULL = process.env.WATCH_ALL === "1"; /* WATCH_ALL — только для проверок: следить за всеми записями без ограничения по дате */
const FILES = path.join(DATA, "files"), STATE = path.join(DATA, "state.json");
const log = (...a) => console.log(new Date().toISOString(), ...a), bug = (...a) => console.error(new Date().toISOString(), "ОШИБКА", ...a);

// ---------- файлы на диске вместо Firebase Storage ----------
function disk(root, pub) {
  const full = n => { const f = path.resolve(root, String(n)); if (!f.startsWith(root + path.sep)) throw new Error("неверное имя файла"); return f; };
  const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]) : [];
  const file = name => ({
    name,
    async save(buf, o = {}) {
      const f = full(name), tok = (((o.metadata || {}).metadata) || {}).firebaseStorageDownloadTokens;
      await fs.promises.mkdir(path.dirname(f), { recursive: true });
      await fs.promises.writeFile(f + ".part", buf, { mode: 0o600 }); await fs.promises.rename(f + ".part", f);
      if (tok) await fs.promises.writeFile(f + ".meta", JSON.stringify({ tok, ct: o.contentType || "" }), { mode: 0o600 });
    },
    async download() { return [await fs.promises.readFile(full(name))]; },
    async delete() { await fs.promises.unlink(full(name)); await fs.promises.unlink(full(name) + ".meta").catch(() => {}); }
  });
  return {
    name: "disk", file,
    publicUrl: (name, tok) => `${pub}/api/files/${name.split("/").map(encodeURIComponent).join("/")}?token=${tok}`,
    async getFiles({ prefix = "" } = {}) { return [walk(root).filter(f => !/\.(meta|part)$/.test(f)).map(f => path.relative(root, f).split(path.sep).join("/")).filter(n => n.startsWith(prefix)).map(file)]; },
    // отдаём только файлы переписки и только с их ключом; копии базы наружу не отдаются никогда
    async open(name, tok) {
      if (!/^(shops\/[^/]+\/)?chmedia\//.test(name)) return null;
      try {
        const f = full(name), m = JSON.parse(await fs.promises.readFile(f + ".meta", "utf8")), a = Buffer.from(String(m.tok)), b = Buffer.from(String(tok || ""));
        return a.length === b.length && crypto.timingSafeEqual(a, b) ? { f, ct: m.ct } : null;
      } catch (e) { return null; }
    }
  };
}

// ---------- расписание: «минута час * * *» по времени магазинов ----------
function due(expr, t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(t).map(x => [x.type, +x.value]));
  const [mi, h, ...rest] = expr.trim().split(/\s+/); if (rest.join(" ") !== "* * *") throw new Error("расписание не поддерживается: " + expr);
  const hit = (e, v) => e === "*" || (/^\*\/\d+$/.test(e) ? v % +e.slice(2) === 0 : /^\d+$/.test(e) ? +e === v : (() => { throw new Error("расписание не поддерживается: " + expr); })());
  return hit(mi, p.minute) && hit(h, p.hour);
}

// ---------- наблюдение за базой ----------
// За большими коллекциями следим с ограничением по дате: каждый запуск читает их заново, а бесплатных чтений 50 тысяч в день.
const SINCE = { orders: ["ts", 45], leads: ["ts", 30], reports: ["ts", 14], shiftLog: ["start", 62] };
const GONE = ref => ({ exists: false, id: ref.id, ref, data: () => undefined });

function watcher({ db, F, alive }) {
  const H = {}, stops = new Map(); let busy = 0; /* «коллекция магазина» → обработчики по видам событий */
  for (const [name, f] of Object.entries(F)) {
    const ev = f.__endpoint && f.__endpoint.eventTrigger; if (!ev) continue;
    const m = /^(shops\/\{shop\}\/)?(\w+)\/\{(\w+)\}(?:\/(msgs)\/\{(\w+)\})?$/.exec(ev.eventFilterPathPatterns.document); if (!m) throw new Error("не разобран путь функции " + name);
    const kind = ev.eventType.split(".v1.")[1].split(".")[0], k = (m[1] ? "s:" : "r:") + (m[4] || m[2]);
    (H[k] = H[k] || []).push({ name, f, kind, id: m[5] || m[3], cid: m[4] ? m[3] : "" });
  }
  async function fire(s, col, kind, before, after, cid) {
    const snap = after.exists ? after : before, list = (H[(s ? "s:" : "r:") + col] || []).filter(h => h.kind === kind || h.kind === "written");
    busy++;
    try {
      await Promise.all(list.map(async h => {
        const params = { [h.id]: snap.id, ...(s ? { shop: s } : {}), ...(h.cid ? { [h.cid]: cid } : {}) };
        /* кто изменил запись, база этому процессу не сообщает, поэтому в журнале автор честно «не определён» */
        try { await h.f.run({ params, data: h.kind === "created" ? after : { before, after }, authType: "автор не определён", authId: "" }); }
        catch (e) { bug(h.name, (s || "Mirflowers") + "/" + col + "/" + snap.id, e && e.message || e); }
      }));
    } finally { busy--; }
  }
  // подписка, которая сама поднимается после ошибки
  function sub(key, q, onSnap) {
    let un = null, dead = false, t = 0;
    const go = first => { un = q.onSnapshot(x => onSnap(x, first), e => { bug("подписка", key, e.message); if (!dead) t = setTimeout(() => go(false), 15000); }); };
    go(true); stops.set(key, () => { dead = true; clearTimeout(t); if (un) un(); });
  }
  function col(s, base, name) {
    if (!H[(s ? "s:" : "r:") + name]) return;
    const w = SINCE[name], q = w && !FULL ? base.collection(name).where(w[0], ">=", Date.now() - w[1] * DAY) : base.collection(name), old = new Map();
    sub(`${s}/${name}`, q, x => {
      for (const c of x.docChanges()) {
        const d = c.doc, b = old.get(d.id);
        if (c.type === "removed") { old.delete(d.id); if (b) d.ref.get().then(z => { if (!z.exists) return fire(s, name, "deleted", b, GONE(d.ref)); }).catch(e => bug("удаление", e.message)); continue; }
        old.set(d.id, d);
        if (b) { if (!b.updateTime.isEqual(d.updateTime)) fire(s, name, "updated", b, d); }
        /* первый снимок — это то, что уже было; созданное, пока сервер был выключен, обрабатываем */
        else if (d.createTime.toMillis() > alive) fire(s, name, "created", GONE(d.ref), d);
      }
    });
  }
  // сообщения лежат внутри чатов: следим за чатами со свежими сообщениями и дочитываем только новое
  function chats(s, base) {
    if (!H[(s ? "s:" : "r:") + "msgs"]) return;
    const seen = new Set();
    const one = (d, cid) => { if (seen.has(d.ref.path) || d.createTime.toMillis() <= alive) return; seen.add(d.ref.path); fire(s, "msgs", "created", GONE(d.ref), d, cid); };
    const read = async c => { const last = +c.data().lastTs || 0; const m = await c.ref.collection("msgs").where("ts", ">=", Math.max(alive, last - 6e5)).get(); m.docs.forEach(d => one(d, c.id)); };
    sub(`${s}/chats`, FULL ? base.collection("chats") : base.collection("chats").where("lastTs", ">=", alive - 6e4), x => x.docChanges().forEach(c => {
      if (c.type === "removed") return;
      if (FULL) { if (c.type === "added") sub(`${s}/chats/${c.doc.id}`, c.doc.ref.collection("msgs"), m => m.docChanges().forEach(y => y.type === "added" && one(y.doc, c.doc.id))); }
      else { /* второе чтение — на случай, если сообщение записали чуть позже самого чата или первое не удалось */
        read(c.doc).catch(e => bug("чат", c.doc.id, e.message)); setTimeout(() => read(c.doc).catch(e => bug("чат", c.doc.id, e.message)), 5000);
      }
    }));
  }
  function shop(s) {
    const base = s ? db.collection("shops").doc(s) : db, names = new Set(Object.keys(H).filter(k => k.startsWith(s ? "s:" : "r:")).map(k => k.slice(2)));
    names.delete("msgs"); names.forEach(n => col(s, base, n)); chats(s, base); log("слежу за магазином", s || "Mirflowers");
  }
  function drop(s) { for (const [k, un] of stops) if (k.startsWith(s + "/")) { un(); stops.delete(k); } }
  return {
    start() {
      shop("");
      const on = new Set();
      sub("#shops", db.collection("shops"), x => x.docChanges().forEach(c => {
        const s = c.doc.id, live = c.type !== "removed" && c.doc.data().blocked !== true;
        if (live && !on.has(s)) { on.add(s); shop(s); } else if (!live && on.has(s)) { on.delete(s); drop(s); log("магазин отключён", s); }
      }));
    },
    async stop() { for (const un of stops.values()) un(); stops.clear(); for (let i = 0; busy && i < 80; i++) await new Promise(r => setTimeout(r, 250)); }
  };
}

function main() {
  for (const k of ["GCLOUD_PROJECT"]) if (!process.env[k]) { console.error("Не задано: " + k); process.exit(1); }
  process.env.FIREBASE_CONFIG ||= JSON.stringify({ projectId: process.env.GCLOUD_PROJECT });
  if (PUB && !/^https:\/\//.test(PUB) && !process.env.FIRESTORE_EMULATOR_HOST) { console.error("PUBLIC_URL должен начинаться с https://"); process.exit(1); }
  fs.mkdirSync(FILES, { recursive: true });
  const admin = req("firebase-admin"), F = require(path.join(FDIR, "index.js")), db = admin.firestore(), express = req("express");
  const box = disk(FILES, PUB); admin.storage().bucket = () => box;

  let st = {}; try { st = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch (e) {}
  /* сколько был выключен: до суток догоняем новые записи, после долгого перерыва старые push и сообщения уже не шлём */
  const alive = st.alive && Date.now() - st.alive < DAY ? st.alive - 5000 : Date.now();
  const mark = () => { fs.writeFileSync(STATE + ".tmp", JSON.stringify({ alive: Date.now() })); fs.renameSync(STATE + ".tmp", STATE); };

  const app = express(); app.disable("x-powered-by");
  app.use(express.json({ limit: "15mb", verify: (q, r, b) => { q.rawBody = b; } }));
  const api = express.Router();
  api.get("/health", (q, r) => r.type("text").send("ok"));
  api.get("/files/*", async (q, r) => { const x = await box.open(q.params[0], q.query.token); if (!x) return r.status(404).end(); r.set({ "Cache-Control": "public, max-age=31536000", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" }).type(x.ct || "application/octet-stream").sendFile(x.f, { dotfiles: "allow" }); });
  api.all("/:fn", (q, r, next) => { const f = Object.prototype.hasOwnProperty.call(F, q.params.fn) && F[q.params.fn], e = f && f.__endpoint; if (!e || !(e.callableTrigger || e.httpsTrigger)) return next(); return f(q, r); });
  app.use(["/api", `/${process.env.GCLOUD_PROJECT}/asia-southeast1`, "/"], api);
  app.use((q, r) => r.status(404).end());
  app.use((e, q, r, n) => { bug("запрос", q.path, e.message); if (!r.headersSent) r.status(e.status || 500).end(); });
  const srv = app.listen(PORT, () => log("Posy слушает порт", PORT));

  const W = watcher({ db, F, alive }); W.start(); mark(); setInterval(mark, 30000);
  const cron = Object.entries(F).filter(([, f]) => f.__endpoint && f.__endpoint.scheduleTrigger), run = new Set(); cron.forEach(([, f]) => due(f.__endpoint.scheduleTrigger.schedule, new Date()));
  let last = Math.floor(Date.now() / 6e4);
  setInterval(() => { const m = Math.floor(Date.now() / 6e4); if (m === last) return; last = m; for (const [n, f] of cron) if (!run.has(n) && due(f.__endpoint.scheduleTrigger.schedule, new Date(m * 6e4))) { run.add(n); Promise.resolve(f.run({ scheduleTime: new Date(m * 6e4).toISOString() })).catch(e => bug(n, e.message)).finally(() => run.delete(n)); } }, 5000);
  let bye = false; const stop = async () => { if (bye) return; bye = true; log("останавливаюсь"); srv.close(); mark(); await W.stop(); process.exit(0); };
  process.on("SIGTERM", stop); process.on("SIGINT", stop); process.on("unhandledRejection", e => bug("необработанная", e && e.message || e));
}
if (require.main === module) main(); else module.exports = { due, disk };
