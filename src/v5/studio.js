// Shared by the two optional workspaces. All numbers come from the scoped CRM view.
window.posyStudio = function (key) {
  const space = key === "eclipse";
  const labels = () => LANG === "kk" ? ["Жаңа", "Жиналуда", "Дайын", "Жолда"] : null;
  function lanes(s, home) {
    const names = labels();
    return '<div class="ps-lanes">' + s.l.map(x => {
      const t = names?.[x.k] || x.t;
      const inner = `<span><i></i>${v5.esc(t)}</span><strong>${x.n}</strong>
        <small aria-hidden="true">${home ? "<svg width=14 height=14 viewBox='0 0 16 16' fill=none stroke=currentColor stroke-width=1.5><path d='M3 13L13 3M4 3h9v9'/></svg>" : x.on ? "✓" : ""}</small>
        <em aria-hidden="true"><u style="width:${100*x.n/s.max}%"></u></em>`;
      return (home ? v5.homeBtn : v5.btn).call(v5, {...x,t}, "ps-lane", inner);
    }).join("") + '</div>';
  }
  // A layered botanical engraving. Cache the geometry between data refreshes.
  function flower() {
    const petal = Array.from({length:26}, (_,i) =>
      `<path d="M0 0 Q${-95+i*5} -116 ${-64+i*5} ${-146-26*Math.sin(i*.126)}" fill="none" stroke="#fff2d7" stroke-opacity=".38" stroke-width=".65"/>`).join("");
    const petals = Array.from({length:15}, (_,i) =>
      `<use href="#ps-petal" transform="rotate(${i*137.508}) scale(${1-i*.047})"/>`).join("");
    return `<svg class="ps-flower" aria-hidden="true" viewBox="-190 -190 380 380">
      <defs><linearGradient id="ps-silk" x2=".18" y2="1">
      <stop stop-color="#fff6cf"/><stop offset=".23" stop-color="#ffb184"/>
      <stop offset=".62" stop-color="#eb5832"/><stop offset="1" stop-color="#64152b"/></linearGradient>
      <g id="ps-petal"><path fill="url(#ps-silk)" stroke="#ffe7c7" d="M0 0 C-42 -15 -119 -134 -62 -155 Q-15 -188 43 -163 C119 -155 60 -23 0 0"/>${petal}</g></defs>
      ${petals}<circle r="20" fill="#512022"/><circle r="24" fill="none" stroke="#ffd692" stroke-width="7" stroke-dasharray="2 3"/></svg>`;
  }
  const art = space ? '<div class="ps-world" aria-hidden="true"></div>' : flower();
  v5.shell(key, {
    compose(base, top) {
      // Keep the owner's greeting first only when it is already the first widget.
      const at = base.indexOf('<div class="mest">');
      if (at < 0 || base.match(/data-wg="([^"]+)"/)?.[1] !== "me") return top + base;
      return base.slice(0,at) + top + base.slice(at);
    },
    home(_, s) {
      if (!s) return "";
      const kk=LANG==="kk";
      return `<section class="ps-desk">
        <div class="ps-cover">${art}
          <span>${kk?"Белсенді тапсырыстар":"Заказы в работе"}</span>
          <strong>${s.sum}</strong>
          <button type="button" class="btn" onclick="v5.go('')">${kk?"Барлық тапсырыстар":"Все заказы"} →</button>
        </div>${lanes(s,true)}</section>`;
    },
    orders(s) { return lanes(s,false); }
  });
};
