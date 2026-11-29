/* Atelier: статусы — крафтовые бирки с дырочкой, сверху дня — ряд бирок с числами */
v5.shell("atel", {
  tags(s, home) {
    return `<div class="v5-tags">${s.l.map(x => { const inner = `<span class="v5-hole" aria-hidden="true"></span><b>${x.n}</b><span>${v5.esc(x.t)}</span>`; return home ? v5.homeBtn(x, "v5-tag", inner) : v5.btn(x, "v5-tag", inner); }).join("")}</div>`;
  },
  home(d, s) {
    return s ? `<section class="v5-today"><h2>Рабочий стол</h2>${this.tags(s, true)}<button type="button" class="btn v5-quick" data-a="new">Новый заказ</button></section>` : "";
  },
  orders(s) { return this.tags(s, false); }
});
