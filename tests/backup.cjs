// Ежедневная копия и восстановление (tools/backup.cjs) на пустой тестовой базе. Нужен только эмулятор базы:
//   npx --prefix tests firebase emulators:exec --only firestore --project mirflowersbase "node tests/backup.cjs"
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080"; process.env.GCLOUD_PROJECT ||= "mirflowersbase";
const fs = require("fs"), os = require("os"), path = require("path"), zlib = require("zlib"), { spawnSync } = require("child_process");
const admin = require("../functions/node_modules/firebase-admin"), B = require("../tools/backup.cjs");
if (!admin.apps.length) admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT });
const db = admin.firestore(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "posy-")), f = path.join(dir, "c.gz"), undo = path.join(dir, "u.gz");
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + m + (c || x === undefined ? "" : " — " + JSON.stringify(x))); };
const get = async p => { const d = await db.doc(p).get(); return d.exists ? d.data() : null; };
const fails = async p => { try { await p; return ""; } catch (e) { return e.message; } };
const LIM = { reads: 25000, mb: 250 };

(async () => {
  // 0. хранение
  const days = [...Array(200)].map((_, i) => "copy-" + new Date(Date.UTC(2026, 11, 23) - i * 864e5).toISOString().slice(0, 10) + "-0317");
  const del = B.prune([...days, "copy-2026-12-23-1200", "undo-2026-12-20-1000", "undo-2026-10-01-1000", "v1"]), left = [...days, "copy-2026-12-23-1200"].filter(t => !del.includes(t));
  ok(left.length === 14 + 6 && left.includes("copy-2026-12-23-1200") && !left.includes("copy-2026-12-23-0317") && ["12", "11", "10", "09", "08", "07"].every(m => left.includes(`copy-2026-${m}-01-0317`)), "0.1 остаются 14 дней и первые копии месяцев", left);
  ok(del.includes("undo-2026-10-01-1000") && !del.includes("undo-2026-12-20-1000") && !del.includes("v1"), "0.2 старый снимок отмены удаляется, чужие теги нет");

  // 1. копия
  const T = admin.firestore.Timestamp.fromMillis(1766480000123), photo = "data:image/jpeg;base64," + "A".repeat(7e5);
  const full = { bn: "Розы", p: 1500.5, ok: true, nil: null, ts: T, geo: new admin.firestore.GeoPoint(43.2, 76.9), ref: db.doc("customers/77010000001"), bin: Buffer.from("abc"), li: [{ a: 1, t: T }], m: { x: { y: "z" } } };
  await db.doc("orders/o1").set(full);
  for (let i = 0; i < 230; i++) await db.doc("activityLogs/l" + i).set({ a: "Вход", i });
  for (let i = 0; i < 12; i++) await db.doc("orders/ph" + i).set({ proof: photo, i });
  await db.doc("counters/orders").set({ n: 41 }); await db.doc("customers/77010000001").set({ name: "Анна" }); await db.doc("staff/u1").set({ role: "florist" }); await db.doc("members/a1").set({ shop: "allium" }); await db.doc("members/b1").set({ shop: "beta" });
  await db.doc("settings/main").set({ name: "Mirflowers" }); await db.doc("secrets/channels").set({ wa: "секрет" });
  await db.doc("chats/c1").set({ n: 1 }); await db.doc("chats/c1/msgs/m1").set({ t: "привет" });
  await db.doc("shops/allium").set({ name: "Allium" }); await db.doc("shops/allium/orders/o1").set({ bn: "Пионы" }); await db.doc("shops/allium/chats/c1/msgs/m1").set({ t: "allium" }); await db.doc("shops/allium/settings/main").set({ name: "Allium" });
  await db.doc("shops/ghost/orders/g1").set({ bn: "Без карточки магазина" });
  const s = await B.save(f, LIM), lines = zlib.gunzipSync(fs.readFileSync(f)).toString().trim().split("\n").map(JSON.parse), paths = lines.map(l => l.path).filter(Boolean);
  ok(s.docs === s.total && !s.skipped.length && new Set(paths).size === paths.length && paths.length === s.docs, "1.1 в копии всё и без повторов", s);
  ok(["chats/c1/msgs/m1", "shops/allium/chats/c1/msgs/m1", "shops/ghost/orders/g1", "shops/allium"].every(p => paths.includes(p)), "1.2 сообщения чатов и все магазины на месте");
  ok(!paths.some(p => p.startsWith("secrets/")), "1.3 ключи каналов в копию не попали");
  const small = await B.save(path.join(dir, "s.gz"), { reads: 100, mb: 250 });
  ok(small.skipped.join() === "activityLogs", "1.4 при нехватке лимита пропускается журнал, а не заказы", small);

  // 2. отметка
  await B.mark({ ok: true, docs: s.docs });
  ok((await get("settings/main")).lastBackup.docs === s.docs && (await get("shops/allium/settings/main")).lastBackup.ok && (await get("settings/main")).name === "Mirflowers" && !(await get("shops/ghost/settings/main")), "2.1 отметка о копии у каждого магазина с настройками");

  // 3. удалили данные: просмотр ничего не меняет, возврат возвращает точно
  await db.recursiveDelete(db.collection("orders")); await db.recursiveDelete(db.collection("chats")); await db.doc("shops/allium/orders/o1").delete(); await db.doc("customers/77010000001").set({ name: "Анна новая" }); await db.doc("counters/orders").set({ n: 60 }); await db.doc("staff/u1").delete();
  const R = (o, file = f) => B.restore(file, { shop: "mirflowers", what: "orders", mode: "missing", apply: true, undo, ...o });
  let r = await R({ apply: false });
  ok(r.add === 13 && !r.written && !(await get("orders/o1")), "3.1 просмотр считает и ничего не пишет", r);
  r = await R({});
  const o = await get("orders/o1");
  ok(r.written === 13 && o.ts.isEqual(T) && o.geo.latitude === 43.2 && o.ref.path === "customers/77010000001" && o.bin.toString() === "abc" && o.li[0].t.isEqual(T) && o.nil === null && o.m.x.y === "z" && o.p === 1500.5, "3.2 заказы вернулись, все типы полей целы", r);
  ok((await get("orders/ph11")).proof === photo, "3.3 фото вернулось");
  ok(!(await get("shops/allium/orders/o1")) && !(await get("chats/c1")), "3.4 чужой магазин и другие разделы не тронуты");
  await R({ what: "chats" }); ok((await get("chats/c1/msgs/m1")).t === "привет", "3.5 чат вернулся с сообщениями");
  await R({ shop: "allium" }); ok((await get("shops/allium/orders/o1")).bn === "Пионы", "3.6 заказ второго магазина вернулся");

  // 4. испорченные записи, отмена, счётчик, доступ
  await R({ what: "customers" }); ok((await get("customers/77010000001")).name === "Анна новая", "4.1 обычный режим не трогает существующее");
  await R({ what: "all", mode: "replace" });
  ok((await get("customers/77010000001")).name === "Анна" && (await get("counters/orders")).n === 60, "4.2 режим «как в копии» вернул старое, счётчик номеров не откатился");
  ok(!(await get("staff/u1")), "4.3 «всё» не возвращает доступ сотрудникам");
  await R({ what: "customers", mode: "replace", undo: path.join(dir, "u2.gz") }, undo);
  ok((await get("customers/77010000001")).name === "Анна новая", "4.4 восстановление можно отменить");
  await db.doc("members/a1").delete(); await db.doc("members/b1").delete();
  await R({ what: "staff" }); ok(await get("staff/u1") && !(await get("members/a1")), "4.5 доступ возвращается отдельно и только своему магазину");
  await R({ what: "staff", shop: "allium" }); ok(await get("members/a1") && !(await get("members/b1")), "4.6 то же для второго магазина");

  // 5. защита
  const cut = path.join(dir, "cut.gz"); fs.writeFileSync(cut, zlib.gzipSync(lines.slice(0, 5).map(l => JSON.stringify(l)).join("\n")));
  ok(/повреждён/.test(await fails(R({}, cut))), "5.1 оборванная копия не принимается");
  ok(/нет таких данных/.test(await fails(R({ shop: "nety" }))) && /Неверное имя/.test(await fails(R({ shop: "../x" }))), "5.2 неверный магазин");
  const cli = spawnSync(process.execPath, [path.join(__dirname, "../tools/backup.cjs"), "save", "--out", cut, "--reads", "100"], { encoding: "utf8", env: { ...process.env, GITHUB_OUTPUT: path.join(dir, "gh") } });
  ok(cli.status === 3 && !/7701|Анна|allium/i.test(cli.stdout + cli.stderr) && /partial=1/.test(fs.readFileSync(path.join(dir, "gh"), "utf8")), "5.3 неполная копия даёт код 3, в журнале нет данных клиентов", [cli.status, cli.stdout, cli.stderr]);

  fs.rmSync(dir, { recursive: true }); console.log("Ошибок: " + bad); process.exit(bad ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(1); });
