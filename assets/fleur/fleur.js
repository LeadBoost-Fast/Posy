// Флёр — four workspaces on the native, role-scoped order and widget data.
(function(){
"use strict";
const root=document.documentElement;
const skins={
  shop:["Лавка","Журнал смены","Ауысым журналы"],
  boutique:["Бутик","Галерея букетов","Гүл шоқтары"],
  iris:["Ирис","Расписание","Кесте"],
  mak:["Мак","Сборка букета","Гүл шоғын жинау"]
};
const say=(ru,kz)=>LANG==="kk"?kz:ru;
const key=()=>typeof U!=="undefined"&&U&&U.uid?"posy.fleur."+U.uid:"";
const signed=()=>key()&&typeof S!=="undefined"&&S&&!root.classList.contains("guest");
function prefs(){
  if(!signed())return {};
  try{return JSON.parse(STO.get(key())||"{}")||{}}catch{return {}}
}
function active(){
  const p=prefs();
  return p.enabled&&Object.hasOwn(skins,p.style)&&!(S.own&&thGet().v5==="b3")?p.style:"";
}
function symbol(style){
  const [n,path]={
    shop:[1,"M25 44V26M25 39Q7 39 6 13L18 19L25 6L32 19L44 13Q43 39 25 39ZM25 45L11 39M25 45L39 39"],
    boutique:[1,"M4 18L14 6H36L46 18L25 44ZM4 18H46M25 44L16 18L25 6L34 18Z"],
    iris:[6,"M25 21Q8 12 25 2Q42 12 25 21Z"],
    mak:[4,"M24 21Q4 14 14 5Q26 -1 35 8Q37 16 28 22Q30 14 24 9Q27 14 24 21Z"]
  }[style];
  return '<svg class="fl-sign" aria-hidden="true" viewBox="0 0 50 50" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="'+(n>1?"currentColor":"none")+'">'+Array.from({length:n},(_,i)=>'<path d="'+path+'" transform="rotate('+i*360/n+' 25 25)"/>').join("")+'</svg>';
}
const native={setB,setV5,dsHero,guestOn,home:BentoShell.home};
let focusId="",who="";
function sync(){
  const style=active();
  if(who!==key()){focusId="";who=key()}
  if(style)root.dataset.fleur=style;
  else delete root.dataset.fleur;
}
dsHero=function(){native.dsHero();sync()};
guestOn=function(){native.guestOn();sync()};
setV5=function(value){
  if(signed()&&(!value||S.own))STO.set(key(),JSON.stringify({...prefs(),enabled:false}));
  native.setV5(value);
};
function designOptions(original){
  if(!signed())return original;
  const choice=active();
  const pick=(id,title,sub,pressed)=>'<button type="button" class="v5b lkt fl-option '+(pressed?'on':'')+'" data-fl="'+id+'" aria-pressed="'+!!pressed+'">'+(id==="bento"?"":symbol(choice||"iris"))+'<b>'+title+'</b><small>'+sub+'</small></button>';
  const add=pick("fleur","Флёр",say("4 стиля работы","4 жұмыс стилі"),choice);
  let out=original;
  if(!out)out='<div class="lkb"><div class="lkh">'+say("Дизайн","Дизайн")+'</div><div class="v5g lkd">'+pick("bento","Bento",say("Палитры и стекло","Түстер мен әйнек"),!choice)+add+'</div></div>';
  else {
    if(choice)out=out.replace(/class="v5b lkt on"/g,'class="v5b lkt"').replaceAll('aria-pressed="true"','aria-pressed="false"');
    out=out.replace('</button></div>','</button>'+add+'</div>').replace('Сотрудники работают в Bento.','Сотрудникам доступны Bento и Флёр.');
  }
  if(!choice)return out;
  return out+'<section class="lkb"><div class="lkh">'+say("Стиль Флёр","Флёр стилі")+'</div><div class="fl-pick">'+Object.entries(skins).map(([id,[name,ru,kz]])=>'<button type="button" data-fl="'+id+'" aria-pressed="'+(id===choice)+'"><span>'+symbol(id)+'</span><b>'+name+'</b><small>'+say(ru,kz)+'</small></button>').join('')+'</div></section>';
};
// Extend the Settings screen, keeping the owner-only preview registry separate.
setB=function(legacy){
  const blocks=native.setB(legacy),look=blocks.look;
  blocks.look=()=>{
    const html=look();
    if(!signed())return html;
    const ownerOptions=v5Pick();
    if(ownerOptions)return html.replace(ownerOptions,()=>designOptions(ownerOptions));
    const slot='<div class="card lkc">';
    return html.replace(slot,()=>slot+designOptions(""));
  };
  return blocks;
};
function list(){
  return O.filter(o=>o.date===today()&&+o.st<4&&(S.role!=="courier"||(o.dv&&(o.courier===U.uid||dvFree(o))))).sort((a,b)=>String(a.time||"99").localeCompare(String(b.time||"99")));
}
function title(o){return esc(o.bn||say("Заказ","Тапсырыс"))}
function thumb(o){return +o.st>=2&&o.rimg?th(o.rimg):oAv(o)}
function ticket(o){
  return '<button type="button" class="fl-ticket" data-a="det" data-id="'+esc(o.id)+'" style="--dot:var(--s'+oK(o)+')"><time>'+esc(o.time||"—")+'</time><span class="fl-img">'+thumb(o)+'</span><span class="fl-desc"><b>'+title(o)+'</b><small>№'+esc(oNo(o))+' · '+esc(o.rv==="wait"&&+o.st===2?say("Ждёт приёмки","Қабылдауды күтуде"):stL(o))+'</small></span></button>';
}
function bench(items){
  const queue=items.filter(o=>+o.st===0||(+o.st===1&&(!o.takenBy||o.takenBy===U.uid||mgr())));
  const o=queue.find(item=>item.id===focusId)||queue.find(item=>item.takenBy===U.uid&&+item.st===1)||queue[0];
  if(!o)return items.slice(0,3).map(ticket).join("");
  const mix=ocfV("info")?compOf(o):"";
  const nextOrder=queue[(queue.indexOf(o)+1)%queue.length];
  const checks=String(mix||"").split(/\r?\n/).filter(s=>s.trim()&&!/^\s*итого/i.test(s)).map((s,i)=>{
    const id="fl.tick."+key()+"."+o.id+"."+i;
    let checked=false;
    try{checked=sessionStorage.getItem(id)===s}catch{}
    return '<label><input type="checkbox" data-fl-tick="'+esc(id)+'" value="'+esc(s)+'" '+(checked?'checked':'')+'>'+esc(s)+'</label>';
  }).join("");
  return '<div class="fl-bench">'+ticket(o)+checks+'<div class="fl-actions"><button class="btn" type="button" data-a="det" data-id="'+esc(o.id)+'">'+say("Открыть заказ","Тапсырысты ашу")+'</button>'+(queue.length>1?'<button type="button" class="btn g" data-fl-next="'+esc(nextOrder.id)+'">'+say("Следующий","Келесі")+'</button>':'')+'</div></div>';
}
function workspace(style){
  const items=list(), name=skins[style], day=new Date(today()+"T12:00:00").toLocaleDateString(LANG==="kk"?"kk-KZ":"ru-RU",{day:"numeric",month:"long",weekday:"long"});
  const assembly=style==="mak"&&S.role!=="courier";
  const content=!items.length?'<p class="fl-empty">'+say("Активных заказов на сегодня нет","Бүгінге белсенді тапсырыс жоқ")+'</p>':assembly?bench(items):items.slice(0,style==="shop"?3:6).map(ticket).join("");
  return '<section class="fl-home"><div class="fl-cover">'+symbol(style)+'<small>'+esc(day)+'</small><h2>'+(S.role==="courier"?say("Доставка","Жеткізу"):say(name[1],name[2]))+'</h2></div><div class="fl-feed">'+content+'</div><button type="button" class="fl-all" data-a="hgo" data-t="orders" data-fd="t">'+say("Заказы на сегодня","Бүгінгі тапсырыстар")+' · '+items.length+'</button></section>';
}
BentoShell.home=function(){
  const widgets=native.home(), style=active();
  if(!style||LAYEDIT||RV.v||scrCfg("home")||!draw.T?.some(t=>t[0]==="orders"))return widgets;
  try{return workspace(style)+widgets}catch(e){eLog(e);return widgets}
};
document.addEventListener("click",event=>{
  const b=event.target.closest("[data-fl],[data-fl-next]");
  if(!b||!signed())return;
  if(b.hasAttribute("data-fl-next")){
    focusId=b.dataset.flNext;
    keepY(()=>draw());return;
  }
  const id=b.dataset.fl;
  if(id==="bento"){setV5("");return}
  const style=id==="fleur"?(prefs().style||"shop"):id;
  if(!Object.hasOwn(skins,style))return;
  STO.set(key(),JSON.stringify({enabled:true,style}));
  keepY(()=>{
    if(S.own&&thGet().v5==="b3")native.setV5("");
    else {applyTheme();draw()}
  });
});
document.addEventListener("change",e=>{
  if(!e.target.matches("[data-fl-tick]"))return;
  try{
    if(e.target.checked)sessionStorage.setItem(e.target.dataset.flTick,e.target.value);
    else sessionStorage.removeItem(e.target.dataset.flTick);
  }catch{}
});
sync()
})();

