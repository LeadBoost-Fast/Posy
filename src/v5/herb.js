/* Herbarium: статусы — стебель с листиками, сверху дня — стеклянная карточка с тремя числами */
v5.shell("herb", {
  stem(s, home) {
    return `<div class="v5-stem">${s.l.map(x => { const w = Math.round(x.n / s.max * 100), inner = `<span class="v5-leaf" aria-hidden="true"></span><span class="v5-st-t">${v5.esc(x.t)}</span><b>${x.n}</b><span class="v5-st-bar" aria-hidden="true"><em style="width:${w}%"></em></span>`; return home ? v5.homeBtn(x, "v5-st", inner) : v5.btn(x, "v5-st", inner); }).join("")}</div>`;
  },
  home(d, s) {
    return s ? `<section class="v5-today"><h2>Заказы сейчас</h2>${this.stem(s, true)}<button type="button" class="btn v5-quick" data-a="new">Новый заказ</button></section>` : "";
  },
  orders(s) { return `<div class="v5-board">${this.stem(s, false)}</div>`; }
});
