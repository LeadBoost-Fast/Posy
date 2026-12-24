// Сайт без серверных функций и без хранилища файлов (так бывает, когда у Firebase выключена оплата): номера заказов ставит сам сайт,
// фото сохраняется в записи, сотрудника можно убрать, а вместо смены пароля предлагается письмо. Функции здесь нарочно не запускаются. Запуск:
//   npx --prefix tests firebase emulators:exec --only firestore,auth --project mirflowersbase "node tests/seed.cjs && node tests/no-server.cjs"
require("./bento-first.cjs");
const { chromium, login } = require("./audit-lib.cjs");
const PRJ = "mirflowersbase", FS = `http://127.0.0.1:8080/v1/projects/${PRJ}/databases/(default)/documents`, AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x";
const H = { "content-type": "application/json", Authorization: "Bearer owner" };
let bad = 0, n = 0; const ok = (c, m, x) => { n++; if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + m + (c || x === undefined ? "" : " — " + JSON.stringify(x))); };
const val = v => typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? { integerValue: String(v) } : { stringValue: v };
const put = async (p, d) => { const r = await fetch(`${FS}/${p}`, { method: "PATCH", headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, val(v)])) }) }); if (!r.ok) throw new Error("put " + p + " " + r.status); };
const get = async p => { const r = await fetch(`${FS}/${p}`, { headers: H }); return r.ok ? (await r.json()).fields || {} : null; };
const user = async email => (await (await fetch(AUTH, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "secret12", returnSecureToken: true }) })).json()).localId;
const until = async (f, ms = 40000) => { const t = Date.now(); for (;;) { const r = await f(); if (r || Date.now() - t > ms) return r; await new Promise(z => setTimeout(z, 400)); } };
const num = async p => +(((await get(p)) || {}).no || {}).integerValue || 0;

// сервер функций отвечает 500, хранилище отказывает: как у проекта с выключенной оплатой
async function enter(br, who) {
  const s = await login(br, who), c = s.pg.context();
  await c.route("http://127.0.0.1:5001/**", r => r.fulfill({ status: 500, contentType: "text/html", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: "Server Error" }));
  await c.route("http://127.0.0.1:9199/**", r => r.fulfill({ status: 403, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: '{"error":{"code":403,"message":"Permission denied."}}' }));
  return s.pg;
}
const mk = (p, x = {}) => p.evaluate(async x => (await sdb().collection("orders").add({ client: "Проверка", phone: "+7 700 000 00 00", bn: "Без сервера", p: 1000, fee: 0, pre: 0, paid: false, st: 0, date: today(), time: "18:00", loc: "main", by: U.uid, ts: Date.now(), createdAt: TS(), ...x })).id, x);
// попытка записи в обход сайта: true, если база отказала
const denied = (p, f, a) => p.evaluate(async ([f, a]) => { try { await (new Function("a", "return (async()=>{" + f + "})()"))(a); return false; } catch (e) { return e.code === "permission-denied"; } }, [f, a]);
const PAIR = `const b=db.batch();b.set(sdb().collection("counters").doc("orders"),{n:a.n,at:1,o:a.id});b.update(sdb().collection("orders").doc(a.id),{no:a.no});await b.commit()`;

(async () => {
  const own = await user("own@nosrv.test"), fl = await user("fl@nosrv.test"), op = await user("op@nosrv.test"), co = await user("co@nosrv.test");
  await put("shops/nosrv", { name: "Без сервера", test: true, createdAt: Date.now() });
  for (const [u, role, e] of [[own, "owner", "own"], [fl, "florist", "fl"], [op, "operator", "op"], [co, "courier", "co"]]) {
    await put(`shops/nosrv/staff/${u}`, { name: "Проверка " + e, email: e + "@nosrv.test", role, active: true });
    await put(`members/${u}`, { shop: "nosrv", ts: Date.now(), by: "seed" });
  }
  await put("shops/nosrv/settings/main", { name: "Без сервера", dayStart: "00:00" });
  await put("counters/orders", { n: 41, at: 1 }); /* у Mirflowers сервер уже дошёл до №41, поля o в его счётчике нет */

  const br = await chromium.launch(), F = await enter(br, "fl@nosrv.test"), O2 = await enter(br, "op@nosrv.test");
  // 1. номера
  const ids = (await Promise.all([mk(F), mk(O2), mk(F), mk(O2)])), P = "shops/nosrv/orders/";
  await until(async () => (await Promise.all(ids.map(i => num(P + i)))).every(Boolean));
  const got = (await Promise.all(ids.map(i => num(P + i)))).sort();
  ok(got.join() === "1,2,3,4", "1.1 два сотрудника сразу создают заказы: №1–№4 без повторов и пропусков", got);
  ok(await F.evaluate(id => { const o = O.find(x => x.id === id); return !!o && oNo(o) === "00000" + o.no + "P"; }, ids[0]), "1.2 у заказа номер вида 000001P");
  await put(P + "old1", { bn: "Старый", st: 4, by: fl, ts: Date.now() - 5 * 864e5, date: "2026-01-01", loc: "main" });
  const M = await enter(br, "operator"), mid = await mk(M);
  await until(() => num("orders/" + mid));
  // свежие заказы стенда без номера сайт тоже нумерует, поэтому сверяем весь ряд: от №42 подряд, без повторов
  const row = async () => (((await (await fetch(`${FS}:runQuery`, { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "orders" }], where: { fieldFilter: { field: { fieldPath: "no" }, op: "GREATER_THAN", value: { integerValue: "0" } } } } }) })).json()).map(x => x.document && +x.document.fields.no.integerValue).filter(Boolean)).sort((a, b) => a - b));
  const R = await row();
  ok(await num("orders/" + mid) >= 42 && R.every((x, i) => x === 42 + i), "1.3 Mirflowers продолжает счёт сервера: после №41 идёт №42 и дальше подряд", R);
  ok(await num(P + "old1") === 0, "1.4 старым заказам номера не ставятся");

  // поиск по номеру: загруженный заказ, русская «р», и старый заказ, которого нет среди загруженных (без ts он не попадает в подписку)
  const code = await O2.evaluate(id => oNo(O.find(x => x.id === id)), ids[2]);
  const gs = async q => { await O2.locator("#gsq").fill(q); await O2.waitForTimeout(300); return O2.evaluate(() => ({ first: (document.querySelector("#gsr [data-a=gs_o]") || { dataset: {} }).dataset.id || "", t: document.querySelector("#gsr").textContent, emp: !!document.querySelector("#gsr .emp") })); };
  await O2.evaluate(() => gsOpen()); await O2.locator("#gsq").waitFor();
  const g1 = await gs(code), g2 = await gs(String(parseInt(code, 10)));
  ok(g1.first === ids[2] && g1.t.includes("№" + code) && !g1.emp, "1.5 общий поиск находит заказ по номеру и показывает номер", g1);
  ok(g2.first === ids[2], "1.6 хватает одной цифры, без нулей и буквы", g2);
  await put(P + "far1", { bn: "Давний заказ", st: 4, by: fl, date: "2025-01-01", loc: "main", no: 5000 });
  await O2.evaluate(id => { histNeed = () => {}; ON = 300; O.find(x => x.id === id).no = 9000; }, ids[2]); // номер 5000 меньше последнего, значит такой заказ был
  await gs("5000");
  ok(await until(() => O2.evaluate(() => /Давний заказ/.test(document.querySelector("#gsr").textContent)), 8000), "1.7 давний заказ, которого нет в загруженных, находится по номеру");
  await O2.evaluate(() => modal(""));

  // 2. правила: номер нельзя выбрать, повторить или сменить
  const cnt = async () => +(await get("shops/nosrv/counters/orders")).n.integerValue, c0 = await cnt();
  ok(await denied(F, `await sdb().collection("orders").doc(a.id).update({no:77})`, { id: "old1" }), "2.1 номер без счётчика не записать");
  ok(await denied(F, PAIR, { id: "old1", n: c0 + 5, no: c0 + 5 }), "2.2 номер через один не записать");
  ok(await denied(F, PAIR, { id: "old1", n: c0 + 1, no: c0 }), "2.3 повторить чужой номер нельзя");
  ok(await denied(F, PAIR, { id: ids[0], n: c0 + 1, no: c0 + 1 }), "2.4 сменить уже выданный номер нельзя");
  ok(await denied(F, `await sdb().collection("counters").doc("orders").set({n:a.n,at:1,o:a.id})`, { id: "old1", n: c0 + 1 }), "2.5 счётчик отдельно не двигается");
  ok(await denied(F, `await sdb().collection("counters").doc("orders").delete()`, {}), "2.6 счётчик не удалить");
  ok(await denied(F, `const b=db.batch();b.set(sdb().collection("counters").doc("orders"),{n:a.n,at:1,o:a.id});b.update(sdb().collection("orders").doc(a.id),{no:a.n,p:1});await b.commit()`, { id: "old1", n: c0 + 1 }), "2.7 вместе с номером нельзя поменять цену");
  const C = await enter(br, "co@nosrv.test");
  ok(await denied(C, PAIR, { id: "old1", n: c0 + 1, no: c0 + 1 }), "2.8 курьер номера не ставит");
  ok(await denied(M, `const s=db.collection("shops").doc("nosrv"),b=db.batch();b.set(s.collection("counters").doc("orders"),{n:a.n,at:1,o:"old1"});b.update(s.collection("orders").doc("old1"),{no:a.n});await b.commit()`, { n: c0 + 1 }), "2.9 оператор другого магазина номера не ставит");
  ok(await cnt() === c0, "2.10 счётчик после попыток не изменился", [c0, await cnt()]);

  // 3. фото: хранилище отказывает, снимок сжимается и остаётся в записи
  const big = `const c=document.createElement("canvas");c.width=1600;c.height=1200;const g=c.getContext("2d");for(let i=0;i<9000;i++){g.fillStyle="hsl("+Math.random()*360+",70%,50%)";g.fillRect(Math.random()*1600,Math.random()*1200,40,40)}return c.toDataURL("image/jpeg",.9)`;
  const ph = await F.evaluate(async b => { const u = new Function(b)(); const r = await upImg(u, "orders"), im = new Image(); im.src = r; await im.decode(); return { was: u.length, now: r.length, w: im.width, h: im.height, d: r.slice(0, 15) }; }, big);
  ok(ph.was > 4e5 && ph.now <= 95000 && ph.d === "data:image/jpeg" && ph.w >= 400, "3.1 тяжёлое фото сохраняется сжатым, а не теряется", ph);
  ok(Math.abs(ph.w / ph.h - 4 / 3) < .02, "3.2 пропорции фото сохранены", ph);
  const pdf = await F.evaluate(async () => { try { await upImg("data:application/pdf;base64," + "A".repeat(5e5), "orders"); return ""; } catch (e) { return e.message; } });
  ok(/фото вместо PDF/.test(pdf), "3.3 большой PDF: понятная ошибка", pdf);

  // 4. сотрудники
  const W = await enter(br, "own@nosrv.test");
  const click = (p, a, id) => p.evaluate(([a, id]) => { const b = document.createElement("button"); b.dataset.a = a; b.dataset.id = id; document.getElementById("v").appendChild(b); b.click(); b.remove(); }, [a, id]);
  await W.evaluate(() => { window.__T = []; const t = toast; toast = (...a) => { window.__T.push(String(a[0])); return t(...a); }; });
  const said = re => until(() => W.evaluate(s => window.__T.some(x => new RegExp(s).test(x)), re), 15000);
  await click(W, "tpw", fl); await W.locator("#npw").fill("newpass1"); await W.locator("#npk").click();
  ok(await said("Письмо для сброса"), "4.1 смена пароля: сайт предлагает письмо", await W.evaluate(() => window.__T));
  await W.locator("#npm").click();
  ok(await said("Письмо для сброса отправлено"), "4.2 письмо для сброса уходит без сервера", await W.evaluate(() => window.__T));
  await click(W, "tdel", op);
  await until(async () => !(await get("shops/nosrv/staff/" + op)));
  ok(!(await get("shops/nosrv/staff/" + op)) && await until(async () => !(await get("members/" + op)), 8000), "4.3 сотрудник убран из магазина и справочника");
  ok(await until(() => O2.evaluate(async () => { try { await db.collection("shops").doc("nosrv").collection("orders").limit(1).get({ source: "server" }); return false; } catch (e) { return e.code === "permission-denied"; } }), 10000), "4.4 у убранного сотрудника нет доступа к заказам");

  // 5. копии: ежедневную делает GitHub, кнопка «сейчас» без сервера подсказывает скачать файл
  const card = lb => W.evaluate(lb => { SH.lastBackup = lb; const d = document.createElement("div"); d.innerHTML = expCard(); return d.textContent; }, lb), now = Date.now();
  ok(/Ежедневных копий пока нет/.test(await card(null)) && /последняя.+Хранится 14 дней/.test(await card({ at: now, ok: true, docs: 5 })), "5.1 экран копий честно говорит, есть ли ежедневная копия");
  ok(/давно не делалась/.test(await card({ at: now - 3 * 864e5, ok: true })) && /не удалась: копия неполная/.test(await card({ at: now, ok: false, err: "копия неполная" })), "5.2 видно, что копии остановились или не удались");
  await click(W, "bk_now", "");
  ok(await said("файл скачается на это устройство"), "5.3 «Копия на сервер сейчас» без сервера предлагает скачать файл", await W.evaluate(() => window.__T));

  await br.close();
  console.log(bad ? `ИТОГ: не прошло ${bad} из ${n}` : `ИТОГ: все ${n} проверок прошли`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log("CRASH", e.message.slice(0, 400)); process.exit(1); });
