/* Bento: основной дизайн Posy для всех ролей (возвращён 26.12.2026 по решению владельца). Второй дизайн, «Палитра», включает человек сам: th.v5="pal".
 * Здесь вид, главная владельца и администратора, сворачивание меню на компьютере. Подписок на базу и записей в заказы нет.
 * Своих обоев, цветов и эмблем у Bento больше нет: фон, его яркость и цвет кнопок общие для сайта (FON и fonApply в начале index.html, docs/fony.md).
 * Подключается после app.js и до palitra.js.
 */
(function () {
  "use strict";
  const root = document.documentElement;
  const active = () => typeof S!=="undefined" && !!S && !root.classList.contains("guest") && (thGet().v5 !== "pal" || !window.palOn);
  const kk = () => LANG === "kk";
  const canMove = () => dsMotion() && !RMQ.matches;
  const native = {meLine,dsHero,guestOn};
  const tokenSheet = document.createElement("style");
  tokenSheet.id = "b3tokens";
  document.head.appendChild(tokenSheet);
  let previous = "";
  /* цвета Bento берутся из выбранного фона: подложка, буквы, цветок, кнопка */
  function sync(){
    if (!active()) {
      if (previous) { delete root.dataset.fold3; delete root.dataset.view3; delete root.dataset.b3; tokenSheet.textContent=""; previous=""; }
      return;
    }
    const dark = root.dataset.t === "dark", c = fonGet(dark?"dark":"light").c;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta&&meta.content!==c[0])meta.content=c[0];
    const key=[dark,...c].join("-");
    if(previous===key)return;
    previous=key;
    root.dataset.b3="1";
    tokenSheet.textContent = `:root[data-b3][data-t]:not(.guest){
      --bg:${c[0]};--card:color-mix(in srgb,${c[0]} ${dark?"88%,#fff":"26%,#fff"});--c2:color-mix(in srgb,${c[0]} ${dark?"80%,#fff":"88%,"+c[1]});
      --ink:${dark?"color-mix(in srgb,"+c[1]+" 80%,#fff)":"color-mix(in srgb,"+c[1]+" 86%,#000)"};--ac:${dark?c[2]:c[4]};--on:${dark?"#14100f":"#fff"};
      --glass:color-mix(in srgb,var(--card) 93%,transparent);--tint:${c[2]};
    }`;
  }
  // dsHero runs both after applying preferences and after a role or account change.
  dsHero=function(){native.dsHero();sync()};
  guestOn=function(){native.guestOn();sync()};
  /* быстрый выбор фона: кнопка с палитрой у приветствия и у суммы дня */
  const quick=()=>`<button type="button" class="b3quick" aria-label="${say("Выбрать фон","Фонды таңдау")}" title="${say("Выбрать фон","Фонды таңдау")}">${glyph("palette")}</button>`;
  const panel=()=>'<div class="b3panel"><h1>'+say("Фон","Фон")+'</h1>'+fonPick()+'<p class="mut">'+say("Своё фото, яркость и тема: Настройки, Вид.","Өз фотоңыз, жарықтық және тақырып: Баптаулар, Көрініс.")+'</p></div>';
  meLine=function(bare){
    const h=native.meLine(bare);
    return active()?h.replace('<div class="megr">','<div class="megr">'+quick()):h;
  };
  document.addEventListener("click",event=>{
    if(active()&&event.target.closest(".b3quick"))modal(panel());
  });
  /* после выбора в окне отмечаем новый фон */
  window.bentoPanel=()=>{const p=document.querySelector("#m .b3panel");if(p){p.outerHTML=panel();document.querySelector('#m .b3panel .fonb.on')?.focus({preventScroll:true})}};
  // A separate owner workspace. Reads the location-scoped order list in draw().
  const say=(ru,kz)=>kk()?kz:ru;
  const shapes={
    next:'M9 5l7 7-7 7', arrow:'M6 18 18 6M7 6h11v11',
    orders:'M5 4h14v17l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h4',
    team:'M15 20v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M12.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4a3.5 3.5 0 0 1 0 6.5M17 13a5 5 0 0 1 4 5v2',
    paid:'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2l12-2v4M21 11h-5a2.5 2.5 0 0 0 0 5h5',
    cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 3v4m8-4v4M3 10h18M8 15h1m3 0h1',
    van:'M2 17V6h12v11H8m6-8h4l4 5v3h-2m-6 0h2M8 17a2 2 0 1 0-4 0 2 2 0 1 0 4 0Zm12 0a2 2 0 1 0-4 0 2 2 0 1 0 4 0Z',
    take:'M4 8h16l1 12H3L4 8ZM9 10V6a3 3 0 0 1 6 0v4',
    moon:'M20.8 14a9 9 0 0 1-11-11A9 9 0 1 0 20.8 14Z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    palette:'M15 21a9.3 9.3 0 1 1 6-9c0 3-2 4-4 4h-2a2 2 0 0 0-.5 4ZM7 11h.2m2.3-4h.2m4.4-.2h.2M17 10h.2',
    down:'M6 9l6 6 6-6'
  };
  const glyph=k=>'<svg class="i3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[k]+'"/></svg>';
  let stage=0, offset=0, expanded=false;
  const group=o=>oK(o)<2?1:oK(o)===2?2:3;
  function queueRow(o,i){
    const state=oK(o), via=o.dv?say("Доставка","Жеткізу"):say("Самовывоз","Өзі алып кету");
    const late=oLate(o);
    const title=esc(o.bn||say("Заказ","Тапсырыс")+" №"+oNo(o));
    const tag=[say("Новый","Жаңа"),say("В сборке","Жиналуда"),say("Готов","Дайын"),say("В пути","Жолда")][state];
    return `<button type="button" class="ticket3 s3-${state}" style="--delay:${Math.min(6,i)*33}ms" data-a="det" data-id="${esc(o.id)}">
      <span class="time3${late?" late3":""}">${esc(o.time||"—")}<small>№${esc(oNo(o))}</small></span>
      <span class="shot3">${state>=2&&o.rimg?th(o.rimg):oAv(o)}</span>
      <span class="title3"><strong>${title}</strong><small>${glyph(o.dv?"van":"take")}${via}</small></span>
      <span class="end3"><strong>${M((+o.p||0)+(+o.fee||0))}</strong><small>${tag}</small></span>
    </button>`;
  }
  // The day total stays with those who already saw it on the home screen: owner and administrators.
  const boss=()=>S.own===true||S.role==="admin";
  function workday(hot){
    const now=today(),date=offset?addD(now,1):now,format=new Date(date+"T12:00:00").toLocaleDateString(kk()?"kk-KZ":"ru-RU",{day:"numeric",month:"long"});
    // Match the calendar date used by the native Orders filters.
    const day=O.filter(o=>o.date===date&&oK(o)!==5);
    const issued=day.filter(o=>oK(o)===4).length;
    const due=day.filter(o=>oK(o)<4).sort((a,b)=>String(a.time||"99").localeCompare(String(b.time||"99")));
    const list=stage?due.filter(o=>group(o)===stage):due;
    const total=day.reduce((n,o)=>n+(+o.p||0)+(+o.fee||0),0), unpaid=oH().filter(o=>o.date===date&&+o.st>=2&&+o.st<5&&!o.paid).length;
    const empty=due.length?say("В этом статусе заказов нет","Бұл күйде тапсырыс жоқ"):
      issued?say("Все заказы на эту дату выданы","Осы күннің барлық тапсырысы берілді"):
      say("На эту дату нет заказов","Бұл күнге тапсырыс жоқ");
    const fd=offset?"n":"t";
    const shift=new Set(SLG.filter(x=>!x.end&&Date.now()-(+x.start||0)<72000000).map(x=>x.uid)).size;
    const metric=(pic,n,title,attr)=>`<button type="button" data-a="hgo" ${attr}>${glyph(pic)}<b>${n}</b><span>${title}</span></button>`;
    const dark=root.dataset.t==="dark";
    const sections=[say("Все","Барлығы"),say("Сборка","Жинау"),say("Готовы","Дайын"),say("В пути","Жолда")];
    return `<div class="work3"><section class="overview3">
      <div class="total3"><button type="button" data-a="hgo" data-t="orders" data-fd="${fd}"><span>${offset?say("Сумма заказов на завтра","Ертеңгі тапсырыстар сомасы"):say("Сумма заказов на сегодня","Бүгінгі тапсырыстар сомасы")} ${glyph("arrow")}</span><strong>${M(total)}</strong></button>
      <div class="modes3"><button type="button" data-mode3 aria-label="${say("Сменить тему","Тақырыпты өзгерту")}">${glyph(dark?"sun":"moon")}</button>${quick()}</div></div>
      <div class="metrics3">${metric("orders",day.length,say("Заказов","Тапсырыс"),'data-t="orders" data-fd="'+fd+'"')}${metric("paid",unpaid,say("Ждут оплату","Төлем күтеді"),'data-t="orders" data-fd="'+fd+'" data-fz="unpaid"')}${metric("team",shift,say("На смене","Ауысымда"),'data-t="ctrl"')}</div>
      ${day.length?`<div class="summary3"><span>${say("Выдано","Берілді")} <b>${issued} / ${day.length}</b></span><i><em style="width:${Math.round(issued/day.length*100)}%"></em></i></div>`:""}
      ${hot}
      <div class="desk3"><button type="button" data-a="new">＋ ${say("Новый заказ","Жаңа тапсырыс")}</button></div>
    </section>
    <section class="queue3"><div class="qhead3"><div><h1>${say("В работе","Орындалуда")} <sup>${due.length}</sup></h1></div>
    <button type="button" data-date3 aria-label="${say("Сменить день","Күнді ауыстыру")}">${glyph("cal")}${offset?say("Завтра","Ертең"):format}${glyph("down")}</button></div>
    <div class="tabs3">${sections.map((s,n)=>`<button type="button" data-stage3="${n}" aria-pressed="${stage===n}">${s}${n?'<b>'+due.filter(o=>group(o)===n).length+'</b>':""}</button>`).join("")}</div>
    <div class="rail3" data-stage="${stage}-${offset}">${list.length?list.slice(0,expanded?list.length:6).map(queueRow).join(""):'<p class="empty3">'+empty+'</p>'}</div>
    ${list.length>6?`<button type="button" class="all3" data-expand3>${expanded?say("Свернуть","Жию"):say("Показать ещё","Тағы көрсету")+" · "+(list.length-6)}</button>`:""}
    <button type="button" data-a="hgo" data-t="orders" data-fd="${offset?"n":"t"}" class="all3">${say("Все заказы","Барлық тапсырыс")} ${glyph("next")}</button>
    </section></div>`;
  }
  if(typeof shl==="function" && typeof BentoShell!=="undefined"){
    const orig=shl, top=tbDraw;
    const shell={...BentoShell,id:"bento3",
      home(){
        if(LAYEDIT||RV.v||scrCfg("home")||!boss()||soloOn())return BentoShell.home();
        const items=layGet();
        let hot="";
        const widgets=items.filter(w=>w.id!=="me").map(w=>{
          let html=wgHtml(w);
          // What is late goes above the queue. The counters of this block are already in the queue tabs.
          if(w.id==="day"&&html.includes("dn-hot")){hot=html.slice(html.indexOf('<div class="card dn-hot">')).replace(/<\/div><\/div>$/,"");return ""}
          if(w.id==="day"&&html.includes("dn-tiles")&&!html.includes("dn-hero"))return "";
          // The shift may cross midnight. Keep its opening time and staff roster.
          if(w.id!=="day"||!html.includes("dn-hero"))return html;
          const count=O.filter(o=>wdOf(o)===wDay()&&oK(o)<4).length;
          const title=count?say("В работе на эту смену","Осы ауысымда орындалуда")+" · "+count:
            say("На эту смену нет активных заказов","Осы ауысымда белсенді тапсырыс жоқ");
          return html.replace(/(class="card dn-hero"><span[^>]*>[^<]*<\/span><b>)[^<]*/,(_,prefix)=>prefix+title);
        }).join("");
        return (items.some(w=>w.id==="me")?meLine(1):"")+workday(hot)+'<div class="wgrid rest3">'+widgets+'</div>';
      }
    };
    shl=function(){
      if(!active())return orig();
      if(shl.c&&shl.c!==shell)shl.c.destroy?.();
      shl.c=shell;
      return shell;
    };
    tbDraw=function(...args){
      top(...args);
      if(!active()){delete root.dataset.view3;return}
      root.dataset.view3=tab;
      if(STO.get("fold3")==="1")root.dataset.fold3="";
      const header=document.getElementById("tb");
      const label=say("Боковое меню","Бүйірлік мәзір");
      header.insertAdjacentHTML("afterbegin",`<button type="button" class="tbb fold3" aria-controls="nav" aria-label="${label}" aria-expanded="${!root.hasAttribute('data-fold3')}" title="${label}"><svg class="i3" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M9 4v16m8-11-3 3 3 3"/></svg></button>`);
      document.querySelectorAll("#nav button[data-t]").forEach(b=>{
        const text=Array.from(b.childNodes).find(n=>n.nodeType===3);
        if(text)b.title=text.textContent.trim();
      });
    };
    document.addEventListener("click",e=>{
      if(e.target.closest('.work3 [data-a="hgo"][data-t="orders"]')&&active()&&typeof fq==="string")fq="";
    },true);
    document.addEventListener("click",e=>{
      const target=e.target.closest(".fold3,[data-mode3],[data-date3],[data-stage3],[data-expand3],[data-day3]");
      if(!target||!active())return;
      const d=target.dataset;
      if(target.classList.contains("fold3")){
        const folded=root.toggleAttribute("data-fold3");
        STO.set("fold3",folded?"1":"");
        target.setAttribute("aria-expanded",String(!folded));
        return;
      }
      if("mode3" in d){setTh(root.dataset.t==="dark"?"light":"dark");return}
      if("date3" in d){
        modal('<div class="days3"><h1>'+say("День выдачи","Беру күні")+'</h1>'+[say("Сегодня","Бүгін"),say("Завтра","Ертең")].map((name,i)=>'<button type="button" data-day3="'+i+'">'+glyph("cal")+name+' · '+new Date(addD(today(),i)+"T12:00:00").toLocaleDateString(kk()?"kk-KZ":"ru-RU",{day:"numeric",month:"long"})+(offset===i?" ✓":"")+'</button>').join("")+'</div>');
        return;
      }
      if("day3" in d){offset=+d.day3;stage=0;modal("")}
      const prior="stage3" in d&&document.querySelector(".tabs3 [aria-pressed=true]");
      const from=prior&&prior.getBoundingClientRect();
      if("stage3" in d)stage=+d.stage3;
      expanded="expand3" in d?!expanded:false;
      keepY(()=>draw());
      if(from&&canMove()){
        const current=document.querySelector(".tabs3 [aria-pressed=true]");
        if(current){
          const dx=from.left-current.getBoundingClientRect().left;
          current.animate?.([{transform:"translateX("+dx+"px)",opacity:.55},{transform:"none",opacity:1}],{duration:235,easing:"cubic-bezier(.2,.8,.24,1)"});
        }
      }
      const rows=document.querySelectorAll(".rail3 .ticket3");
      if(canMove())Array.from(rows).slice(0,6).forEach((row,i)=>row.animate?.([{opacity:.08,transform:"translateY(10px)"},{opacity:1,transform:"none"}],{duration:275,delay:32*i,fill:"backwards"}));
    });
  }
  sync();
})();
