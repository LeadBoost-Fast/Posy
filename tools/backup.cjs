#!/usr/bin/env node
/* Ежедневная копия базы и восстановление из неё. Работает на бесплатном тарифе Firebase, запускают
   .github/workflows/backup.yml и restore.yml, инструкция: docs/REZERVNYE_KOPII.md.

     node tools/backup.cjs save --out copy.jsonl.gz [--reads 10000] [--mb 250]
     node tools/backup.cjs mark --ok 1 --docs 1234        отметка «последняя копия» в настройках магазинов
     node tools/backup.cjs restore --in copy.jsonl.gz --shop mirflowers --what orders --mode missing [--apply 1 --undo undo.jsonl.gz]
     node tools/backup.cjs prune < список_тегов           печатает теги старых копий, которые пора удалить

   Репозиторий открытый, значит и журнал запусков видят все: сюда печатаем только количества, без имён, телефонов и путей документов.
   Код выхода: 0 — всё хорошо, 3 — копия сделана, но неполная, 1 — ошибка. */
const fs = require("fs"), path = require("path"), zlib = require("zlib"), readline = require("readline"), { once } = require("events");

// Ключи каналов связи и адреса устройств не копируем: их вводят заново, а «кто в сети» не нужно
const SKIP = new Set(["secrets", "pushTokens", "presence"]);
// Если всё не помещается в дневной лимит, эти разделы уступают место остальным
const LAST = ["rpDone", "jrSeen", "builds", "activityLogs", "audit"];
// Разделы, которые возвращаем вместе. Доступ сотрудников — только отдельным выбором: иначе уволенный снова сможет войти
const WHAT = {
  orders: ["orders", "pubOrders", "reviews", "counters"],
  customers: ["customers", "leads", "deals", "subs", "visits", "webLeads"],
  stock: ["inventory", "invcost", "invCounts", "stockMovements", "stockReqs", "showcase", "bouquets", "gallery", "pubShop"],
  chats: ["chats"],
  money: ["expenses", "shifts", "shiftLog", "shiftRequests", "otReqs", "payReqs"],
  settings: ["settings", "locations", "layouts"],
  staff: ["staff", "members"],
};
const MAX_WRITES = 15000; // бесплатно 20 000 записей в сутки, остальное нужно работающему сайту
const PAGE = 100;

class Say extends Error {} // ошибка, текст которой можно показать всем
const arg = (n, d = "") => { const i = process.argv.indexOf("--" + n); return i > -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : d; };

/* "orders/1" -> магазин "" (Mirflowers), раздел orders; "shops/x/orders/1" -> магазин x; "shops/x" -> магазин x, раздел shops */
function place(p) {
  const s = p.split("/");
  if (s[0] !== "shops") return { shop: "", col: s[0] };
  return { shop: s[1], col: s.length > 2 ? s[2] : "shops" };
}
function wanted(p, shop, what) {
  const x = place(p);
  if (x.col === "members") return what === "staff"; // общий справочник, магазин проверяется по содержимому
  if (x.shop !== (shop === "mirflowers" ? "" : shop)) return false;
  if (what === "all") return !WHAT.staff.includes(x.col);
  return WHAT[what].includes(x.col);
}
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(i => [i, x[i]])) : x);

/* Хранение: по одной копии за каждый из 14 последних дней, первая копия месяца за полгода, снимки перед восстановлением — 30 дней */
function prune(tags) {
  const L = tags.map(t => ({ t, m: /^(copy|undo)-(\d{4}-\d{2}-\d{2})-\d{4}$/.exec(t) })).filter(x => x.m).map(x => ({ t: x.t, kind: x.m[1], day: x.m[2] })).sort((a, b) => a.t < b.t ? 1 : -1);
  const copies = L.filter(x => x.kind === "copy"), keep = new Set(), days = new Set(), months = new Map();
  for (const x of copies) if (!days.has(x.day) && days.size < 14) { days.add(x.day); keep.add(x.t); }
  for (const x of copies) months.set(x.day.slice(0, 7), x.t); // список от новых к старым, остаётся первая копия месяца
  [...months.values()].slice(0, 6).forEach(t => keep.add(t));
  const newest = L.length ? Math.max(...L.map(x => Date.parse(x.day))) : 0;
  for (const x of L) if (x.kind === "undo" && newest - Date.parse(x.day) <= 30 * 864e5) keep.add(x.t);
  return L.filter(x => !keep.has(x.t)).map(x => x.t);
}

function firestore() {
  let admin; for (const m of ["firebase-admin", "../functions/node_modules/firebase-admin"]) { try { admin = require(m); break; } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; } }
  if (!admin) throw new Say("Нет библиотеки firebase-admin. Выполните: npm ci --prefix functions");
  if (!admin.apps.length) admin.initializeApp({ projectId: arg("project", process.env.GCLOUD_PROJECT || "mirflowersbase") });
  return { admin, db: admin.firestore(), ...require("./fs-codec.cjs")(admin.firestore) };
}

function writer(file) {
  const z = zlib.createGzip(), f = fs.createWriteStream(path.resolve(file), { mode: 0o600 }), done = new Promise((ok, no) => { f.on("finish", ok); f.on("error", no); z.on("error", no); });
  done.catch(() => {}); z.pipe(f);
  return { put: async o => { const s = JSON.stringify(o) + "\n"; if (!z.write(s)) await once(z, "drain"); return Buffer.byteLength(s); }, end: () => { z.end(); return done; } };
}

async function save(out, { reads, mb }) {
  const { admin, db, enc } = firestore(), ID = admin.firestore.FieldPath.documentId();
  const shops = await db.collection("shops").listDocuments();
  const cols = (await db.listCollections()).concat(...(await Promise.all(shops.map(d => d.listCollections())))).filter(c => !SKIP.has(c.id));
  // Вложенные разделы (сообщения чатов) читаем одним запросом на все магазины: обход каждого документа удвоил бы расход лимита
  const nested = new Set(["msgs"]);
  await Promise.all(cols.filter(c => c.path !== "shops").map(async c => { const d = (await c.limit(1).get()).docs[0]; if (d) (await d.ref.listCollections()).forEach(x => nested.add(x.id)); }));
  const jobs = cols.map(c => ({ q: c, id: c.id })).concat([...nested].map(id => ({ q: db.collectionGroup(id), id })));
  await Promise.all(jobs.map(async j => { j.n = (await j.q.count().get()).data().count; }));
  const rank = j => LAST.indexOf(j.id) + 1; jobs.sort((a, b) => rank(a) - rank(b));

  const w = writer(out); await w.put({ meta: { at: new Date().toISOString(), format: 1 } });
  let docs = 0, planned = 0, bytes = 0; const skipped = [];
  for (const j of jobs) {
    if (planned + j.n > reads || bytes > mb * 1048576) { skipped.push(j); continue; }
    planned += j.n;
    for (let last = null; ;) {
      let q = j.q.orderBy(ID).limit(PAGE); if (last) q = q.startAfter(last);
      const s = await q.get();
      for (const d of s.docs) { bytes += await w.put({ path: d.ref.path, data: enc(d.data()) }); docs++; }
      if (s.size < PAGE) break; last = s.docs[s.size - 1];
    }
  }
  await w.put({ end: { docs, partial: skipped.length > 0 } }); await w.end();
  const total = jobs.reduce((a, j) => a + j.n, 0), names = [...new Set(skipped.map(j => j.id))];
  console.log(`Записей в копии: ${docs} из ${total}, объём ${(bytes / 1048576).toFixed(1)} МБ, магазинов: ${shops.length + 1}. Это около ${Math.round((docs + cols.length * 4) / 500)}% бесплатных чтений за день`);
  if (names.length) console.log("::error::Копия неполная, не поместились в бесплатный лимит разделы: " + names.join(", "));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `docs=${docs}\npartial=${names.length ? 1 : 0}\n`);
  return { docs, total, skipped: names };
}

/* Отметка для экрана «Резервная копия и экспорт» */
async function mark({ ok, docs, err }) {
  const { db } = firestore(), shops = await db.collection("shops").listDocuments();
  const lastBackup = ok ? { at: Date.now(), ok: true, docs } : { at: Date.now(), ok: false, err: err || "ошибка" };
  for (const p of ["settings/main", ...shops.map(d => d.path + "/settings/main")]) {
    try { await db.doc(p).update({ lastBackup }); } catch (e) { if (e.code !== 5) throw e; } // 5: у магазина ещё нет настроек
  }
}

async function readCopy(file, each) {
  let meta = null, end = null, n = 0;
  const src = fs.createReadStream(path.resolve(file)), z = src.pipe(zlib.createGunzip()); src.on("error", e => z.destroy(e));
  for await (const line of readline.createInterface({ input: z, crlfDelay: Infinity })) {
    if (!line) continue; const o = JSON.parse(line);
    if (o.meta) meta = o.meta; else if (o.end) end = o.end; else { n++; await each(o); }
  }
  if (!meta || meta.format !== 1 || !end || end.docs !== n) throw new Say("Файл копии повреждён или записан не до конца. Возьмите копию за другой день.");
  return meta;
}

async function restore(file, { shop, what, mode, apply, undo }) {
  if (!/^[a-z0-9_-]{1,40}$/i.test(shop)) throw new Say("Неверное имя магазина");
  if (what !== "all" && !WHAT[what]) throw new Say("Неизвестный раздел");
  if (!["missing", "replace"].includes(mode)) throw new Say("Неизвестный режим");
  const { db, enc, dec } = firestore(), L = [];
  const meta = await readCopy(file, o => {
    if (!wanted(o.path, shop, what)) return;
    if (place(o.path).col === "members" && (o.data.shop || "") !== (shop === "mirflowers" ? "" : shop)) return;
    L.push(o);
  });
  if (!L.length) throw new Say("В этой копии нет таких данных. Проверьте имя магазина и раздел.");
  const add = [], change = [], undoL = [];
  for (let i = 0; i < L.length; i += PAGE) {
    const part = L.slice(i, i + PAGE), refs = part.map(o => db.doc(o.path));
    const now = await db.getAll(...refs, ...(mode === "missing" ? [{ fieldMask: [] }] : []));
    now.forEach((d, k) => {
      if (!d.exists) return add.push(part[k]);
      // счётчик номеров назад не возвращаем: иначе новые заказы получат уже занятые номера
      if (mode === "missing" || place(part[k].path).col === "counters") return;
      const cur = enc(d.data());
      if (canon(cur) !== canon(part[k].data)) { change.push(part[k]); undoL.push({ path: part[k].path, data: cur }); }
    });
  }
  const todo = add.concat(change);
  console.log(`Копия от ${meta.at}. Записей в выбранном: ${L.length}. Пропали из базы и вернутся: ${add.length}.` + (mode === "replace" ? ` Отличаются и станут как в копии: ${change.length}.` : ""));
  if (what === "all") console.log("Сотрудники и доступ сюда не входят, их возвращают отдельным выбором.");
  const res = { inCopy: L.length, add: add.length, change: change.length, written: 0 };
  if (!apply) { console.log("Это просмотр, в базе ничего не изменилось."); return res; }
  if (todo.length > MAX_WRITES) throw new Say(`Записей слишком много для бесплатного лимита за один день: ${todo.length}, можно до ${MAX_WRITES}. Возвращайте по разделам в разные дни.`);
  if (undoL.length) { // прежний вид изменённых записей: чтобы восстановление можно было отменить
    if (!undo) throw new Say("Не указан файл для отмены");
    const w = writer(undo); await w.put({ meta: { at: new Date().toISOString(), format: 1 } });
    for (const o of undoL) await w.put(o); await w.put({ end: { docs: undoL.length } }); await w.end();
  }
  const isNew = new Set(add);
  for (let i = 0; i < todo.length; i += 20) { // документы бывают до 1 МБ, а запрос не больше 10 МБ: крупные пишем по одному
    const part = todo.slice(i, i + 20), big = JSON.stringify(part).length > 4e6;
    for (const chunk of big ? part.map(o => [o]) : [part]) {
      const one = async L => { const b = db.batch(); for (const o of L) isNew.has(o) ? b.create(db.doc(o.path), dec(o.data, db)) : b.set(db.doc(o.path), dec(o.data, db)); await b.commit(); res.written += L.length; };
      try { await one(chunk); }
      catch (e) { // 6: запись успели создать, пока мы читали; её не трогаем
        if (e.code !== 6) throw e;
        for (const o of chunk) try { await one([o]); } catch (e2) { if (e2.code !== 6) throw e2; }
      }
    }
  }
  console.log(`Готово, записано: ${res.written}.`);
  return res;
}

module.exports = { save, mark, restore, prune, wanted, place };

if (require.main === module) (async () => {
  const cmd = process.argv[2];
  if (cmd === "save") return (await save(arg("out", "copy.jsonl.gz"), { reads: +arg("reads", "10000"), mb: +arg("mb", "250") })).skipped.length ? 3 : 0;
  if (cmd === "mark") { await mark({ ok: arg("ok") === "1", docs: +arg("docs", "0") || 0, err: arg("err") }); return 0; }
  if (cmd === "restore") { await restore(arg("in"), { shop: arg("shop", "mirflowers"), what: arg("what"), mode: arg("mode", "missing"), apply: arg("apply") === "1", undo: arg("undo") }); return 0; }
  if (cmd === "prune") { console.log(prune(fs.readFileSync(0, "utf8").split(/\s+/).filter(Boolean)).join("\n")); return 0; }
  throw new Say("Команды: save, mark, restore, prune");
})().then(c => process.exit(c), e => {
  // подробности ошибки могут содержать путь документа, а в нём телефон клиента, поэтому в открытый журнал идёт только код
  const t = e instanceof Say ? e.message : e && e.code === 8 ? "Закончился бесплатный дневной лимит Firebase. Он обновится днём, около 12–13 часов по Алматы." : e && e.code === 7 ? "У ключа Firebase нет права читать базу." : "Ошибка, код " + String((e && e.code) || (e && e.name) || "?").slice(0, 40);
  console.log("::error::" + t); process.exit(1);
});
