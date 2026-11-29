/* Nocturne: статусы — книга с золотыми ромбами и тонкими линиями; сверху дня — золотые цифры в рамке */
v5.shell("noct", {
  ledger(s, home) {
    return `<div class="v5-ledger">${s.l.map(x => { const w = Math.round(x.n / s.max * 100), inner = `<span class="v5-dia" aria-hidden="true"></span><span class="v5-st-t">${v5.esc(x.t)}</span><b>${x.n}</b><span class="v5-hair" aria-hidden="true"><em style="width:${w}%"></em></span>`; return home ? v5.homeBtn(x, "v5-lr", inner) : v5.btn(x, "v5-lr", inner); }).join("")}</div>`;
  },
  home(d, s) {
    return s ? `<section class="v5-today"><h2>Ваши задачи</h2>${this.ledger(s, true)}<button type="button" class="btn v5-quick" data-a="new">Новый заказ</button></section>` : "";
  },
  orders(s) { return this.ledger(s, false); }
});
