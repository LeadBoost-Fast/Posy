/* Tide: статусы — стеклянные колбы, жидкость поднимается по числу заказов; сверху дня — большая морозная карточка */
v5.shell("tide", {
  vials(s, home) {
    return `<div class="v5-vials">${s.l.map(x => { const h = Math.round(12 + 88 * x.n / s.max), inner = `<span class="v5-vial" aria-hidden="true"><em style="height:${h}%"></em></span><b>${x.n}</b><span>${v5.esc(x.t)}</span>`; return home ? v5.homeBtn(x, "v5-vb", inner) : v5.btn(x, "v5-vb", inner); }).join("")}</div>`;
  },
  home(d, s) {
    return s ? `<section class="v5-today"><div class="v5-big"><span>Сейчас в работе</span><b>${s.sum}</b><span>заказов</span></div>${this.vials(s, true)}<button type="button" class="btn v5-quick" data-a="new">Новый заказ</button></section>` : "";
  },
  orders(s) { return this.vials(s, false); }
});
