// Разбор: какие элементы шире экрана телефона (ветка разбора, не в main).
const { chromium, serve, login } = require("./audit-lib.cjs");
(async () => {
  serve(); const br = await chromium.launch();
  for (const role of ["owner", "florist"]) {
    const { ctx, pg } = await login(br, role, { size: "phone" });
    for (const t of ["home", "orders", "stock", "set", "chats", "pv", "more", "team"]) {
      const r = await pg.evaluate(async t => { try { modal(""); tab = t; draw(); scrollTo(0, 0); await new Promise(r => setTimeout(r, 900)); } catch (e) { return "err " + e.message; }
        const de = document.documentElement, vw = innerWidth, out = [];
        document.querySelectorAll("body *").forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.right > vw + 1) { let p = e.parentElement, inScroll = false; while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { inScroll = true; break } p = p.parentElement } if (!inScroll) out.push((e.id ? "#" + e.id : e.tagName.toLowerCase()) + "." + [...e.classList].slice(0, 3).join(".") + " r=" + Math.round(b.right) + " w=" + Math.round(b.width)) } });
        return { tab, vw, cw: de.clientWidth, sw: de.scrollWidth, bw: document.body.scrollWidth, n: out.length, top: out.slice(0, 12) } }, t);
      console.log("WIDTH", role, t, JSON.stringify(r));
    }
    await ctx.close();
  }
  await br.close(); process.exit(0);
})().catch(e => { console.error("CRASH", e.message); process.exit(1); });
