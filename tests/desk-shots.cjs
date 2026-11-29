// Компьютер (ноутбук 1440×900): снимки главных разделов в Bento и дизайнах V5, прокрутка чатов колёсиком,
// анимации при наведении, слои поверх содержимого. Снимки печатаются в журнал как base64 (DESKSHEET), отчёт — строкой DESKREPORT.
// Запуск: эмуляторы + node tests/seed.cjs, затем node tests/desk-shots.cjs
const { chromium, login } = require("./audit-lib.cjs");
const REP = {};
const print = (name, buf) => { const b = buf.toString("base64"); for (let i = 0; i < b.length; i += 6000) console.log(`DESKSHEET ${name} ${i / 6000} ${b.slice(i, i + 6000)}`); };

async function go(pg, t) { await pg.evaluate(t => { modal(""); tab = t; draw(); scrollTo(0, 0); }, t); await pg.waitForTimeout(1300); }

// что лежит поверх содержимого: элемент в точке и его прозрачность/фон
const probe = pg => pg.evaluate(() => {
  const out = { overlays: [], chips: [] };
  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if ((s.position === "fixed" || s.position === "absolute") && r.width > innerWidth * 0.6 && r.height > innerHeight * 0.6 && s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0)
      out.overlays.push({ tag: el.tagName, id: el.id, cls: String(el.className).slice(0, 60), z: s.zIndex, pe: s.pointerEvents, blend: s.mixBlendMode, filter: s.filter, op: s.opacity, bg: s.backgroundImage.slice(0, 60) });
  }
  for (const b of [...document.querySelectorAll("#v button, #v .chip")].slice(0, 12)) {
    const r = b.getBoundingClientRect(); if (!r.width) continue;
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), s = getComputedStyle(b);
    out.chips.push({ t: b.textContent.trim().slice(0, 20), bg: s.backgroundColor, op: s.opacity, shadow: s.textShadow.slice(0, 40), filter: s.filter, hit: top === b || b.contains(top) ? "сам" : (top ? top.tagName + "." + String(top.className).slice(0, 30) : "нет") });
  }
  return out;
});

// прокрутка колёсиком над элементом: сдвинулась ли страница или сам список
async function wheel(pg, sel) {
  const box = await pg.locator(sel).first().boundingBox().catch(() => null);
  if (!box) return { sel, found: false };
  const before = await pg.evaluate(sel => { const e = document.querySelector(sel); const sc = []; for (let p = e; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) sc.push({ tag: p.tagName, cls: String(p.className).slice(0, 40), top: p.scrollTop, h: p.scrollHeight, ch: p.clientHeight }); return { y: scrollY, docH: document.documentElement.scrollHeight, winH: innerHeight, sc, bodyOv: getComputedStyle(document.body).overflow + "/" + getComputedStyle(document.documentElement).overflow }; }, sel);
  await pg.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 300));
  for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 400); await pg.waitForTimeout(150); }
  await pg.waitForTimeout(400);
  const after = await pg.evaluate(sel => { const e = document.querySelector(sel); const sc = []; for (let p = e; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) sc.push(p.scrollTop); return { y: scrollY, sc }; }, sel);
  return { sel, found: true, before, after };
}

// наведение: меняется ли вид карточки или кнопки
async function hover(pg, sel) {
  const el = pg.locator(sel).first(); if (!(await el.count())) return { sel, found: false };
  const st = () => el.evaluate(e => { const s = getComputedStyle(e); return [s.transform, s.boxShadow.slice(0, 50), s.backgroundColor, s.borderColor].join(" | "); });
  await pg.mouse.move(5, 5); await pg.waitForTimeout(300); const a = await st();
  await el.hover().catch(() => {}); await pg.waitForTimeout(450); const b = await st();
  return { sel, found: true, changed: a !== b, a, b };
}

(async () => {
  const br = await chromium.launch();
  const looks = [["bento-light", "light", "", "Жемчуг"], ["bento-dark-sumerki", "dark", "", "Сумерки"], ["v5-herb", "light", "herb", ""], ["v5-sig", "dark", "sig", ""], ["v5-atel", "light", "atel", ""]];
  for (const [name, theme, v5, pal] of looks) {
   const T = new Promise(r => setTimeout(() => r("timeout"), 150000));
   const res = await Promise.race([T, (async () => {
    const { ctx, pg, errors } = await login(br, "owner", { size: "laptop", theme });
    pg.setDefaultTimeout(8000);
    if (pal) await pg.evaluate(p => { setV5(""); setPal(p); }, pal);
    if (v5) { await pg.evaluate(k => setV5(k), v5); await pg.waitForFunction(k => document.documentElement.dataset.v5 === k, v5, { timeout: 15000 }).catch(() => {}); }
    await pg.waitForTimeout(800);
    const r = REP[name] = { hoverMQ: await pg.evaluate(() => matchMedia("(hover:hover)").matches), lite: await pg.evaluate(() => document.documentElement.classList.contains("lite")), noanim: await pg.evaluate(() => document.documentElement.classList.contains("noanim")) };
    for (const t of ["home", "orders", "set"]) { await go(pg, t); print(`${name}-${t}`, await pg.screenshot({ type: "jpeg", quality: 55 })); }
    await go(pg, "set"); r.setProbe = await probe(pg);
    await go(pg, "home"); r.hoverCard = await hover(pg, "#v .card, #v .bt, #v .tile"); r.hoverBtn = await hover(pg, "#v .btn");
    await go(pg, "chats"); await pg.waitForTimeout(800);
    print(`${name}-chats`, await pg.screenshot({ type: "jpeg", quality: 55 }));
    r.wheelList = await wheel(pg, "#v .chl");
    await pg.evaluate(() => { try { chStart("wa_7700100015") } catch (e) {} }); await pg.waitForTimeout(2500);
    print(`${name}-chat-open`, await pg.screenshot({ type: "jpeg", quality: 55 }));
    r.wheelMsgs = await wheel(pg, "#cht");
    r.errors = errors.slice(0, 5);
    console.log("DESKREPORT " + name + " " + JSON.stringify(r));
    await ctx.close();
   })()]).catch(e => "ERR " + e.message);
   if (res) console.log("DESKREPORT " + name + " " + JSON.stringify({ stop: res, partial: REP[name] || null }));
  }
  await br.close();
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
