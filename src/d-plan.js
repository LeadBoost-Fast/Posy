/* Тарифы Posy: регистрация своего магазина, «Настройки → Тариф», оплата через Kaspi, окно «Доступно на тарифе…»,
   оплаты у создателя. Грузится по требованию (plLoad в app.js), в первую загрузку сайта не входит.
   Правила базы: firestore.rules — selfShop (новый магазин), payReqs (оплаты). Тариф включает только создатель. */
(function(){
"use strict";
const W=window,D=document;
const PL=[["start","Старт",14900,"Один магазин и команда до 6 человек",["Без лимита заказов","Смены, график, отчёты смены","Зарплаты и премии","Вся аналитика"]],
 ["biz","Бизнес",24900,"До 3 точек и 20 человек, воронки продаж",["3 точки, 20 сотрудников","Сравнение точек","Воронки продаж, в том числе для компаний","Чаты WhatsApp и Instagram (скоро)"]],
 ["net","Сеть",49900,"Сеть от 4 точек",["Точки без ограничений","Сотрудники без ограничений","Всё из «Бизнеса»","Срочная помощь"]]];
const PN={free:"Бесплатный",start:"Старт",biz:"Бизнес",net:"Сеть",trial:"Пробный месяц",full:"Все возможности"};
const DAY=864e5,fmt=n=>Math.round(+n||0).toLocaleString("ru-RU").replace(/ /g," ")+" ₸",
 dt=ms=>new Date(+ms).toLocaleDateString("ru-RU",{day:"numeric",month:"long"}),
 mo=()=>{try{return typeof dsMotion==="function"?dsMotion():!matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}},
 sum=(p,y)=>{const x=PL.find(q=>q[0]===p);return x?(y?x[2]*10:x[2]):0},
 kph=s=>{let d=String(s||"").replace(/\D/g,"");if(d.length===10)d="7"+d;if(d.length===11&&d[0]==="8")d="7"+d.slice(1);return/^7\d{10}$/.test(d)?"+"+d:""};

/* ---------- стили: цвета берутся из оформления магазина (--ac, --card…), экран регистрации — в цветах Posy, как вход ---------- */
const css=`
.pl-now{position:relative;overflow:hidden;padding:18px;border-radius:20px;background:var(--ink);color:var(--bg);margin:6px 0 12px}
.pl-now small{display:block;font-size:13px;opacity:.75}.pl-now b{display:block;font-size:24px;font-weight:300;letter-spacing:.01em;margin-top:2px}
.pl-now p{margin:4px 0 0;font-size:14px;opacity:.88}
.pl-tr{margin-top:12px;height:6px;border-radius:6px;background:color-mix(in srgb,var(--bg) 22%,transparent);overflow:hidden}
.pl-tr i{display:block;height:100%;border-radius:6px;background:var(--ac);transform-origin:left;animation:plGrow .9s cubic-bezier(.2,.8,.2,1) both}
.pl-use{display:flex;flex-direction:column;gap:12px}
.pl-use .r{display:flex;justify-content:space-between;gap:8px;font-size:14px}.pl-use b{font-variant-numeric:tabular-nums}
.pl-bar{margin-top:6px;height:6px;border-radius:6px;background:color-mix(in srgb,var(--ink) 8%,transparent);overflow:hidden}
.pl-bar i{display:block;height:100%;border-radius:6px;background:var(--ac);transform-origin:left;animation:plGrow .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0)*70ms)}
.pl-bar i.full{background:var(--warn)}
.pl-per{display:flex;padding:4px;border-radius:14px;background:var(--card);border:1px solid var(--line);margin:14px 0 10px}
.pl-per button{flex:1;min-height:44px;border:0;border-radius:10px;background:transparent;color:var(--ink);font:inherit;font-weight:600;font-size:14px;cursor:pointer;transition:background-color .2s,color .2s}
.pl-per button[aria-pressed="true"]{background:var(--ink);color:var(--bg)}
.pl-opts{display:flex;flex-direction:column;gap:8px}
.pl-o{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;text-align:left;cursor:pointer;transition:border-color .2s,background-color .2s,transform .2s cubic-bezier(.2,.8,.2,1)}
.pl-o:active{transform:scale(.99)}
.pl-o .dot{position:relative;width:20px;height:20px;flex:none;border-radius:50%;border:2px solid color-mix(in srgb,var(--ink) 30%,transparent);box-sizing:border-box;transition:border-color .2s}
.pl-o .dot::after{content:"";position:absolute;inset:3px;border-radius:50%;background:var(--ac);transform:scale(0);transition:transform .26s cubic-bezier(.34,1.56,.64,1)}
.pl-o[aria-checked="true"]{border:2px solid var(--ac);background:color-mix(in srgb,var(--ac) 7%,var(--card));padding:11px 13px}
.pl-o[aria-checked="true"] .dot{border-color:var(--ac)}.pl-o[aria-checked="true"] .dot::after{transform:scale(1)}
.pl-o .tx{flex:1;min-width:0;display:flex;flex-direction:column}.pl-o .tx b{font-size:16px}.pl-o .tx span{font-size:12px;color:var(--mut)}
.pl-o .pr{text-align:right;white-space:nowrap}.pl-o .pr b{font-size:15px;font-variant-numeric:tabular-nums}.pl-o .pr span{display:block;font-size:11px;color:var(--mut)}
.pl-o .cur{font-size:11px;font-weight:700;color:var(--ac)}
.pl-cta{margin-top:14px}.pl-cta .btn{width:100%;min-height:52px}
.pl-hint{font-size:13px;color:var(--mut);text-align:center;margin:8px 0 0}
.pl-steps{list-style:none;margin:14px 0 4px;padding:0}
.pl-steps li{display:flex;gap:12px;min-height:58px}
.pl-steps .mk{display:flex;flex-direction:column;align-items:center}
.pl-steps .mk span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;background:color-mix(in srgb,var(--ink) 8%,transparent);color:var(--mut)}
.pl-steps .mk i{flex:1;width:2px;margin:4px 0;background:var(--line)}.pl-steps li:last-child .mk i{display:none}
.pl-steps li.ok .mk span{background:var(--ac);color:var(--on);animation:plPop .32s cubic-bezier(.34,1.56,.64,1) both}
.pl-steps li.ok .mk i{background:var(--ac)}
.pl-steps li.now .mk span{background:var(--card);color:var(--ac);box-shadow:inset 0 0 0 2px var(--ac)}
.pl-steps li.now.wt .mk span{animation:plPulse 1.6s ease-in-out infinite}
.pl-steps .t{padding:3px 0 12px}.pl-steps .t b{font-size:15px}.pl-steps .t p{margin:2px 0 0;font-size:13px;color:var(--mut);line-height:1.45}
.pl-steps li:not(.ok):not(.now) .t b{color:var(--mut)}
.pl-sum{padding:16px;border-radius:18px;background:var(--card);border:1px solid var(--line)}
.pl-sum .big{font-size:34px;font-weight:300;font-variant-numeric:tabular-nums;margin:4px 0 0}
.pl-li{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:9px}
.pl-li li{display:flex;gap:10px;align-items:flex-start;font-size:15px;animation:plRise .4s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(120ms + var(--i,0)*50ms)}
.pl-li svg{width:20px;height:20px;flex:none;fill:none;stroke:var(--ac);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pl-tag{display:inline-block;font-size:12px;font-weight:700;color:var(--ac);background:color-mix(in srgb,var(--ac) 12%,transparent);border-radius:99px;padding:5px 10px}
.pl-cr{border:1.5px dashed var(--line);border-radius:16px;padding:12px 14px;margin-top:16px}
.pl-pay{display:flex;flex-direction:column;gap:8px;margin:4px 0 14px}
.pl-pay h2{font-size:15px;margin:6px 2px 0}
.pl-pay article{padding:14px;border-radius:18px;background:var(--card);border:1px solid var(--line);transition:opacity .2s,transform .2s cubic-bezier(.2,.8,.2,1)}
.pl-pay article.go{opacity:0;transform:scale(.97)}
.pl-pay .hd{display:flex;justify-content:space-between;gap:8px}.pl-pay .hd b{font-size:16px}
.pl-pay .sb{margin:3px 0 0;font-size:13px;color:var(--mut)}
.pl-pay .ac{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.pl-pay .ac .btn{flex:1 1 auto;min-height:44px}
@keyframes plGrow{from{transform:scaleX(0)}to{transform:none}}
@keyframes plPop{from{transform:scale(.5)}to{transform:none}}
@keyframes plPulse{50%{opacity:.4}}
@keyframes plRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
/* регистрация: цвета Posy (как экран входа) */
.sgw{position:fixed;inset:0;z-index:60;overflow:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;align-items:center;padding:max(18px,env(safe-area-inset-top)) 22px max(24px,env(safe-area-inset-bottom));box-sizing:border-box;color:#2B2326}
.sgin{position:relative;width:100%;max-width:420px;display:flex;flex-direction:column;flex:1}
.sgtop{display:flex;align-items:center;justify-content:space-between}
.sgbk{width:44px;height:44px;border-radius:14px;border:1px solid #EDE2E4;background:rgba(255,255,255,.8);color:#2B2326;font-size:22px;line-height:1;cursor:pointer}
.sgst{font-size:13px;font-weight:600;color:#8A3F5C}
.sgpr{display:flex;gap:6px;margin-top:14px}.sgpr i{flex:1;height:4px;border-radius:4px;background:#EADDE1;overflow:hidden}
.sgpr i b{display:block;height:100%;background:#A24E6E;transform-origin:left;transform:scaleX(0);transition:transform .45s cubic-bezier(.2,.8,.2,1)}
.sgpr i.on b{transform:none}
.sgpn{display:flex;flex-direction:column;flex:1;animation:sgIn .42s cubic-bezier(.2,.8,.2,1) both}
.sgpn.bk{animation-name:sgBack}
:root:root #v .sgw h1,.sgw h1{margin:26px 0 0;text-transform:none!important;letter-spacing:0!important;font-family:-apple-system,"SF Pro Display","Segoe UI",system-ui,Roboto,sans-serif!important;font-weight:300!important;font-size:32px;line-height:1.12;color:#2B2326}
:root:root #v .sgw h1::before,:root:root #v .sgw h1::after,.sgw h1::before,.sgw h1::after{display:none!important}
.sglead{margin:10px 0 0;font-size:15px;line-height:1.5;color:#5E5155}
.sgf{display:flex;flex-direction:column;gap:14px;margin-top:22px}
.sgf label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;color:#4A3E42;margin:0}
.sgf input{height:52px;box-sizing:border-box;padding:0 16px;border-radius:14px!important;border:1px solid #E3D6D9!important;background:#fff!important;font-size:16px;color:#2B2326!important;width:100%;box-shadow:none!important;transition:border-color .15s}
.sgf input:focus{outline:2px solid #A24E6E;outline-offset:1px;border-color:#A24E6E!important}
.sgpw{position:relative;display:block}.sgpw input{padding-right:96px}
.sgpw button{position:absolute;right:4px;top:4px;height:44px;padding:0 12px;border:0;background:none;color:#6B5E62;font:inherit;font-weight:600;font-size:13px;cursor:pointer}
.sgag{flex-direction:row!important;align-items:flex-start;gap:10px!important;font-weight:400!important;font-size:13px!important;line-height:1.45;color:#5E5155!important;min-height:44px;cursor:pointer}
.sgag input{width:20px!important;height:20px!important;flex:none;margin:0!important;accent-color:#A24E6E}
.sgag a{color:#8A3F5C}
.sgch{display:flex;flex-wrap:wrap;gap:8px}
.sgch button{min-height:44px;padding:10px 14px;border-radius:12px;border:1px solid #E3D6D9;background:#fff;color:#2B2326;font:inherit;font-weight:600;font-size:14px;cursor:pointer;transition:background-color .2s,color .2s,border-color .2s}
.sgch button[aria-pressed="true"]{background:#2B2326;border-color:#2B2326;color:#fff}
.sgtri{display:flex;gap:12px;align-items:flex-start;margin-top:18px;padding:14px 16px;border-radius:16px;background:#fff;border:1px solid #EDE2E4;font-size:14px;line-height:1.45;color:#4A3E42}
.sgtri svg{width:22px;height:22px;flex:none;fill:none;stroke:#A24E6E;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.sgerr{margin:14px 0 0;color:#B42318;font-size:14px;line-height:1.45}
.sggo{margin-top:auto;padding-top:22px;display:flex;flex-direction:column;gap:12px}
.sggo .btn{height:54px;border-radius:16px;background:#A24E6E!important;color:#fff!important;border:0!important;font-weight:600;font-size:16px;width:100%;box-shadow:0 10px 24px -14px #A24E6E;transition:transform .2s cubic-bezier(.2,.8,.2,1),opacity .2s}
.sggo .btn:active{transform:scale(.985)}.sggo .btn[disabled]{opacity:.55}
.sggo p{margin:0;text-align:center;font-size:14px;color:#5E5155}.sggo p button{border:0;background:none;color:#8A3F5C;font:inherit;font-weight:600;cursor:pointer;min-height:44px;padding:0 6px}
@keyframes sgIn{from{opacity:0;transform:translateX(28px)}to{opacity:1;transform:none}}
@keyframes sgBack{from{opacity:0;transform:translateX(-28px)}to{opacity:1;transform:none}}
.pl-calm *,.pl-calm{animation:none!important;transition:none!important}
:root.lite .pl-now *,:root.lite .pl-use *,:root.lite .sgw *,:root.lite .pl-steps *,:root.lite .pl-li *{animation:none!important}
@media(prefers-reduced-motion:reduce){:root:not(.mvon) .sgpn,:root:not(.mvon) .pl-bar i,:root:not(.mvon) .pl-tr i,:root:not(.mvon) .pl-li li,:root:not(.mvon) .pl-steps *{animation:none!important}:root:not(.mvon) .sgpr i b,:root:not(.mvon) .pl-o,:root:not(.mvon) .pl-o .dot::after{transition:none!important}}
.sgin{min-height:min-content}
@media(min-width:900px){.sgw{justify-content:center}.sgin{flex:0 1 auto;min-height:640px}}
`;
if(!D.getElementById("plcss")){const s=D.createElement("style");s.id="plcss";s.textContent=css;D.head.appendChild(s)}
const CK='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/* ---------- оплаты: свои (владелец) и все ожидающие (создатель) ---------- */
const PS={uid:null,mine:[],all:[],crUid:null,sel:"",year:false,seen:{}};
/* WhatsApp Posy: тот же номер, что SELL.wa в sell.html. Владелец сам пишет о счёте, и сигнал приходит, даже когда сайт у создателя закрыт */
const PWA="77071362009",
 waHref=r=>"https://wa.me/"+PWA+"?text="+encodeURIComponent((r.st==="paid"?"Здравствуйте! Оплата за Posy отправлена.":"Здравствуйте! Нужен счёт за Posy.")+" Магазин «"+(r.shopName||r.shop)+"», тариф «"+PN[r.plan]+"», "+(r.per==="y"?"год":"месяц")+", "+fmt(r.sum)+". Номер Kaspi: "+(r.kphone||""));
/* создателю: «просит счёт» и «оплатил» всплывают на любом экране; каждое событие один раз за вход */
function payNews(l){const n=l.filter(r=>["new","paid"].includes(r.st)&&PS.seen[r.id]!==r.st);l.forEach(r=>{PS.seen[r.id]=r.st});if(!n.length||tab==="shops")return;const r=n[n.length-1];
 const o={type:"imp",imp:1,tag:"plpay",title:n.length>1?"Оплаты тарифов: "+n.length:r.st==="paid"?"Магазин оплатил тариф":"Магазин просит счёт",body:n.length>1?"Откройте «Магазины на Posy»":(r.shopName||r.shop)+" · «"+(PN[r.plan]||r.plan)+"» · "+fmt(r.sum),go:()=>{tab="shops";draw();scrollTo(0,0)}};
 try{nfLog(o);const p=npGet();if(p.on&&p.until<=Date.now())nfBanner(o)}catch(e){eLog(e)}}
function subMine(){if(!U||!SID||PS.uid===U.uid)return;PS.uid=U.uid;
 const un=db.collection("payReqs").where("uid","==",U.uid).onSnapshot(q=>{PS.mine=q.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.shop===SID).sort((a,b)=>(+b.ts||0)-(+a.ts||0));payRefresh();if(tab==="set")dq()},e=>{eLog(e);PS.uid=null;setTimeout(()=>{if(tab==="set")dq()},3000)});
 subs.push(()=>{un();PS.uid=null;PS.mine=[]})}
function subAll(){if(!U||!CRT||PS.crUid===U.uid)return;PS.crUid=U.uid;
 const un=db.collection("payReqs").where("st","in",["new","inv","paid"]).onSnapshot(q=>{PS.all=q.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(+a.ts||0)-(+b.ts||0));payNews(PS.all);dq()},e=>{eLog(e);PS.crUid=null;setTimeout(subAll,tab==="shops"?3000:60000)}/* подписка оборвалась (например, вход ещё не готов) — подписаться заново (на экране магазинов через 3 с, на других через минуту), иначе список оплат так и останется пустым */);
 subs.push(()=>{un();PS.crUid=null;PS.all=[]})}
const open=()=>PS.mine.find(x=>["new","inv","paid"].includes(x.st)),last=()=>PS.mine[0];

/* ---------- «Настройки → Тариф» ---------- */
function card(){subMine();const s=SHOP||{},p=s.plan||{},id=plId(),now=Date.now(),t=TRF[id];
 let head;
 if(id==="full")head=`<small>Сейчас</small><b>Все возможности</b><p>${s.partner?"Партнёр Posy: всё бесплатно.":"Магазин подключён до тарифов: всё бесплатно."}</p>`;
 else if(+p.trial>now||p.id==="trial"&&+p.until>now){const end=+(p.trial||p.until),left=Math.max(0,Math.ceil((end-now)/DAY)),done=Math.min(100,Math.max(4,100-left/30*100));
  head=`<small>Сейчас</small><b>Пробный месяц</b><p>Осталось ${left} ${pl(left,"день","дня","дней")}, до ${dt(end)}. Открыто всё, что есть в «Бизнесе».${p.id!=="trial"?" Потом — «"+PN[p.id]+"» до "+dt(p.until)+".":""}</p><div class="pl-tr" aria-hidden="true"><i style="width:${done}%"></i></div>`}
 else if(id==="free")head=`<small>Сейчас</small><b>Бесплатный</b><p>${p.id&&p.id!=="free"?"Срок оплаты закончился. ":""}60 заказов в месяц, 1 точка, 2 сотрудника. Витрина и дизайны открыты. Смены, аналитика и воронки — на платных тарифах.</p>`;
 else head=`<small>Сейчас</small><b>${PN[id]}</b><p>Оплачен до ${dt(p.until)}.${+p.until<now?" Срок прошёл — продлите за 3 дня, потом магазин перейдёт на «Бесплатный».":""}</p>`;
 const lim=(n,l)=>l?`${n} из ${l}`:String(n),bar=(n,l,i)=>l?`<div class="pl-bar" aria-hidden="true"><i class="${n>=l?"full":""}" style="width:${Math.max(4,Math.min(100,n/l*100))}%;--i:${i}"></i></div>`:"",
  sn=sfIds().filter(i=>SF[i]&&SF[i].active!==false).length,ln=locs().length,on=plOrdN();
 const use=id==="full"?"":`<h2>Что занято</h2><div class="card pl-use">
  <div><div class="r"><span>Сотрудники с владельцем</span><b>${lim(sn,t.staff)}</b></div>${bar(sn,t.staff,0)}</div>
  <div><div class="r"><span>Точки</span><b>${lim(ln,t.loc)}</b></div>${bar(ln,t.loc,1)}</div>
  <div><div class="r"><span>Заказы в этом месяце</span><b>${t.ord?lim(on,t.ord):on+" · без лимита"}</b></div>${bar(on,t.ord,2)}</div></div>`;
 const op=open();if(!PS.sel)PS.sel=["start","biz","net"].includes(id)?id:"biz";
 const buy=id==="full"?"":op?`<h2>Оплата</h2><div class="card"><p style="margin:0">«${esc(PN[op.plan])}», ${op.per==="y"?"год":"месяц"} · <b>${fmt(op.sum)}</b></p>${steps(op)}<div class="acts"><button type="button" class="btn" data-pl="pay">Открыть оплату</button></div></div>`:
  `<h2>Выбрать тариф</h2><div class="pl-per" role="group" aria-label="Период оплаты"><button type="button" data-pl="per" data-v="m" aria-pressed="${!PS.year}">Помесячно</button><button type="button" data-pl="per" data-v="y" aria-pressed="${PS.year}">За год −2 месяца</button></div>
  <div class="pl-opts" role="radiogroup" aria-label="Тариф">${PL.map(x=>opt(x,p.id)).join("")}</div>
  <div class="pl-cta"><button type="button" class="btn" data-pl="buy" id="plbuy">${ctaTxt()}</button><p class="pl-hint" id="plhint">${hint(p,id)}</p></div>`;
 const lt=last(),res=lt&&!op&&["ok","no"].includes(lt.st)&&now-(+lt.ts||0)<14*DAY?`<p class="mut" style="margin:10px 2px 0">${lt.st==="ok"?"✓ Оплата «"+esc(PN[lt.plan])+"» подтверждена.":"Оплату «"+esc(PN[lt.plan])+"» не нашли. Если вы платили, напишите Posy."}</p>`:"";
 return `<div class="${mo()?"":"pl-calm"}"><div class="pl-now">${head}</div>${use}${buy}${res}<p class="mut" style="font-size:13px;margin:14px 2px 0">Цены и что входит в каждый тариф: <a href="prices.html" target="_blank" rel="noopener">страница цен</a>. Платите только Posy, через Kaspi.</p>${CRT?crBox(s):""}</div>`}
const opt=(x,id)=>`<button type="button" role="radio" class="pl-o" data-pl="sel" data-v="${x[0]}" aria-checked="${PS.sel===x[0]}"><span class="dot" aria-hidden="true"></span><span class="tx"><b>${x[1]}${x[0]===id?' <span class="cur">· сейчас</span>':""}</b><span>${x[3]}</span></span><span class="pr"><b data-pr="${x[0]}">${fmt(sum(x[0],PS.year))}</b><span data-pe="1">${PS.year?"за год":"в месяц"}</span></span></button>`,
 ctaTxt=()=>"Оплатить через Kaspi · "+fmt(sum(PS.sel,PS.year)),
 hint=(p,id)=>{const now=Date.now(),tr=+p.trial>now?+p.trial:p.id==="trial"&&+p.until>now?+p.until:0;return tr?"Оплаченный срок начнётся после пробного месяца, "+dt(tr):["start","biz","net"].includes(id)&&+p.until>now?"Продление добавится к текущему сроку, до "+dt(p.until):"Тариф включится, как только Posy увидит оплату"};
function steps(r){const k={new:0,inv:1,paid:2,ok:3}[r.st]??0;
 const L=[["Posy выставляет счёт","Счёт придёт в приложение Kaspi на номер "+esc(r.kphone||"")+". Обычно в течение часа днём."],["Оплатите счёт в Kaspi","Откройте Kaspi → Платежи → Счета на оплату. Потом нажмите «Я оплатил»."],["Posy проверяет оплату","Как только увидим деньги, тариф включится сам. Магазин работает как обычно."]];
 return `<ol class="pl-steps" aria-label="Шаги оплаты">${L.map((x,i)=>{const c=i<k?"ok":i===k?"now"+(i===2?" wt":""):"";return`<li class="${c}"><div class="mk"><span aria-hidden="true">${i<k?"✓":i+1}</span><i></i></div><div class="t"><b>${x[0]}</b><p>${x[1]}</p></div></li>`}).join("")}</ol>`}

/* окно оплаты: номер Kaspi → запрос счёта → «Я оплатил» → ждём создателя */
function pay(){subMine();const op=open();
 if(!op){const s=sum(PS.sel,PS.year);if(!s)return;
  modal(hd("Оплата")+`<div id="plpay"><div class="pl-sum"><span class="mut">Тариф «${esc(PN[PS.sel])}», ${PS.year?"год":"месяц"}</span><div class="big">${fmt(s)}</div><span class="mut">Магазин: ${esc(SH.name||(SHOP||{}).name||"")}</span></div>
  <form id="plf"><label for="plk">Номер телефона в Kaspi</label><input id="plk" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 700 000 00 00" value="${esc(STO.get("plK")||"")}" required>
  <p class="mut" style="font-size:13px;margin:6px 0 0">На этот номер Posy выставит счёт в Kaspi. Карта и пароли не нужны.</p>
  <div class="acts"><button class="btn g" type="button" data-a="x">Отмена</button><button class="btn">Запросить счёт</button></div></form></div>`);
  const f=$("plf");if(f)f.onsubmit=e=>{e.preventDefault();const k=kph($("plk").value);if(!k)return toast("Впишите номер Kaspi, например +7 700 000 00 00");STO.set("plK",k);
   run(async()=>{await db.collection("payReqs").add({shop:SID,shopName:String(SH.name||(SHOP||{}).name||SID).slice(0,60),plan:PS.sel,per:PS.year?"y":"m",sum:s,kphone:k,uid:U.uid,email:String(U.email||"").toLowerCase(),ts:Date.now(),st:"new"});toast("Запрос отправлен. Счёт придёт в Kaspi")})};return}
 modal(hd("Оплата")+`<div id="plpay">${payBody(op)}</div>`)}
const payBody=r=>`<div class="pl-sum"><span class="mut">Тариф «${esc(PN[r.plan])}», ${r.per==="y"?"год":"месяц"}</span><div class="big">${fmt(r.sum)}</div></div>${steps(r)}
 ${r.st==="inv"?"":`<a class="btn g" style="display:flex;margin-top:4px" href="${esc(waHref(r))}" target="_blank" rel="noopener">Написать Posy в WhatsApp</a><p class="pl-hint">${r.st==="paid"?"Так оплату заметят быстрее":"Так счёт придёт быстрее"}</p>`}
 <div class="acts">${r.st!=="paid"?`<button type="button" class="btn g" data-pl="cancel" data-id="${esc(r.id)}">Отменить запрос</button><button type="button" class="btn" data-pl="paid" data-id="${esc(r.id)}">Я оплатил</button>`:`<button type="button" class="btn g" data-a="x">Понятно</button>`}</div>`;
/* окно оплаты открыто — показываем новый шаг, как только создатель его поменял */
function payRefresh(){const b=$("plpay");if(!b)return;const op=open(),lt=last();
 if(op){b.innerHTML=payBody(op);return}
 if(lt&&lt.st==="ok"){b.innerHTML=`<div class="pl-sum" role="status"><b>Оплата подтверждена</b><p class="mut" style="margin:4px 0 0">Тариф «${esc(PN[lt.plan])}» включён.</p></div><div class="acts"><button type="button" class="btn" data-a="x">Готово</button></div>`}}

/* ---------- окно «Доступно на тарифе…» ---------- */
const WHAT={sched:"Смены и график",rep:"Отчёты смены",pv:"Зарплаты и премии",an:"Аналитика",chats:"Чаты WhatsApp и Instagram (скоро)",deals:"Воронки продаж",staff:"Ещё сотрудники",loc:"Ещё точка",ord:"Больше 60 заказов в месяц"};
function limit(need,what){const x=PL.find(q=>q[0]===need)||PL[1],t=TRF[plId()],isOwn=own();
 const why=what==="staff"?`На тарифе «${PN[plId()]}» — до ${t.staff} сотрудников вместе с владельцем.`:what==="loc"?`На тарифе «${PN[plId()]}» — ${t.loc} ${pl(t.loc,"точка","точки","точек")}.`:what==="ord"?`На «Бесплатном» — 60 заказов в месяц. Уже принятые заказы никуда не денутся.`:`На тарифе «${PN[plId()]}» этот раздел закрыт. Данные сохранены и вернутся, как только тариф включится.`;
 modal(`<div class="${mo()?"":"pl-calm"}"><span class="pl-tag">Тариф «${x[1]}» · ${fmt(x[2])} в месяц</span><h1 style="font-size:26px;margin:10px 0 0">${esc(WHAT[what]||"Эта возможность")} — на «${x[1]}»</h1><p class="mut" style="margin:8px 0 0;line-height:1.5">${why}</p>
 <ul class="pl-li">${x[4].map((l,i)=>`<li style="--i:${i}">${CK}${esc(l)}</li>`).join("")}</ul>
 <div class="acts" style="margin-top:20px"><button type="button" class="btn g" data-a="x">${isOwn?"Не сейчас":"Понятно"}</button>${isOwn?`<button type="button" class="btn" data-pl="go" data-v="${x[0]}">Выбрать «${x[1]}»</button>`:""}</div>
 ${isOwn?"":`<p class="mut" style="font-size:13px;margin:10px 0 0">Тариф выбирает владелец магазина в «Настройки → Тариф».</p>`}</div>`)}

/* ---------- создатель: оплаты всех магазинов (экран «Магазины на Posy») ---------- */
function crPays(){if(!CRT)return"";subAll();const L=PS.all,st={new:"просит счёт",inv:"счёт выставлен",paid:"говорит: оплатил"};
 if(!L.length)return"";
 return`<div class="pl-pay"><h2>Оплаты тарифов · ${L.length}</h2>${L.map(r=>`<article data-id="${esc(r.id)}"><div class="hd"><b>${esc(r.shopName||r.shop)}</b><b>${fmt(r.sum)}</b></div>
 <p class="sb">«${esc(PN[r.plan]||r.plan)}», ${r.per==="y"?"год":"месяц"} · ${esc(st[r.st]||r.st)} · ${new Date(+r.ts).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</p>
 <p class="sb">Счёт Kaspi на номер <b style="color:var(--ink)">${esc(r.kphone||"")}</b>${r.email?" · "+esc(r.email):""}</p>
 <div class="ac">${r.st==="new"?`<button type="button" class="btn g" data-pl="cr_inv" data-id="${esc(r.id)}">Счёт выставлен</button>`:""}<button type="button" class="btn" data-pl="cr_ok" data-id="${esc(r.id)}">Оплата пришла</button><button type="button" class="btn g" data-pl="cr_no" data-id="${esc(r.id)}">${r.st==="new"?"Отклонить":"Не нашёл"}</button></div></article>`).join("")}</div>`}
/* оплата пришла: тариф до (конец пробного или текущего срока того же тарифа, или сегодня) + 30/365 дней */
async function crOk(r){const ref=db.collection("shops").doc(r.shop),sn=await ref.get();if(!sn.exists)throw{message:"магазин не найден"};
 const cur=sn.data().plan||{},now=Date.now(),tr=+cur.trial>now?+cur.trial:cur.id==="trial"&&+cur.until>now?+cur.until:0,
  base=Math.max(now,tr,cur.id===r.plan&&+cur.until>now?+cur.until:0),until=base+(r.per==="y"?365:30)*DAY,
  plan={id:r.plan,until,pay:r.id,setAt:now};if(tr)plan.trial=tr;
 const b=db.batch();b.update(ref,{plan});b.update(db.collection("payReqs").doc(r.id),{st:"ok",okAt:now,until,by:U.uid});await b.commit();return until}
/* создатель внутри магазина: включить тариф вручную или сделать партнёром */
function crBox(s){const p=s.plan||{};return`<div class="pl-cr"><b>Только для создателя</b><p class="mut" style="font-size:13px;margin:4px 0 8px">Сейчас: ${esc(plLbl(s))}. Включить тариф без оплаты, например в подарок или после оплаты наличными.</p>
 <label for="plcrp">Тариф</label><select id="plcrp">${[["start","Старт"],["biz","Бизнес"],["net","Сеть"],["free","Бесплатный"]].map(x=>`<option value="${x[0]}" ${p.id===x[0]?"selected":""}>${x[1]}</option>`).join("")}</select>
 <label for="plcrm">На сколько месяцев</label><input id="plcrm" type="number" min="1" max="24" value="1">
 <div class="acts"><button type="button" class="btn s" data-pl="cr_set">Включить</button><button type="button" class="btn g s" data-pl="cr_part">${s.partner?"Убрать «партнёр»":"Партнёр: всё бесплатно"}</button></div></div>`}

/* ---------- регистрация своего магазина ---------- */
const SG={step:1,name:"",phone:"",email:"",pw:"",agree:true,show:false,shop:"",city:"Актау",cityO:"",addr:"",wa:"",err:"",busy:false,vf:false,vsent:0,t0:0};
function signup(){if(!SG.t0)SG.t0=Date.now();sgDraw(false)}
function sgDraw(back){const v=$("v");if(!v)return;const until=dt(Date.now()+30*DAY);
 const head=`<div class="sgtop"><button type="button" class="sgbk" data-sg="back" aria-label="${SG.step===1?"Назад ко входу":"Назад к шагу 1"}">‹</button><span class="sgst">Шаг ${SG.step} из 2</span></div><div class="sgpr" aria-hidden="true"><i class="on"><b></b></i><i class="${SG.step===2?"on":""}"><b></b></i></div>`;
 const p1=`<div class="sgpn${back?" bk":""}"><h1>Создайте аккаунт владельца</h1><p class="sglead">Месяц всех возможностей бесплатно. Карта не нужна.</p>
  <form class="sgf" id="sg1" novalidate><label class="sghp" aria-hidden="true">Сайт<input id="sghp" name="website" tabindex="-1" autocomplete="off"></label><label>Ваше имя<input id="sgn" autocomplete="name" maxlength="60" placeholder="Айгерим" value="${esc(SG.name)}" required></label>
  <label>Телефон<input id="sgp" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="+7 700 000 00 00" value="${esc(SG.phone)}"></label>
  <label>Почта<input id="sge" type="email" autocomplete="email" maxlength="120" placeholder="shop@mail.kz" value="${esc(SG.email)}" required></label>
  <label>Пароль<span class="sgpw"><input id="sgw" type="${SG.show?"text":"password"}" autocomplete="new-password" minlength="8" placeholder="Не меньше 8 знаков" value="${esc(SG.pw)}" required><button type="button" data-sg="eye" aria-label="${SG.show?"Скрыть пароль":"Показать пароль"}">${SG.show?"Скрыть":"Показать"}</button></span></label>
  <label class="sgag"><input id="sga" type="checkbox" ${SG.agree?"checked":""}><span>Соглашаюсь с <a href="terms.html" target="_blank" rel="noopener">условиями</a> и <a href="privacy.html" target="_blank" rel="noopener">обработкой данных</a></span></label></form>
  ${SG.err?`<p class="sgerr" role="alert">${esc(SG.err)}</p>`:""}
  <div class="sggo"><button type="button" class="btn" data-sg="next">Дальше</button><p>Уже есть аккаунт? <button type="button" data-sg="login">Войти</button></p></div></div>`;
 const cities=["Актау","Алматы","Астана","Шымкент","Другой"];
 const p2=`<div class="sgpn${back?" bk":""}"><h1>Ваш магазин</h1><p class="sglead">Это увидят сотрудники и клиенты. Всё можно поменять в настройках.</p>
  <form class="sgf" id="sg2" novalidate><label>Название<input id="sgs" maxlength="60" placeholder="Например, Мир цветов" value="${esc(SG.shop)}" required></label>
  <div><span id="sgcl" style="display:block;font-size:14px;font-weight:600;color:#4A3E42;margin-bottom:6px">Город</span><div class="sgch" role="group" aria-labelledby="sgcl">${cities.map(c=>`<button type="button" data-sg="city" data-v="${c}" aria-pressed="${SG.city===c}">${c}</button>`).join("")}</div></div>
  ${SG.city==="Другой"?`<label>Какой город<input id="sgco" maxlength="40" value="${esc(SG.cityO)}"></label>`:""}
  <label>Адрес первой точки<input id="sgad" maxlength="120" placeholder="мкр 14, дом 3" value="${esc(SG.addr)}"></label>
  <label>WhatsApp для заказов<input id="sgwa" type="tel" inputmode="tel" maxlength="20" placeholder="+7 700 000 00 00" value="${esc(SG.wa)}"></label></form>
  <div class="sgtri"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/></svg><span><b>Пробный месяц до ${until}.</b> Открыто всё из «Бизнеса». Потом магазин сам перейдёт на «Бесплатный», если не выберете тариф. Данные сохранятся.</span></div>
  ${SG.err?`<p class="sgerr" role="alert">${esc(SG.err)}</p>`:""}
  <div class="sggo"><button type="button" class="btn" data-sg="make" ${SG.busy?"disabled":""}>${SG.busy?"Создаю магазин…":"Открыть магазин"}</button></div></div>`;
 /* подтверждение почты: магазин открывается только после ссылки из письма (правила базы проверяют email_verified) */
 const pv=`<div class="sgpn"><h1>Подтвердите почту</h1><p class="sglead">Мы отправили письмо на <b>${esc(SG.email)}</b>. Откройте его и нажмите ссылку, потом вернитесь сюда. Письма нет — загляните в «Спам».</p>
  ${SG.err?`<p class="sgerr" role="alert">${esc(SG.err)}</p>`:""}
  <div class="sggo"><button type="button" class="btn" data-sg="vok" ${SG.busy?"disabled":""}>${SG.busy?"Проверяю…":"Я подтвердил — открыть магазин"}</button><p><button type="button" data-sg="vre">Отправить письмо ещё раз</button> · <button type="button" data-sg="vout">Другая почта</button></p></div></div>`;
 v.innerHTML=`<div class="sgw${mo()?"":" pl-calm"}"><div class="sgin">${SG.vf?"":head}${SG.vf?pv:SG.step===1?p1:p2}</div></div>`;
 try{history.replaceState(null,"","#signup")}catch(e){}
 const f=v.querySelector("input:not(#sghp)")/* первое поле в форме — скрытая ловушка для ботов, курсор туда ставить нельзя */;if(f&&!back)setTimeout(()=>{/* человек уже печатает в другом поле: не перехватываем */if(/^(INPUT|SELECT|TEXTAREA)$/.test((D.activeElement||{}).tagName))return;try{f.focus({preventScroll:true})}catch(e){}},mo()?380:0)}
function sgRead(){const g=i=>{const e=$(i);return e?e.value:null};
 if(SG.step===1){const hp=$("sghp");if(hp&&hp.value)SG.hp=1;SG.name=g("sgn")??SG.name;SG.phone=g("sgp")??SG.phone;SG.email=(g("sge")??SG.email).trim();SG.pw=g("sgw")??SG.pw;const a=$("sga");if(a)SG.agree=a.checked}
 else{SG.shop=g("sgs")??SG.shop;SG.addr=g("sgad")??SG.addr;SG.wa=g("sgwa")??SG.wa;const o=g("sgco");if(o!==null)SG.cityO=o}}
const SGE={"auth/email-already-in-use":"Эта почта уже зарегистрирована. Войдите или восстановите пароль.","auth/invalid-email":"Почта записана с ошибкой.","auth/weak-password":"Пароль слишком простой: нужно не меньше 8 знаков.","auth/wrong-password":"Эта почта уже зарегистрирована с другим паролем. Войдите или восстановите пароль.","auth/invalid-credential":"Эта почта уже зарегистрирована с другим паролем. Войдите или восстановите пароль.","auth/network-request-failed":"Нет связи. Проверьте интернет и нажмите ещё раз.","auth/operation-not-allowed":"Регистрация сейчас выключена. Напишите Posy.","permission-denied":"Этот аккаунт уже привязан к магазину. Войдите в него.","auth/too-many-requests":"Слишком много попыток. Подождите несколько минут и попробуйте снова.","posy/bot":"Не получилось. Обновите страницу и попробуйте ещё раз.","posy/name":"В названии магазина не должно быть ссылок, почт и номеров телефонов."};
/* защита: в названии нет ссылок, почт и длинных номеров (то же проверяют правила базы); поле-ловушка для ботов и слишком быстрая отправка */
const SGBAD=/(https?:|www\.|@|\d{7,}|\.(com|kz|ru|net|org|info|xyz|top)\b)/i;
function sgMake(){sgRead();const name=SG.shop.trim(),city=(SG.city==="Другой"?SG.cityO:SG.city).trim(),wa=SG.wa.trim()?(typeof vtWa==="function"?vtWa(SG.wa):kph(SG.wa)):"";
 if(!name){SG.err="Впишите название магазина.";return sgDraw()}
 if(SGBAD.test(name)||SGBAD.test(SG.name)){SG.err=SGE["posy/name"];return sgDraw()}
 const hp=$("sghp");if((hp&&hp.value)||SG.hp||(SG.t0&&Date.now()-SG.t0<3000&&!SG.vf)){SG.err=SGE["posy/bot"];return sgDraw()}
 if(SG.wa.trim()&&!wa){SG.err="Номер WhatsApp не распознан. Впишите один номер, например +7 777 000 00 00";return sgDraw()}
 SG.err="";SG.busy=true;sgDraw();const em=SG.email.toLowerCase(),pw=SG.pw;
 /* вход (onAuthStateChanged) ждёт SIGNP: пока не записаны магазин и владелец, профиль не проверяем */
 let bl=null;W.SIGNP=(async()=>{let c,fresh=false;try{auth.languageCode="ru"}catch(e){}
  const cu=auth.currentUser;if(cu&&String(cu.email||"").toLowerCase()===em)c={user:cu};
  else{try{c=await auth.createUserWithEmailAndPassword(em,pw);fresh=true}catch(e){if(e.code!=="auth/email-already-in-use")throw e;
   /* аккаунт уже есть (прошлая попытка или сотрудник другого магазина): входим тем же паролем */c=await auth.signInWithEmailAndPassword(em,pw)}}
  /* одна почта — один магазин: уже сотрудник или владелец где-то — понятное объяснение вместо «нет доступа» */
  if(!fresh){const u0=c.user.uid,rs=await db.collection("staff").doc(u0).get().catch(()=>null);let where="",own=false;
   if(rs&&rs.exists){where=(W.SHOP_CFG&&W.SHOP_CFG.name)||"Mirflowers";own=rs.data().role==="owner"}
   else{const m=await db.collection("members").doc(u0).get().catch(()=>null);if(m&&m.exists){const sid=String(m.data().shop||"");const sd=sid?await db.collection("shops").doc(sid).get().catch(()=>null):null,st=sid?await db.collection("shops").doc(sid).collection("staff").doc(u0).get().catch(()=>null):null;where=(sd&&sd.exists&&sd.data().name)||"другом магазине";own=!!(st&&st.exists&&st.data().role==="owner")}}
   if(where){const x=new Error("has-shop");x.code="posy/has-shop";x.msg=own?`У этой почты уже есть свой магазин «${where}». Войдите в него. Для ещё одного магазина нужна другая почта.`:`Эта почта уже работает в магазине «${where}» как сотрудник. Один аккаунт — один магазин: для своего магазина возьмите другую почту.`;throw x}}
  if(!c.user.emailVerified){try{await c.user.reload()}catch(e){}}
  if(!auth.currentUser||!auth.currentUser.emailVerified){if(!SG.vsent||Date.now()-SG.vsent>60000){try{await auth.currentUser.sendEmailVerification();SG.vsent=Date.now()}catch(e){if(e.code!=="auth/too-many-requests")throw e}}
   const x=new Error("verify");x.code="posy/verify";throw x}
  try{await auth.currentUser.getIdToken(true)}catch(e){}
  c={user:auth.currentUser};
  if(typeof crBloom==="function")bl=crBloom(name);const uid=c.user.uid,mail=String(c.user.email||em).toLowerCase(),now=Date.now(),ph=SG.phone.trim().slice(0,20);let id="",last=null;
  for(let k=0;k<4;k++){id=crSlug(name).slice(0,30).replace(/-+$/,"")+"-"+Math.random().toString(36).slice(2,6);if(!/^[a-z0-9]/.test(id))id="shop-"+id.replace(/^[^a-z0-9]+/,"");
   const base=db.collection("shops").doc(id),b=db.batch();
   b.set(base,{name,city,phone:ph,test:false,createdAt:now,createdBy:uid,owner:mail,plan:{id:"trial",until:now+30*DAY},self:true});
   b.set(base.collection("staff").doc(uid),{name:SG.name.trim().slice(0,60)||"Владелец",email:mail,role:"owner",active:true,createdAt:TS(),phone:ph});
   b.set(db.collection("members").doc(uid),{shop:id,ts:now,by:uid});
   try{await b.commit();last=null;break}catch(e){last=e;if(e.code!=="permission-denied"||k===3)break}}
  if(last)throw last;
  const base=db.collection("shops").doc(id),b2=db.batch(),addr=SG.addr.trim(),hours="Ежедневно 09:00–21:00";
  b2.set(base.collection("settings").doc("main"),{name,mainLoc:addr?addr.slice(0,40):"Основная точка",addr,phone:ph,city,hours,dayStart:"09:00",dayEnd:"21:00",fx:{},icats:["Розы","Тюльпаны","Зелень","Упаковка","Материалы"],updatedAt:TS()});
  if(wa)b2.set(base.collection("pubShop").doc("main"),{on:false,name,wa,ig:"",addr,hours,city,updatedAt:TS()});
  try{await b2.commit()}catch(e){eLog(e)}
  if(bl)await bl.ok();
  try{history.replaceState(null,"",location.pathname)}catch(e){}
  if(SG.vf){SG.vf=false;setTimeout(()=>location.replace(location.pathname),50)}})();
 /* ошибка: выходим из нового аккаунта; экран входа сам откроет регистрацию снова (адрес #signup) — с текстом ошибки */
 W.SIGNP.then(()=>{SG.busy=false;SG.pw="";SG.step=1},e=>{SG.busy=false;if(bl)bl.no();
  /* почта не подтверждена: остаёмся в аккаунте и ждём ссылку из письма */
  if(e.code==="posy/verify"){SG.vf=true;SG.err=SG.vchk?"Почта ещё не подтверждена. Нажмите ссылку в письме и попробуйте снова.":"";SG.vchk=false;sgDraw();return}
  SG.vf=false;SG.err=e.code==="posy/has-shop"?e.msg:SGE[e.code]||"Не получилось: "+(typeof er==="function"?er(e):e.message);if(e.code==="posy/has-shop")SG.step=1;login.sg=0;if(auth.currentUser)auth.signOut().catch(()=>{});else sgDraw()}).finally(()=>{setTimeout(()=>{W.SIGNP=null},0)})}

/* ---------- нажатия ---------- */
D.addEventListener("click",e=>{const b=e.target.closest("[data-sg]");if(!b)return;e.preventDefault();const a=b.dataset.sg;
 if(a==="eye"){sgRead();SG.show=!SG.show;sgDraw();const w=$("sgw");if(w)w.focus()}
 else if(a==="login"||a==="back"&&SG.step===1){sgRead();try{history.replaceState(null,"",location.pathname)}catch(x){}login()}
 else if(a==="back"){sgRead();SG.step=1;SG.err="";sgDraw(true)}
 else if(a==="next"){sgRead();SG.err="";const em=SG.email;SG.err=!SG.name.trim()?"Впишите ваше имя.":!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)?"Впишите почту, например shop@mail.kz":SG.pw.length<8?"Пароль — не меньше 8 знаков.":!SG.agree?"Нужно согласие с условиями.":"";if(SG.err)return sgDraw();SG.step=2;sgDraw()}
 else if(a==="city"){sgRead();SG.city=b.dataset.v;sgDraw();if(SG.city==="Другой"){const o=$("sgco");if(o)o.focus()}}
 else if(a==="make"&&!SG.busy)sgMake()
 else if(a==="vok"&&!SG.busy){SG.vchk=true;sgMake()}
 else if(a==="vre"){const u=auth.currentUser;if(!u)return;if(SG.vsent&&Date.now()-SG.vsent<60000){SG.err="Письмо уже отправлено. Повторно — через минуту.";return sgDraw()}u.sendEmailVerification().then(()=>{SG.vsent=Date.now();SG.err="";if(typeof toast==="function")toast("Письмо отправлено ещё раз")},x=>{SG.err=SGE[x.code]||"Не получилось отправить письмо.";sgDraw()})}
 else if(a==="vout"){SG.vf=false;SG.step=1;SG.err="";SG.pw="";login.sg=0;auth.signOut().catch(()=>{})}});
D.addEventListener("submit",e=>{if(e.target&&(e.target.id==="sg1"||e.target.id==="sg2")){e.preventDefault();const b=D.querySelector(e.target.id==="sg1"?'[data-sg="next"]':'[data-sg="make"]');if(b)b.click()}},true);
D.addEventListener("click",e=>{const b=e.target.closest("[data-pl]");if(!b||!S)return;e.preventDefault();const a=b.dataset.pl,id=b.dataset.id;
 if(a==="per"){PS.year=b.dataset.v==="y";D.querySelectorAll('[data-pl="per"]').forEach(x=>x.setAttribute("aria-pressed",String((x.dataset.v==="y")===PS.year)));PL.forEach(x=>{const e2=D.querySelector('[data-pr="'+x[0]+'"]');if(e2)e2.textContent=fmt(sum(x[0],PS.year))});D.querySelectorAll("[data-pe]").forEach(x=>x.textContent=PS.year?"за год":"в месяц");const c=$("plbuy");if(c)c.textContent=ctaTxt()}
 else if(a==="sel"){PS.sel=b.dataset.v;D.querySelectorAll('[data-pl="sel"]').forEach(x=>x.setAttribute("aria-checked",String(x===b)));const c=$("plbuy");if(c)c.textContent=ctaTxt()}
 else if(a==="buy"||a==="pay")pay();
 else if(a==="go"){PS.sel=b.dataset.v;modal("");tab="set";SETS="trf";draw();scrollTo(0,0)}
 else if(a==="paid")run(async()=>{await db.collection("payReqs").doc(id).update({st:"paid",paidAt:Date.now()});toast("Спасибо! Проверим оплату и включим тариф")});
 else if(a==="cancel"){if(!confirm("Отменить запрос на оплату?"))return;run(async()=>{await db.collection("payReqs").doc(id).update({st:"cancel"});modal("");toast("Запрос отменён")})}
 else if(a==="cr_inv"&&CRT)run(async()=>{await db.collection("payReqs").doc(id).update({st:"inv",invAt:Date.now()});toast("Отмечено: счёт выставлен")});
 else if(a==="cr_ok"&&CRT){const r=PS.all.find(x=>x.id===id);if(!r)return;if(!confirm("Деньги "+fmt(r.sum)+" от «"+(r.shopName||r.shop)+"» пришли в Kaspi? Тариф «"+PN[r.plan]+"» включится сразу."))return;
  const art=b.closest("article");run(async()=>{const until=await crOk(r);if(art&&mo())art.classList.add("go");toast("Тариф «"+PN[r.plan]+"» включён до "+dt(until));CRS=null;if(tab==="shops")setTimeout(dq,200)})}
 else if(a==="cr_no"&&CRT){const r=PS.all.find(x=>x.id===id);if(!r||!confirm("Отметить, что оплату от «"+(r.shopName||r.shop)+"» не нашли? Магазин увидит это в «Тариф»."))return;run(async()=>{await db.collection("payReqs").doc(id).update({st:"no",noAt:Date.now(),by:U.uid});toast("Отмечено")})}
 else if(a==="cr_set"&&CRT&&SID){const p=$("plcrp").value,m=Math.max(1,Math.min(24,+$("plcrm").value||1));run(async()=>{await db.collection("shops").doc(SID).update({plan:p==="free"?{id:"free",until:0,setAt:Date.now()}:{id:p,until:Date.now()+m*30*DAY,setAt:Date.now(),by:"creator"}});toast("Тариф «"+PN[p]+"» включён");CRS=null})}
 else if(a==="cr_part"&&CRT&&SID)run(async()=>{const on=!(SHOP||{}).partner;await db.collection("shops").doc(SID).update({partner:on});toast(on?"Партнёр: всё бесплатно":"Больше не партнёр");CRS=null})});

W.PLX={signup,card,pay,limit,crPays,payRefresh,watch:subAll,payN:()=>PS.all.filter(r=>r.st!=="inv").length};
})();
