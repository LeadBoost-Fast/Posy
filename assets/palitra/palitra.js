/* «Палитра» — дизайн поверх Bento: один букет = одна капля его цветов, строки на тонком стебле, лист матового стекла, без карточек.
 * Замысел и правила: docs/superpowers/specs/2026-12-23-palitra-kapli.md
 * Подключается после app.js и bento3.js. Меняет только вид: подписок на базу и записей в заказы здесь нет,
 * все действия идут через те же data-a, что и в Bento («adv», «xf_start», «cm_add», «det»).
 * Свои экраны: главная (все роли), «Сборка» и окно сборки, список заказов, карточка заказа, новый заказ, доставки курьера.
 * Остальные разделы: разметка Bento, расположение и вид «Палитры» (dense и стили).
 */
(function () {
  "use strict";
  const root = document.documentElement, KEY = "pal", MAKERS = ["florist", "assistant"], ROLES = [...MAKERS, "operator", "admin", "courier"];
  const say = (ru, kz) => LANG === "kk" ? kz : ru;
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
  const MAXS = 60;
  function stems(o) {
    let g = parts(o).filter(p => p.tones).map(p => ({ ...p, c: Math.max(1, Math.round(p.n * (p.n < 1 ? 6 : 1))) }));
    if (!g.length) { const bn = String(o.bn || ""), w = TONE.find(x => x[0].test(bn)); g = [{ name: "", c: 9, tones: tones(bn) || (w && [w[1]]) || ["#DCE5E0", "#C9D8CF", "#EDF1EE"] }] }
    const all = g.reduce((a, p) => a + p.c, 0), k = all > MAXS ? MAXS / all : 1;
    return g.map(p => { const c = Math.max(1, Math.round(p.c * k)); return { name: p.name, c, tones: p.tones } });
  }
  /* капля: главный цвет, поверх мягко второй и третий, сверху свет */
  const mix = (hex, to, k) => "#" + [1, 3, 5].map(p => Math.round(parseInt(hex.slice(p, p + 2), 16) * k + parseInt(to.slice(p, p + 2), 16) * (1 - k)).toString(16).padStart(2, "0")).join("");
  const blend = c => { const a = c[0], b = c[1] || mix(a, "#201820", .84), d = c[2] || mix(a, "#ffffff", .72); return `radial-gradient(circle at 30% 24%,${mix(a, "#ffffff", .62)} 0,transparent 42%),radial-gradient(circle at 80% 74%,${b} 0,transparent 58%),radial-gradient(circle at 16% 88%,${d} 0,transparent 50%),linear-gradient(${a},${a})` };
  const memo = new Map(), GREY = ["#DCE5E0", "#C9D8CF", "#EDF1EE"];
  /* цвета букета: каких цветов больше, те и главные */
  function hues(o) {
    const k = o.id + "|" + compOf(o) + "|" + (o.bn || "");
    if (!memo.has(k)) { if (memo.size > 400) memo.clear(); const w = new Map(); stems(o).forEach(g => g.tones.forEach(t => w.set(t, (w.get(t) || 0) + g.c / g.tones.length))); memo.set(k, [...w].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 4)) }
    return memo.get(k);
  }
  const drop = o => blend(hues(o));
  /* наполнение капли = шаг заказа: 0 контур, 1 половина, 2 полная, 3 полная с кольцом (в пути), 4 и 5 бледная */
  const dropI = (o, cls) => `<i class="pald s${+o.st || 0}${cls ? " " + cls : ""}" style="--d:${drop(o)}" aria-hidden="true"></i>`;
  /* крупные капли позади стекла: три сверху видны чётко, три ниже — только сквозь матовый лист */
  const BACKS = [[84, 58, 112], [50, 112, 58], [17, 46, 38]], AURA = [[6, 48, 190], [98, 66, 170], [38, 98, 210]];
  const disc = (c, x, y, r) => `radial-gradient(circle ${r}px at ${x}% ${y},${mix(c, "#ffffff", .8)} 0,${c} ${r - 1}px,transparent ${r}px)`;
  const auras = c => AURA.map((a, i) => disc(c[(i + 1) % c.length], a[0], a[1] + "%", a[2])).join(",");
  const pool = c => BACKS.map((b, i) => disc(c[i % c.length], b[0], b[1] + "px", b[2])).join(",") + "," + auras(c);

  /* ===== Включение: признак на странице, шрифт, капли позади содержимого ===== */
  let back = null, heroNow = null;
  function font() {
    if (document.getElementById("palfont")) return;
    const l = document.createElement("link"); l.id = "palfont"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Geologica:wght@300;400;500;600&display=swap";
    document.head.appendChild(l);
  }
  /* у каждой группы разделов свои цвета: по каплям позади видно, где вы */
  const SECT = [
    [/^(orders|cur|map|fl)$/, ["#B3122B", "#C52A40", "#E0607E", "#EE8FA6", "#F3B48F", "#7FA08F"]],
    [/^(chats|crm|deals|leads|tpl|tc)$/, ["#8FA9DD", "#A98BD6", "#D9A3D8", "#EFA3BC", "#DDE4DA"]],
    [/^(stock|prc|show|bq|gal)$/, ["#7FA08F", "#6C8F5C", "#DDE4DA", "#EE8FA6", "#F3B48F", "#4F8159"]],
    [/^(fin|an|pv|st)$/, ["#4F8159", "#7FA08F", "#F2C95C", "#EFDFC4", "#6F9A63"]],
    [/^(sched|rep|team|ctrl|jr|live|msh)$/, ["#F2B61F", "#F0815A", "#F3B48F", "#EFDFC4", "#7FA08F"]],
    [/./, ["#EE8FA6", "#F3B48F", "#F2C95C", "#A98BD6", "#8FA9DD", "#7FA08F"]]
  ];
  const sect = t => SECT.find(x => x[0].test(t))[1];
  /* в списках заказов вместо буквы — капля букета. Отдельными стилями, а не правкой карточек: перерисовка их не трогает */
  let dots = null, dotsT = "";
  function orderDots() {
    if (!dots) { dots = document.createElement("style"); document.head.appendChild(dots) }
    const by = new Map(O.map(o => [o.id, o]));
    const t = [...document.querySelectorAll("#v .oc[data-id] .oav")].map(e => e.closest(".oc").dataset.id).filter((x, i, a) => by.has(x) && a.indexOf(x) === i).map(id => `:root[data-palitra][data-ds] #v .oc[data-id="${CSS.escape(id)}"] .oav{background:${drop(by.get(id))}!important}`).join("\n");
    if (t !== dotsT) dots.textContent = dotsT = t;
  }
  /* какой экран «Палитры» открыт: work — работа флориста, day — главная владельца и оператора, orders — список заказов; "" — остальные разделы: состав из Bento на листе матового стекла */
  function view() {
    if (typeof tab === "undefined" || RV.v) return tab === "fl" ? "work" : "";
    if (tab === "fl") return "work";
    if (tab === "orders") return SCREDIT || scrCfg("orders") ? "" : "orders";
    if (tab === "home" && !LAYEDIT && !scrCfg("home")) return (MAKERS.includes(S.role) || S.role === "courier") && !S.own ? "work" : "day";
    return "";
  }
  let tabSeen = "";
  function sync() {
    if (!on()) { if ("palitra" in root.dataset) { delete root.dataset.palitra; delete root.dataset.palview; delete root.dataset.palkind } if (back) { back.remove(); back = null } if (dots) { dots.remove(); dots = null; dotsT = "" } return }
    root.dataset.palitra = "1"; font();
    const k = view();
    root.dataset.palview = k ? "work" : "sec"; root.dataset.palkind = k || "sec"; orderDots();
    if (!back) { back = document.createElement("div"); back.id = "palbg"; back.setAttribute("aria-hidden", "true"); document.body.prepend(back) }
    const t = k || "sec:" + (typeof tab === "undefined" ? "home" : tab); let C = !k ? sect(t.slice(4)) : heroNow && k !== "orders" ? hues(heroNow) : dayHues();
    if (C[0] === GREY[0]) C = sect("home"); /* состав букета неизвестен */
    const p = pool(C);
    root.style.setProperty("--palhue", blend(C));
    /* капли вырастают при переходе; когда меняется сам день (новый заказ, букет готов) — просто обновляются */
    if (back.dataset.p !== p) { const grow = back.dataset.k !== t || k === "work"; back.dataset.p = p; back.dataset.k = t; back.style.backgroundImage = p; if (grow) { back.classList.remove("grow"); void back.offsetWidth; back.classList.add("grow") } }
    /* открытая вкладка всегда на виду, даже если она последняя в ряду */
    if (tabSeen !== t) { tabSeen = t; setTimeout(() => { const b = document.querySelector("#v>.gtab button.on"); const g = b && b.parentNode; if (g) { const x = b.offsetLeft - g.firstElementChild.offsetLeft; g.scrollLeft = Math.max(x - 60, x + b.offsetWidth + 40 - g.clientWidth) } }, 60) }
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = root.dataset.t === "dark" ? "#101A16" : "#FAFCFB";
  }
  const dayList = () => O.filter(o => o.date === today() && +o.st !== 5).sort(byDt);
  /* цвета дня: главные цвета сегодняшних букетов, без повторов */
  function dayHues() { const c = [...new Set(dayList().map(o => hues(o)[0]))].slice(0, 6); return c.length > 1 ? c : [...c, ...sect("home")] }

  const GRAIN = '<svg class="palgr" aria-hidden="true" width="100%" height="100%"><filter id="palgr"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#palgr)"/></svg>';

  /* длинный экран: размывается не весь лист в несколько тысяч точек, а прилипающая плёнка высотой в окно — иначе телефон тормозит */
  const sheet = (html, cls) => `<section class="palsheet pallong${cls ? " " + cls : ""}"><div class="palglass" aria-hidden="true"><i>${GRAIN}</i></div>${html}</section>`;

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
    return `<button type="button" class="palrow" data-a="det" data-id="${esc(o.id)}">${dropI(o)}<span class="palrt"><b>${name1(o)}</b><small>${note || whoGets(o)}</small></span><span class="palrc${l.bad ? " bad" : ""}"><b>${clock(o)}</b>${d ? `<small>${esc(d)}</small>` : ""}</span></button>`;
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

  /* ===== Окно сборки: отмечаете, что взяли, и капли букета наполняются ===== */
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
  const swatch = x => x.flower ? blend(x.c) : ((PACK.find(p => p[0].test(x.t)) || [0, x.note ? "#FFFFFF" : "#CBD5CF"])[1]);
  /* каждый вид цветка в букете — своя капля, размер по количеству */
  function dropsOf(G, f) {
    const all = G.reduce((a, g) => a + g.c, 0), size = G.map(g => 34 + 92 * Math.sqrt(g.c / all)), k = Math.min(1, 330 / size.reduce((a, x) => a + x - 12, 0));
    return G.map((g, i) => { const x = f(i); return `<i style="--p:${blend(g.tones)};--s:${Math.round(size[i] * k)}px"${x.k ? ` data-k="${esc(x.k)}"` : ""} class="${x.on ? "on" : ""}"></i>` }).join("");
  }
  const doneTxt = (o, left) => left ? say("Отметьте ещё ", "Тағы белгілеңіз: ") + left : o.needPhoto && FX("photoAuto") ? say("Букет готов, снять фото", "Гүл шоғы дайын, фотоға түсіру") : say("Букет готов", "Гүл шоғы дайын");
  function asmHtml(o) {
    const L = toTake(o), T = ticks(o.id), G = stems(o), names = L.filter(x => x.flower), left = L.filter(x => !T.has(x.k)).length, l = leftTxt(o), n = next(o), busy = xfPend(o);
    const other = o.takenBy && o.takenBy !== U.uid ? say("Собирает ", "Жинап жатқан: ") + esc(nm(o.takenBy)) + ". " : "";
    const pay = o.paid ? "" : ", " + say("не оплачен", "төленбеген"), card = String(o.card || "").trim();
    /* капли идут в том же порядке, что цветы в списке */
    const bars = dropsOf(G, i => names[i] ? { k: names[i].k, on: T.has(names[i].k) } : { on: 1 });
    return `<div class="palasm" data-det="${esc(o.id)}" data-asm="${esc(o.id)}"><div class="palbars" aria-hidden="true" style="background-image:${auras(hues(o))}">${bars}</div>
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

  /* ===== Главная владельца, администратора и оператора: весь день одной линией, вопросы к человеку, кто чем занят ===== */
  const SKIPDAY = ["me", "next", "wd"];
  let allAsk = false;
  function asks() {
    const used = new Set(), out = [], add = (o, t, s, b) => { if (used.has(o.id)) return; used.add(o.id); out.push({ o, t, s, b }) }, at = o => name1(o) + (o.time ? ", " + clock(o) : "");
    O.filter(rvMine).sort(byDt).forEach(o => add(o, say("Букет ждёт приёмки", "Гүл шоғы қабылдауды күтуде"), at(o), say("Посмотреть", "Қарау")));
    O.filter(o => +o.st !== 5 && rqCan(o)).forEach(o => add(o, o.rqK === "cx" ? say("Просят отменить заказ", "Тапсырысты болдырмауды сұрайды") : say("Просят цену ", "Сұралған баға: ") + M(o.rqP), [name1(o), esc(o.rqN || ""), esc(o.rqWhy || "")].filter(Boolean).join(", "), say("Решить", "Шешу")));
    O.filter(o => oLate(o)).sort(byDt).forEach(o => add(o, say("Опаздывает: ", "Кешігіп жатыр: ") + name1(o), [whoGets(o), stL(o).toLowerCase(), dayTag(o) ? esc(dayTag(o)) + " " + clock(o) : clock(o)].join(", "), say("Открыть", "Ашу")));
    return out;
  }
  function askHead(n) {
    if (!n) return say("Срочных вопросов нет", "Шұғыл сұрақ жоқ");
    if (LANG === "kk") return n + " сұрақ сізді күтіп тұр";
    return n + " " + pl(n, "вопрос ждёт", "вопроса ждут", "вопросов ждут") + " вас";
  }
  function people() {
    const on1 = sfIds().filter(u => SF[u].active !== false && SLG.some(x => x.uid === u && !x.end && Date.now() - (+x.start || 0) < 20 * 36e5));
    if (!on1.length) return "";
    return head(say("Кто чем занят", "Кім не істеп жатыр"), on1.length) + `<div class="pallist">${on1.map(u => {
      const o = O.find(x => +x.st === 1 && x.takenBy === u) || O.find(x => +x.st === 3 && x.courier === u);
      const what = !o ? say("без заказа", "бос") : +o.st === 3 ? say("везёт заказ", "тапсырыс жеткізуде") : say("собирает", "жинап жатыр") + (o.time ? say(" к ", ", ") + clock(o) : "");
      return `<${o ? `button type="button" data-a="det" data-id="${esc(o.id)}"` : "div"} class="palman"><span class="palav" aria-hidden="true">${esc((SF[u].name || "?").trim().charAt(0).toUpperCase())}</span><span class="palrt"><b>${esc(SF[u].name || say("сотрудник", "қызметкер"))}</b><small>${what}</small></span>${o ? dropI(o) : ""}</${o ? "button" : "div"}>`;
    }).join("")}</div>`;
  }
  /* сводка Bento остаётся целиком, кроме таблицы ближайших заказов: её заменяет список «Скоро» выше */
  function trimMain(h) {
    const t = document.createElement("template"); t.innerHTML = h;
    const h2 = [...t.content.querySelectorAll("h2")].find(x => x.textContent.trim() === "Ближайшие заказы"); if (!h2) return h;
    let n = h2.nextElementSibling; while (n && n.matches(".dtf,.dtw,.og,.acts")) { const x = n; n = n.nextElementSibling; x.remove() }
    h2.remove(); return t.innerHTML;
  }
  /* все букеты дня на линии времени: где густо, что уже собрано и где сейчас «сейчас» */
  const mins = o => { const m = /^(\d{1,2}):(\d{2})/.exec(o.time || ""); return m ? +m[1] * 60 + +m[2] : null };
  function dayLine(D) {
    const L = D.filter(o => mins(o) !== null); if (L.length < 2) return "";
    const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), a = Math.floor(Math.min(...L.map(mins)) / 60) * 60, b = Math.max(a + 180, Math.ceil((Math.max(...L.map(mins)) + 1) / 60) * 60), at = m => (4 + 92 * (m - a) / (b - a)).toFixed(2);
    const top = Math.max(...L.map(o => +o.p || 0), 1), lane = [0, -26, 24, -13, 13], seen = {}, step = b - a > 480 ? 180 : 120, hrs = []; for (let m = Math.ceil(a / 60) * 60; m <= b; m += step) hrs.push(m);
    const near = L.find(o => +o.st < 2 && mins(o) >= now) || L.find(o => +o.st < 2);
    return `<div class="palline"><div class="palax">${L.map(o => { const q = Math.round(mins(o) / 40), n = seen[q] = (seen[q] || 0) + 1; return `<button type="button" data-a="det" data-id="${esc(o.id)}" data-tip="${clock(o)}  ${name1(o)}, ${esc(stL(o).toLowerCase())}" aria-label="${clock(o)} ${name1(o)}" style="left:${at(mins(o))}%;--y:${lane[(n - 1) % 5]}px;--s:${Math.round(20 + 22 * Math.sqrt((+o.p || 0) / top))}px">${dropI(o)}</button>` }).join("")}${now >= a && now <= b ? `<s style="left:${at(now)}%"><em>${say("сейчас", "қазір")}</em></s>` : ""}</div>
    <div class="palhrs" aria-hidden="true">${hrs.map(m => `<span style="left:${at(m)}%">${m / 60}</span>`).join("")}</div>
    <p class="paltip" data-tip0>${near ? `${say("Ближайший", "Ең жақыны")} ${clock(near)}, ${name1(near)}` : say("Все букеты дня собраны", "Күннің барлық гүлі жиналды")}</p></div>`;
  }
  function dayHome() {
    heroNow = null; const D = dayList(), done = D.filter(o => +o.st >= 2).length, A = asks(), soon = O.filter(o => +o.st < 2 && soonOk(o) && !oLate(o)).sort(byDt);
    const paid = S.own || adm() ? D.filter(o => o.paid).reduce((a, o) => a + (+o.p || 0) + (+o.fee || 0), 0) : 0;
    const rest = layGet().filter(i => !SKIPDAY.includes(i.id)).map(i => i.id === "main" ? trimMain(wgHtml(i)) : wgHtml(i)).join("");
    return `<div class="palpeek" aria-hidden="true"></div>` + sheet(`
    <div class="palday"><span>${D.length ? LANG === "kk" ? `${D.length} гүл шоғының ${done} жиналды` : `Собрано ${done} из ${D.length}` : say("На сегодня заказов нет", "Бүгінге тапсырыс жоқ")}</span>${paid ? `<span>${say("оплачено ", "төленді ")}${M(paid)}</span>` : ""}</div>${dayLine(D)}
    <div class="palcols"><div><h1>${askHead(A.length)}</h1>
    ${A.length ? `<div class="palasks">${A.slice(0, allAsk ? A.length : 4).map(x => `<div class="palask">${dropI(x.o)}<span class="palrt"><b>${x.t}</b><small>${x.s}</small></span><button type="button" data-a="det" data-id="${esc(x.o.id)}">${x.b}</button></div>`).join("")}</div>` : ""}
    ${A.length > 4 ? `<button type="button" class="palmore" data-plb="asks" aria-expanded="${allAsk}">${allAsk ? say("Свернуть", "Жию") : say("Показать ещё ", "Тағы көрсету: ") + (A.length - 4)}</button>` : ""}</div>
    <div>${people()}${soon.length ? head(say("Скоро", "Жақында"), soon.length) + `<div class="pallist">${soon.slice(0, 4).map(o => row(o)).join("")}</div>` : ""}</div></div>
    <div class="palrest"><div class="dg">${chatWait()}${alerts()}</div><div class="wgrid">${rest}</div></div>`);
  }

  /* ===== Главная курьера: адрес крупно, одно действие, ниже весь маршрут и свободные доставки ===== */
  const where = o => esc(addrFull(o) || o.addr || say("адрес не указан", "мекенжай көрсетілмеген"));
  const stopRow = (o, extra) => `<div class="palstop"><button type="button" class="palrow" data-a="det" data-id="${esc(o.id)}">${dropI(o)}<span class="palrt"><b>${where(o)}</b><small>${esc(o.client || "")}${o.client ? ", " : ""}${name1(o)}</small></span><span class="palrc${leftTxt(o).bad ? " bad" : ""}"><b>${clock(o)}</b>${dayTag(o) ? `<small>${esc(dayTag(o))}</small>` : ""}</span></button>${extra ? `<div class="palact">${extra}</div>` : ""}</div>`;
  /* кнопки курьера берём готовыми из Bento: там же права и подтверждения */
  const curBtn = (o, f) => (curActs(o, f).match(/<button [\s\S]*?<\/button>/g) || []).map(b => b.replace(/[🚚📍]\s*/gu, ""));
  function roadHome() {
    const mine = O.filter(o => o.dv && +o.st < 4 && o.courier === U.uid).sort((a, b) => (+b.st === 3) - (+a.st === 3) || byDt(a, b)), free = O.filter(dvFree).sort(byDt), h = mine[0]; heroNow = h || null;
    const shift = `<div class="palrest palshift">${shiftCard0()}</div>`, rest = layGet().filter(i => !["me", "next", "main", "shift"].includes(i.id)).map(wgHtml).join("");
    let top;
    if (h) {
      const l = leftTxt(h), B = curBtn(h, false), go = B.find(b => !/btn r/.test(b)) || "", no = B.find(b => /btn r/.test(b)) || "", ph = String(h.phone || "").replace(/\D/g, ""), note = addrNote(h);
      top = `<div class="paltime"><b>${clock(h)}</b><span class="${l.bad ? "bad" : ""}">${l.t}${dayTag(h) ? "<br>" + esc(dayTag(h)) : ""}</span></div>
      <h1><button type="button" data-a="det" data-id="${esc(h.id)}">${where(h)}</button></h1>
      <p class="palsub">${esc(h.client || "")}${h.client ? ". " : ""}${name1(h)}${h.paid ? "" : ". <b>" + say("Не оплачен", "Төленбеген") + "</b>"}</p>${note ? `<p class="palwarn">${esc(note)}</p>` : ""}
      ${go ? go.replace('class="btn s"', 'class="btn palgo"') : `<p class="palnote">${say("Букет ещё собирают", "Гүл шоғы әлі жиналуда")}</p>`}
      <div class="palways">${gisBtnO(h).replace("2ГИС", say("Маршрут в 2ГИС", "2ГИС бағыты"))}${ph ? `<a class="btn s" href="tel:+${ph}">${say("Позвонить", "Қоңырау шалу")}</a>` : ""}${no}</div>`;
    } else top = `<h1>${free.length ? say("Выберите доставку", "Жеткізуді таңдаңыз") : say("Доставок пока нет", "Әзірге жеткізу жоқ")}</h1><p class="palsub">${say("Новая доставка появится здесь сама", "Жаңа жеткізу осында өзі шығады")}</p>`;
    return `<div class="palpeek" aria-hidden="true"></div>` + sheet(`${top}${shift}
    ${mine.length > 1 ? head(say("Дальше по пути", "Әрі қарай"), mine.length - 1) + `<div class="pallist">${mine.slice(1).map(o => stopRow(o, +o.st === 3 ? "" : curBtn(o, false).join(""))).join("")}</div>` : ""}
    ${free.length ? head(say("Свободные", "Бос жеткізулер"), free.length) + `<div class="pallist">${free.map(o => stopRow(o, curBtn(o, true).join(""))).join("")}</div>` : ""}
    <div class="palrest"><div class="wgrid">${rest}</div></div>`);
  }

  /* ===== Список заказов: отбор, поиск и порядок — из Bento, строки свои ===== */
  function ordRow(o) {
    const d = dayTag(o), acts = (card(o).match(/<div class="acts oc5a">([\s\S]*)<\/div><\/div>$/) || [])[1] || "", where = o.dv ? String(o.addr || "").trim() || say("доставка", "жеткізу") : say("самовывоз", "өзі алып кетеді");
    const who = [String(o.client || "").trim(), where, ocfV("phone") ? o.phone : ""].filter(Boolean).map(esc).join(", ") + locTag(o).replace(/^ · /, ", ");
    return `<article class="palo k-${oK(o)}"><button type="button" class="palrow" data-a="det" data-id="${esc(o.id)}">${dropI(o)}<span class="palrt"><b>${name1(o)}</b><small>${who}</small></span><span class="palrc"><b>${clock(o)}</b><small>${d ? esc(d) : M((+o.p || 0) + (+o.fee || 0))}</small></span></button>
    <div class="paltags"><span class="pill palst">${stL(o)}</span>${oChips(o)}</div>${ocfV("mk") ? mkLine(o) : ""}${noteLine(o)}${acts ? `<div class="acts palact">${acts}</div>` : ""}</article>`;
  }
  function ordersHtml() {
    const plain = !fq && !fs && !fz2 && !fdt && OBV !== "board", mine = plain ? O.filter(S.role === "courier" ? o => o.courier === U.uid && +o.st < 4 : rvMine).sort(byDt) : [], ids = new Set(mine.map(o => o.id)), keep = oRender;
    let h; oRender = l => l.filter(o => !ids.has(o.id)).map(ordRow).join("");
    try { h = BentoShell.orders() } finally { oRender = keep }
    const t = fdt === "t" ? say("Заказы на сегодня", "Бүгінгі тапсырыстар") : fdt === "n" ? say("Заказы на завтра", "Ертеңгі тапсырыстар") : say("Заказы", "Тапсырыстар");
    /* шаги заказа и «Все, Выданы, Отменены» — один ряд */
    h = h.replace("<h1>Заказы</h1>", `<h1>${t}</h1>`).replace(/<div class="pt">([\s\S]*?)<\/div><div class="chips">([\s\S]*?)<\/div>/, (m, a, b) => { const e = b.match(/<button [\s\S]*?<\/button>/g); let n = 0; const steps = a.replace(/<button [^>]*>/g, x => `${x}<i class="pald s${n++}" aria-hidden="true"></i>`); return e ? `<div class="palseg">${e[0]}${steps}${e.slice(1).join("")}</div>` : m });
    if (mine.length) h = h.replace('<div class="og ly-g">', () => `${head(mine.length > 1 ? say("Ждут вас", "Сізді күтіп тұр") : say("Ждёт вас", "Сізді күтіп тұр"), mine.length)}<div class="palwait">${mine.map(ordRow).join("")}</div>${head(say("Все заказы", "Барлық тапсырыс"))}<div class="og ly-g">`);
    return '<div class="palpeek" aria-hidden="true"></div>' + sheet(h);
  }

  /* ===== Карточка заказа и форма заказа: те же поля и кнопки, сверху капли букета ===== */
  const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>';
  const frame = (bars, cls, html) => `<div class="palasm ${cls}"><div class="palbars" aria-hidden="true"${bars.bg ? ` style="background-image:${bars.bg}"` : ""}>${bars.h}</div><div class="palbar"><button type="button" class="palib" data-a="x" aria-label="${say("Назад", "Артқа")}">${BACK}</button></div>${sheet(html)}</div>`;
  function ordCard(h) {
    const t = document.createElement("template"); t.innerHTML = h;
    const dh = t.content.querySelector(".dh[data-det]"), id = dh.dataset.det, o = O.find(x => x.id === id) || (typeof OX !== "undefined" && OX.get(id)); if (!o) return h;
    const h1 = dh.querySelector("h1"), ln = [...t.content.querySelectorAll(".dk .ln")].find(x => x.firstElementChild && x.firstElementChild.textContent === "Состав"), P = parts(o);
    if (h1) h1.insertAdjacentHTML("beforeend", `<span class="palat">${clock(o)}</span>`);
    if (ln && P.length) { ln.insertAdjacentHTML("beforebegin", `<div class="palcomp"><small>${say("Состав", "Құрамы")}</small>${P.map(p => `<span><i style="background:${swatch({ flower: !!p.tones, c: p.tones, t: p.name })}" aria-hidden="true"></i><b>${esc(p.name)}</b><em>${esc(p.q)}</em></span>`).join("")}</div>`); ln.remove() }
    return frame(barsOf(o), "palord", t.innerHTML);
  }
  const barsOf = o => ({ h: dropsOf(stems(o), () => ({ on: 1 })), bg: auras(hues(o)) });
  const NEUTRAL = { h: [58, 92, 44].map(x => `<i style="--p:${blend(GREY)};--s:${x}px"></i>`).join(""), bg: auras(GREY) };
  /* цветы, которые уже выбраны в форме: новый заказ — кнопками со склада, изменение — строкой состава */
  function formBars() {
    const f = document.getElementById("of"), i = document.querySelector(".palform .palbars"); if (!f || !i) return;
    const L = [...f.querySelectorAll("#bqs .bqsel [data-bi]")].map(x => { const it = INV0.find(y => y.id === x.dataset.bi); return it && +x.value > 0 ? invNm(it) + " ×" + x.value : "" }).filter(Boolean);
    const comp = L.length ? L.join(", ") : (f.elements.comp && f.elements.comp.value) || "", bn = [...f.querySelectorAll(".bqn")].map(x => x.value).join(" ") || (f.elements.bn && f.elements.bn.value) || "";
    const has = comp || KIND.some(k => k[0].test(bn)), p = has ? barsOf({ id: "form", bn, comp }) : NEUTRAL;
    f.style.setProperty("--d", has ? drop({ id: "form", bn, comp }) : blend(GREY)); stepMarks(f);
    if (i.dataset.p === p.h) return; i.dataset.p = p.h; i.innerHTML = p.h; i.style.backgroundImage = p.bg;
  }
  /* новый заказ по шагам: поля и проверки те же, на экране только один шаг. Капля шага наполнена, когда в нём есть всё нужное */
  const STEPS = [["Клиент", "Клиент"], ["Букет", "Гүл"], ["Доставка", "Жеткізу"], ["Оплата", "Төлем"]];
  const val = (f, n) => String((new FormData(f)).get(n) || "").trim();
  const stepOk = f => [val(f, "phone").replace(/\D/g, "").length > 9, +val(f, "p") > 0, !!val(f, "date") && (val(f, "dv") !== "1" || !!val(f, "addr")), val(f, "pmode") !== "pre" || +val(f, "pre") > 0];
  function stepMarks(f) { if (!f.dataset.step) return; const k = stepOk(f); f.querySelectorAll(".palstep .pald").forEach((d, i) => { d.classList.toggle("s2", k[i] && (i < 3 || f.dataset.step === "3")); d.classList.toggle("s0", !d.classList.contains("s2")) }) }
  function stepGo(f, n) {
    f.dataset.step = n; f.querySelectorAll(".palstep button").forEach((b, i) => i === n ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")); stepMarks(f);
    const sh = f.closest(".sh"); if (sh) sh.scrollTop = 0;
  }
  function stepsOn() {
    const f = document.querySelector(".palform #of"), H = f ? [...f.children].filter(e => e.matches("h3.ofs")) : [], end = f && f.querySelector(":scope>.ofa"); if (!f || f.dataset.step || H.length < 4 || !end || !f.querySelector("#bqs")) return;
    let n = 0, h = -1;
    [...f.children].forEach(e => { if (e === end || e.matches(".fbg,input[type=hidden]")) return; if (e.matches("h3.ofs")) { h++; n = Math.min(h, 3) } e.dataset.fs = n });
    f.insertAdjacentHTML("afterbegin", `<div class="palstep" role="group" aria-label="${say("Шаги заказа", "Тапсырыс қадамдары")}">${STEPS.map((x, i) => `<button type="button" data-plb="step" data-n="${i}"><i class="pald s0" aria-hidden="true"></i>${say(x[0], x[1])}</button>`).join("")}</div>`);
    end.insertAdjacentHTML("beforeend", `<button type="button" class="btn palnext" data-plb="next">${say("Дальше", "Әрі қарай")}</button>`);
    stepGo(f, 0);
  }
  /* поле другого шага не заполнено: открываем этот шаг, иначе браузеру некуда показать подсказку */
  document.addEventListener("invalid", e => {
    const f = e.target.form, b = f && f.dataset.step && e.target.closest("[data-fs]"); if (!b || f.querySelector(":invalid") !== e.target) return;
    const n = stepOk(f).indexOf(false), at = +b.dataset.fs;
    if (n >= 0 && n < at) { e.preventDefault(); stepGo(f, n); const x = f.querySelector(`[data-fs="${n}"] input:not([type=hidden])`); if (x) x.focus(); toast(n ? say("Сначала заполните этот шаг", "Алдымен осы қадамды толтырыңыз") : say("Сначала укажите телефон клиента", "Алдымен клиенттің телефонын жазыңыз")) }
    else if (String(at) !== f.dataset.step) stepGo(f, at);
  }, true);
  document.addEventListener("submit", e => { const f = e.target; if (f.id === "of" && f.dataset.step) setTimeout(() => { const n = f.isConnected ? stepOk(f).indexOf(false) : -1; if (n >= 0) stepGo(f, n) }, 0) });
  /* не по e.target: нажатую кнопку цветка форма уже перерисовала, и она вне страницы */
  const formSoon = () => { if (on() && document.querySelector(".palform")) setTimeout(formBars, 0) };
  ["click", "input", "change"].forEach(t => document.addEventListener(t, formSoon));
  const dress = h => /^\s*<div class="dh /.test(h) ? ordCard(h) : /<form id="of">/.test(h) ? frame(NEUTRAL, "palform", h) : h;

  let full = "";
  const native = { detail, setV5, v5Pick, dsHero, guestOn, shl, modal };
  detail = async function (id) {
    const o = on() && id !== full && O.find(x => x.id === id);
    /* чек-лист сборки — тому, кто собирает; оператору и владельцу — карточка заказа с оплатой */
    if (!o || +o.st !== 1 || !(MAKERS.includes(S.role) || o.takenBy === U.uid || tab === "fl")) return native.detail.apply(this, arguments);
    full = ""; modal(asmHtml(o));
  };
  /* окно закрыли — в следующий раз заказ снова откроется экраном сборки */
  modal = function (h, opt) {
    if (!h) full = "";
    const r = native.modal.call(this, h && on() ? dress(String(h)) : h, opt);
    if (h && on()) setTimeout(() => { stepsOn(); formBars() }, 0);
    return r;
  };

  /* подсказка на линии дня: наведение и фокус меняют подпись, нажатие открывает заказ */
  const tip = e => { const b = e.target.closest && e.target.closest(".palax [data-tip]"), t = document.querySelector(".paltip"); if (!t) return; if (!t.dataset.z) t.dataset.z = t.textContent; const x = b ? b.dataset.tip : t.dataset.z; if (t.textContent !== x) t.textContent = x };
  ["pointerover", "focusin"].forEach(n => document.addEventListener(n, tip));

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-plb]"); if (!b || !on()) return;
    const k = b.dataset.plb;
    if (k === "all") { all = !all; draw(); return }
    if (k === "asks") { allAsk = !allAsk; draw(); return }
    if (k === "allwork") { allWork = !allWork; draw(); return }
    if (k === "step" || k === "next") { const f = b.closest("form"); stepGo(f, k === "step" ? +b.dataset.n : Math.min(3, +f.dataset.step + 1)); return }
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

  /* склад: вместо рисованного цветка капля его цвета, уровень в ней = остаток. Свои фото не трогаем */
  const stockDrops = h => String(h).replace(/(<span class="str-ph">)<svg(?:(?!<\/svg>)[\s\S])*?fill="(#[0-9a-f]{6})"[\s\S]*?<\/svg>(<\/span>[\s\S]*?<span class="str-b"><i style="width:)([\d.]+)%/gi, (m, a, c, b, w) => `${a}<i class="pald lv" style="--d:${blend([c])};--l:${w}%" aria-hidden="true"></i>${b}${w}%`);
  /* чаты и клиенты: у каждого человека свой постоянный цвет капли */
  const FACE = ["#EE8FA6", "#F3B48F", "#F2C95C", "#A98BD6", "#8FA9DD", "#7FA08F", "#E0607E", "#F0815A"], face = t => blend([FACE[hash(t) % 8], FACE[hash(t + "·") % 8]]);
  const nameDrops = h => String(h).replace(/<span class="(cha|av)">(?=[\s\S]*?<b>([^<]*)<\/b>)/g, (m, c, n) => `<span class="${c}" style="--d:${face(n)}">`);

  /* ===== Подключение к оболочке Bento ===== */
  const shell = { ...BentoShell, id: "palitra",
    home() { const k = view(); return k === "work" ? S.role === "courier" ? roadHome() : workHome(restHtml()) : k === "day" ? dayHome() : BentoShell.home() },
    orders() { return view() === "orders" ? ordersHtml() : BentoShell.orders() },
    dense(t, h) { return t === "fl" ? workHome("") : t === "stock" ? stockDrops(h) : t === "chats" || t === "crm" ? nameDrops(h) : h }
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
  /* выбор дизайна: владельцу — рядом с Bento и Bento 3.0; остальным — Bento или «Палитра» */
  v5Pick = function () {
    if (!may()) return native.v5Pick();
    const a = on(), icon = '<i class="palic" aria-hidden="true"></i>', b = (k, act, t, s, ic) => `<button type="button" class="v5b lkt ${act ? "on" : ""}" aria-pressed="${act}" onclick="setV5('${k}')">${ic}<b>${t}</b><small>${s}</small></button>`;
    const me = b(KEY, a, "Палитра", say("Капли цвета и матовое стекло", "Түс тамшылары мен күңгірт шыны"), icon), h = native.v5Pick();
    if (h) return h.replace(/<\/div><p class="mut lkn">[\s\S]*?<\/p>/, () => me + `</div><p class="mut lkn">${say("«Палитра» работает во всех разделах. Каждый включает её у себя сам.", "«Палитра» барлық бөлімде жұмыс істейді. Әркім оны өзінде өзі қосады.")}</p>`);
    return `<div class="lkb v5pk"><div class="lkh">${say("Дизайн", "Дизайн")}</div><div class="v5g lkd">${b("", !a, "Bento", say("Обычный вид", "Әдеттегі түрі"), '<i class="lks" style="--b:var(--bg);--a:var(--ac)" aria-hidden="true"><s></s></i>')}${me}</div></div>`;
  };
  sync();
})();
