/* Запись документов Firestore в JSON и обратно. Общая часть выгрузки (export-firestore.cjs) и ночных копий (backup.cjs).
   Время: {"__ts":миллисекунды}, ссылка: {"__ref":"путь"}, точка на карте: {"__geo":[широта,долгота]}, бинарные данные: {"__bytes":"base64"}. */
module.exports = ({ Timestamp: T, GeoPoint: G, DocumentReference: R }) => {
  function enc(v) {
    if (v === null || typeof v !== "object") return v;
    if (v instanceof T) return { __ts: v.toMillis() };
    if (v instanceof G) return { __geo: [v.latitude, v.longitude] };
    if (v instanceof R) return { __ref: v.path };
    if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { __bytes: Buffer.from(v).toString("base64") };
    if (Array.isArray(v)) return v.map(enc);
    const o = {}; for (const k of Object.keys(v)) o[k] = enc(v[k]); return o;
  }
  function dec(v, db) {
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(x => dec(x, db));
    const k = Object.keys(v);
    if (k.length === 1) {
      if (k[0] === "__ts") return T.fromMillis(v.__ts);
      if (k[0] === "__geo") return new G(v.__geo[0], v.__geo[1]);
      if (k[0] === "__ref") return db.doc(v.__ref);
      if (k[0] === "__bytes") return Buffer.from(v.__bytes, "base64");
    }
    const o = {}; for (const i of k) o[i] = dec(v[i], db); return o;
  }
  return { enc, dec };
};
