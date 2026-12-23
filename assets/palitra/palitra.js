/* «Палитра» — дизайн поверх Bento: один стебель = одна цветная полоска, содержимое на матовом стекле.
 * Подключается после app.js и bento3.js. Меняет только вид: подписок на базу и записей в заказы здесь нет,
 * все действия идут через те же data-a, что и в Bento («adv», «xf_start», «cm_add», «det»).
 * Перенесены: главная флориста и помощника, раздел «Сборка», окно сборки заказа. Остальные разделы — вид Bento в цветах «Палитры».
 */
(function () {
  "use strict";
  const root = document.documentElement, KEY = "pal", ROLES = ["florist", "assistant"];
  const say = (ru, kz) => LANG === "kk" ? kz : ru;
  /* выбрать может владелец, а также флорист и помощник: их экраны уже перенесены. У остальных ничего не меняется */
  const may = () => typeof S !== "undefined" && !!S && (S.own === true || ROLES.includes(S.role));
  const on = () => may() && !root.classList.contains("guest") && thGet().v5 === KEY;

  /* ===== Цвет цветка по названию позиции ===== */
  const TONE = [
    [/бел|ақ(?![а-яәіңғүұқөһ])|white/i, "#F3EDE2"], [/ж[её]лт|сары|yellow/i, "#F2B61F"], [/оранж|қызғылт сары|orange/i, "#F0815A"], [/персик|шабдалы|peach/i, "#F3B48F"],
    [/розов|қызғылт|пинк|pink/i, "#EE8FA6"], [/сирен|лаванд|фиолет|күлгін|purple/i, "#A98BD6"], [/син|голуб|көк|blue/i, "#5B83D6"], [/бордо|марсала|wine/i, "#7E1730"], [/крем|айвори|шампан|cream/i, "#EFDFC4"], [/красн|алая|алый|қызыл|red/i, "#B3122B"], [/зел[её]н|жасыл/i, "#6F9A63"]
  ];
  const KIND = [
    [/эвкалипт/i, "#7FA08F"], [/рускус/i, "#2F6B48"], [/салал/i, "#3E6B4A"], [/писташ|фисташ/i, "#6C8F5C"], [/гипсофил/i, "#DDE4DA"], [/зелень|папорот|аспидистр/i, "#4F8159"],
    [/кустов.*роз/i, "#EE8FA6"], [/джумел/i, "#F1D9C6"], [/мандала/i, "#E9B7A6"], [/роз[аыу]|раушан|rose/i, "#B3122B"], [/тюльпан|қызғалдақ/i, "#DB3340"], [/пион/i, "#EFA3BC"], [/гортенз/i, "#8FA9DD"], [/хризант/i, "#EAC9D6"], [/эустом|лизиант/i, "#A98BD6"],
    [/альстром/i, "#F0815A"], [/гербер/i, "#EC6A4C"], [/гвоздик|диантус/i, "#E0607E"], [/лили/i, "#F6E3D8"], [/ирис/i, "#5B62C4"], [/орхиде/i, "#D9A3D8"], [/ромашк|матрикар/i, "#F7F1E4"], [/подсолнух|күнбағыс/i, "#F0A81C"], [/ранункул|анемон/i, "#F2A48C"], [/мимоз/i, "#F3CC3A"], [/статиц|лаванд/i, "#8E7CC9"]
  ];
  const MIXED = { tulip: ["#F2B61F", "#DB3340", "#F7F1E4", "#E77BB0"], any: ["#F0815A", "#F3B48F", "#EE8FA6", "#F2C95C"] };
  const PACK = [[/крафт/i, "#C9A97C"], [/лент/i, "#D7A9B4"], [/пл[её]нк/i, "#DDE3E6"], [/короб|корзин|бокс|бенто/i, "#B59674"], [/открыт|запис/i, "#FFFFFF"], [/шар/i, "#9DB7DE"]];
  /* цвета стеблей позиции; null — это не цветок (упаковка, открытка) */
  function tones(name) {
    const kind = KIND.find(k => k[0].test(name));
    if (!kind || PACK.some(p => p[0].test(name))) return null;
    if (/микс|mix|ассорти|разноцв/i.test(name)) return /тюльпан/i.test(name) ? MIXED.tulip : MIXED.any;
    const tone = TONE.find(t => t[0].test(name));
    return [tone ? tone[1] : kind[1]];
  }
  /* «Роза красная ×25, Эвкалипт ×5» → позиции. Дробное количество («½ пачки») остаётся как написано */
  const VULG = { "½": .5, "⅓": .33, "⅔": .67, "¼": .25, "¾": .75, "⅕": .2, "⅙": .17, "⅛": .125 };
  function parts(o) {
    return compOf(o).split(/[;\n]\s*|,\s+/).map(t => t.trim()).filter(Boolean).map(t => {
      const m = t.match(/^(.*?)\s*[×x*]\s*(\d*(?:[.,]\d+)?\s?[½⅓⅔¼¾⅕⅙⅛]?)\s*(?:шт\.?|дана)?$/i), name = (m && m[2].trim() ? m[1] : t).trim(), q = m ? m[2].trim() : "";
      const n = q ? (parseFloat(q.replace(",", ".")) || 0) + (VULG[q.slice(-1)] || 0) : 1;
      return { name, q, n, tones: tones(name) };
    });
  }
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 };
  /* соседние стебли чуть разные по светлоте, но при каждой перерисовке одинаковые */
  function shade(hex, i, salt) {
    const k = ((hash(salt + ":" + i) % 1000) / 1000 - .62) * 26;
    return "#" + [1, 3, 5].map(p => Math.max(0, Math.min(250, Math.round(parseInt(hex.slice(p, p + 2), 16) + k))).toString(16).padStart(2, "0")).join("");
  }
  const MAXS = 60;
  function stems(o) {
    let g = parts(o).filter(p => p.tones).map(p => ({ ...p, c: Math.max(1, Math.round(p.n * (p.n < 1 ? 6 : 1))) }));
    if (!g.length) { const t = tones(String(o.bn || "")); g = [{ name: "", c: 9, tones: t || ["#DCE5E0", "#C9D8CF", "#EDF1EE"] }] }
    const all = g.reduce((a, p) => a + p.c, 0), k = all > MAXS ? MAXS / all : 1;
    return g.map(p => { const c = Math.max(1, Math.round(p.c * k)); return { name: p.name, c, cols: Array.from({ length: c }, (_, i) => shade(p.tones[Math.floor(i * p.tones.length / c)], i, o.id + p.name)) } });
  }
  const paint = cols => "linear-gradient(90deg," + cols.map((c, i) => c + " " + (100 * i / cols.length).toFixed(2) + "% " + (100 * (i + 1) / cols.length).toFixed(2) + "%").join(",") + ")";
  const memo = new Map();
  function ribbon(o) {
    const k = o.id + "|" + compOf(o) + "|" + (o.bn || "");
    if (!memo.has(k)) { if (memo.size > 400) memo.clear(); memo.set(k, paint(stems(o).flatMap(g => g.cols))) }
    return memo.get(k);
  }

  /* ===== Включение: признак на странице, шрифт, полоски позади содержимого ===== */
  let back = null, heroNow = null;
  function font() {
    if (document.getElementById("palfont")) return;
    const l = document.createElement("link"); l.id = "palfont"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Geologica:wght@300;400;500;600&display=swap";
    document.head.appendChild(l);
  }
  const worksHere = () => (typeof tab !== "undefined") && (tab === "fl" || (tab === "home" && ROLES.includes(S.role) && !LAYEDIT && !scrCfg("home")));
  function sync() {
    if (!on()) { if ("palitra" in root.dataset) { delete root.dataset.palitra; delete root.dataset.palview } if (back) { back.remove(); back = null } return }
    root.dataset.palitra = "1"; font();
    const work = worksHere();
    if (work) root.dataset.palview = "work"; else delete root.dataset.palview;
    if (!back) { back = document.createElement("div"); back.id = "palbg"; back.setAttribute("aria-hidden", "true"); document.body.prepend(back) }
    const p = work && heroNow ? ribbon(heroNow) : "";
    if (back.dataset.p !== p) { back.dataset.p = p; back.style.backgroundImage = p; back.classList.remove("grow"); void back.offsetWidth; back.classList.add("grow") }
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = root.dataset.t === "dark" ? "#101A16" : "#FAFCFB";
  }
  const GRAIN = '<svg class="palgr" aria-hidden="true" width="100%" height="100%"><filter id="palgr"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#palgr)"/></svg>';

  /* ===== Главная флориста: один ближайший заказ крупно, остальные строками ===== */
  const name1 = o => esc(o.bn || say("Заказ", "Тапсырыс"));
  const whoGets = o => { const c = esc(String(o.client || "").trim().split(/\s+/)[0]); return (c ? c + ", " : "") + (o.dv ? say("доставка", "жеткізу") : say("самовывоз", "өзі алып кетеді")) };
  function span(min) {
    const d = Math.floor(min / 1440), h = Math.floor(min / 60), m = min % 60;
    if (d) return d + " " + say("дн", "күн");
    return [h ? h + " " + say("ч", "сағ") : "", m || !h ? m + " " + say("мин", "мин") : ""].filter(Boolean).join(" ");
  }
  function leftTxt(o) {
    if (!o.date) return { t: "" };
    if (!o.time) return o.date < today() ? { t: say("срок прошёл", "мерзімі өтті"), bad: 1 } : { t: say("время уточняется", "уақыты нақтылануда") };
    const min = Math.round((new Date(o.date + "T" + o.time.slice(0, 5)).getTime() - Date.now()) / 6e4);
    return min < 0 ? { t: say("опоздание ", "кешігу ") + span(-min), bad: 1 } : { t: say("осталось ", "қалды ") + span(min) };
  }
  const clock = o => o.time ? esc(o.time.slice(0, 5)) : "—";
  const dayTag = o => o.date && o.date !== today() ? hdt(o.date) : "";
  function row(o, note) {
    const l = leftTxt(o), d = dayTag(o);
    return `<button type="button" class="palrow" data-a="det" data-id="${esc(o.id)}"><i style="background-image:${ribbon(o)}" aria-hidden="true"></i><span class="palrt"><b>${name1(o)}</b><small>${note || whoGets(o)}</small></span><span class="palrc${l.bad ? " bad" : ""}"><b>${clock(o)}</b>${d ? `<small>${esc(d)}</small>` : ""}</span></button>`;
  }
  const head = (t, r) => `<div class="palh"><h2>${t}</h2>${r ? `<span>${r}</span>` : ""}</div>`;
  let all = false, allWork = false;
  function queue() {
    const mine = O.filter(o => +o.st === 1).sort(byMk), rank = o => o.takenBy === U.uid ? (o.rv === "redo" ? 0 : 1) : o.rv === "redo" ? 2 : 3;
    const work = mine.slice().sort((a, b) => rank(a) - rank(b)), fresh = O.filter(o => +o.st === 0 && soonOk(o)).sort(byMk);
    const hero = work.find(o => o.takenBy === U.uid) || work.find(o => o.rv === "redo") || fresh[0] || null;
    return { hero, work: work.filter(o => o !== hero), fresh: fresh.filter(o => o !== hero), later: O.filter(o => +o.st === 0 && !soonOk(o)).length, wait: O.filter(o => +o.st === 2 && o.rv === "wait").length };
  }
  function workHome(rest) {
    /* смена не начата — кнопка сразу под главным заказом, а не в конце страницы */
    const shift = rest && !SLG.some(x => x.uid === U.uid && !x.end && Date.now() - (+x.start || 0) < 20 * 36e5) ? `<div class="palrest">${shiftCard0()}</div>` : "";
    const q = queue(), h = q.hero; heroNow = h;
    let top;
    if (h) {
      const l = leftTxt(h), n = next(h), doing = +h.st === 1, comp = parts(h).map(p => esc(p.name) + (p.q ? " " + esc(p.q) : "")).join(", ");
      const btn = doing ? `<button type="button" class="btn palgo" data-a="det" data-id="${esc(h.id)}">${say("Продолжить сборку", "Жинауды жалғастыру")}</button>`
        : n ? `<button type="button" class="btn palgo" data-a="adv" data-id="${esc(h.id)}">${say("Начать сборку", "Жинауды бастау")}</button>` : "";
      top = `<div class="paltime"><b>${clock(h)}</b><span class="${l.bad ? "bad" : ""}">${l.t}${dayTag(h) ? "<br>" + esc(dayTag(h)) : ""}</span></div>
      <h1><button type="button" data-a="det" data-id="${esc(h.id)}">${name1(h)}</button></h1>
      ${h.rv === "redo" ? `<p class="palwarn">${say("Переделать", "Қайта жасау")}${h.redoNote ? ": " + esc(h.redoNote) : ""}</p>` : ""}
      <p class="palsub">${whoGets(h)}${comp ? ". " + comp : ""}</p>${btn}`;
    } else top = `<h1>${say("Все букеты собраны", "Барлық гүл шоғы жиналды")}</h1><p class="palsub">${say("Новый заказ появится здесь сам", "Жаңа тапсырыс осында өзі шығады")}</p>`;
    const cut = all ? q.fresh.length : 5, others = q.work.map(o => row(o, o.takenBy === U.uid ? say("собираете вы", "сіз жинап жатырсыз") : say("собирает ", "жинап жатқан: ") + esc(o.takenBy ? nm(o.takenBy) : say("другой сотрудник", "басқа қызметкер"))));
    return `<button type="button" class="palpeek"${h ? ` data-a="det" data-id="${esc(h.id)}" aria-label="${say("Открыть заказ", "Тапсырысты ашу")}: ${name1(h)}"` : " disabled"}></button>
    <section class="palsheet">${GRAIN}${top}${shift}
    ${q.fresh.length ? head(say("Потом", "Кейін"), say("ещё ", "тағы ") + q.fresh.length) + `<div class="pallist">${q.fresh.slice(0, cut).map(o => row(o)).join("")}</div>` : ""}
    ${q.fresh.length > 5 ? `<button type="button" class="palmore" data-plb="all" aria-expanded="${all}">${all ? say("Свернуть", "Жию") : say("Показать ещё ", "Тағы көрсету: ") + (q.fresh.length - 5)}</button>` : ""}
    ${others.length ? head(say("Сейчас собирают", "Қазір жиналуда"), others.length) + `<div class="pallist">${others.slice(0, allWork ? others.length : 5).join("")}</div>` : ""}
    ${others.length > 5 ? `<button type="button" class="palmore" data-plb="allwork" aria-expanded="${allWork}">${allWork ? say("Свернуть", "Жию") : say("Показать ещё ", "Тағы көрсету: ") + (others.length - 5)}</button>` : ""}
    ${q.wait ? `<p class="palnote">${say("На приёмке", "Қабылдауда")}: ${q.wait}</p>` : ""}
    ${q.later ? `<button type="button" class="palmore" data-a="al" data-id="orders|later">${say("Позже", "Кейінірек")}: ${q.later}</button>` : ""}
    ${rest || ""}</section>`;
  }
  /* смена, задачи, план и заработок остаются на главной — ниже очереди, в том порядке, который человек расставил сам.
     Приветствие, «следующий заказ» и старую очередь заменяет верх экрана */
  const SKIP = ["me", "next", "main", "wd"];
  const restHtml = () => { const w = layGet().filter(i => !SKIP.includes(i.id)).map(wgHtml).join(""); return `<div class="palrest"><div class="dg">${chatWait()}${alerts()}</div>${rvBar()}<div class="wgrid">${w}</div></div>` };

  /* ===== Окно сборки: отмечаете, что взяли, и полоски букета проявляются ===== */
  const tickKey = id => "palasm:" + id;
  const ticks = id => { try { const a = JSON.parse(STO.get(tickKey(id)) || "[]"); return new Set(Array.isArray(a) ? a : []) } catch (e) { return new Set() } };
  function tickSave(id, set) {
    STO.set(tickKey(id), JSON.stringify([...set]));
    /* отметки закрытых заказов не копим */
    try { const live = new Set(O.filter(o => +o.st < 2).map(o => tickKey(o.id))); Object.keys(localStorage).forEach(k => { const i = k.indexOf("palasm:"); if (i >= 0 && !live.has(k.slice(i))) localStorage.removeItem(k) }) } catch (e) { eLog(e) }
  }
  function toTake(o) {
    const seen = {}, L = parts(o).map(p => ({ t: p.name, q: p.q, c: p.tones ? p.tones : null, flower: !!p.tones }));
    if (String(o.card || "").trim() || o.nt) L.push({ t: o.nt ? say("Записка", "Жазба") : say("Открытка", "Ашықхат"), q: "", note: 1 });
    if (o.rb || String(o.rbt || "").trim()) L.push({ t: say("Именная лента", "Атаулы лента") + (o.rbt ? ": " + o.rbt : ""), q: "" });
    (o.xt || []).forEach(x => { if (x && x.n) L.push({ t: String(x.n), q: "" }) });
    return L.map(x => { const n = seen[x.t] = (seen[x.t] || 0) + 1; return { ...x, k: x.t + (n > 1 ? "#" + n : "") + "|" + x.q } });
  }
  const swatch = x => x.flower ? paint(Array.from({ length: 5 }, (_, i) => shade(x.c[i % x.c.length], i, x.t))) : ((PACK.find(p => p[0].test(x.t)) || [0, x.note ? "#FFFFFF" : "#CBD5CF"])[1]);
  const doneTxt = (o, left) => left ? say("Отметьте ещё ", "Тағы белгілеңіз: ") + left : o.needPhoto && FX("photoAuto") ? say("Букет готов, снять фото", "Гүл шоғы дайын, фотоға түсіру") : say("Букет готов", "Гүл шоғы дайын");
  function asmHtml(o) {
    const L = toTake(o), T = ticks(o.id), G = stems(o), names = L.filter(x => x.flower), left = L.filter(x => !T.has(x.k)).length, l = leftTxt(o), n = next(o), busy = xfPend(o);
    const other = o.takenBy && o.takenBy !== U.uid ? say("Собирает ", "Жинап жатқан: ") + esc(nm(o.takenBy)) + ". " : "";
    const pay = o.paid ? "" : ", " + say("не оплачен", "төленбеген"), card = String(o.card || "").trim();
    /* группы полосок идут в том же порядке, что цветы в списке */
    const bars = G.map((g, i) => `<i style="flex:${g.c} 1 0;--p:${paint(g.cols)}"${names[i] ? ` data-k="${esc(names[i].k)}"` : ""} class="${!names[i] || T.has(names[i].k) ? "on" : ""}"></i>`).join("");
    return `<div class="palasm" data-det="${esc(o.id)}" data-asm="${esc(o.id)}"><div class="palbars" aria-hidden="true">${bars}</div>
    <div class="palbar"><button type="button" class="palib" data-a="x" aria-label="${say("Назад", "Артқа")}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg></button><button type="button" class="palib palfull" data-plb="full" data-id="${esc(o.id)}">${say("Весь заказ", "Толық тапсырыс")}</button></div>
    <section class="palsheet">${GRAIN}<div class="palasmh"><h1>${name1(o)}</h1><b class="${l.bad ? "bad" : ""}">${clock(o)}</b></div>
    <p class="palsub">${other}${whoGets(o)}${pay}</p>
    ${o.rv === "redo" ? `<p class="palwarn">${say("Переделать", "Қайта жасау")}${o.redoNote ? ": " + esc(o.redoNote) : ""}</p>` : ""}
    ${o.img ? `<figure class="palpic"><img src="${bu(o.img)}" alt="${say("Пример букета", "Гүл шоғының үлгісі")}" data-lb="1"><figcaption>${say("Пример от клиента или из каталога", "Клиенттен немесе каталогтан алынған үлгі")}</figcaption></figure>` : ""}
    ${L.length ? `<div class="paltk">${L.map(x => `<button type="button" data-plb="tick" data-k="${esc(x.k)}" aria-pressed="${T.has(x.k)}"><i style="background:${swatch(x)}" aria-hidden="true"></i><span>${esc(x.t)}</span><small>${esc(x.q)}</small><s aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></s></button>`).join("")}</div>` : `<p class="palnote">${say("Состав не указан. Откройте «Весь заказ», чтобы посмотреть детали.", "Құрамы көрсетілмеген. Толығырақ көру үшін «Толық тапсырыс» бөлімін ашыңыз.")}</p>`}
    ${card ? `<div class="palcard"><small>${say("Текст записки", "Жазба мәтіні")}</small><p>${esc(card)}</p></div>` : ""}
    ${cmList(o)}
    <div class="palend">${busy ? `<p class="palnote">${say("Ждём, примет ли заказ ", "Тапсырысты қабылдауын күтеміз: ")}${esc(nm(o.xfTo))}</p>` : n ? `<button type="button" class="btn palgo" data-a="adv" data-id="${esc(o.id)}"${left ? " disabled" : ""}>${doneTxt(o, left)}</button>` : ""}
    <div class="palacts">${xfMine(o) && !busy ? `<button type="button" data-a="xf_start" data-id="${esc(o.id)}">${say("Передать коллеге", "Әріптеске беру")}</button>` : "<span></span>"}<button type="button" data-plb="short" data-id="${esc(o.id)}">${say("Не хватает цветов", "Гүл жетпейді")}</button></div></div></section></div>`;
  }
  let full = "";
  const native = { detail, setV5, v5Pick, dsHero, guestOn, shl, modal };
  detail = async function (id) {
    const o = on() && id !== full && O.find(x => x.id === id);
    if (!o || +o.st !== 1) return native.detail.apply(this, arguments);
    full = ""; modal(asmHtml(o));
  };
  /* окно закрыли — в следующий раз заказ снова откроется экраном сборки */
  modal = function (h) { if (!h) full = ""; return native.modal.apply(this, arguments) };

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-plb]"); if (!b || !on()) return;
    const k = b.dataset.plb;
    if (k === "all") { all = !all; draw(); return }
    if (k === "allwork") { allWork = !allWork; draw(); return }
    if (k === "full") { full = b.dataset.id; native.detail(full); return }
    if (k === "short") { const o = O.find(x => x.id === b.dataset.id); if (!o) return; cmForm(o); const t = document.querySelector("#cmf textarea"); if (t) { t.value = say("Не хватает: ", "Жетпейді: "); t.focus(); t.setSelectionRange(t.value.length, t.value.length) } return }
    if (k !== "tick") return;
    const box = b.closest("[data-asm]"), id = box.dataset.asm, o = O.find(x => x.id === id); if (!o) return;
    const T = ticks(id), key = b.dataset.k, now = !T.has(key); now ? T.add(key) : T.delete(key); tickSave(id, T);
    b.setAttribute("aria-pressed", String(now));
    box.querySelectorAll(".palbars [data-k]").forEach(i => { if (i.dataset.k === key) i.classList.toggle("on", now) });
    const left = box.querySelectorAll('.paltk [aria-pressed="false"]').length, go = box.querySelector(".palgo");
    if (go) { go.disabled = left > 0; go.textContent = doneTxt(o, left) }
  });

  /* ===== Подключение к оболочке Bento ===== */
  const shell = { ...BentoShell, id: "palitra",
    home() { return worksHere() && !RV.v ? workHome(restHtml()) : BentoShell.home() },
    dense(t, h) { return t === "fl" ? workHome("") : h }
  };
  shl = function () {
    if (!on()) return native.shl();
    if (shl.c && shl.c !== shell && shl.c.destroy) shl.c.destroy();
    return shl.c = shell;
  };
  dsHero = function () { native.dsHero(); sync() };
  guestOn = function () { native.guestOn(); sync() };
  setV5 = function (k) {
    if (k !== KEY) { const r = native.setV5(k); sync(); return r }
    if (!may()) return;
    keepY(() => { const t = thGet(); t.v5 = KEY; STO.set("th", JSON.stringify(t)); applyTheme(); draw() });
  };
  /* выбор дизайна: владельцу — рядом с Bento и Bento 3.0; флористу и помощнику — Bento или «Палитра» */
  v5Pick = function () {
    if (!may()) return native.v5Pick();
    const a = on(), icon = '<i class="palic" aria-hidden="true"></i>', b = (k, act, t, s, ic) => `<button type="button" class="v5b lkt ${act ? "on" : ""}" aria-pressed="${act}" onclick="setV5('${k}')">${ic}<b>${t}</b><small>${s}</small></button>`;
    const me = b(KEY, a, "Палитра", say("Полоски букета и матовое стекло", "Гүл жолақтары мен күңгірт шыны"), icon), h = native.v5Pick();
    if (h) return h.replace(/<\/div><p class="mut lkn">[\s\S]*?<\/p>/, () => me + `</div><p class="mut lkn">${say("«Палитра»: пока готовы главная флориста и сборка («Заказы» → «Сборка»). Флорист и помощник включают её у себя сами. Bento 3.0 видите только вы.", "«Палитра»: әзірге флористтің басты беті мен жинау дайын («Тапсырыстар» → «Жинау»). Флорист пен көмекші оны өздері қосады. Bento 3.0 тек сізге көрінеді.")}</p>`);
    return `<div class="lkb v5pk"><div class="lkh">${say("Дизайн", "Дизайн")}</div><div class="v5g lkd">${b("", !a, "Bento", say("Обычный вид", "Әдеттегі түрі"), '<i class="lks" style="--b:var(--bg);--a:var(--ac)" aria-hidden="true"><s></s></i>')}${me}</div></div>`;
  };
  sync();
})();
