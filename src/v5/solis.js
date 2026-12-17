(()=>{
 const glyphs={
 plus:'M5 12h14M12 5v14',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 van:'M3 17V5h11v12H8M14 9h4l3 4v4h-1M14 17h2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 shop:'M4 12v9h16v-9M3 10l2-7h14l2 7q-3 5-6 0-3 5-6 0-3 5-6 0M9 21v-6h6v6'
 };
 const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="'+glyphs[k]+'"/></svg>';
 const mark='<svg aria-hidden="true" viewBox="-22 -22 44 44" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.3">'+Array.from({length:6},(_,i)=>'<ellipse cx="0" cy="-8" rx="6" ry="12" transform="rotate('+i*60+')"/>').join('')+'</svg>';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const money=n=>Number(n).toLocaleString('ru-RU')+' ₸';
 const txt=(k)=>k?['Жаңа','Жиналуда','Дайын','Жолда','Берілді','Жойылды']:['Новый','В сборке','Готов','В пути','Выдан','Отменён'];
 const badge=(o,k)=>'<span class="sbadge st'+o.st+'">'+txt(k)[o.st]+'</span>';
 const thumb=(o)=>o.src?'<img alt="'+esc(o.bn)+'" src="'+esc(o.src)+'">':mark;
 function hero({rows,selected,date,name,kk,nav=''}){
  const t=(a,b)=>kk?b:a;
  const jobs=rows.filter(o=>o.st<4).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
  const sum=rows.filter(o=>o.st!==5).reduce((v,o)=>v+o.price,0);
  const stats=[[money(sum),t('Сумма заказов','Тапсырыстар сомасы')],[jobs.length,t('В работе','Жұмыста')],[rows.filter(o=>o.st===4).length,t('Выдано','Берілді')]];
  return `<div class="shero">${nav}<div class="swrap">
   <div class="sintro"><div class="sdate">${esc(date)}<i></i>${t('Сегодня','Бүгін')}</div>
   <h1>${t('Смена','Ауысым')} <em>${esc(name)}</em></h1>
   <div class="smetrics">${stats.map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('')}</div></div>
   <div class="srail"><div class="srailtitle">${icon('clock')}<strong>${t('На сегодня','Бүгінге')}</strong><span>${jobs.length}</span></div>
    <div class="sslots">${jobs.map(o=>`<button type="button" class="slot ${o.alert?"urgent":""} ${selected===o.id?'sel':''}" data-a="det" data-id="${esc(o.id)}"><span class="smini">${thumb(o)}</span><span><b>${esc(o.time||'—')}</b><small>${o.alert?esc(o.alert):"№ "+esc(o.no)}</small></span></button>`).join('')||t('Все заказы закрыты','Барлық тапсырыс жабылды')}</div>
   </div></div></div>`;
 }
 function row(o,selected,kk){
  return `<button type="button" class="srow ${selected===o.id?'sel':''} ${o.st>=4?'sclosed':''}" data-a="det" data-id="${esc(o.id)}">
    <span class="sphoto">${thumb(o)}</span><span class="sname"><strong>${esc(o.bn)}</strong><small>№ ${esc(o.no)} · ${esc(o.client)}</small></span>
    <span class="swhen">${icon(o.dv?'van':'shop')}${esc(o.time||'—')}</span>
    ${badge(o,kk)}<b class="scost">${money(o.price)}</b>
   </button>`
 }
 // Reads the branch-scoped list during draw(). Navigation and all mutations stay in POSY.
 function workspace(){
   const date=today(), kk=LANG==='kk', t=(a,b)=>kk?b:a;
   const rows=O.filter(o=>o.date===date && +o.st!==5).map(o=>{
     const image=(+o.st>=2 && o.rimg)||o.img;
     return {id:o.id,no:oNo(o),bn:o.bn||t('Заказ','Тапсырыс'),client:o.client||t('Без имени','Аты жоқ'),
       st:+o.st,time:o.time,dv:o.dv,price:(+o.p||0)+(+o.fee||0),
       src:typeof image==='string'?bu(image):'',alert:oLate(o)?t('Просрочен','Кешікті'):''}
   });
   const open=rows.filter(o=>o.st<4).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
   const selected=open[0]?.id;
   const top=hero({rows,selected,kk,date:new Date().toLocaleDateString(kk?'kk-KZ':'ru-RU',{weekday:'long',day:'numeric',month:'long'}),name:SH.name||CFG.name||'Posy'});
   return `<section class="sol">${top}
    <div class="stitle"><h2>${t('Ближайшие заказы','Келесі тапсырыстар')}</h2>
    <button type="button" class="sprimary" data-a="new">${icon('plus')}${t('Новый заказ','Жаңа тапсырыс')}</button></div>
    ${open.slice(0,5).map(o=>row(o,selected,kk)).join('')||'<p>'+t('Нет активных заказов на сегодня','Бүгін белсенді тапсырыс жоқ')+'</p>'}
    <button type="button" class="sall" onclick="v5.go('')">${t('Все заказы','Барлық тапсырыстар')}</button>
   </section>`;
 }
 V5SH.solis={...BentoShell,id:'v5solis',home(){
   const original=BentoShell.home();
   if(!own()||LAYEDIT||RV.v)return original;
   try{return workspace()+original}catch(error){console.warn(error);return original}
 }};
})();
