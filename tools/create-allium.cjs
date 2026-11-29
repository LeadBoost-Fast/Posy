// Один раз: заводит рабочий магазин Allium Flower в базе Posy (папка shops/allium-flower).
// Данные — из карточки 2GIS. Если магазин уже есть, ничего не меняет.
const admin = require("firebase-admin");
admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: "mirflowersbase" });
const db = admin.firestore(), TS = admin.firestore.FieldValue.serverTimestamp();
(async () => {
  const base = db.collection("shops").doc("allium-flower");
  const ex = await db.collection("shops").where("name", "==", "Allium Flower").get();
  if ((await base.get()).exists || !ex.empty) { console.log("Allium Flower уже есть — ничего не меняю"); return; }
  const name = "Allium Flower", city = "Актау", pt = "41 мкр, 21 (Manhattan)", addr = "Актау, 41-й микрорайон, 21, ЖК Manhattan",
    phone = "+7 777 186 9743", hours = "Ежедневно 10:00–01:00";
  const b = db.batch();
  b.set(base, { name, city, test: false, phone, createdAt: Date.now(), createdBy: "posy-setup", owner: "" });
  b.set(base.collection("settings").doc("main"), { name, mainLoc: pt, addr, phone, hours, dayStart: "10:00", dayEnd: "01:00", fx: {},
    icats: ["Розы", "Тюльпаны", "Зелень", "Упаковка", "Материалы"], locGeo: { main: { lat: 43.685861, lng: 51.13918 } }, updatedAt: TS });
  b.set(base.collection("pubShop").doc("main"), { on: false, name, wa: "77771869743", ig: "allium.flower_aqtau", addr, hours, city, updatedAt: TS });
  await b.commit();
  console.log("Создан рабочий магазин Allium Flower (shops/allium-flower)");
})().catch(e => { console.error(e); process.exit(1); });
