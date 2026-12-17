/* ===== V5, часть 2: своё устройство Главной, Заказов, карточки заказа и окна «Новый заказ».
   Дизайн добавляет свой блок «Сегодня» и свою картину статусов, а всё остальное берёт из CRM как есть:
   те же функции, те же кнопки (data-a, data-t), те же права. Ничего из CRM не убирается. ===== */
window.V5SH = window.V5SH || {};
window.v5 = window.v5 || {
  esc: s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  money: n => (typeof M === "function" ? M(n) : Math.round(+n || 0).toLocaleString("ru-RU") + " ₸"),
  /* цифры дня из тех же данных CRM */
  day() {
    const t = typeof today === "function" ? today() : "", tod = (typeof O !== "undefined" ? O : []).filter(o => o.date === t && +o.st !== 5);
    const paid = tod.filter(o => o.paid).reduce((a, o) => a + (+o.p || 0), 0);
    const sh = (typeof SLG !== "undefined" ? SLG : []).filter(x => !x.end && Date.now() - (+x.start || 0) < 20 * 36e5).length;
    return { n: tod.length, paid: this.money(paid), sh };
  },
  /* статусы — разбираем те же кнопки, что строит CRM в «Заказах» (с учётом роли), и рисуем их по-своему */
  stats(html) {
    const i = html.indexOf('<div class="pt">');
    if (i < 0) return null;
    const j = html.indexOf('</div><div class="chips">', i);
    if (j < 0) return null;
    const re = /<button type="button" class="k-(\d) ?(on)?" data-a="f" data-id="([^"]*)"><b>(\d+)<\/b><span>([^<]*)<\/span>/g, l = [];
    let m; const part = html.slice(i, j);
    while ((m = re.exec(part))) l.push({ k: +m[1], on: !!m[2], id: m[3], n: +m[4], t: m[5] });
    return l.length ? { l, i, j: j + 6, max: Math.max(1, ...l.map(x => x.n)), sum: l.reduce((a, x) => a + x.n, 0) } : null;
  },
  /* одна кнопка статуса — тот же data-a="f" и data-id, что у CRM */
  btn(x, cls, inner) { return `<button type="button" class="${cls} k-${x.k}${x.on ? " on" : ""}" data-a="f" data-id="${this.esc(x.id)}" aria-pressed="${x.on}">${inner}</button>`; },
  /* на Главной кнопка статуса ведёт в «Заказы» с этим фильтром */
  go(id) { try { // A dashboard count spans all dates and search terms. The board ignores fs.
    fs = String(id);
    fz2 = fdt = fq = "";
    OBV = "list";
    tab = "orders"; draw(); scrollTo(0, 0); } catch (e) { console.warn(e); } },
  homeBtn(x, cls, inner) { return `<button type="button" class="${cls} k-${x.k}" onclick="v5.go('${x.k}')" aria-label="${this.esc(x.t)}: ${x.n}, открыть заказы">${inner}</button>`; },
  /* статусы для Главной: те же расчёты, что в «Заказах» */
  homeStats() {
    try {
      const P = [[0, "Новые"], [1, "В сборке"], [2, "Готовы"], [3, "В пути"]].map(x => ({ k: x[0], id: String(x[0]), t: x[1], on: false,
        n: O.filter(o => +o.st === x[0] && !(x[0] === 0 && ntLater(o)) && (S.role !== "courier" || (o.dv && (o.courier === U.uid || dvFree(o))))).length }));
      return { l: P, max: Math.max(1, ...P.map(x => x.n)), sum: P.reduce((a, x) => a + x.n, 0) };
    } catch (e) { return null; }
  },
  shell(k, view) {
    const B = typeof BentoShell !== "undefined" ? BentoShell : {};
    V5SH[k] = Object.assign({}, B, {
      id: "v5" + k,
      home() {
        const base = B.home ? B.home() : roleHome();
        if (typeof LAYEDIT !== "undefined" && LAYEDIT) return base; /* расстановка Главной — как в Bento */
        let top = "";
        try { const s = v5.homeStats(); top = view.home(v5.day(), s); } catch (e) { console.warn(e); }
        return view.compose && top ? view.compose(base, top) : top + base;
      },
      orders() {
        const h = B.orders ? B.orders() : orders();
        try { const s = v5.stats(h); if (!s) return h; return h.slice(0, s.i) + view.orders(s) + h.slice(s.j); } catch (e) { console.warn(e); return h; }
      }
    });
  }
};
