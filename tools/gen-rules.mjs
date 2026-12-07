// Правила базы для магазинов в папках (shops/{shop}/...).
// Правила одного магазина пишутся один раз — в firestore.rules между строками «ПРАВИЛА МАГАЗИНА — начало/конец» (так работает Mirflowers, корень базы).
// Этот скрипт копирует их в блок «ПАПКИ МАГАЗИНОВ»: те же правила, но сотрудник, роль и владелец берутся из папки этого магазина,
// пути get()/exists() ведут в папку магазина, а создатель Posy (isCreator) проходит везде как владелец.
//   node tools/gen-rules.mjs          — обновить блок
//   node tools/gen-rules.mjs --check  — проверить, что блок соответствует правилам выше (для GitHub Actions)
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "firestore.rules");
const A = "    // ===== ПРАВИЛА МАГАЗИНА — начало =====", B = "    // ===== ПРАВИЛА МАГАЗИНА — конец =====";
const G1 = "    // ===== ПАПКИ МАГАЗИНОВ — сгенерировано tools/gen-rules.mjs, руками не править =====", G2 = "    // ===== /ПАПКИ МАГАЗИНОВ =====";
const DOC = "/databases/$(database)/documents/";

// функции, которые в папке магазина устроены иначе
const FN = {
  staffDoc: `function staffDoc() {
      return get(${DOC}shops/$(shop)/staff/$(request.auth.uid)).data;
    }`,
  // заблокированный создателем магазин (shops/{shop}.blocked): сотрудники ничего не читают и не пишут, создатель — может
  isActive: `function isActive() {
      return isCreator() || (request.auth != null
        && exists(${DOC}shops/$(shop)/staff/$(request.auth.uid))
        && staffDoc().active == true
        && get(${DOC}shops/$(shop)).data.get('blocked', false) != true);
    }`,
  // владелец магазина хранится как роль «owner»; для остальных правил он админ
  role: `function role()      { return isCreator() ? 'admin' : (staffDoc().role == 'owner' ? 'admin' : staffDoc().role); }`,
  isOwner: `function isOwner()   { return isCreator() || (isActive() && staffDoc().role == 'owner'); }`,
  // почты Mirflowers в других магазинах ничего не дают
  isTopMail: `function isTopMail(m) { return false; }`
};
// блоки match, которые в папке магазина устроены иначе
const MATCH = {
  "/staff/{uid}": `// Сотрудники магазина. Админ управляет только не-админами; владельцев и админов назначает владелец (или создатель)
    match /staff/{uid} {
      allow get: if request.auth != null && (request.auth.uid == uid || isActive());
      allow list: if isActive();
      allow create: if isOwner() || (isAdmin() && !(request.resource.data.get('role','') in ['admin','owner']));
      allow update: if isOwner() || (isAdmin()
        && !(resource.data.get('role','') in ['admin','owner'])
        && !(request.resource.data.get('role','') in ['admin','owner']));
      allow delete: if isOwner() || (isAdmin() && !(resource.data.get('role','') in ['admin','owner']));
      // новый магазин с сайта: самый первый сотрудник — сам владелец, в той же записи, что и карточка магазина (selfShop)
      allow create: if request.auth != null && uid == request.auth.uid && selfOwnerDoc(shop);
    }`
};

// разбить текст на верхние элементы (функции, match, комментарии) по глубине скобок
function items(text) {
  const out = [];
  let cur = [], depth = 0;
  for (const l of text.split("\n")) {
    if (depth === 0 && !cur.length && !l.trim()) { out.push({ raw: "" }); continue; }
    cur.push(l);
    for (const ch of l.replace(/'[^']*'/g, "").replace(/\/\/.*$/, "")) { if (ch === "{") depth++; else if (ch === "}") depth--; }
    if (depth < 0) throw new Error("лишняя закрывающая скобка: " + l.trim());
    if (depth === 0) { out.push({ raw: cur.join("\n") }); cur = []; }
  }
  if (depth !== 0 || cur.length) throw new Error("не удалось разобрать правила: скобки не сходятся");
  return out;
}

export function build(src) {
  const a = src.indexOf(A), b = src.indexOf(B), g1 = src.indexOf(G1), g2 = src.indexOf(G2);
  if (a < 0 || b < 0 || g1 < 0 || g2 < 0 || !(a < b && b < g1 && g1 < g2)) throw new Error("нет меток ПРАВИЛА МАГАЗИНА / ПАПКИ МАГАЗИНОВ или они не по порядку");
  const body = src.slice(src.indexOf("\n", a) + 1, b);
  const names = [...body.matchAll(/^\s*function (\w+)\(/gm)].map(m => m[1]);
  for (const k of Object.keys(FN)) if (!names.includes(k)) throw new Error("в правилах магазина нет функции " + k);
  const parts = [];
  for (const it of items(body)) {
    let r = it.raw;
    const fm = /^\s*function (\w+)\(/.exec(r), mm = /^\s*match (\S+)/.exec(r);
    if (fm && FN[fm[1]]) r = "    " + FN[fm[1]];
    else if (mm && MATCH[mm[1]]) r = "    " + MATCH[mm[1]];
    else r = r.split(DOC).join(DOC + "shops/$(shop)/");
    parts.push(r);
  }
  for (const k of Object.keys(MATCH)) if (!body.includes("match " + k + " ")) throw new Error("в правилах магазина нет match " + k);
  // в папке магазина у функций свои имена (с «S» на конце), чтобы не путаться с функциями Mirflowers того же уровня
  const ren = t => names.reduce((x, n) => x.replace(new RegExp("\\b" + n + "\\(", "g"), n + "S("), t);
  const inner = ren(parts.filter(x => !x.includes("tools/gen-rules.mjs") && !x.includes("ПРАВИЛА МАГАЗИНА")).join("\n")).split("\n").map(l => (l ? "  " + l : l)).join("\n").replace(/\n{3,}/g, "\n\n");
  const block = `    match /shops/{shop} {
      // карточка магазина (название, владелец): видят создатель и сотрудники этого магазина, меняет только создатель
      allow get: if isCreator() || (request.auth != null && exists(${DOC}shops/$(shop)/staff/$(request.auth.uid)));
      allow list: if isCreator();
      // создаёт создатель или сам будущий владелец, когда регистрирует магазин на сайте (selfShop); менять тариф и всё остальное — только создатель
      allow create: if isCreator() || selfShop(shop);
      allow update, delete: if isCreator();
${inner.replace(/\s+$/, "")}
    }`;
  return src.slice(0, src.indexOf("\n", g1) + 1) + block + "\n" + src.slice(g2);
}

const check = process.argv.includes("--check");
const src = fs.readFileSync(FILE, "utf8"), out = build(src);
if (check) {
  if (out !== src) { console.log("Блок «ПАПКИ МАГАЗИНОВ» в firestore.rules не соответствует правилам магазина. Запустите: node tools/gen-rules.mjs"); process.exit(1); }
  console.log("Правила магазинов в папках соответствуют правилам магазина.");
} else { fs.writeFileSync(FILE, out); console.log("Обновлён блок «ПАПКИ МАГАЗИНОВ» в firestore.rules"); }
