/* Signal: статусы — светящиеся планеты на орбитах вокруг общего числа, сверху дня — три светящихся круга */
v5.shell("sig", {
  orbit(s, home) {
    const pos = [[15, 52], [84, 20], [84, 78], [50, 90]];
    const pl = s.l.map((x, i) => { const inner = `<span class="v5-pl" aria-hidden="true"></span><span class="v5-pl-t">${v5.esc(x.t)} ${x.n}</span>`; const b = home ? v5.homeBtn(x, "v5-planet", inner) : v5.btn(x, "v5-planet", inner); return b.replace("<button ", `<button style="left:${pos[i][0]}%;top:${pos[i][1]}%" `); }).join("");
    return `<div class="v5-orbit"><svg aria-hidden="true" viewBox="0 0 360 200" preserveAspectRatio="none"><ellipse cx="180" cy="100" rx="172" ry="80"/><ellipse cx="180" cy="100" rx="128" ry="58"/><ellipse cx="180" cy="100" rx="84" ry="36"/></svg><div class="v5-core" aria-hidden="true"><b>${s.sum}</b><span>в работе</span></div>${pl}</div>`;
  },
  home(d, s) {
    return s ? `<section class="v5-today"><h2>Орбита заказов</h2>${this.orbit(s, true)}<button type="button" class="btn v5-quick" data-a="new">Новый заказ</button></section>` : "";
  },
  orders(s) { return this.orbit(s, false); }
});
