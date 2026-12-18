/* Bento 3.0 — extension for the classic POSY bundle. No data listeners or order writes.
 * Registered after app.js. The initial theme pass can precede Firebase restore.
 * Native fixed V5 designs intentionally do not include b3: it follows the system theme.
 */
(function () {
  "use strict";
  const root = document.documentElement;
  const colors = [
    ["#191a20","#f5f5f7"], ["#85523d","#f2c79b"], ["#be255b","#ff95bb"], ["#b34012","#ffad7a"],
    ["#6040c6","#bda4ff"], ["#007357","#62e0b1"], ["#344bc0","#91aaff"], ["#415d77","#acd1ef"]
  ];
  const kkNames = ["Ақ-қара","Інжу","Нәзік раушан","Шабдалы","Лаванда","Жалбыз","Ымырт","Тұман"];
  const active = t => !!S && S.own === true && !root.classList.contains("guest") && t.v5 === "b3";
  const index = t => Math.max(0, PZN.indexOf(PZN.includes(t.b3p) ? t.b3p : t.p));
  const pos = i => (i % 4)*100/3+"% "+(i<4 ? "0%" : "100%");
  const icon = i => '<i class="b3gem" aria-hidden="true" style="--b3pos:'+pos(i)+'"></i>';
  const kk = () => LANG === "kk";
  const canMove = () => dsMotion() && !RMQ.matches;
  const native = {setV5,v5Pick,meLine,dsHero,guestOn};
  const tokenSheet = document.createElement("style");
  tokenSheet.id = "b3tokens";
  document.head.appendChild(tokenSheet);
  let previous = "";
  function sync(){
    const t = thGet();
    if (!active(t)) {
      if (previous) { delete root.dataset.b3; tokenSheet.textContent=""; previous=""; }
      return;
    }
    const i = index(t), dark = root.dataset.t === "dark", mode = dark?"d":"l";
    const p = PALS[PZN[i]][mode], accent=colors[i][+dark];
    const custom=t["ink"+mode], ink = /^#[a-f0-9]{6}$/i.test(custom||"") && Math.abs(lum(custom)-lum(p[0]))>.25 ? custom : p[3];
    const contrast=Math.min(100,Math.max(0,t.ct==null?50:+t.ct||0));
    const key=[i,mode,ink,contrast].join("-");
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta&&meta.content!==p[0])meta.content=p[0];
    if(previous===key)return;
    previous=key;
    root.dataset.b3=String(i);
    tokenSheet.textContent = `:root[data-b3][data-t]:not(.guest){
      --bg:${p[0]};--card:${p[1]};--c2:${p[2]};--ac:${accent};--on:${dark?"#101019":"#ffffff"};
      --ink:color-mix(in srgb,${ink} ${100-Math.max(0,contrast-50)*1.6}%,${dark?"white":"black"});
      --mut:color-mix(in srgb,var(--ink) ${Math.max(60,35+contrast*.5)}%,var(--bg));
      --line:color-mix(in srgb,var(--ink) ${9+contrast*.16}%,var(--bg));
      --glass:color-mix(in srgb,var(--card) 93%,transparent);
      --b3pos:${pos(i)};
    }`;

  }
  function grid(t) {
    const dark = root.dataset.t==="dark", cur=index(t);
    return '<div class="b3grid">'+PZN.map((n,i)=>{
      const p=PALS[n][dark?"d":"l"];
      return `<button type="button" class="b3swatch" aria-pressed="${i===cur}" data-b3-pick="${i}" style="--tone:${colors[i][+dark]};--base:${p[0]};--fg:${p[3]}">${icon(i)}<span>${kk()?kkNames[i]:n}</span><i aria-hidden="true" class="b3tick">✓</i></button>`;
    }).join("")+'</div>';
  }
  // Keep the built-in design ordering, permissions and settings, including future V5 entries.
  v5Pick=function(){
    const original=native.v5Pick();
    if(!original) return original;
    const split=original.indexOf("</button>");
    if(split<0) return original;
    const t=thGet(), on=active(t);
    let first=original.slice(0,split+9);
    if(on) first=first.replace('lkt on"', 'lkt "').replace('aria-pressed="true"','aria-pressed="false"');
    const add=`<button type="button" class="v5b lkt ${on?"on":""}" aria-pressed="${on}" onclick="setV5('b3')">${icon(index(t))}<b>Bento 3.0</b><small>${kk()?"Көлемді белгілер":"Объёмные эмблемы"}</small></button>`;
    const picker=first+add+original.slice(split+9);
    return on?picker+`<div class="lkb b3pick"><div class="lkh">${kk()?"Түс":"Цвет"}</div>${grid(t)}</div>`:picker;
  };
  setV5=function(key){
    if(key!=="b3") return native.setV5(key);
    if(!S || S.own!==true) return;
    keepY(()=>{
      const t=thGet();
      t.v5="b3";
      if(!PZN.includes(t.b3p))t.b3p=PZN[index(t)];
      STO.set("th",JSON.stringify(t));applyTheme();draw();
    });
  };
  // dsHero runs both after applying preferences and after a role or account change.
  dsHero=function(){native.dsHero();sync()};
  guestOn=function(){native.guestOn();sync()};
  meLine=function(){
    const h=native.meLine(), t=thGet();
    if(!active(t))return h;
    const label=kk()?"Түстер":"Палитры";
    return h.replace('<div class="megr">',`<div class="megr"><button type="button" class="b3quick" aria-label="${label}" title="${label}">${icon(index(t))}</button>`);
  };
  document.addEventListener("click",event=>{
    const button=event.target.closest(".b3quick,[data-b3-pick]");
    if(!button)return;
    const t=thGet();
    if(!active(t))return;
    if(button.classList.contains("b3quick")){
      modal('<div class="b3panel"><h1>Bento 3.0</h1>'+grid(t)+'</div>');
      return;
    }
    const i=Number(button.dataset.b3Pick);
    if(!Number.isInteger(i)||!PZN[i])return;
    const inPanel=button.closest(".b3panel");
    t.b3p=PZN[i];STO.set("th",JSON.stringify(t));
    keepY(()=>{sync();draw()});
    if(inPanel)inPanel.querySelectorAll(".b3swatch").forEach((el,n)=>el.setAttribute("aria-pressed",String(i===n)));
    const selected=(inPanel||document).querySelector('.b3swatch[aria-pressed="true"]');
    if(!selected)return;
    selected.focus({preventScroll:true});
    const gem=selected.querySelector(".b3gem");
    if(canMove()&&gem.animate)gem.animate([
      {transform:"perspective(220px) rotateY(-50deg) scale(.80)"},
      {transform:"perspective(220px) rotateY(16deg) scale(1.12)",offset:.56},
      {transform:"perspective(220px) rotateY(0deg) scale(1)"}
    ],{duration:510,easing:"cubic-bezier(.22,.7,.3,1)"});
  });
  sync();
})();