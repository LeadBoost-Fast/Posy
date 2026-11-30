#!/usr/bin/env node
/* Сколько сообщений в чатах Mirflowers по месяцам — чтобы прикинуть, сколько стоил бы официальный WhatsApp через Meta.
   Только читает базу и печатает числа (без имён, номеров и текстов).
   Meta берёт деньги за исходящие: ответ в течение 24 часов после сообщения клиента — «сервисное» (1000 в месяц на номер бесплатно),
   позже 24 часов — нужен шаблон (utility / marketing).
   Запуск: GOOGLE_APPLICATION_CREDENTIALS=ключ.json node tools/count-msgs.cjs --project mirflowersbase --months 6 */
const admin = require("firebase-admin");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > -1 ? process.argv[i + 1] : d; };
const project = arg("project", "mirflowersbase"), months = +arg("months", 6);
admin.initializeApp({ projectId: project });
const db = admin.firestore();
const ms = v => v && typeof v.toMillis === "function" ? v.toMillis() : +v || 0;
const d0 = new Date(); d0.setUTCDate(1); d0.setUTCHours(0, 0, 0, 0); d0.setUTCMonth(d0.getUTCMonth() - (months - 1));
const since = d0.getTime(), key = t => new Date(t + 5 * 36e5).toISOString().slice(0, 7);
(async () => {
  const chats = await db.collection("chats").get();
  const M = {}, CH = {}, N = { chats: 0, chatsActive: 0 };
  const row = (m, c) => { M[m] = M[m] || {}; return M[m][c] = M[m][c] || { in: 0, out: 0, svc: 0, tpl: 0, ph: 0, crm: 0, crmSvc: 0, crmTpl: 0, chats: new Set() }; };
  for (const c of chats.docs) {
    N.chats++; const cd = c.data(), ch0 = String(cd.ch || c.id.split("_")[0] || "?"), ch = ch0 === "wa" ? "wa_номер" + (cd.wi != null && cd.wi !== "" ? cd.wi : "0") : ch0; CH[ch] = (CH[ch] || 0) + 1;
    const q = await c.ref.collection("msgs").where("ts", ">=", since - 864e5).get();
    const L = q.docs.map(d => ({ dir: d.data().dir, ts: ms(d.data().ts), st: d.data().st, ph: d.data().via === "phone" })).filter(x => x.ts).sort((a, b) => a.ts - b.ts);
    if (L.some(x => x.ts >= since)) N.chatsActive++;
    let lastIn = 0;
    for (const x of L) {
      if (x.dir === "in") lastIn = x.ts;
      if (x.ts < since) continue;
      const r = row(key(x.ts), ch); r.chats.add(c.id);
      if (x.dir === "in") r.in++;
      else if (x.dir === "out" && x.st !== "failed") { r.out++; const w = lastIn && x.ts - lastIn <= 864e5; if (w) r.svc++; else r.tpl++; if (x.ph) r.ph++; else { r.crm++; if (w) r.crmSvc++; else r.crmTpl++; } }
    }
  }
  console.log("ИТОГ_ЧАТЫ всего=" + N.chats + " активных_за_период=" + N.chatsActive + " по_каналам=" + JSON.stringify(CH));
  for (const m of Object.keys(M).sort()) for (const c of Object.keys(M[m]).sort()) {
    const r = M[m][c], svcPaid = Math.max(0, r.svc - 1000), cost = svcPaid * 9 + r.tpl * 11, cost2 = Math.max(0, r.crmSvc - 1000) * 9 + r.crmTpl * 11;
    console.log(`ИТОГ_МЕСЯЦ ${m} канал=${c} чатов=${r.chats.size} входящих=${r.in} исходящих=${r.out} ответов_в_24ч=${r.svc} позже_24ч=${r.tpl} с_телефона=${r.ph} из_Posy=${r.crm} (в_24ч=${r.crmSvc} позже=${r.crmTpl}) Meta_если_всё_через_API=${cost}₸ Meta_если_телефон_бесплатно=${cost2}₸`);
  }
  process.exit(0);
})().catch(e => { console.error("ОШИБКА", e.message); process.exit(1); });
