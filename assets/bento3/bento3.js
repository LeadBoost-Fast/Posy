/* Bento — look and home for every role (Bento and Bento 3.0 are one design since 23.12.2026).
 * No data listeners or order writes. Registered after app.js, before palitra.js.
 * The initial theme pass can precede Firebase restore. The colour itself is th.p (setPal);
 * wallpaper, emblem and glass are kept here per account and per colour.
 * "Палитра" is the default for everyone: this layer is on only after the person picks Bento (th.v5="b2")
 * or when palitra.js did not load (no window.palOn).
 */
(function () {
  "use strict";
  const root = document.documentElement;
  const colors = [
    ["#191a20","#f5f5f7"], ["#85523d","#f2c79b"], ["#be255b","#ff95bb"], ["#b34012","#ffad7a"],
    ["#6040c6","#bda4ff"], ["#007357","#62e0b1"], ["#344bc0","#91aaff"], ["#415d77","#acd1ef"]
  ];
  const kkNames = ["Ақ-қара","Інжу","Нәзік раушан","Шабдалы","Лаванда","Жалбыз","Ымырт","Тұман"];
  const active = t => typeof S!=="undefined" && !!S && !root.classList.contains("guest") && (t.v5 === "b2" || !window.palOn);
  const index = t => Math.max(0, PZN.indexOf(t.p));
const motifs=[['Хром','Хром'],['Жемчужная ветвь','Інжулі бұтақ'],['Роза','Раушан'],['Цветок персика','Шабдалы гүлі'],['Лаванда','Лаванда'],['Мята','Жалбыз'],['Колокольчики','Қоңыраугүлдер'],['Одуванчик','Бақбақ']];
const repeatPetals=(n,path)=>Array.from({length:n},(_,j)=>'<path transform="rotate('+j*360/n+' 32 32)" d="'+path+'"/>').join('');
const signs=[
repeatPetals(6,'M32 28C11 3 53 3 32 28Z'),
'<path d="M22 56Q37 37 32 17M29 43Q27 34 15 30M32 34Q42 31 47 23"/><circle cx="31" cy="12" r="5"/><circle cx="13" cy="25" r="5"/><circle cx="49" cy="18" r="5"/><circle cx="43" cy="41" r="5"/>',
'<path d="M32 53C11 49 8 34 9 20Q34 23 39 43M32 53Q58 47 55 20Q41 22 32 32M14 21C16 8 35 6 43 23M30 12Q46 6 51 21M23 23Q28 14 35 22L29 27M18 36Q28 37 35 49"/>',
repeatPetals(5,'M22.01 18.25C16 1 48 1 41.99 18.25')+'<circle cx="32" cy="32" r="6"/>',
'<path d="M32 56V20M32 20Q23 12 32 5Q41 12 32 20Z M32 29Q19 28 19 16Q31 17 32 29Q45 28 45 16Q33 17 32 29M32 43Q17 41 17 30Q31 31 32 43Q47 41 47 30Q33 31 32 43"/>',
'<path d="M21 55Q27 36 46 19M28 42Q18 12 54 8Q56 44 28 42ZM26 46Q5 45 7 25Q19 25 23 33M26 46Q40 35 54 48Q41 61 26 46Z"/>',
'<path d="M55 53Q48 4 28 10Q19 12 17 21M49 26Q38 16 34 32M6 37Q11 34 10 28C9 17 24 17 24 28Q23 34 28 37Q17 44 6 37ZM17 41V44M24 49Q28 47 28 40C28 30 41 30 41 40Q41 46 46 49Q35 56 24 49ZM35 53V56"/>',
'<path d="M21 58Q31 49 32 26"/>'+Array.from({length:10},(_,i)=>'<path transform="rotate('+i*36+' 32 26)" d="M32 26V9M28 7L32 10L36 7"/>').join('')+'<circle cx="32" cy="26" r="3" fill="currentColor"/>'
];
function icon(i){return '<i class="b3gem" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">'+signs[i]+'</svg></i>'}
  // Store only appearance preferences locally, scoped to the signed-in account.
  const profileKey=()=> "posy.b3."+(typeof U!=="undefined"&&U?U.uid:"local");
  let account="",prefs={},photo="",photoAt="",loading=0;
  function readLook(){
    const key=profileKey();
    const changed=account!==key;
    if(changed){
      account=key;loading++;
      try {prefs=JSON.parse(STO.get(key)||"{}")||{};photo=STO.get(key+".photo")||""}
      catch {prefs={};photo=""}
      if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo))photo="";
    }
    if(changed){
      const before=STO.get(key)&&JSON.stringify(prefs);
      adopt();
      if(!prefs.finishes)migrate();
      if(before&&before!==JSON.stringify(prefs))STO.set(account,JSON.stringify(prefs));
    }
    // The colour can change outside this file (setPal, reset), so follow it.
    if(photoAt!==photoKey()){loading++;loadPhoto()}
    return prefs;
  }
  // Bento 3.0 kept its own colour. Move it to the common setting once.
  function adopt(){
    const t=thGet(),old=prefs.palette;
    if(t.v5==="b3"){
      delete t.v5;
      if(PZN.includes(old)){t.p=t.pb=old;for(const k of ["acl","acd"])delete t[k]}
      STO.set("th",JSON.stringify(t));
      setTimeout(()=>{applyTheme();if(S)draw()});
    }
    delete prefs.palette;
  }
  // A palette owns its wallpaper, emblem and glass. Keep one uploaded photo per account.
  const photoKey=()=>account+".photo."+index(thGet());
  function loadPhoto(){
    photoAt=photoKey();
    const legacy=prefs.finishes?.[index(thGet())]?.legacy;
    photo=STO.get(photoKey())||(legacy?STO.get(account+".photo"):"")||"";
    if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo))photo="";
  }
  const finish=()=>readLook().finishes?.[index(thGet())]||{};
  function saveLook(patch){
    readLook();
    if(!prefs.finishes)migrate();
    Object.assign(prefs.finishes[index(thGet())]??={},patch);
    STO.set(account,JSON.stringify(prefs));
  }
  function migrate(){
    const {wall,glass,strength,mark}=prefs;
    prefs.finishes={};
    const i=index(thGet());
    if(wall!==8||i===4)prefs.finishes[i]={wall,glass,strength,mark,legacy:!!photo};
    else prefs.finishes[i]={mark};
    for(const k of ["wall","glass","strength","mark"])delete prefs[k];
  }
  const bound=(x,min,max,fallback)=>Number.isFinite(x)?Math.min(max,Math.max(min,x)):fallback;
  const marked=t=>Number.isInteger(finish().mark)&&finish().mark>=0&&finish().mark<8?finish().mark:index(t);
  const wallNames=[["По палитре","Палитраға сай"],["Без обоев","Тұсқағазсыз"],["Орбиты","Орбиталар"],["Шёлк","Жібек"],["Каллы","Калла"],["Пионы","Пиондар"],["Тюльпаны","Қызғалдақтар"],["Гортензии","Гортензиялар"],["Ирис","Ирис"],["Моё фото","Менің фотом"]];
  const wall=()=>{const n=finish().wall;return n===8||Number.isInteger(n)&&n>=0&&n<=(photo?7:6)?n:9};
  function controls(t){
    const tr=pair=>pair[kk()?1:0],selected=finish().mark??-1;
    const choices=(key,items,current)=>'<div class="options3">'+items.map((item,i)=>'<button type="button" data-look3="'+key+'" data-choice="'+i+'" aria-pressed="'+(current===i)+'">'+item+'</button>').join("")+'</div>';
    const range=(key,label,min,max,initial)=>'<label class="range3">'+label+' <output>'+bound(finish()[key],min,max,initial)+'%</output><input type="range" data-range3="'+key+'" min="'+min+'" max="'+max+'" value="'+bound(finish()[key],min,max,initial)+'"></label>';
    return '<div class="custom3"><details><summary>'+tr(["Эмблема","Таңба"])+'</summary>'+choices("mark",motifs.map((pair,i)=>icon(i)+tr(pair)).concat(tr(["По палитре","Палитраға сай"])),selected<0?8:selected)+'</details><details><summary>'+tr(["Обои и стекло","Тұсқағаз және шыны"])+'</summary>'+choices("wall",wallNames.slice(0,photo?10:9).map((pair,i)=>'<i class="wall3 w3-'+[9,0,1,2,3,4,5,6,8,7][i]+'"></i>'+tr(pair)),[9,0,1,2,3,4,5,6,8,7].indexOf(wall()))+'<label class="upload3">'+tr(["Загрузить фото","Фото жүктеу"])+'<input type="file" accept="image/*" data-photo3></label>'+(photo?'<button type="button" data-look3="remove">'+tr(["Удалить фото","Фотоны жою"])+'</button>':'')+range("strength",tr(["Яркость обоев","Тұсқағаз айқындығы"]),0,85,64)+range("glass",tr(["Плотность стекла","Шыны тығыздығы"]),28,100,44)+'</details><small>'+tr(["Обои, стекло и эмблема сохраняются отдельно для каждого цвета на этом устройстве","Тұсқағаз, шыны және таңба осы құрылғыда әр түс үшін бөлек сақталады"])+'</small></div>'
  }
  function refresh(panel,open){
    keepY(()=>{sync();draw()});
    const host=panel||document.querySelector(".b3pick");
    if(panel)panel.innerHTML='<h1>'+look()+'</h1>'+grid(thGet())+controls(thGet());
    const section=host?.querySelectorAll("details")[open];
    if(section)section.open=true;
  }
  document.addEventListener("input",e=>{
    const el=e.target,key=el.dataset?.range3;
    if(!["strength","glass"].includes(key)||!active(thGet()))return;
    saveLook({[key]:+el.value});el.previousElementSibling.value=el.value+"%";sync();
  });
  document.addEventListener("change",async e=>{
    const el=e.target;
    if(!el.matches?.("[data-photo3]")||!active(thGet())||!el.files[0])return;
    const url=URL.createObjectURL(el.files[0]),key=profileKey(),request=++loading;
    try{
      const img=new Image();img.src=url;await img.decode();
      if(key!==profileKey()||request!==loading||!active(thGet()))return;
      const canvas=document.createElement("canvas"),k=Math.min(1,1440/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*k));canvas.height=Math.max(1,Math.round(img.height*k));
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      const jpg=canvas.toDataURL("image/jpeg",.8);
      localStorage.setItem(photoKey(),jpg);if(finish().legacy)localStorage.removeItem(key+".photo");photo=jpg;saveLook({wall:7,legacy:false});previous="";refresh(el.closest(".b3panel"),1);
    }catch{toast(kk()?"Фото сақталмады. Басқа фото таңдаңыз.":"Фото не сохранено. Выберите другое изображение.")}
    finally{URL.revokeObjectURL(url);el.value=""}
  });
  const kk = () => LANG === "kk";
  const look = () => kk()?"Безендіру":"Оформление";
  const canMove = () => dsMotion() && !RMQ.matches;
  const native = {meLine,dsHero,guestOn};
  const tokenSheet = document.createElement("style");
  tokenSheet.id = "b3tokens";
  document.head.appendChild(tokenSheet);
  let previous = "";
  function sync(){
    if(active(thGet()))readLook(); // may move the old Bento 3.0 colour into th
    const t = thGet();
    if (!active(t)) {
      if (previous) { loading++;delete root.dataset.fold3; delete root.dataset.view3; delete root.dataset.b3;delete root.dataset.wall3; tokenSheet.textContent=""; previous=""; }
      return;
    }
    const i = index(t), dark = root.dataset.t === "dark", mode = dark?"d":"l";
    const p = PALS[PZN[i]][mode], own=t["ac"+mode], accent=/^#[a-f0-9]{6}$/i.test(own||"")?own:colors[i][+dark];
    const custom=t["ink"+mode], ink = /^#[a-f0-9]{6}$/i.test(custom||"") && Math.abs(lum(custom)-lum(p[0]))>.25 ? custom : p[3];
    const contrast=Math.min(100,Math.max(0,t.ct==null?50:+t.ct||0));
    const key=[account,i,mode,ink,accent,contrast,wall(),finish().strength,finish().glass,t.rd,finish().mark].join("-");
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta&&meta.content!==p[0])meta.content=p[0];
    if(previous===key)return;
    previous=key;
    root.dataset.b3=String(i);root.dataset.wall3=String(wall());
    tokenSheet.textContent = `:root[data-b3][data-t]:not(.guest){
      --bg:${p[0]};--card:${p[1]};--c2:${p[2]};--ac:${accent};--on:${accent===own?(lum(own)>.45?"#1a140e":"#ffffff"):dark?"#101019":"#ffffff"};
      --ink:color-mix(in srgb,${ink} ${100-Math.max(0,contrast-50)*1.6}%,${dark?"white":"black"});
      --mut:color-mix(in srgb,var(--ink) ${Math.max(76,54+contrast*.5)}%,var(--bg));
      --line:color-mix(in srgb,var(--ink) ${9+contrast*.16}%,var(--bg));
      --glass:color-mix(in srgb,var(--card) 93%,transparent);
      --density3:${bound(finish().glass,28,100,44)}%;--intensity3:${bound(finish().strength,0,85,64)/100};
      --round3:${bound(t.rd,6,30,20)}px;--picture3:${photo?'url("'+photo+'")':'none'};
    }`;

  }
  // A tile shows what the page will really look like: the wallpaper saved for that colour, or none.
  function sceneOf(i,cur){
    const saved=prefs.finishes?.[i]||{},n=i===cur?wall():saved.wall;
    if(n===0||(i===cur?finish():saved).strength===0)return ["","--scene:none;"];
    if(n===7){
      const own=i===cur?photo:STO.get(account+".photo."+i)||(saved.legacy?STO.get(account+".photo"):"")||"";
      return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(own)?["",`--scene:url(${own});`]:["",""];
    }
    return Number.isInteger(n)&&n>0&&n<9?[" w3-"+n,"--scene:var(--art3,none);"]:["",""];
  }
  function grid(t) {
    readLook();
    const dark = root.dataset.t==="dark", cur=index(t);
    return '<div class="b3grid">'+PZN.map((n,i)=>{
      const p=PALS[n][dark?"d":"l"],[art,scene]=sceneOf(i,cur);
      return `<button type="button" class="b3swatch${art}" aria-pressed="${i===cur}" data-b3-pick="${i}" style="${scene}--tone:${colors[i][+dark]};--base:${p[0]};--fg:${p[3]}">${icon(i)}<span>${kk()?kkNames[i]:i?n:"Чёрно-белое"}</span><i aria-hidden="true" class="b3tick">✓</i></button>`;
    }).join("")+'</div>';
  }
  // Settings: colours, emblem and wallpaper inside the common "Оформление" card (themeCard in app.js).
  window.bentoLook=()=>{const t=thGet();return active(t)?'<div class="b3pick">'+grid(t)+controls(t)+'</div>':""};
  window.bentoReset=()=>{
    const old=readLook();
    for(let i=0;i<PZN.length;i++)localStorage.removeItem(account+".photo."+i);
    localStorage.removeItem(account+".photo");
    for(const k of Object.keys(old))delete old[k];
    old.finishes={};photo="";photoAt="";previous="";loading++;STO.set(account,JSON.stringify(old));
  };
  // dsHero runs both after applying preferences and after a role or account change.
  dsHero=function(){native.dsHero();sync()};
  guestOn=function(){native.guestOn();sync()};
  meLine=function(bare){
    const h=native.meLine(bare), t=thGet();
    if(!active(t))return h;
    const label=look();
    return h.replace('<div class="megr">',`<div class="megr"><button type="button" class="b3quick" aria-label="${label}" title="${label}">${icon(marked(t))}</button>`);
  };
  document.addEventListener("click",event=>{
    const button=event.target.closest(".b3quick,[data-b3-pick],[data-look3]");
    if(!button)return;
    const t=thGet();
    if(!active(t))return;
    if(button.classList.contains("b3quick")){
      modal('<div class="b3panel"><h1>'+look()+'</h1>'+grid(t)+controls(t)+'</div>');
      return;
    }
    const option=button.dataset.look3;
    if(option){
      const choice=Number(button.dataset.choice);
      if(option==="remove"){loading++;localStorage.removeItem(photoKey());if(finish().legacy)localStorage.removeItem(account+".photo");photo="";previous="";saveLook({wall:9,legacy:false})}
      else if(option==="mark"&&Number.isInteger(choice)&&choice>=0&&choice<=8)saveLook({mark:choice===8?-1:choice});
      else if(option==="wall"&&Number.isInteger(choice)&&choice>=0&&choice<=9){loading++;saveLook({wall:[9,0,1,2,3,4,5,6,8,7][choice]})}
      else return;
      refresh(button.closest(".b3panel"),option==="mark"?0:1);return;
    }
    const i=Number(button.dataset.b3Pick);
    if(!Number.isInteger(i)||!PZN[i])return;
    const inPanel=button.closest(".b3panel");
    setPal(PZN[i]);
    if(inPanel)inPanel.innerHTML='<h1>'+look()+'</h1>'+grid(thGet())+controls(thGet());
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
      <div class="modes3"><button type="button" data-mode3 aria-label="${say("Сменить тему","Тақырыпты өзгерту")}">${glyph(dark?"sun":"moon")}</button><button type="button" class="b3quick" aria-label="${say("Палитры","Түстер")}">${icon(marked(thGet()))}</button></div></div>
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
      if(!active(thGet()))return orig();
      if(shl.c&&shl.c!==shell)shl.c.destroy?.();
      shl.c=shell;
      return shell;
    };
    tbDraw=function(...args){
      top(...args);
      if(!active(thGet())){delete root.dataset.view3;return}
      root.dataset.view3=tab;
      if(STO.get("fold3")==="1")root.dataset.fold3="";
      const brand=document.querySelector("#tb .tbl");
      if(brand&&!brand.querySelector(".b3gem"))brand.insertAdjacentHTML("afterbegin",icon(marked(thGet())));
      const header=document.getElementById("tb");
      const label=say("Боковое меню","Бүйірлік мәзір");
      header.insertAdjacentHTML("afterbegin",`<button type="button" class="tbb fold3" aria-controls="nav" aria-label="${label}" aria-expanded="${!root.hasAttribute('data-fold3')}" title="${label}"><svg class="i3" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M9 4v16m8-11-3 3 3 3"/></svg></button>`);
      document.querySelectorAll("#nav button[data-t]").forEach(b=>{
        const text=Array.from(b.childNodes).find(n=>n.nodeType===3);
        if(text)b.title=text.textContent.trim();
      });
    };
    document.addEventListener("click",e=>{
      if(e.target.closest('.work3 [data-a="hgo"][data-t="orders"]')&&active(thGet())&&typeof fq==="string")fq="";
    },true);
    document.addEventListener("click",e=>{
      const target=e.target.closest(".fold3,[data-mode3],[data-date3],[data-stage3],[data-expand3],[data-day3]");
      if(!target||!active(thGet()))return;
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
  // Shared pointer light. Keep it outside CRM nodes so redraws never affect input.
  if(typeof matchMedia==="function" && typeof requestAnimationFrame==="function"){
    const fine=matchMedia("(any-hover:hover) and (any-pointer:fine) and (prefers-reduced-motion:no-preference)");
    let light,frame=0,target,x,y;
    function clear(){
      target=null;
      if(light)light.hidden=true;
    }
    function paint(){
      frame=0;
      if(!target?.isConnected)return clear();
      const r=target.getBoundingClientRect();
      if(!light){
        light=document.createElement("div");
        light.className="posyLight";
        light.setAttribute("aria-hidden","true");
        document.body.appendChild(light);
      }
      light.hidden=false;
      Object.assign(light.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",
        borderRadius:getComputedStyle(target).borderRadius,background:"radial-gradient(125px circle at "+(x-r.left)+"px "+(y-r.top)+"px,rgba(255,255,255,.16),transparent)"});
    }
    document.addEventListener("pointermove",e=>{
      if(!fine.matches||e.pointerType==="touch"||!root.matches('[data-ds=b2]:not([data-v5],.guest,.lite,.noanim)')||!canMove())return clear();
      target=e.target.closest(":is(#nav,#tb,#v) :is(button:not(:disabled),.tile,.oc,.b2t,.kpi,.ticket3)");
      if(!target)return clear();
      x=e.clientX;y=e.clientY;
      if(!frame)frame=requestAnimationFrame(paint);
    },{passive:true});
    document.addEventListener("pointerout",e=>{if(!e.relatedTarget||!target?.contains(e.relatedTarget))clear()});
    document.addEventListener("scroll",clear,true);
    document.addEventListener("pointerdown",clear,true);
    window.addEventListener("blur",clear);
  }
  sync();
})();
