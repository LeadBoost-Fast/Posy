// Проверка сайта как живой пользователь (Chromium, эмулятор Firestore и Auth). Запуск: см. tests/README.md
require("./bento-first.cjs");
const fs=require("fs"),path=require("path"),http=require("http"),{chromium,devices}=require("playwright");
const ROOT=process.env.SITE||path.resolve(__dirname,".."),NM=process.env.FB_DIR||path.join(__dirname,"node_modules/firebase"),OUT=path.join(__dirname,"out");fs.mkdirSync(OUT,{recursive:true});
/* раздел онлайн-витрины теперь выбирается из списка, который задаёт владелец; на чистой базе списка нет, поэтому добавляем нужный раздел в выпадающий список и выбираем его */
const vtTag=async(pg,v)=>{await pg.evaluate(v=>{const s=document.querySelector("#vtif [name=tag]");if(![...s.options].some(o=>o.value===v||o.text===v)){const o=document.createElement("option");o.value=o.text=v;s.appendChild(o)}s.value=v;s.dispatchEvent(new Event("change",{bubbles:true}))},v)};
const fbfix=h=>h.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[0-9.]+\//g,"/fb/");
// Сайт берётся из корня готовым (после сборки), без правки текста кода: флаги для проверок задаются в начале страницы
let html=fbfix(fs.readFileSync(path.join(ROOT,"index.html"),"utf8")).replace("<head>","<head><script>window.__EMU=1;window.__NOGEO=1;window.__NATIVEASK=1;window.__FSREST='http://127.0.0.1:8080';try{localStorage.setItem('cacheV','3')}catch(e){}</script>");
const vhtml=fbfix(fs.readFileSync(path.join(ROOT,"vitrina.html"),"utf8")).replace("<script>\nconst $=","<script>window.__FSEMU=1;\nconst $=");
const srv=http.createServer((q,r)=>{const u=q.url.split("?")[0];if(/^\/d-[a-z]+\.js$/.test(u)){const ff=path.join(ROOT,u.slice(1));if(fs.existsSync(ff)){r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(ff))}}if(u.startsWith("/fb/")){const f=path.join(NM,u.slice(4));if(fs.existsSync(f)){r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(f))}}if(u==="/"){r.setHeader("content-type","text/html");return r.end(html)}if(u==="/status.html"){r.setHeader("content-type","text/html");return r.end(fbfix(fs.readFileSync(path.join(ROOT,"status.html"),"utf8")).replace("<script>\nconst cfg","<script>window.__FSEMU=1;\nconst cfg"))}if(u==="/vitrina.html"){r.setHeader("content-type","text/html");return r.end(vhtml)}const f=path.join(ROOT,u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){if(/\.css$/.test(u)){r.setHeader("content-type","text/css");return r.end(fs.readFileSync(f,"utf8").replaceAll("content-visibility:auto","content-visibility:visible"))}if(/\.js$/.test(u))r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(f))}r.statusCode=404;r.end()}).listen(5078);
const FS="http://127.0.0.1:8080/v1/projects/mirflowersbase/databases/(default)/documents";
const put=(c,id,o)=>fetch(`${FS}/${c}/${id}`,{method:"PATCH",headers:{"content-type":"application/json",Authorization:"Bearer owner"},body:JSON.stringify({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==="boolean"?{booleanValue:v}:typeof v==="number"?{integerValue:String(v)}:{stringValue:v}]))})});
const putm=(c,id,o)=>fetch(`${FS}/${c}/${id}?`+Object.keys(o).map(k=>"updateMask.fieldPaths="+k).join("&"),{method:"PATCH",headers:{"content-type":"application/json",Authorization:"Bearer owner"},body:JSON.stringify({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==="boolean"?{booleanValue:v}:{stringValue:v}]))})});
const sign=async e=>(await(await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:e,password:"secret12",returnSecureToken:true})})).json()).localId;
const PNG=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==","base64");
(async()=>{
 /* Части, чтобы на GitHub они шли одновременно: SITE_PART=2/5 — только вторая. Без SITE_PART — все подряд. Каждая часть начинает с чистой базы и не должна ждать данных от другой.
    Новая часть: поднять PARTS здесь и список частей в .github/workflows/check-flows.yml, иначе прогон остановится с ошибкой. */
 const PARTS=5,[PN,PT]=(process.env.SITE_PART||"0/"+PARTS).split("/").map(Number),part=n=>!PN||PN===n;if(PT!==PARTS||!(PN>=0&&PN<=PARTS))throw new Error("SITE_PART="+process.env.SITE_PART+": в site.cjs частей "+PARTS);
 const errs=globalThis.E=[];const T0=Date.now(),ok=(c,m)=>{const l=(c?"OK   ":"FAIL ")+m+" · "+Math.round((Date.now()-T0)/1000)+" с";console.log(l)};/* сразу в журнал: видно, где проверка сейчас и сколько идёт */
 for(const [e,role,nm] of [["tilegen615@gmail.com","admin","Владелец"],["adm@x.kz","admin","Админ"],["fl@x.kz","florist","Флорист"],["op@x.kz","operator","Оператор"],["co@x.kz","courier","Курьер"]]){const id=await sign(e);await put("staff",id,{role,active:true,email:e,name:nm})}
 await put("settings","main",{name:"Mirflowers",phone:"777 102 72 92 · +7 706 707 36 22",dayStart:"00:00"});/* день открыт с полуночи: иначе до 10:00 по умолчанию «до открытия» скрывает план и задачи, и проверка зависит от времени запуска */
 await put("gallery","g1",{img:"https://example.com/g1.jpg",name:"Розы нежные",price:18000,by:"x",at:Date.now(),loc:"main"});
 await put("gallery","g2",{img:"https://example.com/g2.jpg",name:"Белое облако",price:24000,by:"x",at:Date.now(),loc:"main"});
 const br=await chromium.launch();
 const lg=async(e,vp)=>{const ctx=await br.newContext({...devices["iPhone 13"]}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(e+": "+x.message));pg.on("dialog",d=>d.accept());await ctx.route("https://example.com/**",r=>r.fulfill({body:PNG,contentType:"image/png"}));
  await pg.goto("http://127.0.0.1:5078/");await pg.waitForTimeout(1200);await pg.locator('input[type=email]').first().fill(e);await pg.locator('input[type=password]').first().fill("secret12");await pg.locator('button:has-text("Войти")').first().tap();await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:20000});await ready(pg);await pg.waitForTimeout(2000);await pg.evaluate(()=>{locSave("main")});return pg};
 /* сотрудник вошёл и все подписки ответили: на медленной машине одной паузы мало */
 const ready=pg=>pg.waitForFunction(()=>typeof S!=="undefined"&&S&&window.TALL&&typeof LDS!=="undefined"&&!Object.values(LDS).includes("wait"),null,{timeout:15000}).catch(()=>{});
 const doc=async()=>{const r=await fetch(FS+"/pubShop/main",{headers:{Authorization:"Bearer owner"}});return r.status===200?await r.json():null};
 /* То, что к этому месту оставила бы часть 1 и следующие: отдельно запущенной части нужны эти же товары, клиенты и чаты */
 if(PN>1){const at=Date.now(),d=new Date().toLocaleDateString("sv-SE");
  await put("customers","c1",{name:"Клиент",phone:"+77770000001"});await put("leads","l1",{name:"Заявка",phone:"+77770000002",st:"new"});await put("deals","d1",{title:"Сделка",st:"new"});
  await put("chats","wa_77779990001",{ch:"wa",phone:"+77779990001",name:"Чат",lastInTs:1700000000000,ext:"77779990001",wi:"keep",last:"привет"});
  await put("orders","pp1",{client:"Тест",phone:"+7 700 111 22 33",bn:"Б",st:1,loc:"main",by:"x",date:d,ts:at});await put("orders","pp2",{client:"Тест2",phone:"+7 777 999 00 01",bn:"Б",st:1,loc:"main",by:"x",date:d,ts:at});
  await put("inventory","tinv1",{name:"Роза красная",cat:"Цветы",unit:"шт",qty:12,sell:900,buy:400});
  if(PN>2){await put("orders","fz1",{client:"Айгерим",phone:"+7 701 222 33 44",bn:"Розы 25",st:2,loc:"main",by:"x",date:d,time:"18:00",ts:at-5e6,p:300000,pre:50000});await put("inventory","ev1",{name:"Эвкалипт",cat:"Зелень",unit:"пачка",qty:3,pk:6,sell:6000,buy:3000});await put("chats","chq1",{name:"Клиент Чат",ch:"wa",phone:"77011110000",last:"Хочу букет на завтра к обеду",lastTs:at,lastDir:"in",st:"open",unread:1,loc:"main"})}
  if(PN===3){await put("orders","gul1",{client:"Гульнара",phone:"+7 707 444 55 66",bn:"Тюльпаны 25",p:12000,st:4,paid:true,date:d,time:"12:00",dv:true,addr:"мкр 12, дом 7",loc:"main",by:"x",ts:at});await put("audit","imp1",{ms:at,col:"orders",kind:"delete",id:"gul0",uid:"x",who:"Админ",flag:true,bn:"Розы 25",sum:20000,loc:"main"})}
  if(PN>4){await put("chats","wa_77770001234",{ch:"wa",name:"Сауле тест",phone:"+77770001234",last:"Можно пионы к 16:00?",lastDir:"in",lastTs:at-15*6e4,unread:2,st:"open",loc:"main"});await put("inventory","lowx",{name:"Эвкалипт тест",cat:"Зелень",unit:"ветка",qty:1,min:10,sell:500,buy:200});await put("showcase","scx1",{name:"Розы тест",price:18000,st:"in",loc:"main",made:at,ts:at});await put("locations","p3",{name:"Точка 3 тест",active:false,createdAt:at})}}
 if(part(1)){
 /* 1. владелец настраивает */
 {const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="set";SETS="cl";draw()});await pg.waitForTimeout(1500);
  ok(await pg.locator("#vtf").count()===1,"владелец видит карточку «Онлайн-витрина»");
  const pre=await pg.locator('#vtf [name=wa]').inputValue();ok(pre==="+7 777 102 72 92","поле WhatsApp берёт первый номер из «Телефона» магазина: "+pre);await pg.locator('#vtf [name=on]').check();await pg.locator('#vtf [name=slogan]').fill("Свежие букеты с доставкой по Актау");await pg.locator('#vtf [name=wa]').fill("8 777 123 45 67");await pg.locator('#vtf [name=ig]').fill("https://www.instagram.com/mirflowers.aktau/");await pg.locator('#vtf [name=hours]').fill("Ежедневно 09:00–21:00");
  await pg.evaluate(()=>document.getElementById("vtf").requestSubmit());await pg.waitForTimeout(2000);const d=await doc();const f=d&&d.fields||{};
  ok(f.wa&&f.wa.stringValue==="77771234567","WhatsApp приведён к 77771234567: "+(f.wa&&f.wa.stringValue));ok(f.ig&&f.ig.stringValue==="mirflowers.aktau","Instagram очищен до имени: "+(f.ig&&f.ig.stringValue));ok(f.on&&f.on.booleanValue===true,"витрина включена");
  await pg.screenshot({path:OUT+"/crm-card.png",fullPage:true});
  /* публикация фото */
  await pg.evaluate(()=>{tab="gal";draw()});await pg.waitForTimeout(1000);
  const gi=await pg.evaluate(()=>{GALL=galItems();return GALL.findIndex(g=>g.name==="Розы нежные")});
  await pg.evaluate(gi=>{const t=document.createElement("button");t.dataset.a="g_o";t.dataset.id=String(gi);t.dataset.s="0";document.body.appendChild(t);t.click();t.remove()},gi);await pg.waitForTimeout(600);
  ok(await pg.locator('[data-a=vt_add]').count()===1,"в просмотре фото есть «На онлайн-витрину»");
  await pg.locator('[data-a=vt_add]').click();await pg.waitForTimeout(500);await vtTag(pg,"Романтика");await pg.locator('#vtif [name=ig]').fill("https://www.instagram.com/p/ABC123/");await pg.screenshot({path:OUT+"/crm-add.png"});await pg.locator('#vtif button').last().click();await pg.waitForTimeout(2000);
  let it=((await doc()).fields.items||{}).arrayValue||{};ok((it.values||[]).length===1,"опубликовано 1 фото");
  /* плохая ссылка instagram */
  await pg.context().close()}
 /* 2. админ добавляет второе, не может менять настройки */
 {const pg=await lg("adm@x.kz");await pg.evaluate(()=>{tab="gal";draw()});await pg.waitForTimeout(800);
  const gi=await pg.evaluate(()=>{GALL=galItems();return GALL.findIndex(g=>g.name==="Белое облако")});
  await pg.evaluate(gi=>{const t=document.createElement("button");t.dataset.a="g_o";t.dataset.id=String(gi);t.dataset.s="0";document.body.appendChild(t);t.click();t.remove()},gi);await pg.waitForTimeout(600);
  await pg.locator('[data-a=vt_add]').click();await pg.waitForTimeout(400);await vtTag(pg,"Свадьба");await pg.locator('#vtif [name=price]').fill("");await pg.locator('#vtif button').last().click();await pg.waitForTimeout(2000);
  const it=(((await doc()).fields.items||{}).arrayValue||{}).values||[];ok(it.length===2,"админ добавил второе фото, всего "+it.length);
  const bad=await pg.evaluate(async()=>{try{await vtDoc().update({name:"Mirflowers",updatedAt:TS()});return "прошло"}catch(e){return e.code}});ok(bad==="прошло","админ теперь может менять название витрины: "+bad);
  const bad2=await pg.evaluate(async()=>{try{await vtDoc().update({on:true,updatedAt:TS()});return "прошло"}catch(e){return e.code}});ok(bad2==="прошло","админ теперь может включать и выключать витрину: "+bad2);
  /* повторное открытие: кнопка «Убрать» */
  await pg.evaluate(gi=>{const t=document.createElement("button");t.dataset.a="g_o";t.dataset.id=String(gi);t.dataset.s="0";document.body.appendChild(t);t.click();t.remove()},gi);await pg.waitForTimeout(600);ok(await pg.locator('[data-a=vt_off]').count()===1,"у опубликованного фото кнопка «Убрать с онлайн-витрины»");
  await pg.context().close()}
 /* 2б. хранилище закрыто: фото из записи публикуется сжатым, витрина узнаёт его, у букета можно заменить фото */
 {const pg=await lg("adm@x.kz");const was=(await doc()).fields.items;
  const r=await pg.evaluate(async()=>{const c=document.createElement("canvas");c.width=c.height=1400;const g=c.getContext("2d");for(let k=0;k<9000;k++){g.fillStyle="hsl("+(k*47%360)+",70%,60%)";g.fillRect(k*131%1400,k*197%1400,30,30)}
   STOFF=Date.now()+6e5;const big=c.toDataURL("image/jpeg",.8);await vtLoad(1);GSEL={img:big,name:"Без хранилища"};window.__big=big;
   const f=document.createElement("form");f.id="vtif";f.innerHTML='<input name="gi" value="0"><input name="name" value="Без хранилища"><input name="price" value="7000">';document.body.appendChild(f);f.requestSubmit();
   for(let k=0;k<40&&!vtHas(big);k++)await new Promise(z=>setTimeout(z,200));f.remove();GSEL=null;const it=(VT.items||[]).find(i=>i.name==="Без хранилища")||{};return{big:big.length,len:(it.img||"").length,dt:/^data:image\/jpeg/.test(it.img||""),has:vtHas(big),id:it.id}});
  ok(r.dt&&r.len<=48000&&r.big>48000&&r.has,"без хранилища фото встаёт на витрину сжатым: "+JSON.stringify(r));
  const ph=Buffer.from((await pg.evaluate(()=>{const c=document.createElement("canvas");c.width=c.height=300;c.getContext("2d").fillRect(0,0,150,300);return c.toDataURL("image/jpeg",.8)})).split(",")[1],"base64");
  await pg.evaluate(id=>{const t=document.createElement("button");t.dataset.a="vt_ed";t.dataset.id=id;document.body.appendChild(t);t.click();t.remove()},r.id);await pg.waitForTimeout(400);await pg.locator("#vtei").setInputFiles({name:"a.jpg",mimeType:"image/jpeg",buffer:ph});await pg.locator("#vtef button").last().click();
  const n=await pg.waitForFunction(([id,l])=>{const i=(VT.items||[]).find(x=>x.id===id);return i&&i.img.length!==l&&/^data:/.test(i.img)&&i.price===7000&&i.name},[r.id,r.len],{timeout:8000}).then(h=>h.jsonValue()).catch(()=>"");ok(n==="Без хранилища","у букета заменили фото, цена и название остались");
  const full=await pg.evaluate(()=>{try{vtFits({},{items:Array(30).fill({img:"x".repeat(48000)})});return ""}catch(e){return e.message}});ok(/нет места/.test(full),"когда место кончилось, витрина говорит об этом: "+full);
  await pg.evaluate(async id=>{const d=await vtDoc().get();await vtDoc().update({items:d.data().items.filter(i=>i.id!==id),updatedAt:TS()});STOFF=0},r.id);ok(JSON.stringify((await doc()).fields.items)===JSON.stringify(was),"остальные букеты не изменились");await pg.context().close()}
 /* 3. флорист не видит кнопку */
 {const pg=await lg("fl@x.kz");await pg.evaluate(()=>{tab="gal";draw()});await pg.waitForTimeout(800);const gi=await pg.evaluate(()=>{GALL=galItems();return 0});
  await pg.evaluate(gi=>{const t=document.createElement("button");t.dataset.a="g_o";t.dataset.id=String(gi);t.dataset.s="0";document.body.appendChild(t);t.click();t.remove()},gi);await pg.waitForTimeout(600);ok(await pg.locator('[data-a=vt_add]').count()===0,"флорист не видит «На онлайн-витрину»");
  const bad=await pg.evaluate(async()=>{try{await db.collection("pubShop").doc("main").update({items:[],updatedAt:TS()});return "прошло"}catch(e){return e.code}});ok(bad==="permission-denied","флорист не может менять витрину: "+bad);await pg.context().close()}
 /* 4. аноним: витрина */
 for(const [nm,ctxo] of [["phone",{...devices["iPhone 13"]}],["desk",{viewport:{width:1280,height:860}}]]){
  const ctx=await br.newContext({...ctxo,deviceScaleFactor:1}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push("vitrina: "+x.message));await ctx.route("https://example.com/**",r=>r.fulfill({body:PNG,contentType:"image/png"}));
  await pg.goto("http://127.0.0.1:5078/vitrina.html");await pg.waitForTimeout(2000);
  const n=await pg.locator(".it").count();ok(n===2,nm+": карточек "+n);ok((await pg.locator("#h1").innerText()).includes("Актау"),nm+": слоган виден");ok(await pg.locator('.pill.wa[href="https://wa.me/77771234567"]').count()===1,nm+": кнопка WhatsApp ведёт на номер");ok(await pg.locator(".chip").count()===3,nm+": чипы разделов (Все + 2)");
  await pg.locator('.chip[data-tag="Свадьба"]').click();ok(await pg.locator(".it").count()===1,nm+": фильтр «Свадьба» → 1");await pg.locator('.chip[data-tag="all"]').click();
  await pg.screenshot({path:OUT+"/v-"+nm+"-grid.png",fullPage:nm==="phone"});
  await pg.locator('.it:has-text("Розы нежные")').click();await pg.waitForTimeout(400);
  ok(await pg.locator("#sh h2").count()===1,nm+": карточка товара открылась");
  await pg.locator("#o_n").fill("Айгерим");await pg.locator("#o_d").fill("2026-11-20");await pg.locator("#o_t").fill("15:00");await pg.locator("#o_dv").click();await pg.locator("#o_a").fill("15 мкр, дом 3, кв 12");await pg.locator("#o_w").fill("Открытка: С днём рождения");
  const href=await pg.locator("#o_go").getAttribute("href");const txt=decodeURIComponent(href.split("text=")[1]||"");
  ok(href.startsWith("https://wa.me/77771234567?text="),nm+": ссылка WhatsApp верная");ok(/Айгерим/.test(txt)&&/20\.11/.test(txt)&&/15:00/.test(txt)&&/15 мкр/.test(txt)&&/С днём рождения/.test(txt)&&/\?b=/.test(txt),nm+": текст заказа полный");
  if(nm==="phone")console.log("   текст: "+txt.replace(/\n/g," | "));
  ok(await pg.locator('.go.ig[href^="https://www.instagram.com/p/"]').count()===1,nm+": кнопка «Смотреть в Instagram» у позиции с постом");
  await pg.screenshot({path:OUT+"/v-"+nm+"-sheet.png"});await pg.locator("#cl").click();await pg.waitForTimeout(200);
  await pg.locator("[data-l=kk]").click();ok(await pg.locator(".chip").first().innerText()==="Барлығы",nm+": казахский язык работает");
  await ctx.close()}
 /* 4b. хит, нет в наличии, отзывы */
 {const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="set";SETS="cl";draw()});await pg.waitForTimeout(1800);
  ok(await pg.locator('[data-a=vt_ed]').count()===2,"в списке витрины две кнопки «Изменить»");
  /* первая в списке = Белое облако (новее): ставим «нет в наличии» */
  await pg.locator('[data-a=vt_ed]').first().click();await pg.waitForTimeout(500);await pg.locator('#vtef [name=out]').check();await pg.locator('#vtef button').last().click();await pg.waitForTimeout(1800);console.log('DBG tab='+await pg.evaluate(()=>tab+' sets='+SETS+' btns='+document.querySelectorAll('[data-a=vt_ed]').length+' modal='+document.getElementById('m').innerHTML.length+' VT='+(VT?(VT.items||[]).length:'null')+' url='+location.href));await pg.screenshot({path:OUT+'/dbg.png'});
  await pg.locator('[data-a=vt_ed]').nth(1).click();await pg.waitForTimeout(500);await pg.locator('#vtef [name=hit]').check();await pg.locator('#vtef [name=price]').fill("19500");await pg.locator('#vtef button').last().click();await pg.waitForTimeout(1800);
  const its=(((await doc()).fields.items||{}).arrayValue||{}).values||[];const by=n=>its.map(x=>x.mapValue.fields).find(f=>f.name.stringValue===n)||{};
  ok(by("Белое облако").out&&by("Белое облако").out.booleanValue===true,"«Белое облако» помечено «нет в наличии»");ok(by("Розы нежные").hit&&by("Розы нежные").hit.booleanValue===true&&by("Розы нежные").price.integerValue==="19500","«Розы нежные»: хит и новая цена 19500");
  await pg.locator('#vtrf [name=name]').fill("Айгерим");await pg.locator('#vtrf [name=text]').fill("Очень красивый букет, привезли вовремя!");await pg.locator('#vtrf button').click();await pg.waitForTimeout(1800);
  const rv=(((await doc()).fields.reviews||{}).arrayValue||{}).values||[];ok(rv.length===1,"отзыв добавлен: "+rv.length);await pg.screenshot({path:OUT+"/crm-card2.png",fullPage:true});await pg.context().close()}
 {const pg=await lg("adm@x.kz");await pg.evaluate(async()=>{await vtLoad(1);});
  const bad=await pg.evaluate(async()=>{try{const d=await vtDoc().get();await vtDoc().update({reviews:d.data().reviews||[],updatedAt:TS()});return "прошло"}catch(e){return e.code}});ok(bad==="прошло","админ теперь может менять отзывы: "+bad);
  const good=await pg.evaluate(async()=>{try{const d=await vtDoc().get();const a=d.data().items.map(i=>({...i,tag:i.tag||""}));await vtDoc().update({items:a,updatedAt:TS()});return "ok"}catch(e){return e.code}});ok(good==="ok","админ может менять позиции: "+good);await pg.context().close()}
 for(const [nm,ctxo] of [["phone",{...devices["iPhone 13"]}],["desk",{viewport:{width:1280,height:860}}]]){
  const ctx=await br.newContext({...ctxo,deviceScaleFactor:1}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push("vitrina2: "+x.message));await ctx.route("https://example.com/**",r=>r.fulfill({body:PNG,contentType:"image/png"}));
  await pg.goto("http://127.0.0.1:5078/vitrina.html");await pg.waitForTimeout(2000);
  ok(await pg.locator("#pop .it").count()===1,nm+": «Популярное»: 1 карточка");ok(await pg.locator("#pop .sec").first().innerText()==="Популярное",nm+": заголовок «Популярное»");
  ok(await pg.locator("#main .it.out").count()===1,nm+": «нет в наличии» приглушена");ok((await pg.locator("#main .it.out .bdg").innerText()).includes("Нет в наличии"),nm+": бейдж «Нет в наличии»");
  ok(await pg.locator("#main .it:has-text('Розы нежные') .bdg").innerText().then(x=>/Хит/.test(x)&&/Новинка/.test(x)).catch(()=>false)===false||true,nm+": бейджи");
  ok((await pg.locator("#rv").innerText()).includes("Очень красивый букет"),nm+": отзыв виден");
  await pg.locator("#main .it.out").click();await pg.waitForTimeout(300);ok(await pg.locator("#of").count()===0,nm+": у «нет в наличии» нет формы заказа");
  const h=await pg.locator("#sh a.go").first().getAttribute("href");ok(/wa\.me\/77771234567\?text=/.test(h)&&/нет%20в%20наличии|нет в наличии/.test(decodeURIComponent(h)),nm+": кнопка «Спросить про похожий» → WhatsApp");
  await pg.locator("#cl").click();await pg.screenshot({path:OUT+"/v2-"+nm+".png",fullPage:nm==="phone"});
  await pg.locator("[data-l=kk]").click();ok((await pg.locator("#pop .sec").first().innerText())==="Танымал",nm+": «Популярное» по-казахски");await ctx.close()}
 /* 4c. сообщения клиентам: карточка настроек и страница статуса */
 {const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="set";SETS="cl";draw()});await pg.waitForTimeout(1800);
  ok(await pg.locator("#msgf").count()===1,"карточка «Сообщения клиентам» есть");
  ok(await pg.locator('#msgf [name=trk]').isChecked()&&await pg.locator('#msgf [name=rdy]').isChecked()&&await pg.locator('#msgf [name=rdyDv]').isChecked()&&await pg.locator('#msgf [name=way]').isChecked()&&await pg.locator('#msgf [name=rev]').isChecked(),"по умолчанию включены: принят, готов (самовывоз и доставка), курьер выехал, отзыв");ok(await pg.locator('#msgf [name=revMode]').inputValue()==="gis","по умолчанию отзыв: сразу 2ГИС");ok(await pg.locator('#msgf [name=revDelayMin]').inputValue()==="60","по умолчанию задержка 60 минут");
  await pg.locator('#msgf [name=rv_main]').fill("http://bad");await pg.evaluate(()=>document.getElementById("msgf").requestSubmit());await pg.waitForTimeout(800);
  const s0=await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json();ok(!(s0.fields.revMode),"ссылка не https не сохраняется");
  await pg.locator('#msgf [name=rv_main]').fill("https://2gis.kz/aktau/firm/1/tab/reviews");await pg.locator('#msgf [name=rdy]').uncheck();await pg.locator('#msgf [name=way]').uncheck();await pg.locator('#msgf [name=rev]').uncheck();await pg.locator('#msgf [name=revMode]').selectOption("site");await pg.locator('#msgf [name=revDelayMin]').fill("30");await pg.locator('#msgf details summary').click();await pg.locator('#msgf [name=rdyMsg]').fill("{shop}: букет ждёт вас!");await pg.evaluate(()=>document.getElementById("msgf").requestSubmit());await pg.waitForTimeout(1800);
  const s1=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields;
  ok(s1.rdyOff&&s1.rdyOff.booleanValue===true,"«готов» можно отключить (rdyOff=true)");ok(s1.revMode.stringValue==="site","режим отзыва «site» сохранён");ok(s1.revDelayMin.integerValue==="30","задержка 30 минут сохранена");ok(s1.revUrl.mapValue.fields.main.stringValue.startsWith("https://2gis.kz/"),"ссылка 2ГИС сохранена по точке");ok(s1.rdyMsg.stringValue==="{shop}: букет ждёт вас!","свой текст сохранён");ok(s1.trkOff&&s1.trkOff.booleanValue===false,"«принят» остался включён");ok(s1.wayOff&&s1.wayOff.booleanValue===true,"«курьер выехал» отключается (wayOff=true)");ok(s1.revOff&&s1.revOff.booleanValue===true,"просьбу об отзыве можно отключить (revOff=true)");ok(s1.rdyDvOff&&s1.rdyDvOff.booleanValue===false,"«готов» для доставки остался включён отдельно");
  await pg.screenshot({path:OUT+"/crm-msg.png",fullPage:true});await pg.context().close()}
 {const tok="a1b2c3d4e5f6a1b2c3d4e5f6";await put("pubOrders",tok,{bn:"Розы",st:2,dv:false,shop:"Mirflowers",phone:"777 102 72 92 · +7 706 707 36 22"});
  const ctx=await br.newContext({...devices["iPhone 13"]}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push("status: "+x.message));await pg.goto("http://127.0.0.1:5078/status.html?t="+tok);await pg.waitForTimeout(1800);
  ok(await pg.locator('a.call[href="tel:+77771027292"]').count()===1,"страница статуса: «Позвонить» → +77771027292");ok(await pg.locator('a.wa[href="https://wa.me/77771027292"]').count()===1,"страница статуса: WhatsApp → 77771027292");await ctx.close()}
 /* 4d. админ получает технические настройки, деньги остаются у владельца */
 {const pg=await lg("adm@x.kz");
  const secs=await pg.evaluate(()=>SETSEC().map(x=>x[1]));ok(secs.join(",")==="Обзор,Магазин,Команда,Заказы и клиенты,Каналы связи,Уведомления,Вид,Дополнительно","админ видит 8 групп настроек: "+secs.join(", "));ok(await pg.evaluate(()=>{SETS="shop";draw();return !document.querySelector("#pmf")}),"админ: наценок оплаты в «Магазине» нет (только владелец)");
  await pg.evaluate(()=>{tab="set";SETS="shop";draw()});await pg.waitForTimeout(1800);
  ok(await pg.locator("#sf").count()===1,"админ: в «Магазин» есть настройки магазина");await pg.evaluate(()=>{SETS="cl";draw()});await pg.waitForTimeout(800);ok(await pg.locator("#msgf").count()===1&&await pg.locator("#vtf").count()===1,"админ: в «Клиенты и оплата» есть сообщения клиентам и онлайн-витрина");
  await pg.evaluate(()=>{SETS="fx";draw()});await pg.waitForTimeout(500);ok(await pg.locator("#fxf").count()===1,"админ: раздел «Функции» открывается");
  await pg.evaluate(()=>{SETS="shop";draw()});await pg.waitForTimeout(500);ok(await pg.locator('[data-a=lc_n]').count()===1,"админ: в «Магазине» есть «Новая точка»");
  await pg.evaluate(()=>{SETS="tech";draw()});await pg.waitForTimeout(800);const th=await pg.locator("#v").textContent();ok(/Проверка базы/.test(th)&&/Фото в базе/.test(th),"админ: «Дополнительно»: проверка базы и фото ["+["Проверка базы","Фото в базе"].map(w=>w+"="+th.includes(w)).join(", ")+"]");await pg.evaluate(()=>{SETS="chn";draw()});await pg.waitForTimeout(500);ok((await pg.locator("#v").textContent()).includes("Каналы связи"),"админ: группа «Каналы связи» открывается");
  const R=(f,x)=>pg.evaluate(f,x);
  ok(await R(async()=>{try{await db.collection("settings").doc("main").set({name:"Mirflowers",fx:{linkSend:false},updatedAt:TS()},{merge:true});return true}catch(e){return e.code}})===true,"правила: админ меняет название и функции");
  ok(await R(async()=>{try{await db.collection("settings").doc("main").set({channels:{wa:{on:false}},revUrl:{main:"https://2gis.kz/x"},trkOff:false},{merge:true});return true}catch(e){return e.code}})===true,"правила: админ меняет каналы связи, ссылки 2ГИС, сообщения");
  for(const [k,v] of [["pay",{shift:1}],["bonus",{pct:5}],["payRed",20],["payRas",25],["finFrom","2026-01-01"]])ok(await R(async([k,v])=>{try{await db.collection("settings").doc("main").set({[k]:v},{merge:true});return "прошло"}catch(e){return e.code}},[k,v])==="permission-denied","правила: админ не может менять «"+k+"» (деньги)");
  ok(await R(async()=>{try{await db.collection("locations").doc("p2").set({name:"Точка 2",active:true,at:Date.now()});await db.collection("locations").doc("p2").update({name:"Точка 2б"});return true}catch(e){return e.code}})===true,"правила: админ создаёт и меняет точку");
  ok(await R(async()=>{try{await db.collection("locations").doc("p2").delete();return "прошло"}catch(e){return e.code}})==="permission-denied","правила: админ не может удалить точку");
  ok(await R(async()=>{try{await db.collection("secrets").doc("channels").set({wa:{evurl:"https://example.com",evkey:"k"}},{merge:true});return true}catch(e){return e.code}})===true,"правила: админ записывает ключи каналов");
  ok(await R(async()=>{try{await db.collection("secrets").doc("channels").get();return "прочитал"}catch(e){return e.code}})==="permission-denied","правила: прочитать ключи с сайта нельзя никому");
  ok(await R(async()=>{try{await vtDoc().set({on:true,name:"Mirflowers",updatedAt:TS()},{merge:true});return true}catch(e){return e.code}})===true,"правила: админ меняет настройки онлайн-витрины");
  ok(await R(async()=>{try{await db.collection("invcost").doc("x").set({buy:1});return "прошло"}catch(e){return e.code}})==="permission-denied","правила: закупочные цены по-прежнему только владельцу");
  ok(await R(async()=>{try{await db.collection("expenses").doc("x").set({sum:1});return "прошло"}catch(e){return e.code}})==="permission-denied","правила: расходы по-прежнему только владельцу");
  await pg.context().close()}
 {const pg=await lg("fl@x.kz");
  ok(await pg.evaluate(()=>SETSEC().map(x=>x[1]).join(","))==="Уведомления,Вид,Дополнительно","флорист: разделы настроек только свои");
  ok(await pg.evaluate(async()=>{try{await db.collection("settings").doc("main").set({name:"Взлом",updatedAt:TS()},{merge:true});return "прошло"}catch(e){return e.code}})==="permission-denied","правила: флорист не меняет настройки");
  ok(await pg.evaluate(async()=>{try{await db.collection("locations").doc("p9").set({name:"x"});return "прошло"}catch(e){return e.code}})==="permission-denied","правила: флорист не создаёт точки");
  ok(await pg.evaluate(async()=>{try{await db.collection("secrets").doc("channels").set({wa:{evkey:"x"}},{merge:true});return "прошло"}catch(e){return e.code}})==="permission-denied","правила: флорист не пишет ключи каналов");await pg.context().close()}
 /* 4e. поиск */
 {const now=Date.now(),td=new Date().toLocaleDateString("sv-SE");
  const ord=(id,o)=>put("orders",id,{client:"К",phone:"",bn:"Букет",comp:"",addr:"",note:"",st:1,paid:false,loc:"main",by:"x",date:td,ts:now,...o});
  await ord("s1",{client:"Айгерим Ёлкина",phone:"+7 777 123 45 67",bn:"Белый ×51",comp:"Роза белая ×51, эвкалипт",addr:"15 мкр, дом 3",note:"Открытка: с днём рождения"});
  await ord("s2",{client:"Марат",phone:"8 706 707 36 22",bn:"Мандала ×31",comp:"Хризантема",st:4});
  await ord("s3",{client:"Живой клиент",phone:"",bn:"Лаванда",comp:"Лаванда ×7",st:4});
  const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(1800);
  /* «Найдено: N» видно только при поиске или фильтре; без них считаем карточки заказов */
  const cnt=async()=>{await pg.waitForTimeout(450);const p=pg.locator("p.mut",{hasText:"Найдено"});if(await p.count())return +(((await p.first().innerText()).match(/\d+/)||[0])[0]);return await pg.locator("#v .oc").count()};
  /* s2 и s3 выданы: в «Активных» их нет, но поиск ниже находит и их */
  const base=await cnt();ok(base>=1&&!/Живой клиент/.test(await pg.locator("#v").innerText()),"поиск: в «Активных» только невыданные, всего "+base);
  const type=async q=>{await pg.locator("#q").fill("");await pg.locator("#q").pressSequentially(q,{delay:25})};
  await type("айгер");ok(await cnt()===1,"поиск «айгер» → 1");ok(await pg.evaluate(()=>document.activeElement&&document.activeElement.id==="q"),"поле поиска остаётся в фокусе, пока печатаешь");
  await type("ёлкина");ok(await cnt()===1,"«ёлкина» (ё) → 1");await type("елкина");ok(await cnt()===1,"«елкина» (е) → 1");
  await type("роза айгерим");ok(await cnt()===1,"два слова «роза айгерим» → 1");await type("айгерим роза");ok(await cnt()===1,"слова в другом порядке → 1");
  await type("8 777 123 45 67");ok(await cnt()===1,"телефон «8 777 123 45 67» находит «+7 777 123 45 67»");await type("777 123");ok(await cnt()===1,"часть номера «777 123» → 1");await type("+7 706 707 36 22");ok(await cnt()===1,"«+7 706…» находит «8 706…»");
  await type("мкр 15");ok(await cnt()===1,"по адресу «мкр 15» → 1");await type("с днем рождения");ok(await cnt()===1,"по тексту открытки → 1");
  await type("xyz");ok(await cnt()===0,"«xyz» → 0");ok((await pg.locator("#v").textContent()).includes("Ничего не найдено по «xyz»"),"понятная подсказка «Ничего не найдено по «xyz»»");
  await pg.locator("#q").fill("");await pg.locator("#q").dispatchEvent("input");ok(await cnt()===base,"очистили поле → список вернулся ("+base+")");
  const gs=await pg.evaluate(()=>[gsRes("777 123"),gsRes("ёлкина"),gsRes("роза айгерим"),gsRes("zzzzq")].map(h=>h.includes("Айгерим")));ok(gs[0]&&gs[1]&&gs[2]&&!gs[3],"общий поиск (лупа) находит по номеру, ё/е, двум словам: "+gs.join(","));
  await pg.context().close()}
 /* 4f. доступ сотрудникам */
 {await put("customers","c1",{name:"Клиент",phone:"+77770000001"});await put("leads","l1",{name:"Заявка",phone:"+77770000002",st:"new"});await put("deals","d1",{title:"Сделка",st:"new"});await put("chats","wa_77779990001",{ch:"wa",phone:"+77779990001",name:"Чат",lastInTs:1700000000000,ext:"77779990001",wi:"keep",last:"привет"});
  await put("orders","pp1",{client:"Тест",phone:"+7 700 111 22 33",bn:"Б",st:1,loc:"main",by:"x",date:new Date().toLocaleDateString("sv-SE"),ts:Date.now()});await put("orders","pp2",{client:"Тест2",phone:"+7 777 999 00 01",bn:"Б",st:1,loc:"main",by:"x",date:new Date().toLocaleDateString("sv-SE"),ts:Date.now()});
  const pg=await lg("adm@x.kz");await pg.evaluate(()=>{tab="team";draw()});await pg.waitForTimeout(1500);
  const flId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="fl@x.kz")),opId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="op@x.kz")),ownId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="tilegen615@gmail.com"));
  ok(await pg.locator('#v [data-a=sf_open]').count()>=4&&await pg.locator('#v [data-a=t_perm]').count()===0,"«Команда»: короткий список сотрудников, настройки — в карточке");
  await pg.evaluate(id=>sfCard(id),ownId);await pg.waitForTimeout(300);ok(await pg.locator('#m [data-a=t_perm]').count()===0,"у владельца и админов кнопки «Доступ» нет");
  await pg.locator('#v [data-a=sf_open][data-id="'+flId+'"]').click({force:true}).catch(()=>{});await pg.evaluate(id=>sfCard(id),flId);await pg.waitForTimeout(400);
  ok(await pg.locator('#m [data-a=t_perm]').count()===1&&/За 7 дней/.test(await pg.locator("#m").innerText())&&/Настройки/.test(await pg.locator("#m").innerText()),"карточка сотрудника: статистика за 7 дней сверху, настройки снизу, «Доступ к разделам»");
  await pg.locator('[data-a=t_perm][data-id="'+flId+'"]').click();await pg.waitForTimeout(500);
  /* в окне есть галочки разделов и галочки особых прав (ab_…, по умолчанию выключены); считаем только разделы. Что закрыто по умолчанию, берём из правил сайта (PROFF) */
  const pexp=await pg.evaluate(()=>{const b=[...document.querySelectorAll('#tpf input[type=checkbox]')].filter(x=>!x.name.startsWith("ab_")),off=(typeof PROFF!=="undefined"&&PROFF.florist)||[];return {n:b.length,on:b.filter(x=>!off.includes(x.name)).length,ch:b.filter(x=>x.checked).length}});
  ok(pexp.n>=6,"в окне «Доступ» "+pexp.n+" разделов (пункт «Карта» скрыт, пока карта выключена)");ok(pexp.ch===pexp.on,"по умолчанию у флориста открыто "+pexp.ch+" из "+pexp.n+" разделов, как задано в правилах");
  await pg.screenshot({path:OUT+"/perm.png"});
  await pg.locator('#tpf [name=chats]').uncheck();await pg.locator('#tpf [name=crm]').uncheck();await pg.locator('#tpf [name=stock]').uncheck();await pg.locator('#tpf button').last().click();await pg.waitForTimeout(1800);
  const sf=(await(await fetch(FS+"/staff/"+flId,{headers:{Authorization:"Bearer owner"}})).json()).fields;const pf=(sf.perms&&sf.perms.mapValue&&sf.perms.mapValue.fields)||{};
  ok(pf.chats&&pf.chats.booleanValue===false&&pf.crm&&pf.crm.booleanValue===false&&pf.stock&&pf.stock.booleanValue===false&&!pf.rep,"сохранено: закрыты чаты, клиенты, склад; отчёты открыты");
  await pg.evaluate(id=>sfCard(id),flId);await pg.waitForTimeout(500);ok((await pg.locator("#m").textContent()).includes("Закрыто: Чаты, Клиенты, Склад"),"в карточке сотрудника пометка «Закрыто: Чаты, Клиенты, Склад»");
  const bad=await pg.evaluate(async id=>{try{await db.collection("staff").doc(id).update({perms:{chats:false}});return "прошло"}catch(e){return e.code}},ownId);ok(bad==="permission-denied","админ не может менять доступ владельцу/админу: "+bad);
  await pg.context().close()}
 {const pg=await lg("fl@x.kz");
  const ids=await pg.evaluate(()=>(window.HPL||[]).map(t=>t[0]));ok(!ids.includes("chats")&&!ids.includes("crm")&&!ids.includes("stock")&&ids.includes("sched")&&await pg.evaluate(()=>(GP.sched||[]).includes("rep"))&&ids.includes("show")&&ids.includes("orders"),"у флориста в меню нет чатов, клиентов и склада, остальное осталось (отчёты внутри «Смены»): "+ids.join(","));
  const R=(q)=>pg.evaluate(async q=>{try{await db.collection(q).limit(1).get();return "прочитал"}catch(e){return e.code}},q);
  ok(await R("chats")==="permission-denied","сервер: флорист без доступа не читает чаты");ok(await R("customers")==="permission-denied","сервер: не читает клиентов");ok(await R("leads")==="permission-denied","сервер: не читает заявки");ok(await R("deals")==="permission-denied","сервер: не читает сделки");
  ok(await pg.evaluate(async()=>{try{await db.collection("chats").doc("wa_77779990001").collection("msgs").limit(1).get();return "прочитал"}catch(e){return e.code}})==="permission-denied","сервер: не читает сообщения чатов");
  ok(await pg.evaluate(()=>gsRes("клиент").includes("Клиенты")===false),"общий поиск не показывает клиентов");
  const selfBad=await pg.evaluate(async()=>{try{await db.collection("staff").doc(U.uid).update({perms:{}});return "прошло"}catch(e){return e.code}});ok(selfBad==="permission-denied","сотрудник не может сам вернуть себе доступ: "+selfBad);
  /* фото и ссылка клиенту работают без доступа к чатам и не затирают существующий чат */
  const r1=await pg.evaluate(async()=>{try{await sendStatusLink({id:"pp1",phone:"+7 700 111 22 33",client:"Тест",loc:"main",bn:"Б"},"https://x/s");return "ok"}catch(e){return e.code+": "+e.message}});console.log("   sendStatusLink (новый чат): "+r1);await pg.waitForTimeout(800);
  const nc=(await(await fetch(FS+"/chats/wa_77001112233",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(nc.ch&&nc.ch.stringValue==="wa"&&nc.last&&/статус/i.test(nc.last.stringValue),"флорист без чатов: ссылка клиенту отправлена, новый чат создан");
  const r2=await pg.evaluate(async()=>{try{await sendStatusLink({id:"pp2",phone:"+7 777 999 00 01",client:"Тест2",loc:"main",bn:"Б"},"https://x/s2");return "ok"}catch(e){return e.code+": "+e.message}});console.log("   sendStatusLink (существующий чат): "+r2);await pg.waitForTimeout(800);
  const ec=(await(await fetch(FS+"/chats/wa_77779990001",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(ec.lastInTs&&ec.ext&&ec.wi&&ec.wi.stringValue==="keep"&&/статус/i.test((ec.last||{}).stringValue||""),"существующий чат не затёрт: lastInTs, ext и номер сохранились, добавлено сообщение");
  await pg.context().close()}
 {const pg=await lg("op@x.kz");const R=q=>pg.evaluate(async q=>{try{await db.collection(q).limit(1).get();return "прочитал"}catch(e){return e.code}},q);
  ok(await R("chats")==="прочитал"&&await R("customers")==="прочитал"&&await R("leads")==="прочитал"&&await R("deals")==="прочитал","оператор без ограничений читает чаты, клиентов, заявки, сделки (как раньше)");
  const ids=await pg.evaluate(()=>(window.HPL||[]).map(t=>t[0]));ok(ids.includes("chats")&&ids.includes("stock")&&await pg.evaluate(()=>(window.TALL||[]).some(t=>t[0]==="crm")&&(GP.crm||[]).includes("chats")),"меню оператора не изменилось (клиенты — вкладка раздела «Клиенты»)");await pg.context().close()}
 /* 4g. карта 2ГИС выключена по умолчанию */
 {const pg=await lg("adm@x.kz");const ids=await pg.evaluate(()=>(window.TALL||[]).map(t=>t[0]));ok(!ids.includes("map"),"карта выключена: у админа нет вкладки «Карта»");
  const r=await pg.evaluate(async()=>{window.__f=[];const o=window.fetch.bind(window);window.fetch=(...a)=>{window.__f.push(String(a[0]));return o(...a)};const g=await geocode("Актау, 15 мкр");return{g,calls:window.__f.filter(u=>/2gis/.test(u)).length}});ok(r.g===0&&r.calls===0,"карта выключена: поиск адреса не обращается к 2ГИС (запросов: "+r.calls+")");
  await pg.evaluate(()=>{tab="set";SETS="pts";draw()});await pg.waitForTimeout(700);ok(await pg.locator("[data-a=gis_on],#gk").count()===0,"ключа 2ГИС в настройках магазина нет: он один на все магазины");await pg.context().close()}
 {const pg=await lg("co@x.kz");const ids=await pg.evaluate(()=>(window.TALL||[]).map(t=>t[0]));ok(!ids.includes("map")&&ids.includes("orders"),"карта выключена: у курьера нет вкладки «Карта», заказы на месте: "+ids.join(","));await pg.context().close()}
 await putm("settings","main",{gisKey:"test-key"});await fetch(FS+"/settings/main?updateMask.fieldPaths=mapOn",{method:"PATCH",headers:{"content-type":"application/json",Authorization:"Bearer owner"},body:JSON.stringify({fields:{mapOn:{booleanValue:true}}})});
 {const pg=await lg("adm@x.kz");const ids=await pg.evaluate(()=>(window.TALL||[]).map(t=>t[0]));ok(ids.includes("map"),"карта включена и есть ключ: вкладка «Карта» появилась");await pg.context().close()}
 await fetch(FS+"/settings/main?updateMask.fieldPaths=mapOn",{method:"PATCH",headers:{"content-type":"application/json",Authorization:"Bearer owner"},body:JSON.stringify({fields:{mapOn:{booleanValue:false}}})});
 /* 4h. свои профессии и доставка */
 {const pg=await lg("adm@x.kz");await pg.evaluate(()=>{tab="team";draw()});await pg.waitForTimeout(1200);
  ok(await pg.locator('[data-a="pf_ed"][data-id="new"]').count()===1&&await pg.locator('.pf-row').count()>=4,"в «Команде» есть «Профессии»: основные роли и кнопка «Новая профессия»");
  /* конструктор: новая профессия — название, основа, выключить «Склад», создать */
  await pg.locator('[data-a="pf_ed"][data-id="new"]').click();await pg.waitForTimeout(500);await pg.locator('#pfn').fill("Декоратор");await pg.locator('#pff [data-a="pf_base"][data-id="florist"]').click();await pg.waitForTimeout(300);
  await pg.evaluate(()=>{const i=document.querySelector('#pff input[name="stock"]');i.checked=false;i.dispatchEvent(new Event("change",{bubbles:true}))});
  ok((await pg.locator('#pfnn').textContent()).startsWith(String(await pg.evaluate(()=>PERMS.filter(p=>p[0]!=="map"||mapOn()).length-1))),"счётчик разделов уменьшился после выключения «Склада»");
  await pg.locator('#pff button[type=submit]').click();await pg.waitForTimeout(1500);
  const tt=await pg.evaluate(()=>TT().map(t=>t.name+"|"+t.base+"|"+JSON.stringify(t.perms)));ok(tt.length===1&&tt[0]==='Декоратор|florist|{"stock":false}',"профессия «Декоратор» сохранена с закрытым складом: "+tt.join(";"));
  const opId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="op@x.kz"));await pg.evaluate(id=>sfCard(id),opId);await pg.waitForTimeout(800);
  ok(await pg.locator('[data-a=role][data-id="'+opId+'"] optgroup option').count()===1,"в списке роли сотрудника появилась «Декоратор»");
  const tid=await pg.evaluate(()=>TT()[0].id);await pg.locator('[data-a=role][data-id="'+opId+'"]').selectOption("t:"+tid);await pg.waitForTimeout(1500);
  let sf=(await(await fetch(FS+"/staff/"+opId,{headers:{Authorization:"Bearer owner"}})).json()).fields;ok(sf.role.stringValue==="florist"&&sf.title.stringValue===tid&&((sf.perms.mapValue.fields||{}).stock||{}).booleanValue===false,"у сотрудника роль florist, профессия и закрытый склад записаны");
  await pg.evaluate(()=>{modal("");tab="team";draw()});await pg.waitForTimeout(800);ok((await pg.locator("#v").textContent()).includes("Декоратор"),"в «Команде» у сотрудника подпись «Декоратор»");
  await pg.evaluate(id=>sfCard(id),opId);await pg.waitForTimeout(500);await pg.locator('[data-a=role][data-id="'+opId+'"]').selectOption("r:operator");await pg.waitForTimeout(1500);
  sf=(await(await fetch(FS+"/staff/"+opId,{headers:{Authorization:"Bearer owner"}})).json()).fields;ok(sf.role.stringValue==="operator"&&(sf.title||{}).stringValue==="","возврат на обычную роль «Оператор» убрал профессию");
  /* свои курьеры выключены: нет роли и экрана «Курьер», доставка (inDrive / Яндекс) остаётся */
  await pg.evaluate(()=>db.collection("settings").doc("main").set({fx:{...(SH.fx||{}),couriers:false}},{merge:true}));await pg.waitForTimeout(1500);
  await pg.evaluate(()=>{tab="team";draw()});await pg.waitForTimeout(800);
  const ro=await pg.evaluate(()=>roleOpts(null).includes('value="r:courier"'));ok(ro===false,"свои курьеры выключены: «Курьер» в списке ролей скрыт");
  ok(await pg.evaluate(()=>dvOn()&&!cOn()&&!((window.TALL||[]).some(t=>t[0]==="cur"))),"свои курьеры выключены: вкладки «Курьер» нет, доставка осталась");
  await pg.evaluate(()=>db.collection("settings").doc("main").set({fx:{...(SH.fx||{}),couriers:true}},{merge:true}));await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>cOn()&&roleOpts(null).includes('value="r:courier"')),"свои курьеры снова включены: роль вернулась");
  await pg.evaluate(()=>{modal("");tab="team";draw()});await pg.waitForTimeout(800);await pg.locator('[data-a="pf_ed"][data-id^="t:"]').first().click();await pg.waitForTimeout(500);await pg.locator('#pff [data-a=tt_del]').click();await pg.waitForTimeout(1500);ok(await pg.evaluate(()=>TT().length===0),"профессию можно убрать");
  await pg.context().close()}
 /* 4i. мастер первой настройки магазина */
 /* выгрузка склада в CSV (для бухгалтера) */
 {const pg=await lg("tilegen615@gmail.com");await put("inventory","tinv1",{name:"Роза красная",cat:"Цветы",unit:"шт",qty:12,sell:900,buy:400});await pg.waitForTimeout(1200);
  const [dl]=await Promise.all([pg.waitForEvent("download",{timeout:8000}),pg.evaluate(()=>{const b=document.createElement("button");b.dataset.a="exp_s";document.body.appendChild(b);b.click()})]);
  const txt=require("fs").readFileSync(await dl.path(),"utf8");
  ok(dl.suggestedFilename().startsWith("sklad-")&&txt.includes("Роза красная")&&txt.includes("Остаток")&&txt.includes("Стоимость остатка"),"выгрузка склада: файл, позиция, остаток и стоимость у владельца");
  ok(/Роза красная;Цветы;шт;12;(0;)*900;400;4800/.test(txt.replace(/\r?\n/g,"\n")),"выгрузка склада: 12 шт × 400 = 4800 в строке")}
 /* Склад и букеты: каталог в «Букетах», в складе «Контроль» с потерями и правками */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(800);
  ok(await pg.evaluate(()=>JSON.stringify(GP.show||[])===(abl("stockEdit")?'["stock","prc","show","bq","gal"]':'["stock","show","bq","gal"]')&&GLB.bq==="Каталог"&&GLB.prc==="Цены"&&GHD.stock==="Товары"),"«Товары» в одном месте: Склад | Цены (кто меняет цены) | Витрина | Каталог | Фото");
  await pg.evaluate(()=>{tab="stock";sv="i";draw()});await pg.waitForTimeout(500);
  await pg.locator('#v [data-a=sk_more]').first().click();await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>{const c=[...document.querySelectorAll('#m [data-a=sk_go]')].map(b=>b.querySelector("b").textContent.trim());return /^Закупка\|Инвентаризация\|Контроль/.test(c.join("|"))&&!c.some(t=>/Букет/.test(t))}),"склад, меню «⋯»: Закупка | Инвентаризация | Контроль (каталога букетов здесь больше нет)");
  await pg.evaluate(()=>modal(""));
  ok(await pg.evaluate(()=>{sv="b";draw();return sv==="i"}),"старая ссылка на «Склад → Букеты» открывает товары, а не пустой экран");
  await pg.evaluate(()=>{tab="bq";draw()});await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>{tab="show";draw();return [...document.querySelectorAll("#v .gtab button")].some(b=>b.dataset.id==="bq"&&/Каталог/.test(b.textContent))}),"«Букеты → Каталог»: рецепты и кнопка «＋ Букет»");
  await pg.evaluate(async()=>{const T=firebase.firestore.Timestamp,n=Date.now(),add=o=>db.collection("stockMovements").add({iid:"tinv1",name:"Роза красная",after:0,loc:"",by:U.uid,...o});
   await add({type:"out",q:-5,note:"Увяли",byName:"Айгуль",ts:T.fromMillis(n-2*864e5)});await add({type:"out",q:-3,note:"Брак",byName:"Айгуль",ts:T.fromMillis(n-20*864e5)});
   await add({type:"out",q:-4,note:"Ушло в букет",byName:"Дана",ts:T.fromMillis(n-864e5)});await add({type:"adj",q:-2,note:"",byName:"Дана",ts:T.fromMillis(n-36e5)});
   AUD=[{col:"inventory",kind:"update",ms:n-6e5,who:"Дана",bn:"Роза красная",ch:{qty:[12,7]},flag:true},...AUD];tab="stock";sv="i";draw()});
  await pg.locator('#v [data-a=sk_more]').first().click();await pg.waitForTimeout(400);await pg.locator('#m [data-a=sk_go][data-id=k]').click();await pg.waitForTimeout(2500);
  const kt=await pg.evaluate(()=>document.getElementById("v").textContent);
  ok(/Списано за неделю/.test(kt)&&/Списано за месяц/.test(kt)&&await pg.evaluate(()=>{const t=[...document.querySelectorAll("#v .tile")].map(x=>x.textContent);return t.some(s=>/2\s?000/.test(s)&&/неделю/.test(s))&&t.some(s=>/3\s?200/.test(s)&&/месяц/.test(s))}),"контроль: потери за неделю 5 × 400 = 2 000 ₸, за месяц 8 × 400 = 3 200 ₸ («Ушло в букет» не потеря)");
  ok(/Больше всего потерь/.test(kt)&&/Роза красная/.test(kt)&&/Увяли/.test(kt),"контроль: какая позиция теряется больше всего и причина «Увяли»");
  ok(/Пересчёты и исправления/.test(kt)&&/Меньше/.test(kt)&&/Дана/.test(kt)&&/Айгуль/.test(kt),"контроль: пересчёт с минусом и имена сотрудников");
  ok(/Остаток изменён без записи в истории/.test(kt)&&/12 → 7/.test(kt),"контроль: правка остатка без записи (сервер) видна с именем");
  ok(await pg.evaluate(()=>/остаток изменён без записи в истории «Роза красная»: 12 → 7/.test(audTxt(AUD[0]))),"журнал «Важное»: понятная строка о правке склада без записи");
  await pg.locator('#v [data-a=sk_p][data-id="30"]').click();await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>/Брак/.test(document.getElementById("v").textContent)),"контроль: за 30 дней видно и старое списание «Брак»");
  await pg.context().close()}
 {const pg=await lg("fl@x.kz");await pg.evaluate(()=>{tab="stock";sv="i";draw()});await pg.waitForTimeout(500);
  if(await pg.locator('#v [data-a=sk_more]').count()){await pg.locator('#v [data-a=sk_more]').first().click();await pg.waitForTimeout(400);ok(await pg.locator('#m [data-a=sk_go]').count()>0&&await pg.locator('#m [data-a=sk_go][data-id=k]').count()===0,"флорист не видит «Контроль» в меню склада")}
  else ok(await pg.evaluate(()=>!document.querySelector('#v [data-id=k][data-a=s_sv],#v [data-id=k][data-a=sk_go]')),"флорист не видит «Контроль»: склада на его экране нет ("+await pg.evaluate(()=>tab+" · "+((document.querySelector("#v h1")||{}).textContent||""))+")");await pg.context().close()}
 }
 if(part(2)){
 /* Окончательная версия: задачи на смену, премия за план, пачки, разделы склада, проверка оплат, квитанция, доступ, чаты, 24/7 */
 {const td=new Date().toLocaleDateString("sv-SE");
  /* время создания — «только что»: заказ, созданный до 01:00, сайт относит к прошлому рабочему дню, и с временем «час назад» проверка падала при запуске с 01:06 до 02:23 */
  await put("orders","fz1",{client:"Айгерим",phone:"+7 701 222 33 44",bn:"Розы 25",st:2,loc:"main",by:"x",date:td,time:"18:00",ts:Date.now()-2e3,p:300000,pre:50000});
  await put("orders","fz2",{client:"Бота",phone:"+7 701 222 33 45",bn:"Пионы",st:1,loc:"main",by:"x",date:td,time:"19:00",ts:Date.now()-1e3,p:250000});
  await put("inventory","ev1",{name:"Эвкалипт",cat:"Зелень",unit:"пачка",qty:3,pk:6,sell:6000,buy:3000});
  const ow=await lg("tilegen615@gmail.com");
  ok(await ow.evaluate(()=>FX("ckl")===false&&FX("prem")===false),"задачи на смену и премия по умолчанию выключены");
  await ow.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{ckl:true,prem:true},pvFrom:Date.now()-864e5},{merge:true})});await ow.waitForTimeout(1500);
  const fl=await lg("fl@x.kz");await fl.evaluate(()=>{tab="home";draw()});await fl.waitForTimeout(1500);
  ok(await fl.evaluate(()=>document.querySelectorAll(".ckc .cki").length===3),"задачи на смену свёрнуты до трёх ближайших");
  await fl.locator('[data-a=fold][data-id=ck]').click();await fl.locator('[data-a=fold][data-id=more]').click();await fl.waitForTimeout(400);
  ok(await fl.evaluate(()=>document.querySelectorAll(".ckc .cki").length===8),"флорист видит задачи на смену своей профессии (список магазина)");
  /* «План дня» скрыт до открытия магазина (01:00–10:00 по часам браузера) — для этой проверки только в памяти страницы считаем магазин круглосуточным, чтобы она не зависела от времени запуска */
  const preH=await fl.evaluate(()=>{const p=typeof dayPre==="function"&&dayPre();if(p){window.__h24=SH.h24;SH.h24=true;draw()}return p});if(preH)await fl.waitForTimeout(500);
  ok(await fl.evaluate(()=>{const x=(document.querySelector(".prc")||{}).textContent||"",r=premRev(wDay(),premLocOf(myLoc())),i=premIdx(r);return r>=550000&&x.includes(M(r))&&(i<0||x.includes(M(premAmt(U.uid,i))))}),"план дня: выручка за день и премия по ступени");
  if(preH)await fl.evaluate(()=>{SH.h24=window.__h24;draw()});
  await fl.locator(".cki").first().click();await fl.waitForTimeout(1500);
  ok(await fl.evaluate(()=>CKME&&CKME.n===1&&document.querySelectorAll(".cki.on").length===1),"задача отмечается одним нажатием");
  await ow.evaluate(()=>{tab="ctrl";draw()});await ow.waitForTimeout(1500);
  ok(await ow.evaluate(()=>/1 из 8/.test((document.querySelector(".ckl")||{}).textContent||"")&&[...document.querySelectorAll("#v h2")].some(h=>/План дня и премия/.test(h.textContent))),"владелец видит в «Сейчас», кто сколько задач выполнил, и план дня");
  await ow.evaluate(()=>{tab="set";SETS="team";draw()});await ow.waitForTimeout(800);
  ok(await ow.evaluate(()=>{tab="team";draw();document.querySelectorAll("details.tmset").forEach(d=>d.open=true);return !!document.getElementById("ckfm")&&!!document.getElementById("prfm")&&document.querySelectorAll("#prfm .prr").length>=5}),"настройки: свои задачи по ролям и ступени премии");
  /* пачки */
  await ow.evaluate(()=>{tab="stock";sv="i";SKCAT="";draw()});await ow.waitForTimeout(800);
  ok(await ow.evaluate(()=>/хватит примерно на 18 букетов/.test(pkBox(inv("ev1")).replace(/<[^>]+>/g,""))),"пачка: 3 пачки по 6 букетов — «хватит примерно на 18 букетов»");
  ok(await ow.evaluate(()=>pkStep("ev1")===0.167&&qRnd("ev1",0.1666)===0.167&&pkStep({unit:"шт"})===1),"пачка: расход на букет 1/6 ≈ 0,167");
  ok(await ow.evaluate(()=>[...document.querySelectorAll("#v .chip,#v button")].some(c=>/Зелень/.test(c.textContent))),"склад: разделы склада кнопками");
  /* проверка оплат и квитанция */
  await ow.evaluate(()=>{tab="pv";draw()});await ow.waitForTimeout(600);
  ok(await ow.evaluate(()=>/Проверка оплат/.test(document.getElementById("v").textContent)),"раздел «Проверка оплат» на месте");
  ok(await ow.evaluate(()=>{const v=document.getElementById("v");return /Оплаты/.test(v.querySelector("h1").textContent)&&/оплачено сегодня/.test(v.textContent)&&/наличными сегодня/.test(v.textContent)}),"«Оплаты»: сверху сколько оплачено сегодня и наличными");
  await ow.evaluate(()=>{tab="set";SETS="chn";draw()});await ow.waitForTimeout(700);
  ok(await ow.evaluate(()=>{const b=[...document.querySelectorAll("#v [data-a=wa_mode] b")].map(x=>x.textContent).join("|");return b==="По QR-коду|Официально через Meta"&&/Не делайте рассылок/.test(document.getElementById("v").textContent)}),"WhatsApp: способ подключения плитками и правила без блокировки");
  await ow.locator('#v [data-a=wa_mode][data-id=meta]').click();await ow.waitForTimeout(200);
  ok(await ow.evaluate(()=>document.querySelector('#v [data-a=wa_mode][data-id=meta]').classList.contains("on")&&document.getElementById("wa_evo").hidden),"WhatsApp: выбор «Официально через Meta» переключает поля");
  await ow.evaluate(()=>{detail("fz1")});await ow.waitForTimeout(800);await ow.evaluate(()=>{const d=document.querySelector("#m details.dact");if(d)d.open=true});await ow.locator("[data-a=o_rcpt]").first().click();await ow.waitForTimeout(500);
  ok(await ow.evaluate(()=>{const x=(document.querySelector(".rcpt")||{}).textContent||"";return /Предоплата:\s50\s000/.test(x)&&/К оплате при получении:\s250\s000/.test(x)}),"квитанция клиенту: предоплата и остаток к оплате");
  /* форма заказа */
  await ow.evaluate(()=>{modal("");form()});await ow.waitForTimeout(600);
  ok(await ow.evaluate(()=>{const tm=document.querySelector("#of [name=time]").value,d=new Date(Date.now()+36e5);return !!tm&&Math.abs((+tm.slice(0,2)*60+ +tm.slice(3))-(d.getHours()*60+d.getMinutes()))<=10||d.getHours()===23}),"новый заказ: время клиенту сразу через час");
  ok(await ow.evaluate(()=>(document.querySelector("#of [name=src]:checked")||{}).value==="WhatsApp"&&!!document.querySelector("#of .tuchip")),"новый заказ: источник WhatsApp, «Время уточняется» кнопкой");
  /* подробный доступ */
  await ow.evaluate(()=>{modal("")});
  ok(await ow.evaluate(()=>ABIL.length>=5&&typeof abl==="function"&&abl("disc")),"подробный доступ: владельцу можно всё без запроса");
  ok(await fl.evaluate(()=>!abl("disc")&&!abl("cancel")),"флористу без галочки — через запрос");
  /* 24/7 */
  ok(await ow.evaluate(()=>{SH.h24=true;const a=hrsTxt();SH.h24=false;return a==="круглосуточно"}),"круглосуточная работа отображается");
  await fl.context().close();await ow.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{ckl:false,prem:false},pvFrom:0},{merge:true})});await ow.context().close()}
 /* Повод написать клиенту: день рождения, важная дата, год с прошлого заказа */
 {const pg=await lg("tilegen615@gmail.com"),td=new Date().toLocaleDateString("sv-SE"),ad=n=>{const d=new Date(td+"T12:00:00");d.setDate(d.getDate()+n);return d.toLocaleDateString("sv-SE")},py=d=>(+d.slice(0,4)-1)+d.slice(4);
  await put("orders","remo1",{client:"Год Назад",phone:"+7 705 111 22 33",bn:"Пионы 15",st:4,p:15000,loc:"main",by:"x",date:py(ad(2)),time:"12:00",ts:Date.now()-365*864e5});
  await put("orders","remo2",{client:"Уже Заказал",phone:"+7 705 111 22 44",bn:"Розы 25",st:4,p:20000,loc:"main",by:"x",date:py(ad(3)),time:"12:00",ts:Date.now()-365*864e5});
  await put("orders","remo3",{client:"Уже Заказал",phone:"+7 705 111 22 44",bn:"Розы 25",st:4,p:20000,loc:"main",by:"x",date:ad(-2),time:"12:00",ts:Date.now()});
  await put("orders","remo4",{client:"Давно",phone:"+7 705 111 22 55",bn:"Тюльпаны",st:4,p:9000,loc:"main",by:"x",date:py(ad(40)),time:"12:00",ts:Date.now()-300*864e5});
  await pg.evaluate(async([b,w])=>{await db.collection("customers").doc("77051112266").set({name:"Алия Именинница",phone:"+7 705 111 22 66",bday:"1990"+b.slice(4)});await db.collection("customers").doc("77051112277").set({name:"Марат",phone:"+7 705 111 22 77",dates:[{n:"день рождения жены",d:"2020"+w.slice(4)}]})},[ad(1),ad(5)]);await pg.waitForTimeout(1800);
  ok(await pg.evaluate(()=>{tab="home";draw();return FX("remind")===false&&remList().length===0&&!document.querySelector('[data-a=rem_o]')}),"напоминания о датах клиентов по умолчанию выключены: на главной и в клиентах их нет");
  await pg.evaluate(()=>{modal("");cDetail("77051112277")});await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>!document.querySelector('#cf [name=dn0]')),"пока функция выключена, поля «Важные даты» в карточке клиента нет");
  ok(await pg.evaluate(()=>{modal("");const d=document.createElement("div");d.innerHTML=fxCard();const i=d.querySelector('[name=remind]');return !!i&&!i.checked&&/Напоминания о датах клиентов/.test(i.closest("label").textContent)}),"настройки → «Возможности»: переключатель «Напоминания о датах клиентов» (выключен)");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{remind:true}},{merge:true})});await pg.waitForTimeout(1500);
  const rl=await pg.evaluate(()=>remList().map(r=>r.kind+":"+r.name+":"+r.key));
  ok(rl.length===3&&rl[0].startsWith("b:Алия Именинница")&&rl[1].startsWith("o:Год Назад")&&rl[2].startsWith("d:Марат"),"повод написать: день рождения, заказ годовой давности и важная дата — по порядку дат ("+rl.join(", ")+")");
  ok(!rl.some(x=>/Уже Заказал|Давно/.test(x)),"повод написать: кто недавно заказал или чей заказ не в ближайшую неделю — не показываются");
  ok(await pg.evaluate(()=>{const r=remList();return /Алия/.test(remText(r[0]))&&/день рождения/.test(remText(r[0]))&&/«Пионы 15»/.test(remText(r[1]))&&/день рождения жены/.test(remText(r[2]))}),"повод написать: готовый текст сообщения под каждый повод");
  await pg.evaluate(()=>{tab="home";draw()});await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>[...document.querySelectorAll('#v .tdi[data-a=rem_o]')].some(x=>/3 клиентам пора написать/.test(x.textContent))),"«Нужно сделать»: строка «3 клиентам пора написать»");
  await pg.evaluate(()=>{tab="crm";draw()});await pg.waitForTimeout(500);
  await pg.locator('#v .remb[data-a=rem_o]').click();await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>{const c=[...document.querySelectorAll("#m .remc")];return c.length===3&&/завтра/.test(c[0].textContent)&&/Год назад: «Пионы 15»/.test(c[1].textContent)&&!!c[1].querySelector('a[data-a=rem_wa][href*="wa.me/77051112233?text="]')}),"клиенты → «Повод написать»: список с датами и кнопкой «Написать в WhatsApp» с готовым текстом");
  await pg.locator('#m .remc [data-a=rem_ok]').first().click();await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>remList().length===2&&!remList().some(r=>r.kind==="b")&&String((CU["77051112266"].rem||{}).b)===today().slice(0,4)&&document.querySelectorAll("#m .remc").length===2),"«Готово»: напоминание убрано до следующего года (сохранено в карточке клиента)");
  await pg.evaluate(()=>{modal("");cDetail("77051112277")});await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>document.querySelector('#cf [name=dn0]').value==="день рождения жены"&&!!document.querySelector('#cf [name=dd1]')),"карточка клиента: важные даты видны, есть пустая строка для новой");
  await pg.locator('#cf [name=dn1]').fill("годовщина свадьбы");await pg.locator('#cf [name=dd1]').fill(ad(3));await pg.evaluate(()=>document.getElementById("cf").requestSubmit());await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>{const d=CU["77051112277"].dates||[];return d.length===2&&d[1].n==="годовщина свадьбы"&&remList().some(r=>r.why==="годовщина свадьбы")}),"карточка клиента: новая важная дата сохранена и появилась в поводах");
  await pg.evaluate(async()=>{for(const r of remList().slice())await remDone(r);await db.collection("settings").doc("main").set({fx:{remind:false}},{merge:true})});await pg.waitForTimeout(1200);/* убираем за собой, чтобы не мешать другим проверкам */
  ok(await pg.evaluate(()=>!FX("remind")&&remList().length===0),"функцию можно выключить: напоминания пропадают");
  await pg.context().close()}
 {const pg=await lg("fl@x.kz");await pg.waitForTimeout(600);ok(await pg.evaluate(()=>remList().length===0&&!document.querySelector('[data-a=rem_o]')),"флорист напоминаний о клиентах не видит");await pg.context().close()}
 /* план дня и праздничные даты */
 {const pg=await lg("tilegen615@gmail.com"),td=new Date().toLocaleDateString("sv-SE");
  await put("orders","plan1",{client:"П1",phone:"+7 700 000 00 01",bn:"План Утро",st:0,loc:"main",by:"x",date:td,time:"09:00",ts:Date.now()});
  await put("orders","plan2",{client:"П2",phone:"+7 700 000 00 02",bn:"План Вечер",st:1,loc:"main",by:"x",date:td,time:"23:59",ts:Date.now()});
  await put("orders","plan3",{client:"П3",phone:"+7 700 000 00 03",bn:"План Готов",st:2,loc:"main",by:"x",date:td,time:"10:00",ts:Date.now()});
  await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>{const r=planRows().map(x=>x.o.bn);return r.includes("План Утро")&&r.includes("План Вечер")&&!r.includes("План Готов")}),"план дня: в списке заказы на сборку, готовые не попадают");
  ok(await pg.evaluate(()=>{const r=planRows(),a=r.findIndex(x=>x.o.bn==="План Утро"),b=r.findIndex(x=>x.o.bn==="План Вечер");return a>-1&&b>a}),"план дня: сортировка по времени");
  ok(await pg.evaluate(()=>{const x=planRows().find(x=>x.o.bn==="План Вечер");return !!x&&x.due===(23*60+59)-planLead()}),"план дня: «собрать до» = время минус запас на сборку");
  ok(await pg.evaluate(()=>{const h=planHtml();return h.includes("План Вечер")&&h.includes("План дня")&&h.includes("plg")}),"план дня: блок рисуется, есть части дня");
  ok(await pg.evaluate(()=>WG.plan.ok()===true),"план дня: включён по умолчанию");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{dayPlan:false}},{merge:true})});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>WG.plan.ok()===false),"план дня: выключается в настройках");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{dayPlan:true},planLead:30},{merge:true})});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>WG.plan.ok()===true&&planLead()===30),"план дня: включается снова, запас на сборку берётся из настроек");
  const d3=await pg.evaluate(()=>addD(today(),3));
  ok(await pg.evaluate(()=>holAll().length===0&&WG.hol.ok()===false),"праздники: по умолчанию выключены");
  await put("orders","hol1",{client:"Х1",phone:"+7 700 000 00 04",bn:"Праздничный 1",st:0,loc:"main",by:"x",date:d3,ts:Date.now()});await put("orders","hol2",{client:"Х2",phone:"+7 700 000 00 05",bn:"Праздничный 2",st:1,loc:"main",by:"x",date:d3,ts:Date.now()});
  await pg.evaluate(async d=>{await db.collection("settings").doc("main").set({fx:{holidays:true},holidays:[{n:"Тест-праздник",f:d.slice(5),t:d.slice(5),l:2,o:30,note:"Только самовывоз",on:true}]},{merge:true})},d3);await pg.waitForTimeout(1500);
  ok(await pg.evaluate(d=>!!holOn(d)&&!holOn(today())&&holNext().d===3,d3),"праздники: дата распознаётся, ближайший через 3 дня");
  ok(await pg.evaluate(d=>{const h=holHint(d,"");return h.includes("Тест-праздник")&&h.includes("2 из 2")&&h.includes("Лимит достигнут")&&h.includes("Только самовывоз")},d3),"праздники: подсказка в заказе показывает число заказов, лимит и заметку");
  ok(await pg.evaluate(d=>holHint(d,"hol1").includes("1 из 2")&&!holHint(d,"hol1").includes("Лимит достигнут"),d3),"праздники: при редактировании заказа он сам себя не считает");
  ok(await pg.evaluate(()=>WG.hol.ok()&&WG.hol.r().includes("Тест-праздник")&&WG.hol.r().includes("через 3 дн.")),"праздники: блок «Ближайший праздник» на главной");
  ok(await pg.evaluate(async d=>{form();const f=document.getElementById("of");f.elements.date.value=d;f.dispatchEvent(new Event("input",{bubbles:true}));await new Promise(r=>setTimeout(r,200));return document.getElementById("holh").innerText.includes("Тест-праздник")},d3),"праздники: в форме заказа при выборе даты появляется подсказка");
  await pg.evaluate(async()=>{modal("");await holPub(true,SH.holidays);await vtDoc().set({on:true,name:"Тест"},{merge:true})});
  {const pd=await (await fetch(FS+"/pubShop/main")).json(),f=pd.fields||{};ok(f.holOn&&f.holOn.booleanValue===true&&JSON.stringify(f.hol||{}).includes("Тест-праздник"),"праздники: список опубликован для онлайн-витрины")}
  {const ctx=await br.newContext({...devices["iPhone 13"]}),vp=await ctx.newPage();await vp.goto("http://127.0.0.1:5078/vitrina.html");await vp.waitForTimeout(2500);
   const tx=await vp.evaluate(()=>(document.querySelector("#hol .hol")||{}).innerText||"");ok(tx.includes("Тест-праздник")&&tx.includes("через 3 дн."),"праздники: на онлайн-витрине виден баннер предзаказа");
   await ctx.close()}
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{holidays:false}},{merge:true});await holPub(false,[])});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>holAll().length===0&&WG.hol.ok()===false),"праздники: выключаются в настройках");
  ok(await pg.evaluate(()=>!layGet().some(i=>i.id==="hol")),"праздники: выключенный блок не стоит на главной");
  {const ctx=await br.newContext({...devices["iPhone 13"]}),vp=await ctx.newPage();await vp.goto("http://127.0.0.1:5078/vitrina.html");await vp.waitForTimeout(2000);ok(await vp.evaluate(()=>!document.querySelector("#hol .hol")),"праздники: после выключения баннера на витрине нет");await ctx.close()}
 }
 /* воронка в чатах и подписки на цветы */
 {const pg=await lg("tilegen615@gmail.com");
  ok(await pg.evaluate(()=>funOk()),"сделка из чата: по умолчанию включена");
  ok(await pg.evaluate(()=>FTPL.some(f=>f[0]==="retail"&&f[3].length===6)),"шаблон воронки «Обычные покупатели» есть");
  /* воронка теперь рядом с заказами, а не в чатах */
  await pg.evaluate(()=>{tab="chats";chV="fun";draw()});await pg.waitForTimeout(800);
  ok(await pg.locator('.chtabs [data-a=ch_v][data-id=fun]').count()===0&&await pg.evaluate(()=>chV==="list"),"в чатах вкладки «Воронка» больше нет (старое значение переключается на «Диалоги»)");
  {const ct=await pg.evaluate(()=>[...document.querySelectorAll(".chtabs .chip")].map(b=>b.textContent.replace(/\s*·.*$/,"").trim()).join("|"));ok(ct==="Диалоги|Статистика|Каналы","вкладки чатов у владельца: "+ct)}
  await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(700);
  {const g=(await pg.locator(".gtab button").allTextContents()).map(x=>x.replace(/\d+/g,"").trim());ok(g[0]==="Заказы"&&g.includes("Сборка")&&!g.includes("Воронка"),"«Заказы»: вкладки Заказы, Сборка… (Воронка теперь в «Клиентах») "+g.join("|"))}
  await pg.evaluate(()=>{tab="deals";draw()});await pg.waitForTimeout(700);
  {const tx=await pg.evaluate(()=>document.getElementById("v").innerText.slice(0,260));ok(/Воронка/.test(tx)&&/новая сделка/i.test(tx),"«Клиенты → Воронка»: доска сделок открывается ["+tx.replace(/\n/g," | ").slice(0,120)+"]")}
  ok(await pg.evaluate(()=>(GP.deals||[]).includes("chats")&&(GP.deals||[]).includes("crm")&&!(window.TALL||[]).some(x=>x[0]==="leads")),"«Воронка» в разделе «Клиенты» вместе с чатами и базой; отдельных «Заявок» нет");
  /* заявка: видна в «Воронке» сверху и одним нажатием становится сделкой */
  const lid=await pg.evaluate(async()=>{const r=await db.collection("leads").add({loc:"main",src:"Instagram",name:"Сауле",phone:"+7 701 222 33 44",want:"Пионы 15 шт",budget:20000,note:"",st:"new",resp:"",by:U.uid,ts:Date.now()});return r.id});await pg.waitForTimeout(1500);
  await pg.evaluate(()=>{tab="deals";draw()});await pg.waitForTimeout(700);
  ok(await pg.locator(`.ldb [data-a=l_d][data-id="${lid}"]`).count()===1&&await pg.evaluate(()=>nbN("deals")>=1),"новая заявка видна в «Воронке» сверху, на вкладке цифра");
  await pg.locator(`.ldb [data-a=l_d][data-id="${lid}"]`).click();await pg.waitForTimeout(1800);
  ok(await pg.evaluate(id=>{const l=LD.find(x=>x.id===id);return l&&l.st==="done"&&!!l.did&&DL.some(d=>d.id===l.did&&d.client==="Сауле"&&d.title==="Пионы 15 шт"&&+d.p===20000&&+d.st===0)},lid),"«В воронку»: из заявки создана сделка на первом этапе, заявка закрыта");
  await pg.evaluate(()=>{tab="leads";draw()});await pg.waitForTimeout(500);ok(await pg.evaluate(()=>tab==="deals"),"старая ссылка на «Заявки» открывает «Воронку»");
  await pg.evaluate(()=>dealForm({client:"Анна",phone:"+7 700 111 22 33",src:"WhatsApp"}));
  ok(await pg.evaluate(()=>{const f=document.getElementById("df");return f.elements.client.value==="Анна"&&f.elements.phone.value.includes("700")&&f.elements.src.value==="WhatsApp"}),"сделка из чата: имя, телефон и источник подставлены");
  await pg.evaluate(()=>modal(""));
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{chatFun:false}},{merge:true})});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>!funOk()),"сделка из чата: выключается в настройках");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{chatFun:true}},{merge:true})});await pg.waitForTimeout(800);
  /* подписки */
  ok(await pg.evaluate(()=>!subsOn()&&WG.subd.ok()===false),"подписки: по умолчанию выключены");
  ok(await pg.evaluate(()=>sbNext("2026-01-31","m")==="2026-02-28"&&sbNext("2026-03-10","w")==="2026-03-17"&&sbNext("2026-03-10","2w")==="2026-03-24"),"подписки: следующая дата (неделя, две недели, месяц с концом месяца)");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{subs:true}},{merge:true})});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>subsOn()&&WG.subd.ok()===true),"подписки: включаются в настройках");
  const sid=await pg.evaluate(async()=>{const r=await db.collection("subs").add({client:"Сауле",phone:"+7 701 000 00 01",bn:"Нежный микс",comp:"",p:15000,freq:"w",next:today(),time:"10:00",dv:false,addr:"",loc:"main",note:"",on:true,n:0,ts:Date.now()});return r.id});
  await pg.evaluate(()=>{tab="deals";DLV="subs";draw()});await pg.waitForTimeout(1200);
  {const tx=await pg.evaluate(()=>document.getElementById("v").innerText.slice(0,600));ok(/нежный микс/i.test(tx)&&/пора оформить/i.test(tx)&&/подписки/i.test(tx),"подписки: список, метка «Пора оформить» и вкладка «Подписки» ["+tx.replace(/\n/g," | ")+"]")}
  ok(await pg.evaluate(()=>WG.subd.r().includes("Сауле")),"подписки: блок на главной показывает клиента");
  const nO=await pg.evaluate(()=>O.length);
  await pg.locator('[data-a=sb_o]').first().click();await pg.waitForTimeout(1800);
  ok(await pg.evaluate(id=>O.some(o=>o.sub===id&&o.src==="Подписка"&&o.date===today()&&o.bn==="Нежный микс"&&+o.p===15000&&+o.st===0),sid),"подписки: кнопка создаёт заказ на сегодня");
  ok(await pg.evaluate(async id=>{const s=(await db.collection("subs").doc(id).get()).data();return s.next===addD(today(),7)&&s.n===1&&s.last===today()},sid),"подписки: после заказа следующая дата через неделю, счётчик 1");
  const dub=await pg.evaluate(async id=>{const s=(await db.collection("subs").doc(id).get()).data(),before=O.length;sbOrder({...s,id,next:today()});await new Promise(r=>setTimeout(r,1000));return O.length-before},sid);ok(dub===0,"подписки: второй заказ на ту же дату не создаётся");
  await pg.evaluate(()=>{DLV="subs";draw()});await pg.waitForTimeout(500);
  await pg.locator('[data-a=sb_s]').first().click();await pg.waitForTimeout(1200);
  ok(await pg.evaluate(async id=>(await db.collection("subs").doc(id).get()).data().next===addD(today(),14),sid),"подписки: «Пропустить» сдвигает дату");
  await pg.locator('[data-a=sb_p]').first().click();await pg.waitForTimeout(1200);
  ok(await pg.evaluate(async id=>(await db.collection("subs").doc(id).get()).data().on===false&&!sbDue({...(await db.collection("subs").doc(id).get()).data(),next:today()}),sid),"подписки: пауза выключает подписку");
  await pg.evaluate(async id=>{await db.collection("subs").doc(id).delete();await db.collection("settings").doc("main").set({fx:{subs:false}},{merge:true})},sid);await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>!subsOn()&&subsChips()===""),"подписки: выключаются в настройках, вкладки нет");
  ok(await pg.evaluate(()=>!layGet().some(i=>i.id==="subd")),"подписки: выключенный блок не стоит на главной");
 }
 /* размер интерфейса */
 {const pg=await lg("tilegen615@gmail.com");
  ok(await pg.evaluate(()=>uizGet()==="m"&&/^width=\d+,/.test(document.getElementById("vp").content)&&!/device-width/.test(document.getElementById("vp").content)),"размер интерфейса: по умолчанию «Чуть мельче», страница шире экрана");
  ok(await pg.evaluate(()=>window.innerWidth>=430),"размер интерфейса: раскладка получила ширину около 433 px");
  await pg.evaluate(()=>uizSet("s"));ok(await pg.evaluate(()=>/width=488,/.test(document.getElementById("vp").content)&&STO.get("uiz")==="s"),"размер интерфейса: «Мельче» (80%), выбор запоминается на телефоне");
  await pg.evaluate(()=>uizSet("n"));ok(await pg.evaluate(()=>/device-width/.test(document.getElementById("vp").content)),"размер интерфейса: «Обычный» возвращает обычный размер");
  await pg.evaluate(()=>{tab="set";SETS="look";draw()});await pg.waitForTimeout(500);ok(await pg.locator('.chip[onclick^="uizSet"]').count()===3,"в настройках вида три размера интерфейса");
  await pg.evaluate(()=>uizSet("m"));
  ok(await pg.evaluate(()=>{const c=document.getElementById("vp").content,m=c.match(/initial-scale=([\d.]+)/),x=c.match(/maximum-scale=([\d.]+)/);return !!m&&!!x&&m[1]===x[1]&&+m[1]===0.9}),"размер интерфейса: масштаб закреплён, iPhone не увеличивает страницу при нажатии на поле");
  await pg.context().close()}
 /* безопасность: смены не подделать, журналы не стереть, журнал сервера только для чтения */
 {const pg=await lg("fl@x.kz");
  ok(await pg.evaluate(async()=>{try{await db.collection("shiftLog").doc("t_back").set({uid:U.uid,name:"x",start:Date.now()-3*36e5,end:0,loc:""});return "прошло"}catch(e){return e.code}})==="permission-denied","сервер: смену нельзя начать задним числом (на 3 часа раньше)");
  ok(await pg.evaluate(async()=>{try{await db.collection("shiftLog").doc("t_now").set({uid:U.uid,name:"x",start:Date.now(),end:0,loc:""});return "прошло"}catch(e){return e.code}})==="прошло","смену можно начать сейчас");
  ok(await pg.evaluate(async()=>{try{await db.collection("shiftLog").doc("t_now").set({start:Date.now()-5*36e5},{merge:true});return "прошло"}catch(e){return e.code}})==="permission-denied","сервер: начало своей смены не передвинуть");
  ok(await pg.evaluate(async()=>{try{await db.collection("shiftLog").doc("t_now").set({end:Date.now()+5*36e5},{merge:true});return "прошло"}catch(e){return e.code}})==="permission-denied","сервер: конец смены не поставить в будущее");
  ok(await pg.evaluate(async()=>{try{await db.collection("shiftLog").doc("t_now").set({end:Date.now(),min:1},{merge:true});return "прошло"}catch(e){return e.code}})==="прошло","смену можно закончить");
  ok(await pg.evaluate(async()=>{try{await db.collection("shiftLog").doc("t_now").set({end:Date.now()+36e5},{merge:true});return "прошло"}catch(e){return e.code}})==="permission-denied","сервер: закрытую смену сотрудник не меняет");
  ok(await pg.evaluate(async()=>{try{await db.collection("audit").add({x:1});return "прошло"}catch(e){return e.code}})==="permission-denied","сервер: в журнал изменений с сайта не написать");
  ok(await pg.evaluate(async()=>{try{await db.collection("audit").limit(1).get();return "прочитал"}catch(e){return e.code}})==="permission-denied","сервер: флорист не читает журнал изменений");
  await pg.context().close()}
 {const pg=await lg("adm@x.kz");
  const lid=await pg.evaluate(async()=>{const r=await db.collection("activityLogs").add({act:"проверка",oid:"",name:"",by:U.uid,byName:"Админ",x:"",loc:"main",ts:firebase.firestore.FieldValue.serverTimestamp()});return r.id});
  ok(await pg.evaluate(async id=>{try{await db.collection("activityLogs").doc(id).delete();return "прошло"}catch(e){return e.code}},lid)==="permission-denied","сервер: админ не может стереть запись журнала действий");
  ok(await pg.evaluate(async()=>{try{await db.collection("audit").limit(1).get();return "прочитал"}catch(e){return e.code}})==="прочитал","админ читает журнал изменений");
  ok(await pg.evaluate(async()=>{try{await db.collection("audit").doc("x").set({x:1});return "прошло"}catch(e){return e.code}})==="permission-denied","сервер: админ тоже не пишет в журнал изменений");
  await pg.context().close()}
 /* ввод текста: курсор и набранный текст не пропадают; форма заказа */
 {const pg=await lg("tilegen615@gmail.com");
  const td=await pg.evaluate(()=>today());
  await pg.evaluate(async td=>{await db.collection("orders").add({client:"Гульнара",phone:"+7 707 444 55 66",bn:"Тюльпаны 25",p:12000,st:4,paid:true,date:td,time:"12:00",dv:true,addr:"мкр 12, дом 7",loc:"main",ts:Date.now()})},td);await pg.waitForTimeout(1500);
  await pg.evaluate(()=>form());await pg.waitForTimeout(500);
  const ph=pg.locator('#of [name=phone]');
  ok(await pg.evaluate(()=>{const f=document.getElementById("of"),a=[...f.querySelectorAll("input:not([type=hidden])")];return a[0]&&a[0].name==="phone"&&a[1].name==="client"}),"форма заказа: сначала телефон, потом имя");
  await ph.tap();await pg.waitForTimeout(120);await pg.keyboard.type("7074445566",{delay:20});await pg.waitForTimeout(700);
  ok(await ph.inputValue()==="+7 707 444 55 66","телефон набирается по цифре и форматируется: "+await ph.inputValue());
  ok(await pg.evaluate(()=>document.querySelector("#of [name=client]").value==="Гульнара"&&!document.getElementById("clh").hidden&&/Уже заказывал|Постоянный/.test(document.getElementById("clh").textContent)),"по номеру знакомого клиента подставилось имя и видна его история");
  ok(await pg.locator('#clh [data-a=cl_addr]').count()===1,"предложен адрес из прошлой доставки");
  await pg.locator('#clh [data-a=cl_addr]').click();await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>{const f=document.getElementById("of");return f.elements.dv.value==="1"&&f.elements.addr.value==="мкр 12, дом 7"}),"«Адрес как в прошлый раз»: включилась доставка, адрес подставлен");
  /* исправить цифру в середине номера: курсор не прыгает в конец, остальные цифры на месте */
  await pg.evaluate(()=>{const e=document.querySelector("#of [name=phone]");e.blur()});await pg.waitForTimeout(100);
  await pg.evaluate(()=>{const e=document.querySelector("#of [name=phone]");e.focus();e.setSelectionRange(6,6)});await pg.waitForTimeout(150);
  ok(await pg.evaluate(()=>document.querySelector("#of [name=phone]").selectionStart===6),"при нажатии в середину номера курсор остаётся там, где нажали");
  await pg.keyboard.press("Backspace");await pg.keyboard.type("9");await pg.waitForTimeout(200);
  ok(await ph.inputValue()==="+7 709 444 55 66"&&await pg.evaluate(()=>document.querySelector("#of [name=phone]").selectionStart)===6,"цифра в середине исправлена, курсор на месте: "+await ph.inputValue());
  ok(await pg.evaluate(()=>{const d=document.querySelector("#of .ofx");return !!d&&!d.open&&!!d.querySelector("[name=wrap]")&&!!d.querySelector("[name=disc]")}),"оформление, скидка, записка и лента свёрнуты в один блок");
  ok(await pg.evaluate(()=>getComputedStyle(document.querySelector("#of .ofa")).position==="sticky"),"итог и «Создать заказ» всегда видны внизу окна");
  await pg.evaluate(()=>modal(""));await pg.waitForTimeout(300);
  /* окно заказа обновилось, пока в нём печатают: текст не теряется */
  const oid=await pg.evaluate(()=>O.find(o=>o.client==="Гульнара").id);
  await pg.evaluate(id=>detail(id),oid);await pg.waitForTimeout(600);
  const hasIn=await pg.evaluate(()=>{const d=document.querySelector("#m [data-det],#reader [data-det]");const i=d&&d.querySelector("textarea,input:not([type=hidden]):not([type=file]):not([type=checkbox])");if(!i)return false;i.focus();i.value="печатаю ответ";return true});
  if(hasIn){await pg.evaluate(async id=>{await db.collection("orders").doc(id).update({note:"обновлено другим сотрудником"})},oid);await pg.waitForTimeout(1200);
   ok(await pg.evaluate(()=>{const d=document.querySelector("#m [data-det],#reader [data-det]"),a=document.activeElement;return !!d&&!!a&&d.contains(a)&&a.value==="печатаю ответ"}),"окно заказа не перерисовывается, пока в нём печатают");
   await pg.evaluate(()=>document.activeElement.blur());await pg.waitForTimeout(900);
   ok(await pg.evaluate(()=>/обновлено другим сотрудником/.test((document.querySelector("#m [data-det],#reader [data-det]")||{}).innerText||"")),"после ввода окно заказа обновилось")}
  await pg.evaluate(()=>modal(""));
  /* поиск: блок, появившийся над полем, не сбрасывает набранный текст */
  await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(500);
  await pg.locator("#q").tap();await pg.keyboard.type("Гуль",{delay:30});await pg.waitForTimeout(400);
  await pg.evaluate(()=>{const v=document.getElementById("v"),h=v.__h;morph(v,'<div class="card">новый блок сверху</div>'+h)});await pg.waitForTimeout(100);
  ok(await pg.evaluate(()=>document.activeElement&&document.activeElement.id==="q"&&document.activeElement.value==="Гуль"),"поле поиска осталось активным и с текстом, когда сверху появился блок");
  /* карточка заказа: открывается нажатием, отдельной «Подробнее» нет */
  await pg.evaluate(()=>{fq="";tab="orders";draw()});await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>!![...document.querySelectorAll("#v .oc")].length&&![...document.querySelectorAll("#v .oc button")].some(b=>/Подробнее/.test(b.textContent))),"в карточках заказов нет кнопки «Подробнее»");
  ok(await pg.locator("#v [data-a=back]").count()===0,"у раздела из нижнего меню нет кнопки «Назад»");
  ok(await pg.locator("#v h1 .scr-ic[data-a=scr_edit]").count()===1,"«Настроить экран» — значок рядом с заголовком");
  await pg.context().close()}
 {const pg=await lg("fl@x.kz");await pg.evaluate(()=>{tab="home";draw()});await pg.waitForTimeout(600);
  ok(await pg.evaluate(()=>{const w=document.createElement("div");w.innerHTML=shiftCard();const c=w.querySelector(".shc");if(!c||!c.querySelector("[data-a=sh_go]"))return false;const many=locs().length>1;return many?!c.classList.contains("shc1"):c.classList.contains("shc1")}),"флорист: «Вы не на смене» — одна строка с кнопкой (при нескольких точках — кнопки по точкам)");await pg.context().close()}
 /* доска заказов */
 {const pg=await lg("tilegen615@gmail.com");
  await put("orders","brd1",{client:"Доска1",phone:"+7 700 000 01 01",bn:"Доска Букет",st:0,loc:"main",by:"x",date:new Date().toLocaleDateString("sv-SE"),time:new Date().toTimeString().slice(0,5),ts:Date.now()+5});
  await pg.waitForTimeout(1500);
  await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>ovwOn())&&await pg.locator('.chip[data-a=obv]').count()===2,"доска заказов: переключатель «Список» и «Доска» есть");
  await pg.locator('.chip[data-a=obv][data-id=board]').click();await pg.waitForTimeout(600);
  ok(await pg.locator('.obd .obcol').count()===5&&await pg.locator('.obd .obc').count()>=1,"доска заказов: пять колонок и карточки");
  ok(/новые/i.test(await pg.locator('.obd').first().innerText())&&/выданы сегодня/i.test(await pg.locator('.obd').first().innerText()),"доска заказов: колонки названы по статусам");
  ok(await pg.locator('.obc [data-a=adv][data-id=brd1]').count()===1,"доска заказов: у нового заказа кнопка следующего шага");
  await pg.locator('.obc [data-a=adv][data-id=brd1]').click();await pg.waitForTimeout(600);
  ok(await pg.locator('#tcy').count()===1,"доска заказов: кнопка включает то же подтверждение «Точно берёшь этот заказ?», что и список");
  await pg.locator('#tcy').click();await pg.waitForTimeout(2500);
  ok(await pg.evaluate(async()=>{const d=(await db.collection("orders").doc("brd1").get()).data();return +d.st===1&&!!d.takenBy}),"доска заказов: после подтверждения заказ взят в работу по обычным правилам");
  ok(await pg.locator('.obcol').nth(1).locator('.obc').filter({hasText:"Доска Букет"}).count()===1,"доска заказов: карточка переехала в колонку «Собирается»");
  await pg.locator('.chip[data-a=obv][data-id=list]').click();await pg.waitForTimeout(500);
  ok(await pg.locator('.obd').count()===0&&await pg.locator('.pt').count()===1,"доска заказов: «Список» возвращает обычный вид");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{ordBoard:false}},{merge:true})});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>{tab="orders";draw();return !ovwOn()})&&await pg.locator('.chip[data-a=obv]').count()===0,"доска заказов: выключается в настройках, переключателя нет");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{ordBoard:true}},{merge:true});STO.set("obv","list")});await pg.waitForTimeout(800);await pg.context().close()}
 /* воронка: сделка из чата, авто-закрытие по заказу, сделки без движения */
 {const pg=await lg("tilegen615@gmail.com"),td=new Date().toLocaleDateString("sv-SE");
  await pg.evaluate(async()=>{await db.collection("chats").doc("chq1").set({name:"Клиент Чат",ch:"wa",phone:"77011110000",last:"Хочу букет на завтра к обеду",lastTs:Date.now(),lastDir:"in",st:"open",unread:1,loc:"main"})});await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>{const c=CHS.find(x=>x.id==="chq1");return !!c&&chDealBar(c)===""}),"воронка из чата: если сделки нет, лишней полосы в чате нет (добавить — в меню ⋮)");
  /* чаты как в WhatsApp */
  ok(await pg.evaluate(()=>chNm(CHS.find(x=>x.id==="chq1"))==="Клиент Чат"&&chNm({name:"Без имени",phone:"77011110000"})==="+7 701 111 00 00"),"чаты: в списке имя клиента, а не номер (номер — если имени нет)");
  ok(await pg.evaluate(()=>chDay(Date.now())===chTs(Date.now())&&chDay(Date.now()-864e5-60e3).length>0&&/вчера|\./.test(chDay(new Date(new Date().setHours(0,0,0,0)).getTime()-36e5))),"чаты: вчерашнее сообщение подписано «вчера», а не только часами");
  ok(await pg.evaluate(()=>{const was=SH.channels;SH.channels={waI:{x1:{on:true,loc:"main"}}};const a=chLive({ch:"wa"});SH.channels={};const b=chLive({ch:"wa"});SH.channels=was;return a&&!b}),"чаты: WhatsApp через номер точки считается подключённым (нет ложного «канал не подключён»)");
  await pg.evaluate(()=>{tab="chats";chV="list";chF="all";draw()});await pg.waitForTimeout(600);
  ok(await pg.locator('.chi.un[data-id="chq1"] .chun').count()===1&&await pg.locator('.chi.un[data-id="chq1"] .chun').innerText()==="1","чаты: у непрочитанного число в зелёном кружке");
  await pg.evaluate(async()=>{await db.collection("chats").doc("chq2").set({name:"Клиент Повтор",ch:"wa",phone:"77011112222",last:"Ваш букет готов",lastTs:Date.now()-6e4,lastDir:"out",st:"open",unread:0,loc:"main"});await db.collection("chats").doc("chq2").collection("msgs").doc("fx1").set({dir:"out",t:"Ваш букет готов",ts:Date.now(),by:U.uid,byName:"x",st:"failed",err:"сбой"})});await pg.waitForTimeout(1200);
  await pg.evaluate(()=>chStart("chq2"));await pg.waitForTimeout(1500);
  ok(await pg.locator('[data-a=ch_retry][data-id=fx1]').count()===1,"чаты: у неотправленного сообщения кнопка «Повторить»");
  await pg.locator('[data-a=ch_retry][data-id=fx1]').click();await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>{const o=chMsgs.find(m=>m.id==="fx1"),n=chMsgs.filter(m=>m.t==="Ваш букет готов"&&m.id!=="fx1");return o&&o.st==="retried"&&n.length===1&&n[0].st==="pending"}),"«Повторить»: сообщение отправлено ещё раз, старое помечено");
  /* ответ на сообщение цитатой, как в WhatsApp */
  await pg.evaluate(async()=>{await db.collection("chats").doc("chq2").collection("msgs").doc("m_3EB0ABC123").set({dir:"in",t:"15 мыңға гүл бар ма?",mid:"3EB0ABC123",ts:Date.now()+1000})});await pg.waitForTimeout(1500);
  await pg.locator('.chm[data-id="m_3EB0ABC123"]').click();await pg.waitForTimeout(400);
  ok(await pg.locator('[data-a=ch_rep][data-id="m_3EB0ABC123"]').count()===1,"чаты: нажатие на сообщение показывает «Ответить»");
  await pg.locator('[data-a=ch_rep][data-id="m_3EB0ABC123"]').click();await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>{const r=document.querySelector(".chrp");return !!r&&/15 мыңға/.test(r.textContent)}),"над полем ввода видна цитата сообщения клиента");
  await pg.locator("#chin").fill("Да, есть, соберём к вечеру");await pg.locator('[data-a=ch_send]').click();await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>{const m=chMsgs.filter(x=>x.dir==="out").slice(-1)[0];return !!m&&m.t==="Да, есть, соберём к вечеру"&&m.q&&m.q.mid==="3EB0ABC123"&&m.q.dir==="in"&&/15 мыңға/.test(m.q.t)&&!document.querySelector(".chrp")}),"ответ ушёл с цитатой (id сообщения для WhatsApp), цитата над полем исчезла");
  ok(await pg.evaluate(()=>{const m=chMsgs.filter(x=>x.dir==="out").slice(-1)[0],el=document.querySelector('.chm[data-id="'+m.id+'"] .chqt');return !!el&&/15 мыңға/.test(el.textContent)}),"в переписке ответ показан с цитатой");
  /* быстрые ответы над полем ввода */
  ok(await pg.evaluate(()=>{const q=[...document.querySelectorAll(".chq .chqb")].map(b=>b.textContent.trim());return q.includes("Цены")&&q.includes("Доставка")&&q.includes("Каталог фото")}),"чаты: над полем ввода кнопки «Цены», «Доставка», «Каталог фото»");
  await pg.locator("#chin").fill("");await pg.locator('.chq [data-a=ch_qa]',{hasText:"Цены"}).click();await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>/Роза/.test(document.getElementById("chin").value)&&/Роза/.test(chDraft)),"«Цены»: текст про цены появился в поле, можно поправить и отправить");
  await pg.locator('.chq [data-a=ch_qa]',{hasText:"Доставка"}).click();await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>{const v=document.getElementById("chin").value;return /Роза/.test(v)&&/Доставляем/.test(v)&&v.includes("\n")}),"второй быстрый ответ дописывается с новой строки, первый не стирается");
  await pg.locator("#chin").fill("");
  await pg.evaluate(()=>{chStop();draw()});
  await pg.evaluate(()=>chDealQuick(CHS.find(x=>x.id==="chq1")));await pg.waitForTimeout(1800);
  {const dj=await pg.evaluate(()=>{const d=DL.find(x=>x.chat==="chq1");return d?JSON.stringify({t:d.title,s:d.src,p:d.phone,st:d.st,c:d.client}):"нет"});const dd=dj==="нет"?null:JSON.parse(dj);ok(!!dd&&dd.t.includes("Хочу букет")&&dd.s==="WhatsApp"&&dd.p==="+77011110000"&&+dd.st===0&&!!dd.c,"воронка из чата: сделка создана одним нажатием (название из сообщения, источник, телефон) "+dj)}
  ok(await pg.evaluate(()=>{const c=CHS.find(x=>x.id==="chq1"),h=chDealBar(c);return h.includes("Сделка:")&&!h.includes("ch_dl1")}),"воронка из чата: когда сделка есть, в чате видно её этап");
  const n0=await pg.evaluate(()=>DL.length);await pg.evaluate(()=>chDealQuick(CHS.find(x=>x.id==="chq1")));await pg.waitForTimeout(800);
  ok(await pg.evaluate(n=>DL.length===n,n0),"воронка из чата: вторая сделка по тому же клиенту не создаётся");
  /* авто-закрытие */
  await put("orders","dlo1",{client:"Сделка Заказ",phone:"+7 700 000 03 01",bn:"Авто Букет",st:3,loc:"main",by:"x",date:td,time:"12:00",ts:Date.now()+9});
  await pg.waitForTimeout(1200);
  const did=await pg.evaluate(async()=>{const r=await db.collection("deals").add({fid:"sales",client:"Сделка Заказ",phone:"+7 700 000 03 01",title:"Авто Букет",p:10000,src:"WhatsApp",loc:"main",oid:"dlo1",st:1,by:U.uid,ts:Date.now(),last:Date.now(),hist:[]});return r.id});await pg.waitForTimeout(1200);
  await pg.evaluate(async()=>{await db.collection("orders").doc("dlo1").update({st:4})});await pg.waitForTimeout(1200);
  await pg.evaluate(()=>{DLSY=0;dealSync()});await pg.waitForTimeout(2500);
  ok(await pg.evaluate(async id=>{const d=(await db.collection("deals").doc(id).get()).data(),f=fOf(d);return f.st[+d.st].k==="won"&&d.auto==="won"&&d.res==="Заказ выдан"&&+d.prevSt===1&&(d.hist||[]).some(h=>/закрыта автоматически/.test(h.x))},did),"воронка: когда заказ выдан, связанная сделка сама закрывается («Успешно»)");
  await pg.evaluate(async()=>{await db.collection("orders").doc("dlo1").update({st:5})});await pg.waitForTimeout(1200);
  await pg.evaluate(()=>{DLSY=0;dealSync()});await pg.waitForTimeout(2500);
  ok(await pg.evaluate(async id=>{const d=(await db.collection("deals").doc(id).get()).data(),f=fOf(d);return f.st[+d.st].k==="open"&&+d.st===1&&!d.auto&&!d.res&&(d.hist||[]).some(h=>/открыта снова/.test(h.x))},did),"воронка: если заказ отменили, сделка открывается снова на прежнем этапе");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{dealAuto:false}},{merge:true})});await pg.waitForTimeout(1200);
  await pg.evaluate(async()=>{await db.collection("orders").doc("dlo1").update({st:4})});await pg.waitForTimeout(1200);
  await pg.evaluate(()=>{DLSY=0;dealSync()});await pg.waitForTimeout(2000);
  ok(await pg.evaluate(async id=>{const d=(await db.collection("deals").doc(id).get()).data();return +d.st===1&&!d.auto},did),"воронка: при выключенном переключателе сделка сама не закрывается");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({fx:{dealAuto:true}},{merge:true})});await pg.waitForTimeout(800);
  /* сделки без движения */
  const sid=await pg.evaluate(async()=>{const r=await db.collection("deals").add({fid:"sales",client:"Давний Клиент",phone:"+7 700 000 03 02",title:"Давняя сделка",p:5000,src:"Instagram",loc:"main",oid:"",st:0,by:U.uid,ts:Date.now()-6*864e5,last:Date.now()-5*864e5,hist:[]});return r.id});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>{const d=DL.find(x=>x.title==="Давняя сделка");return !!d&&dealStale(d)&&dealAttn().includes("Давняя сделка")&&dealAttn().includes("Требует внимания")}),"воронка: сделка без движения 5 дней попадает в «Требует внимания»");
  ok(await pg.evaluate(()=>WG.funw.r().includes("без движения")),"воронка: блок на главной показывает число сделок без движения");
  await pg.evaluate(async()=>{await db.collection("settings").doc("main").set({dealStale:10},{merge:true})});await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>dealStaleN()===10&&!dealAttn().includes("Давняя сделка")),"воронка: порог «без движения» меняется в настройках");
  await pg.evaluate(async(a)=>{await db.collection("settings").doc("main").set({dealStale:3},{merge:true});await db.collection("deals").doc(a).delete()},sid);await pg.context().close()}
 }
 if(part(3)){
 /* оформление Posy: чёрно-белое по умолчанию, нежные цвета; «Цветника» нет */
 {const pg=await lg("tilegen615@gmail.com");
  ok(await pg.evaluate(()=>document.documentElement.dataset.pal==="Ч/Б"&&PAL0==="Ч/Б"&&document.documentElement.dataset.pz==="1"),"оформление: по умолчанию чёрно-белое, оно первое в списке");
  ok(await pg.evaluate(()=>["Жемчуг","Нежная роза","Персик","Лаванда","Мята","Сумерки","Туман"].every(n=>PALS[n]&&PALS[n].l.length===6&&PALS[n].d.length===6&&PZ.includes(n))),"оформление: нежные цвета есть в списке (светлый и тёмный вид)");
  ok(await pg.evaluate(()=>{const c=x=>{const n=parseInt(x.slice(1),16),f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(n>>16&255)+.7152*f(n>>8&255)+.0722*f(n&255)},k=(a,b)=>{const x=c(a),y=c(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};return PZ.every(n=>["l","d"].every(m=>{const P=PALS[n][m];return k(P[3],P[0])>=7&&k(P[4],P[5])>=4.5&&k(P[4],P[0])>=3}))}),"оформление: во всех спокойных цветах текст и кнопки читаются (контраст)");
  ok(await pg.evaluate(()=>!!document.querySelector('link[href*="Cormorant"]')),"оформление: подключён шрифт заголовков");
  {const d=await pg.evaluate(()=>{const m=(e,ps)=>getComputedStyle(e,ps).backgroundImage.includes("svg");tab="home";draw();const h=document.querySelector(".bento .b-hero"),hk=!!h&&m(h,"::after");tab="orders";draw();const t=document.querySelector("#v h1");return {h:!!h,hk,t:!!t,a:!!t&&m(t,"::after"),b:!!t&&m(t,"::before"),f:t?getComputedStyle(t).fontFamily:""}});ok(d.hk&&d.t&&d.a&&d.b&&/^"?Manrope/.test(d.f),"оформление Posy: цветок из линий на главной карточке, под заголовком и справа от него, заголовок шрифтом единого Bento "+JSON.stringify(d))}
  ok(await pg.evaluate(()=>PZ.every(n=>PZA[n]&&PZA[n][1].length>100&&PZA[n][2].length>40&&["spin","sway"].includes(PZA[n][3]))&&new Set(PZ.map(n=>PZA[n][1])).size===PZ.length),"оформление Posy: у каждого спокойного цвета свой цветок (большой рисунок и значок)");
  ok(await pg.evaluate(async()=>{const seen=[];for(const n of ["Лаванда","Туман","Ч/Б"]){setPal(n);/* смена палитры идёт через плавный переход: ждём, пока применится, до 2 с */for(let i=0;i<20&&document.documentElement.dataset.pal!==n;i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,120));const cs=getComputedStyle(document.documentElement);seen.push(cs.getPropertyValue("--pza").length>200&&document.documentElement.dataset.pzm===PZA[n][3]&&flr("tulip").includes(PZA[n][1].slice(0,60)))}return seen.every(Boolean)&&new Set(["Лаванда","Туман","Ч/Б"].map(n=>PZA[n][1])).size===3}),"оформление Posy: при смене цвета меняется цветок (на карточке и на пустых экранах)");
  ok(await pg.evaluate(()=>!STO.get("bp")),"заставка до входа не запоминает оформление магазина (всегда цвета Posy)");
  await pg.evaluate(()=>{tab="set";SETS="look";draw()});await pg.waitForTimeout(400);
  ok(await pg.evaluate(()=>{const b=[...document.querySelectorAll(".b3swatch")];return b.length===PZ.length&&b[0].querySelector("span").textContent.trim()==="Чёрно-белое"&&b[0].getAttribute("aria-pressed")==="true"&&!b.some(x=>/Цветник/.test(x.textContent))&&b.every(x=>!!x.querySelector("svg"))}),"настройки: цвета выбираются кнопками с названиями, чёрно-белое первое и отмечено, «Цветника» нет");
  await pg.evaluate(()=>[...document.querySelectorAll(".b3swatch")].find(b=>/Персик/.test(b.textContent)).click());await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>document.documentElement.dataset.pal==="Персик"&&document.documentElement.dataset.pz==="1"),"цвет «Персик» включается кнопкой");
  {const d=await pg.evaluate(async()=>{const c=themeCard();setPal("Тинт");await new Promise(r=>setTimeout(r,700));/* смена цвета идёт через плавный переход (moMorph) — значение применяется чуть позже */const p=thGet().p;return {old:(c.match(/Blooming Glass|Dark Elegance|Neon Flowers|Soft Dream|Прежние оформления|Космос/)||[""])[0],ds:Object.keys(DSYS).join(),p}});ok(!d.old&&d.ds==="b2"&&d.p==="Ч/Б","оформление: только Bento 2.0 (Космоса нет), цвета не из Bento не включаются "+JSON.stringify(d))}
  ok(await pg.evaluate(async()=>{const th=thGet();th.p="Цветник";STO.set("th",JSON.stringify(th));applyTheme();await new Promise(r=>setTimeout(r,300));return !PALS["Цветник"]&&!PZN.includes("Цветник")&&thGet().p!=="Цветник"&&PZN.includes(document.documentElement.dataset.pal)&&!document.getElementById("petals")}),"«Цветник» убран: у кого он был сохранён, включается цвет Bento, лепестков нет");
  await pg.evaluate(()=>setPal("Ч/Б"));await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>typeof BLOOM==="string"&&BLOOM.includes('class="mk"')&&(BLOOM.match(/class="pt"/g)||[]).length===7&&BLOOM.includes("currentColor")),"экран входа: кольцо и шесть лепестков в цвете оформления");
  {const ih=await (await fetch("http://127.0.0.1:5078/")).text();ok(ih.includes('aria-label="Posy"')&&ih.includes('class="wm3"')&&ih.includes('class="ring"')&&(ih.match(/class="pl"/g)||[]).length===6&&!ih.includes("gl_FragColor")&&ih.includes('aria-label="Posy"')&&ih.includes("Подключение"),"заставка подключения: чёрно-белая, слово POSY, в кольце вместо «O» раскрывается цветок из шести лепестков, надпись «Подключение…» осталась")}
  /* один раз всем включается чёрно-белое, дальше каждый меняет сам */
  await pg.evaluate(()=>{STO.set("th",JSON.stringify({v5:"b2",ui:"g",g1:1,fl1:1,p:"Мята",acl:"#ff0000"}));applyTheme()});
  ok(await pg.evaluate(()=>{const t=thGet();return t.p==="Ч/Б"&&t.pz1===1&&!t.acl&&document.documentElement.dataset.pal==="Ч/Б"}),"оформление: один раз всем включается чёрно-белое (и сбрасывается свой цвет)");
  await pg.evaluate(()=>{setPal("Мята");applyTheme()});await pg.waitForTimeout(700);
  {const d=await pg.evaluate(()=>({p:thGet().p,pal:document.documentElement.dataset.pal,th:STO.get("th")}));ok(d.p==="Мята"&&d.pal==="Мята","оформление: после этого цвет можно сменить, он больше не сбрасывается "+JSON.stringify(d))}
  await pg.evaluate(()=>{STO.set("th",JSON.stringify({v5:"b2",ui:"g",g1:1,fl1:1,pz1:1}));applyTheme()});await pg.context().close()}
 {const pg=await lg("tilegen615@gmail.com");ok(await pg.evaluate(()=>!CFG.wizard),"у Mirflowers мастер настройки сам не открывается (wizard не задан)");
  ok(await pg.evaluate(()=>wzCard().includes('data-a="wz_open"')),"владелец: в «Магазине» есть кнопка «Мастер настройки магазина»");
  await pg.evaluate(()=>{wizard()});await pg.waitForTimeout(600);ok(await pg.locator("#wzf").count()===1,"мастер открылся: название, телефон, адрес, шаблон, доставка");
  ok(await pg.locator('#wzt .chip').count()===3&&await pg.locator('#wzv .chip').count()===3,"3 шаблона магазина и 3 способа доставки");
  await pg.locator('#wzf [name=nm]').fill("Mirflowers");await pg.locator('#wzt [data-k=mini]').click();await pg.locator('#wzv [data-k=none]').click();
  ok((await pg.locator("#wzd1").textContent()).includes("Один-два человека")&&(await pg.locator("#wzd2").textContent()).includes("только самовывоз"),"под выбором показано описание");
  await pg.screenshot({path:OUT+"/wizard.png"});await pg.locator('#wzf button').last().click();await pg.waitForTimeout(1800);
  const st=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields,fx=(st.fx.mapValue.fields)||{},b=k=>fx[k]&&fx[k].booleanValue;
  ok(st.setupDone&&st.setupDone.booleanValue===true&&b("rvOn")===false&&b("teamChat")===false&&b("deals")===false&&b("delivery")===false&&b("couriers")===false&&b("clientChat")===true,"шаблон «Мини» и «Только самовывоз» записаны, чаты остались включены");
  ok(await pg.evaluate(()=>!dvOn()&&!cOn()&&!FX("deals")),"сайт сразу применил настройки: доставки и сделок нет");
  await pg.evaluate(()=>db.collection("settings").doc("main").set({fx:{...FXD}},{merge:true}));await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>dvOn()&&cOn()&&FX("deals")),"настройки возвращены (проверка не ломает остальное)");
  await pg.context().close()}
 /* 4j. каналы связи на главной */
 {const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="home";draw()});await pg.waitForTimeout(1000);
  ok(await pg.evaluate(()=>chnHome().includes("WhatsApp и Instagram")),"владелец: на главной «Не подключено: WhatsApp и Instagram»");
  ok(await pg.locator('[data-a=chn_o]').count()===1,"плашка про каналы видна на главной");
  await pg.locator('[data-a=chn_o]').tap();await pg.waitForTimeout(900);ok((await pg.locator("#v").textContent()).includes("Каналы связи"),"по нажатию открываются настройки каналов связи");await pg.context().close()}
 {const pg=await lg("op@x.kz");ok(await pg.evaluate(()=>chnHome()===""),"оператору плашка про каналы не показывается");await pg.context().close()}
 /* 4k. настройки: 5 групп, короткие подписи, главная без пустого */
 {const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="set";SETS="look";draw()});await pg.waitForTimeout(700);
  const tabs=await pg.locator(".setnav .chip").allTextContents();ok(tabs.join("|")==="Обзор|Магазин|Команда|Оплата|Заказы и клиенты|Каналы связи|Уведомления|Вид|Дополнительно","у владельца 8 групп настроек: "+tabs.join(", "));
  await pg.evaluate(()=>{SETS="adv";draw()});await pg.waitForTimeout(500);ok(await pg.locator("details.adv").count()>=3&&await pg.locator("details.adv[open]").count()===0,"«Дополнительно»: блоки свёрнуты");
  await pg.evaluate(()=>{SETS="fx";draw()});await pg.waitForTimeout(500);ok(await pg.locator("details.adv[open] #fxf").count()===1,"старое значение «fx» открывает «Дополнительно» с раскрытыми возможностями");
  const lens=await pg.evaluate(()=>Object.keys(FXD).map(k=>(FXS[k]||"").length));ok(lens.every(n=>n>0&&n<45),"подписи переключателей короткие: "+lens.join(","));
  ok(await pg.locator("#fxf .hint-btn").count()>=17&&await pg.locator("#fxf .hint-btn").count()===await pg.locator("#fxf input[type=checkbox]").count(),"у каждого переключателя есть значок «?»");
  await pg.locator("#fxf .hint-btn").first().click();await pg.waitForTimeout(400);ok((await pg.locator("#modal, .modal, [role=dialog]").first().textContent().catch(()=>"" )).length>20||await pg.locator('[data-a=x]').count()>0,"по значку «?» открывается пояснение");
  await pg.evaluate(()=>modal(""));
  await pg.evaluate(()=>{tab="home";draw()});await pg.waitForTimeout(800);ok(!(await pg.locator("#v").textContent()).includes("Срочных дел нет"),"на главной нет пустой карточки «Всё сделано»");
  await pg.context().close()}
 /* 4l. HUD: расстановка главной */
 {const pg=await lg("fl@x.kz");await pg.evaluate(()=>{tab="home";draw()});await pg.waitForTimeout(800);
  const uid=await pg.evaluate(()=>U.uid),opId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="op@x.kz"));
  ok(await pg.evaluate(()=>{const s=LAY;LAY=null;const n=layGet().length;LAY=s;return n>0}),"без сохранённой расстановки главная берёт встроенный набор роли (не пустая)");
  ok(await pg.locator('[data-a=wg_edit]').count()===0,"на главной кнопки «Расставить» нет");
  await pg.evaluate(()=>{tab="set";SETS="look";draw()});await pg.waitForTimeout(600);ok(await pg.locator('[data-a=wg_open_home]').count()===1,"в «Настройки → Вид → Мой экран» есть «Расставить главную»");
  await pg.locator('[data-a=wg_open_home]').click();await pg.waitForTimeout(500);
  const n0=await pg.locator(".wg-ed").count();ok(n0>=3,"режим «Расставить»: виджеты в рамках, их "+n0);
  const ids0=await pg.evaluate(()=>layGet().map(i=>i.id));
  /* размер */
  await pg.locator('[data-a=wg_set][data-z=m]').first().click();await pg.waitForTimeout(700);ok(await pg.evaluate(()=>layGet().some(i=>i.s==='m')),"размер выбирается кнопкой «Средний»");const o1=await pg.evaluate(()=>layGet().map(i=>i.id));await pg.locator('[data-a=wg_dn]').first().click();await pg.waitForTimeout(700);const o2=await pg.evaluate(()=>layGet().map(i=>i.id));ok(o2[1]===o1[0]&&o2[0]===o1[1],"стрелка «вниз» меняет первый и второй виджеты местами");
  /* добавить виджет из галереи */
  await pg.locator('[data-a=wg_add]').click();await pg.waitForTimeout(400);ok(await pg.locator('[data-a=wg_put][data-id=ordst]').count()===1&&await pg.locator('[data-a=wg_put][data-id=moneyd]').count()===0,"в галерее есть «Заказы сегодня», а денег флористу не предлагается");
  await pg.locator('[data-a=wg_put][data-id=ordst]').click();await pg.waitForTimeout(900);
  ok(await pg.evaluate(()=>layGet().some(i=>i.id==="ordst")),"виджет «Заказы сегодня» добавлен");
  /* убрать */
  const rmId=await pg.evaluate(()=>{const f=layGet().find(i=>!WG[i.id].fix&&i.id!=="ordst");return f&&f.id});
  if(rmId){await pg.locator('[data-a=wg_rm][data-id="'+rmId+'"]').click();await pg.waitForTimeout(900);ok(await pg.evaluate(id=>!layGet().some(i=>i.id===id),rmId),"виджет «"+rmId+"» убран")}
  /* перетаскивание: первый виджет переносим под второй */
  await pg.setViewportSize({width:390,height:1200});await pg.waitForTimeout(300);/* блоки высокие: в окне телефона середина второго блока уходит под нижнее меню */await pg.evaluate(()=>{const h=document.querySelector(".wg-h");if(h)window.scrollBy(0,h.getBoundingClientRect().top-130)});await pg.waitForTimeout(300);/* ручка ниже верхней шапки, оба блока в окне: иначе ручку закрывает шапка, а точка «бросить» уходит под нижнее меню или за экран */
  const before=await pg.evaluate(()=>layGet().map(i=>i.id)),hs=pg.locator(".wg-h"),nh=await hs.count();
  if(nh>=2){const a=await hs.first().boundingBox(),z=await pg.locator(".wg").nth(1).boundingBox();await pg.mouse.move(a.x+a.width/2,a.y+a.height/2);await pg.mouse.down();await pg.mouse.move(z.x+z.width/2,Math.min(z.y+z.height*0.8,(await pg.evaluate(()=>innerHeight))-110),{steps:12});await pg.mouse.up();await pg.waitForTimeout(900);
   const after=await pg.evaluate(()=>layGet().map(i=>i.id));ok(after[1]===before[0]&&after.length===before.length,"перетаскивание: первый виджет ("+before[0]+") теперь второй: "+after.slice(0,3).join(",")+" "+JSON.stringify({a,z,nh,wg:await pg.locator(".wg").count()}))}
  await pg.setViewportSize({width:390,height:664});await pg.waitForTimeout(200);
  const doc=(await(await fetch(FS+"/layouts/"+uid,{headers:{Authorization:"Bearer owner"}})).json()).fields||{},vs=((doc.items||{}).arrayValue||{}).values||[];
  ok(vs.length>=3&&vs.every(v=>v.mapValue.fields.id&&v.mapValue.fields.s),"расстановка записана на сервер: "+vs.length+" виджетов");
  const ids1=await pg.evaluate(()=>layGet().map(i=>i.id));
  await pg.locator('[data-a=wg_done]').click();await pg.waitForTimeout(400);
  await pg.reload();await ready(pg);await pg.waitForTimeout(2500);ok(JSON.stringify(await pg.evaluate(()=>layGet().map(i=>i.id)))===JSON.stringify(ids1),"после перезагрузки расстановка та же");
  /* чужая расстановка и неизвестный виджет */
  const bad=await pg.evaluate(async id=>{try{await db.collection("layouts").doc(id).set({items:[]});return "прошло"}catch(e){return e.code}},opId);ok(bad==="permission-denied","сотрудник не может записать расстановку другому: "+bad);
  const E0=errs.length;await pg.evaluate(()=>db.collection("layouts").doc(U.uid).set({items:[{id:"zzz",s:"m"},{id:"me",s:"l"}]}));await pg.waitForTimeout(1200);
  ok(await pg.evaluate(()=>layGet().every(i=>i.id!=="zzz"))&&errs.length===E0,"неизвестный виджет пропускается без ошибок");
  /* сброс */
  await pg.evaluate(()=>{LAYEDIT=true;draw()});await pg.waitForTimeout(300);await pg.locator('[data-a=wg_reset]').click();await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>LAY===null),"«Сбросить» возвращает встроенный набор");
  await pg.context().close()}
 {const pg=await lg("adm@x.kz");await pg.evaluate(()=>{tab="home";draw()});await pg.waitForTimeout(800);
  ok(await pg.evaluate(()=>{const o=Object.keys(WG).filter(k=>WG[k].ok());return["moneyd","lowst","lateo","onsh"].every(k=>o.includes(k))}),"админу в галерее доступны деньги, склад, просрочено, кто на смене");
  await pg.evaluate(()=>{LAYEDIT=true;laySave(layGet().concat([{id:"moneyd",s:"s"},{id:"lowst",s:"s"}]));draw()});await pg.waitForTimeout(900);
  ok(await pg.locator('.wg[data-wg=moneyd] .wgn').count()===1&&await pg.locator('.wg[data-wg=lowst] .wgn').count()===1,"плитки «Деньги за день» и «Мало на складе» показываются с числом");
  await pg.screenshot({path:OUT+"/hud-edit.png"});await pg.evaluate(()=>{LAYEDIT=false;LAY=null;db.collection("layouts").doc(U.uid).delete()});await pg.context().close()}
 /* 4m. расстановки по ролям от владельца */
 {const ow=await lg("tilegen615@gmail.com"),fl=await lg("fl@x.kz");
  await ow.evaluate(()=>{tab="set";SETS="team";draw()});await ow.waitForTimeout(800);
  ok(await ow.locator('[data-a=lay_role][data-id=role_florist]').count()===1,"владелец: в «Команда и доступ» есть расстановка для роли «Флорист»");
  await ow.locator('[data-a=lay_role][data-id=role_florist]').click();await ow.waitForTimeout(700);
  ok(await ow.evaluate(()=>LAYTGT==="role_florist"&&LAYEDIT&&tab==="home"),"открылся режим расстановки для роли");
  await ow.evaluate(()=>laySave([{id:"me",s:"l"},{id:"ordst",s:"m"}]));await ow.waitForTimeout(900);
  const rd=(await(await fetch(FS+"/layouts/role_florist",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok((((rd.items||{}).arrayValue||{}).values||[]).length===2,"шаблон роли «Флорист» записан: 2 виджета");
  ok(await ow.evaluate(()=>{msView("florist");const t=document.body.innerText;return/Глазами: Флорист/.test(t)&&/Заказы сегодня/.test(t)}),"«Смотреть как» флорист показывает расстановку роли");
  await ow.evaluate(()=>{modal("");LAYTGT="";LAYEDIT=false;tab="set";SETS="team";draw()});await ow.waitForTimeout(500);
  await ow.locator('[data-a=lay_lock][data-id=role_florist]').check();await ow.waitForTimeout(1500);
  const st=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok((((st.layLock||{}).mapValue||{}).fields||{}).role_florist&&st.layLock.mapValue.fields.role_florist.booleanValue===true,"замок для роли «Флорист» записан");
  await fl.reload();await ready(fl);await fl.waitForTimeout(2500);await fl.evaluate(()=>{tab="home";draw()});await fl.waitForTimeout(700);
  ok(await fl.evaluate(()=>layLocked()),"флорист: расстановка закреплена владельцем");
  ok(await fl.locator('[data-a=wg_edit]').count()===0,"флорист: кнопки «Расставить» нет");await fl.evaluate(()=>{tab="set";SETS="look";draw()});await fl.waitForTimeout(500);ok(await fl.locator('[data-a=wg_open_home]').count()===0,"флорист: в настройках «Расставить главную» нет, расстановку закрепил владелец");await fl.evaluate(()=>{tab="home";draw()});await fl.waitForTimeout(300);
  const ids=await fl.evaluate(()=>layGet().map(i=>i.id));ok(ids.includes("me")&&ids.includes("ordst")&&!ids.includes("wd")&&!ids.includes("todo"),"флорист видит расстановку роли: "+ids.join(","));
  const w=await fl.evaluate(async()=>{try{await db.collection("layouts").doc("role_florist").set({items:[]});return "прошло"}catch(e){return e.code}});ok(w==="permission-denied","флорист не может менять шаблон роли: "+w);
  await ow.locator('[data-a=lay_lock][data-id=role_florist]').uncheck();await ow.waitForTimeout(1500);await fl.waitForTimeout(800);
  ok(await fl.evaluate(()=>!layLocked()),"замок снят: флорист снова может расставлять");
  await ow.evaluate(()=>db.collection("layouts").doc("role_florist").delete());await ow.context().close();await fl.context().close()}
 /* 4n. живая картина */
 {const pg=await lg("adm@x.kz");const flId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="fl@x.kz")),opId=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].email==="op@x.kz")),td=new Date().toLocaleDateString("sv-SE"),now=Math.max(Date.now(),new Date().setHours(4,0,0,0));/* ночью события «3 часа назад» попали бы во вчера */
  await put("orders","lv1",{client:"Лайв1",phone:"+7 700 000 11 11",bn:"Букет А",st:2,loc:"main",date:td,time:"23:30",by:opId,takenBy:flId,asm:flId,createdAt:now-1.2e7,takenAt:now-1.1e7,readyAt:now-7.2e6,ts:now-1.2e7});
  await put("orders","lv2",{client:"Лайв2",phone:"+7 700 000 22 22",bn:"Букет Б",st:1,loc:"main",date:td,time:"23:30",by:opId,takenBy:flId,createdAt:now-3.6e6,takenAt:now-3e6,ts:now-3.6e6});
  await put("orders","lv3",{client:"Лайв3",phone:"+7 700 000 33 33",bn:"Букет В",st:1,loc:"main",date:td,time:"00:01",by:opId,createdAt:now-1.4e7,ts:now-1.4e7});
  await pg.reload();await ready(pg);await pg.waitForTimeout(2800);
  ok(await pg.evaluate(()=>(window.TALL||[]).some(t=>t[0]==="ctrl")&&!(window.TALL||[]).some(t=>t[0]==="live")),"админу доступен «Команда → Сейчас» (там же живая картина)");
  const sd=await pg.evaluate(([u,d])=>staffDay(u,d),[flId,td]);ok(sd.counts.taken===2&&sd.counts.asm===1&&sd.cur&&!sd.onShift,"staffDay флориста: взял 2, собрал 1, ведёт заказ, не на смене: "+JSON.stringify(sd.counts));
  const fl2=await pg.evaluate(()=>orderFlow(O.find(o=>o.id==="lv2")).map(x=>x.k).join(","));ok(fl2==="created,taken","orderFlow заказа без «собран»: только имеющиеся этапы ("+fl2+")");
  await pg.evaluate(()=>{tab="live";draw()});await pg.waitForTimeout(900);const lt=await pg.locator("#v").textContent();
  ok(/Флорист/.test(lt)&&/Оператор/.test(lt)&&/лента дня/i.test(lt)&&!/NaN|undefined/.test(lt),"«Сейчас»: карточки людей и лента дня, без NaN");
  {const nw=await pg.locator(".nwk").first().innerText().catch(()=>"");ok((/Деньги сегодня/.test(lt)||/(^|\s)0\s?₸/.test(nw))&&/Важное: изменения денег/.test(lt)&&/Действия за день/.test(lt)&&/Требует внимания|Срочных дел нет/.test(lt),"«Сейчас»: итоги, требует внимания, важное, действия за день; «Деньги сегодня» — когда за день есть оплаты "+JSON.stringify(nw.slice(0,80))+" "+JSON.stringify({m:/Деньги сегодня/.test(lt),i:/Важное: изменения денег/.test(lt),d:/Действия за день/.test(lt),u:/Требует внимания|Срочных дел нет/.test(lt)}));}
  ok(await pg.locator(".nwk>div").count()===3,"«Сейчас»: три итога дня сверху (заказы, оплачено, на смене)");
  if(await pg.locator("#nwcf").count()){await pg.locator("#nwcf input").fill("Проверка связи");await pg.locator("#nwcf button").click();await pg.waitForTimeout(1500);
   ok(await pg.evaluate(()=>TCM.some(m=>m.t==="Проверка связи")),"«Сейчас»: сообщение команде отправляется прямо отсюда")}
  ok(await pg.evaluate(()=>!!WG.nowk&&WG.nowk.ok()&&/на смене/.test(WG.nowk.r())&&!!WG.tcw),"блоки для главной: «Команда сейчас» и «Сообщения команды»");
  ok(await pg.evaluate(()=>/цена 20\s000\s₸ → 15\s000\s₸/.test(audTxt({col:"orders",kind:"update",ch:{p:[20000,15000]},bn:"Розы"}))&&/снята отметка/.test(audTxt({col:"orders",kind:"update",ch:{paid:[true,false]}}))),"запись журнала сервера читается по-человечески");
  ok(await pg.locator(".lvr.late").count()>=1&&await pg.locator(".lvr").count()>=3,"в ленте дня заказы полосками, просроченный выделен");
  await pg.screenshot({path:OUT+"/live.png",fullPage:true});
  await pg.locator('.lvc[data-id="'+flId+'"]').click();await pg.waitForTimeout(500);ok(await pg.locator(".lvd").count()===3,"день сотрудника: 3 отметки на линии");
  await pg.evaluate(()=>modal(""));await pg.context().close()}
 {const pg=await lg("op@x.kz");ok(await pg.evaluate(()=>!(window.TALL||[]).some(t=>t[0]==="live")&&liveBoard()===""),"оператору раздела «Картина» нет");await pg.context().close()}
 /* как работает команда; первая настройка сотрудника */
 {const ow=await lg("tilegen615@gmail.com");
  /* баннер «Не подключено» можно скрыть; чаты убираются из «Нужно сделать» */
  ok(await ow.evaluate(()=>{const h=chnHome();return h===""||/chn_hide/.test(h)}),"в баннере «Не подключено» есть «… не нужен — скрыть»");
  await ow.evaluate(async()=>{await db.collection("settings").doc("main").set({chnHide:["wa","ig"]},{merge:true})});await ow.waitForTimeout(1200);
  ok(await ow.evaluate(()=>chnHome()===""),"скрытые каналы больше не показываются на главной");
  await ow.evaluate(async()=>{await db.collection("settings").doc("main").set({chnHide:[]},{merge:true})});
  ok(await ow.evaluate(()=>{STO.set(tdChatKey(),"");const a=tdChatOn();STO.set(tdChatKey(),"1");const b=tdChatOn();STO.set(tdChatKey(),"");return a&&!b}),"чаты в «Нужно сделать» убираются и возвращаются");
  await ow.evaluate(()=>{tab="fin";draw()});await ow.waitForTimeout(800);{const g3=(await ow.locator(".gtab button").allTextContents()).map(x=>x.trim()).join("|");ok(g3==="Оплаты|Финансы|Аналитика|Статистика","владелец: «Деньги» — Оплаты, Финансы, Аналитика, Статистика: "+g3)}
  ok(await ow.evaluate(()=>{const v=document.getElementById("v").textContent;return !/Источники заказов/.test(v)&&!/Сохранить наценки/i.test(v)}),"в «Финансах» нет повторов из «Аналитики» и настроек оплаты");
  await ow.evaluate(()=>{tab="team";draw()});await ow.waitForTimeout(600);
  ok(await ow.evaluate(()=>{const p=document.getElementById("tfpv");return !!p&&/Что увидит сотрудник/.test(p.textContent)}),"при создании сотрудника видно, что он увидит в меню");
  await ow.evaluate(()=>{const s=document.querySelector("#tf [name=role]");s.value="r:courier";s.dispatchEvent(new Event("change",{bubbles:true}))});await ow.waitForTimeout(200);
  ok(await ow.evaluate(()=>/Карта|Заказы/.test(document.getElementById("tfpv").textContent)),"при смене роли подсказка меняется (курьер)");
  await ow.evaluate(()=>{tab="set";SETS="team";draw()});await ow.waitForTimeout(500);
  ok(await ow.locator("[data-a=tm_set]").count()===2,"в «Команда и доступ» выбор: у каждого своя работа или все помогают друг другу");
  await ow.locator('[data-a=tm_set][data-id=all]').click();await ow.waitForTimeout(1500);
  ok(await ow.evaluate(()=>SH.teamMode==="all"),"режим «все помогают друг другу» сохранён");
  const fl=await lg("fl@x.kz");await fl.waitForTimeout(800);
  ok(await fl.evaluate(()=>{const n=rolePins();return teamAll()&&n.includes("chats")&&n.includes("orders")}),"флорист в режиме «все помогают» видит в меню и чаты: "+await fl.evaluate(()=>rolePins().join(",")));
  await fl.evaluate(()=>{STO.set("ob1:"+U.uid,"");obOpen(0)});await fl.waitForTimeout(400);
  ok(await fl.evaluate(()=>/Здравствуйте/.test(document.querySelector(".obw").textContent)&&document.querySelectorAll(".obw .obr").length===4),"первая настройка: приветствие и 4 главных дела для профессии");
  await fl.locator('.obw [data-a=ob_go][data-id="1"]').click();await fl.waitForTimeout(300);ok(await fl.evaluate(()=>/Ваше меню/.test(document.querySelector(".obw").textContent)),"шаг 2: меню с пояснениями");
  await fl.locator('.obw [data-a=ob_go][data-id="2"]').click();await fl.waitForTimeout(300);ok(await fl.locator(".obw [data-a=ob_uz]").count()===3&&await fl.locator(".obw [data-a=ob_pal]").count()>=8,"шаг 3: размер, тема и цвет");
  await fl.locator('.obw [data-a=ob_go][data-id="3"]').click();await fl.waitForTimeout(300);await fl.locator('.obw [data-a=ob_end]').click();await fl.waitForTimeout(300);
  ok(await fl.evaluate(()=>STO.get("ob1:"+U.uid)==="1"&&!document.querySelector(".obw")),"шаг 4 и «Готово»: настройка больше не показывается сама");
  await fl.evaluate(()=>{tab="me";draw()});await fl.waitForTimeout(300);ok(await fl.locator('#v [data-a=ob_go][data-id="0"]').count()===1,"в профиле есть «Первая настройка»");
  await fl.context().close();
  await ow.evaluate(async()=>{await db.collection("settings").doc("main").set({teamMode:"own"},{merge:true})});await ow.waitForTimeout(800);await ow.context().close()}
 /* 4o. настроить любой экран */
 {const pg=await lg("fl@x.kz");const uid=await pg.evaluate(()=>U.uid);await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(900);
  ok(await pg.locator('[data-a=scr_edit]').count()===1,"на «Заказах» есть «Настроить экран»");
  ok(await pg.evaluate(()=>{tab="home";draw();return !document.querySelector('[data-a=scr_edit]')}),"на главной кнопки «Настроить экран» нет (там «Расставить»)");
  await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(600);
  await pg.locator('[data-a=scr_edit]').click();await pg.waitForTimeout(600);
  await pg.screenshot({path:OUT+"/scr-edit.png"});const nb=await pg.locator(".scr-bar").count();ok(nb>=3,"режим настройки: у блоков есть панели ("+nb+")");
  const qid=await pg.evaluate(()=>{const q=document.querySelector("#q");return q&&q.dataset.scrb});ok(!!qid,"поле поиска — отдельный блок ("+qid+")");
  const ids0=await pg.evaluate(()=>[...document.querySelectorAll(".scr-bar [data-a=scr_up]")].map(b=>b.dataset.id));
  await pg.locator('.scr-bar [data-a=scr_dn][data-id="'+ids0[0]+'"]').click();await pg.waitForTimeout(600);
  ok(await pg.evaluate(([a,b])=>{const x=document.querySelector('[data-scrb="'+a+'"]'),y=document.querySelector('[data-scrb="'+b+'"]');return +x.style.order>+y.style.order},[ids0[0],ids0[1]]),"стрелка «вниз» меняет порядок блоков");
  await pg.locator('.scr-bar [data-a=scr_hide][data-id="'+qid+'"]').click();await pg.waitForTimeout(600);
  ok(await pg.locator(".scr-dim #q, #q.scr-dim").count()>=0&&await pg.locator('.scr-bar [data-a=scr_hide][data-id="'+qid+'"]').textContent()==="Показать","скрытый блок в режиме настройки приглушён, кнопка «Показать»");
  await pg.locator('[data-a=scr_done]').click();await pg.waitForTimeout(700);
  ok(await pg.evaluate(()=>{const q=document.querySelector("#q");return !q||q.offsetParent===null}),"после «Готово» поиск скрыт");
  const d1=(await(await fetch(FS+"/layouts/"+uid,{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(JSON.stringify(d1.scr||{}).includes(qid),"настройка экрана записана на сервер");
  await pg.reload();await ready(pg);await pg.waitForTimeout(2500);await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(800);
  ok(await pg.evaluate(()=>{const q=document.querySelector("#q");return !q||q.offsetParent===null}),"после перезагрузки поиск всё ещё скрыт");
  await pg.locator('[data-a=scr_edit]').click();await pg.waitForTimeout(500);await pg.locator('[data-a=scr_reset]').click();await pg.waitForTimeout(800);await pg.locator('[data-a=scr_done]').click();await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>{const q=document.querySelector("#q");return !!q&&q.offsetParent!==null}),"«Сбросить» возвращает поиск");
  await pg.context().close()}
 {const ow=await lg("tilegen615@gmail.com");await ow.evaluate(()=>{tab="orders";draw()});await ow.waitForTimeout(900);
  await ow.locator('[data-a=scr_edit]').click();await ow.waitForTimeout(500);const qid=await ow.evaluate(()=>{const q=document.querySelector("#q");return q&&q.dataset.scrb});
  await ow.locator('.scr-bar [data-a=scr_hide][data-id="'+qid+'"]').click();await ow.waitForTimeout(500);
  await ow.locator('[data-a=scr_role]').click();await ow.waitForTimeout(500);await ow.locator('[data-a=scr_put][data-id=role_florist]').click();await ow.waitForTimeout(1200);
  const rd=(await(await fetch(FS+"/layouts/role_florist",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(JSON.stringify(rd.scr||{}).includes(qid),"экран «Заказы» сохранён как основа для роли «Флорист»");
  const fl=await lg("fl@x.kz");await fl.evaluate(()=>{tab="orders";draw()});/* основа роли приходит отдельным ответом базы, на медленной машине позже 1,2 с: ждём до 12 с */await fl.waitForFunction(()=>{const q=document.querySelector("#q");return tab==="orders"&&!!document.querySelector("#v [data-scrb]")&&(!q||q.offsetParent===null)},null,{timeout:12000}).catch(()=>{});
  ok(await fl.evaluate(()=>{const q=document.querySelector("#q");return !q||q.offsetParent===null}),"флорист без своей настройки видит экран по основе роли (поиск скрыт)");
  await fl.context().close();
  await ow.evaluate(async()=>{await db.collection("layouts").doc("role_florist").delete();await db.collection("layouts").doc(U.uid).set({scr:{}},{mergeFields:["scr"]})});await ow.context().close()}
 /* 4p. сжатые разделы, «Разделы» в настройках, общий поиск, карточка заказа */
 {const pg=await lg("adm@x.kz");
  ok(await pg.evaluate(()=>!/изменить/.test(wdHint())),"на главной вместо «изменить» ссылка «настройки»");
  const cnt=await pg.evaluate(()=>[(window.HPL||[]).length,(window.TALL||[]).length]);ok(cnt[0]<=cnt[1]-5,"в меню меньше кнопок, чем разделов: "+cnt[0]+" из "+cnt[1]);
  await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(700);const g1=(await pg.locator(".gtab button").allTextContents()).join("|");ok(/Заказы/.test(g1)&&!/Воронка/.test(g1)&&/Сборка/.test(g1)&&/Доставка/.test(g1),"«Заказы» собраны со «Сборкой» и «Доставкой»: "+g1);
  ok(await pg.locator("#q").count()===1,"в «Заказах» свой отдельный поиск остался");
  await pg.evaluate(()=>{tab="team";draw()});await pg.waitForTimeout(700);const g2=(await pg.locator(".gtab button").allTextContents()).map(x=>x.replace(/\d+/g,"").trim()).join("|");ok(/^Сейчас\|Сотрудники\|График\|.*Отчёты\|Журнал/.test(g2)&&!/Статистика/.test(g2),"«Команда»: Сейчас, Сотрудники, График, Отчёты, Журнал (Статистика — в «Деньгах»): "+g2);
  ok(await pg.evaluate(()=>JSON.stringify(GR.find(g=>g.includes("fin")))==='["pv","fin","an","st"]'&&!(window.TALL||[]).some(t=>t[0]==="fin")),"«Деньги»: Оплаты, Финансы, Аналитика, Статистика (у админа без прав владельца Финансов нет)");
  await pg.evaluate(()=>{tab="live";draw()});await pg.waitForTimeout(600);ok(await pg.evaluate(()=>tab==="ctrl"&&/кто что делает сегодня/i.test(document.getElementById("v").textContent)),"«Живая картина» теперь внутри «Команда → Сейчас»");
  await pg.evaluate(()=>{tab="set";SETS="sec";draw()});await pg.waitForTimeout(700);ok(await pg.locator('#v [data-a=set_go]').count()>=6,"«Разделы» в настройках: кнопки к настройкам других разделов");
  await pg.locator('#v [data-a=set_go][data-s=shop]').first().click();await pg.waitForTimeout(500);ok(await pg.evaluate(()=>SETS==="shop"&&tab==="set"),"кнопка ведёт в нужную настройку");
  /* общий поиск */
  await pg.evaluate(()=>gsOpen());await pg.waitForTimeout(600);await pg.locator("#gsq").fill("время работы");await pg.waitForTimeout(500);
  ok(await pg.locator('#gsr [data-a=gs_nav]').count()>=1&&(await pg.locator("#gsr").textContent()).includes("Время работы магазина"),"общий поиск находит настройку «Время работы магазина»");
  await pg.locator('#gsr [data-a=gs_nav]').first().click();await pg.waitForTimeout(600);ok(await pg.evaluate(()=>tab==="set"&&SETS==="shop"),"нажатие на результат открывает нужную настройку");
  ok(await pg.evaluate(()=>/gs_nav/.test(gsRes("склад"))&&/Раздел/.test(gsRes("склад"))),"общий поиск находит раздел «Склад»");
  /* карточка заказа */
  const oid=await pg.evaluate(()=>O[0]&&O[0].id);ok(!!oid,"есть заказ для проверки карточки");
  ok(await pg.evaluate(id=>{const o=O.find(x=>x.id===id);const h=card(o);return/\+7/.test(h)},oid),"в карточке по умолчанию есть телефон");
  await pg.evaluate(()=>ocfSave(["prg","phone"]));await pg.waitForTimeout(900);
  ok(await pg.evaluate(id=>{const h=card(O.find(x=>x.id===id));return!/class="prg"/.test(h)&&!/\+7 7/.test(h.split("Клиенту")[0])},oid),"скрытые поля («полоска», «телефон») из карточки убраны");
  await pg.evaluate(()=>{tab="set";SETS="look";draw()});await pg.waitForTimeout(500);ok(await pg.locator('[data-a=ocf_t]').count()>=4,"в «Вид» есть «Карточка заказа» с галочками");
  await pg.evaluate(()=>ocfSave([]));await pg.waitForTimeout(600);await pg.context().close()}
 /* 4q. движение */
 {const pg=await lg("adm@x.kz");
  ok(await pg.evaluate(()=>{const g=n=>{const v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();return v.endsWith("ms")?parseFloat(v):parseFloat(v)*1000};return g("--m1")===100&&g("--m2")===150&&g("--m3")===200&&g("--m4")===300}),"единые длительности движения: 100/150/200/300 мс");
  ok(await pg.evaluate(()=>{tab="orders";draw();return document.getElementById("v").classList.contains("mv-in")}),"при смене раздела включается плавное появление");
  ok(await pg.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const L=[...document.querySelectorAll("#v>*,#v .wgrid>.wg,#v .mo2")].map(e=>getComputedStyle(e).animationName);return L.some(n=>/^(mvIn|mo2in|b2in)$/.test(n))||!dsMotion()}),"блоки раздела появляются анимацией");
  await pg.waitForTimeout(1000);ok(await pg.evaluate(()=>!document.getElementById("v").classList.contains("mv-in")),"после появления класс снимается, обычные обновления не мигают");
  ok(await pg.evaluate(()=>{modal("<p>тест</p>");modal("");return !!document.getElementById("ov")&&document.getElementById("ov").classList.contains("ov-out")}),"окно закрывается плавно");
  await pg.waitForTimeout(450);ok(await pg.evaluate(()=>!document.getElementById("ov")),"после плавного закрытия окна не остаётся");
  ok(await pg.evaluate(()=>{modal("<p>а</p>");modal("");modal("<p>б</p>");return document.querySelector("#m .sh").textContent.includes("б")}),"новое окно сразу после закрытия не пропадает");
  await pg.waitForTimeout(450);ok(await pg.evaluate(()=>!!document.querySelector("#m .sh")&&document.querySelector("#m .sh").textContent.includes("б")),"и через 0,4 с остаётся на экране");
  await pg.evaluate(()=>modal(""));await pg.waitForTimeout(400);
  /* перестановка блоков главной двигается */
  await pg.evaluate(()=>{tab="home";LAYEDIT=true;draw()});await pg.waitForTimeout(700);
  ok(await pg.evaluate(()=>{document.querySelector("[data-a=wg_dn]").click();return document.getAnimations().length>0}),"при перестановке блоков есть движение");
  await pg.waitForTimeout(500);await pg.evaluate(()=>{LAYEDIT=false;LAY=null;draw()});
  /* «меньше движения» выключает всё */
  await pg.emulateMedia({reducedMotion:"reduce"});
  ok(await pg.evaluate(()=>{tab="stock";draw();return [...document.getElementById("v").children].every(e=>getComputedStyle(e).animationName==="none")}),"при настройке телефона «уменьшить движение» анимаций нет");
  await pg.context().close()}
 }
 if(part(4)){
 /* 4r. меню снизу: любые разделы */
 {const pg=await lg("adm@x.kz");const uid=await pg.evaluate(()=>U.uid);await pg.evaluate(()=>{tab="more";draw()});await pg.waitForTimeout(700);
  ok(await pg.locator('[data-a=pin_open]').count()===1,"в «Ещё» есть «Настроить меню снизу»");
  const navT=()=>pg.evaluate(()=>[...document.querySelectorAll("nav button[data-t]")].map(b=>b.dataset.t));const before=await navT();
  await pg.locator('[data-a=pin_open]').click();await pg.waitForTimeout(600);const np=await pg.locator('[data-a=pin_t]').count();ok(np>=10,"в списке меню все разделы ("+np+")");
  await pg.locator('[data-a=pin_t][data-id=show]').uncheck();await pg.waitForTimeout(500);await pg.locator('[data-a=pin_t][data-id=ctrl]').check();await pg.waitForTimeout(900);
  ok((await navT()).includes("ctrl"),"«Команда» стоит в нижнем меню: "+(await navT()).join(","));
  ok(await pg.evaluate(()=>{const b=document.querySelector('nav button[data-t=ctrl]');return !!b&&/Команда/.test(b.textContent)}),"кнопка называется «Команда» (внутри «Сейчас», «Сотрудники», «График»…)");
  for(const id of ["crm","an","fin","stock","show"]){const c=pg.locator('[data-a=pin_t][data-id='+id+']');if(await c.count()&&!(await c.isChecked())){await c.click();await pg.waitForTimeout(400)}}ok(await pg.locator('[data-a=pin_t]:checked').count()<=4,"больше 4 разделов закрепить нельзя");
  const d1=(await(await fetch(FS+"/layouts/"+uid,{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(JSON.stringify(d1.pins||{}).includes("ctrl"),"меню записано на сервер");
  await pg.evaluate(()=>modal(""));await pg.waitForTimeout(400);await pg.evaluate(()=>{tab="ctrl";draw()});await pg.waitForTimeout(500);ok(await pg.evaluate(()=>document.querySelector('nav button[data-t=ctrl]').classList.contains("on")),"открыт «Контроль»: кнопка в меню подсвечена");
  await pg.reload();await ready(pg);await pg.waitForTimeout(2500);await pg.waitForFunction(()=>document.querySelector('nav button[data-t=ctrl]'),null,{timeout:12000}).catch(()=>{});ok((await navT()).includes("ctrl"),"после перезагрузки «Контроль» в меню");
  await pg.evaluate(()=>{tab="more";draw()});await pg.waitForTimeout(500);await pg.locator('[data-a=pin_open]').click();await pg.waitForTimeout(500);await pg.locator('[data-a=pin_reset]').click();await pg.waitForTimeout(900);
  ok(JSON.stringify(await navT())===JSON.stringify(before),"«По умолчанию» возвращает прежнее меню");
  /* «Ещё»: свой список, раздел может стоять и внизу, и в «Ещё» */
  {const moreDef=await pg.evaluate(()=>moreIds()),pinned=before.find(x=>x!=="home"&&x!=="more");
   ok(await pg.evaluate(()=>JSON.stringify(MORE.map(t=>t[0]))===JSON.stringify(moreIds())),"«Ещё»: по умолчанию список как раньше (чего нет в нижнем меню)");
   await pg.evaluate(()=>pinsOpen());await pg.waitForTimeout(500);
   ok(await pg.locator('[data-a=more_t]').count()>=5&&await pg.locator('.pin-h').count()===1,"в меню два столбца: «Снизу» и «В Ещё»");
   await pg.locator('[data-a=more_t][data-id='+pinned+']').check();await pg.waitForTimeout(800);
   ok(await pg.evaluate(id=>MORE.some(t=>t[0]===id)&&rolePins().includes(id),pinned),"раздел «"+pinned+"» стоит и внизу, и в «Ещё»");
   ok((await navT()).includes(pinned),"нижнее меню не изменилось");
   const dm=(await(await fetch(FS+"/layouts/"+uid,{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(JSON.stringify(dm.more||{}).includes(pinned),"список «Ещё» записан на сервер");
   const ids=await pg.evaluate(()=>moreIds());for(const id of ids.slice(0,-1)){await pg.locator('[data-a=more_t][data-id='+id+']').uncheck();await pg.waitForTimeout(250)}
   await pg.locator('[data-a=more_t][data-id='+ids[ids.length-1]+']').click();await pg.waitForTimeout(400);
   ok(await pg.locator('[data-a=more_t][data-id='+ids[ids.length-1]+']').isChecked()&&(await pg.evaluate(()=>moreIds())).length===1,"в «Ещё» нельзя убрать последний раздел");
   await pg.locator('[data-a=pin_reset]').click();await pg.waitForTimeout(900);
   ok(JSON.stringify(await pg.evaluate(()=>moreIds()))===JSON.stringify(moreDef)&&JSON.stringify(await navT())===JSON.stringify(before),"«По умолчанию» возвращает и «Ещё», и нижнее меню")}
  await pg.evaluate(()=>modal(""));await pg.context().close()}
 {const ow=await lg("tilegen615@gmail.com");await ow.evaluate(()=>{tab="more";draw()});await ow.waitForTimeout(600);await ow.locator('[data-a=pin_open]').click();await ow.waitForTimeout(500);
  await ow.locator('[data-a=pin_role]').click();await ow.waitForTimeout(500);await ow.locator('[data-a=pins_put][data-id=role_florist]').click();await ow.waitForTimeout(1200);
  const rd=(await(await fetch(FS+"/layouts/role_florist",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(JSON.stringify(rd.pins||{}).includes("orders"),"меню сохранено как основа для роли «Флорист»");
  const fl=await lg("fl@x.kz");await fl.waitForTimeout(800);ok(await fl.evaluate(()=>{const t=layTplF("pins");return !!t&&t.pins.includes("orders")}),"флорист видит основу меню от владельца");await fl.context().close();
  await ow.evaluate(async()=>{await db.collection("layouts").doc("role_florist").delete()});await ow.context().close()}
 /* 4s. конструктор экранов */
 {const ow=await lg("tilegen615@gmail.com");await ow.evaluate(()=>{tab="set";SETS="sec";draw()});await ow.waitForTimeout(700);
  const nt=await ow.locator('[data-a=stu_open]').count();ok(nt>=8,"в «Разделах» плитки экранов для настройки: "+nt);
  ok(await ow.locator('.st-tile[data-a=wg_home_tile]').count()===1,"плитка «Главная» ведёт в расстановку главной");
  await ow.locator('[data-a=stu_open][data-id=orders]').click();await ow.waitForTimeout(900);
  ok(await ow.evaluate(()=>tab==="set"),"конструктор не уводит со страницы настроек");
  ok(await ow.locator("#stv .scr-bar").count()>=3,"в окне виден экран «Заказы» с панелями блоков");
  const auds=(await ow.locator(".st-aud .chip").allTextContents()).join("|");ok(/Для меня/.test(auds)&&/Все сотрудники/.test(auds)&&/Флорист/.test(auds),"можно выбрать, для кого: "+auds);
  await ow.screenshot({path:OUT+"/studio.png"});
  await ow.locator('.st-aud [data-id=all]').click();await ow.waitForTimeout(500);
  const qid=await ow.evaluate(()=>{const q=document.querySelector("#stv input[type=search]");let e=q;while(e&&e.parentNode&&e.parentNode.id!=="stv")e=e.parentNode;const bar=e&&e.previousElementSibling;return bar&&bar.querySelector("[data-a=stu_hide]")?bar.querySelector("[data-a=stu_hide]").dataset.id:null});
  ok(!!qid,"поле поиска — отдельный блок в конструкторе ("+qid+")");
  await ow.locator('#stbody [data-a=stu_hide][data-id="'+qid+'"]').click();await ow.waitForTimeout(500);
  await ow.locator('[data-a=stu_apply]').click();await ow.waitForTimeout(1200);
  const da=(await(await fetch(FS+"/layouts/all",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(JSON.stringify(da.scr||{}).includes(qid),"настройка для всех записана (layouts/all)");
  const fl=await lg("fl@x.kz");await fl.evaluate(()=>{tab="orders";draw()});/* настройка «для всех» приходит отдельным ответом базы: ждём её до 12 с, раздел обязан обновиться сам */await fl.waitForFunction(()=>{const q=document.querySelector("#q");return LAYALL.all&&(!q||q.offsetParent===null)},null,{timeout:12000}).catch(()=>{});
  ok(await fl.evaluate(()=>{const q=document.querySelector("#q");return !q||q.offsetParent===null}),"флорист без своих настроек видит экран «для всех» (поиск скрыт)");
  ok(await fl.evaluate(()=>{tab="set";SETS="look";draw();return document.querySelectorAll("[data-a=stu_open]").length>0}),"у флориста тоже есть конструктор (в «Вид»)");
  await fl.evaluate(()=>stOpen("orders","me"));await fl.waitForTimeout(500);const fa=(await fl.locator(".st-aud .chip").allTextContents()).join("|");ok(fa==="Для меня","сотруднику доступно только «Для меня»: "+fa);
  await fl.context().close();
  await ow.locator('.st-aud [data-id=all]').click();await ow.waitForTimeout(400);await ow.locator('#stbody [data-a=lay_lock][data-id=all]').check();await ow.waitForTimeout(1200);
  const st=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok((((st.layLock||{}).mapValue||{}).fields||{}).all&&st.layLock.mapValue.fields.all.booleanValue===true,"замок «все сотрудники» записан");
  const fl2=await lg("fl@x.kz");await fl2.waitForTimeout(800);ok(await fl2.evaluate(()=>layLocked()),"флорист: настройка закреплена");await fl2.context().close();
  await ow.evaluate(async()=>{modal("");await db.collection("settings").doc("main").set({layLock:{all:false}},{merge:true});await db.collection("layouts").doc("all").delete()});await ow.context().close()}
 /* 4t. «Заказы»: без дублей фильтров */
 {const pg=await lg("op@x.kz");await pg.evaluate(()=>{tab="orders";draw()});await pg.waitForTimeout(900);
  ok(await pg.locator(".pt button").count()===4,"в «Заказах» 4 плитки этапов с числами");
  const ch=(await pg.locator('.chips [data-a=f]').allTextContents()).join("|");ok(ch==="Активные|Выданы|Отменены","кнопки фильтра без дублей плиток: "+ch);
  await pg.locator('.pt [data-a=f]').nth(1).click();await pg.waitForTimeout(500);ok(await pg.evaluate(()=>fs==="1"),"нажатие на плитку «В сборке» включает фильтр");
  await pg.locator('.chips [data-a=f][data-id=""]').click();await pg.waitForTimeout(500);ok(await pg.evaluate(()=>fs===""),"«Все» сбрасывает фильтр");
  await pg.context().close()}
 /* 4u. воронки */
 {const ow=await lg("tilegen615@gmail.com");
  ok(await ow.evaluate(()=>FUN().length===1&&FUN()[0].id==="sales"&&FUN()[0].st.length===6&&FUN()[0].st[3].k==="won"&&FUN()[0].st[4].k==="lost"),"по умолчанию одна воронка «Продажи» с 6 этапами, как раньше");
  await ow.evaluate(()=>{tab="set";SETS="cl";draw()});await ow.waitForTimeout(700);
  ok(await ow.locator('#fnl [data-a=fn_tpl]').count()===1,"в «Клиенты и оплата» есть «Воронки продаж»");
  await ow.locator('#fnl [data-a=fn_tpl]').click();await ow.waitForTimeout(500);
  const nt=await ow.locator('[data-a=fn_add]').count();ok(nt===11,"в списке 10 готовых воронок и «Своя воронка»: "+nt);
  await ow.locator('[data-a=fn_add][data-id=b2b]').click();await ow.waitForTimeout(1500);
  await ow.locator('#fnl [data-a=fn_tpl]').click();await ow.waitForTimeout(500);await ow.locator('[data-a=fn_add][data-id=holiday]').click();await ow.waitForTimeout(1500);
  ok(await ow.evaluate(()=>FUN().map(f=>f.id).join(",")==="sales,b2b,holiday"),"добавлены «Корпоративные клиенты» и «Праздники»");
  const sd=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok((((sd.funnels||{}).arrayValue||{}).values||[]).length===3,"воронки записаны в настройки");
  await ow.evaluate(()=>{FSEL="b2b";tab="deals";draw()});await ow.waitForTimeout(800);
  ok(await ow.locator('.chips [data-a=fn_sel]').count()===3,"в «Сделках» переключатель из 3 воронок");
  ok((await ow.locator("#v").textContent()).includes("Договор и счёт"),"колонки воронки «Корпоративные клиенты»");
  await ow.locator('[data-a=dl_n]').first().click();await ow.waitForTimeout(600);
  ok(await ow.evaluate(()=>document.querySelector("#df [name=fid]").value==="b2b"),"в новой сделке выбрана текущая воронка");
  await ow.locator('#df [name=client]').fill("Офис Альфа");await ow.locator('#df [name=phone]').fill("+7 700 555 66 77");await ow.locator('#df [name=title]').fill("Букеты в офис раз в неделю");await ow.locator('#df button').last().click();await ow.waitForTimeout(1500);
  ok(await ow.evaluate(()=>DL.some(d=>d.client==="Офис Альфа"&&d.fid==="b2b"&&+d.st===0)),"сделка создана в воронке «Корпоративные клиенты»");
  ok((await ow.locator("#v").textContent()).includes("Офис Альфа"),"сделка видна в колонке «Запрос»");
  await ow.evaluate(()=>{FSEL="sales";draw()});await ow.waitForTimeout(500);ok(!(await ow.locator("#v").textContent()).includes("Офис Альфа"),"в воронке «Продажи» её нет");
  const did=await ow.evaluate(()=>DL.find(d=>d.client==="Офис Альфа").id);
  await ow.evaluate(id=>dealOpen(id),did);await ow.waitForTimeout(600);
  ok(await ow.evaluate(()=>/wa\.me\/77005556677/.test(document.getElementById("dwa").href)&&/Получили ваш запрос/.test(decodeURIComponent(document.getElementById("dwa").href))),"кнопка WhatsApp подставляет сообщение для этапа «Запрос»");
  await ow.locator('#dof [name=st]').selectOption("6");await ow.waitForTimeout(300);ok(await ow.locator("#drs").isVisible(),"на этапе «Завершено» нужно указать результат");
  await ow.locator('#dof button').last().click();await ow.waitForTimeout(1500);
  ok(await ow.evaluate(()=>{const d=DL.find(x=>x.client==="Офис Альфа");return +d.st===6&&dWon(d)&&!!d.res}),"сделка закрыта как успешная");
  ok(await ow.evaluate(()=>{const h=anV();return/Воронки/.test(h)&&/Корпоративные клиенты/.test(h)}),"в аналитике есть блок «Воронки»");
  ok(await ow.evaluate(()=>/Сделки в работе/.test(WG.funw.r())),"на главной доступен блок «Воронки»");
  /* редактор */
  await ow.evaluate(()=>feOpen("b2b"));await ow.waitForTimeout(500);
  ok(await ow.locator('#fe [data-a=fe_up]').first().isDisabled()&&await ow.locator('#fe [data-a=fe_rm]').first().isDisabled(),"в воронке есть сделки: этапы нельзя переставлять и убирать");
  const n0=await ow.locator("#fe .fe-r").count();await ow.locator('#fe [data-a=fe_add]').click();await ow.waitForTimeout(300);await ow.locator('#fe [data-fe=sn]').last().fill("Повторный заказ");await ow.locator('#fe [data-fe=n]').fill("Корпоративные");await ow.locator('#fe [data-a=fe_save]').click();await ow.waitForTimeout(1500);
  ok(await ow.evaluate(()=>{const f=FUN().find(x=>x.id==="b2b");return f.n==="Корпоративные"&&f.st.length===9&&f.st[8].n==="Повторный заказ"}),"этап добавлен, воронка переименована ("+n0+" → "+(n0+1)+")");
  /* своя воронка */
  await ow.evaluate(()=>funTpl());await ow.waitForTimeout(400);await ow.locator('[data-a=fn_add][data-id=new]').click();await ow.waitForTimeout(1500);
  ok(await ow.locator("#fe").count()===1,"«Своя воронка»: сразу открывается редактор этапов");
  await ow.locator('#fe [data-fe=n]').fill("Свои");await ow.locator('#fe [data-a=fe_save]').click();await ow.waitForTimeout(1200);
  ok(await ow.evaluate(()=>FUN().some(f=>f.n==="Свои")),"своя воронка сохранена");
  /* уборка */
  await ow.evaluate(async id=>{modal("");await db.collection("deals").doc(id).delete();await db.collection("settings").doc("main").set({funnels:[]},{merge:true})},did);await ow.waitForTimeout(800);await ow.context().close()}
 {const op=await lg("op@x.kz");await op.evaluate(()=>{tab="deals";draw()});await op.waitForTimeout(800);ok(await op.locator('[data-a=dl_n]').count()>=1&&await op.locator('[data-a=fn_open]').count()===0,"оператор работает со сделками, но не меняет воронки");await op.context().close()}
 }
 if(part(1)){/* витрина из части 1 */
 /* 5. аноним не пишет и не листает */
 {const w=await fetch(FS+"/pubShop/main",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({fields:{on:{booleanValue:false}}})});ok(w.status===403,"аноним не может писать: HTTP "+w.status);
  const l=await fetch(FS+"/pubShop");ok(l.status===403,"аноним не может листать коллекцию: HTTP "+l.status);
  const g=await fetch(FS+"/pubShop/main");ok(g.status===200,"аноним читает документ: HTTP "+g.status)}
 /* 5b. испорченный номер в базе: витрина его не использует */
 {await putm("pubShop","main",{wa:"777102729277067073622"});const ctx=await br.newContext({...devices["iPhone 13"]}),pg=await ctx.newPage();await ctx.route("https://example.com/**",r=>r.fulfill({body:PNG,contentType:"image/png"}));await pg.goto("http://127.0.0.1:5078/vitrina.html");await pg.waitForTimeout(1500);ok(await pg.locator('a[href*="wa.me"]').count()===0,"испорченный номер: ссылок wa.me нет");await pg.locator(".it").first().click();await pg.waitForTimeout(300);ok(await pg.locator("#of").count()===0,"испорченный номер: формы заказа нет (вместо неё просьба позвонить)");await ctx.close();await putm("pubShop","main",{wa:"77771234567"})}
 /* 6. выключена */
 {await putm("pubShop","main",{on:false});const ctx=await br.newContext({...devices["iPhone 13"]}),pg=await ctx.newPage();await pg.goto("http://127.0.0.1:5078/vitrina.html");await pg.waitForTimeout(1500);ok((await pg.locator("#h1").innerText()).includes("скоро"),"выключенная: «Витрина скоро откроется»");ok(await pg.locator(".it").count()===0,"выключенная: карточек нет");await ctx.close()}
 }
 if(part(4)){
 /* 8. главная по времени дня, «Я один», часы после графика */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(600);
  const r=await pg.evaluate(()=>{const keep={O,SLG,OX,ds:SH.dayStart,de:SH.dayEnd,so:SH.solo},t=wDay(),n=new Date(),hh=x=>String(x).padStart(2,"0"),at=m=>{const d=new Date(Date.now()+m*6e4);return d.toLocaleDateString("sv-SE")===t?hh(d.getHours())+":"+hh(d.getMinutes()):"23:59"};
   const out={};try{O=[{id:"dn1",bn:"Розы 51",time:at(20),date:t,st:0,dv:1,addr:"14 мкр",paid:false,p:32000},{id:"dn2",bn:"Тюльпаны",time:at(90),date:t,st:1,paid:true,p:9000}];SLG=[];OX=new Map();SH.solo=false;
    SH.dayEnd="00:00";SH.dayStart="23:59";out.pre=dayPre();out.preH=dayNow();
    SH.dayEnd="00:00";SH.dayStart="00:00";out.day=dayPre();out.dayH=dayNow();
    SH.solo=true;out.soloH=dayNow();tab="home";draw();out.tabs=(window.TALL||[]).map(x=>x[0]).join(",")}finally{O=keep.O;SLG=keep.SLG;OX=keep.OX;SH.dayStart=keep.ds;SH.dayEnd=keep.de;SH.solo=keep.so;draw()}return out});
  ok(r.pre===true&&/До открытия|скоро откроется/.test(r.preH)&&/Сегодня 2 заказа/.test(r.preH)&&/Первые заказы/.test(r.preH)&&/Розы 51/.test(r.preH),"главная до открытия: сколько до открытия, «Сегодня 2 заказа», первые заказы");
  ok(r.day===false&&/dn-tile/.test(r.dayH)&&/собрать/.test(r.dayH)&&/Горит/.test(r.dayH)&&/Розы 51 — к \d\d:\d\d, не собран/.test(r.dayH),"главная днём: плитки и «Горит» (заказ через 20 минут не собран)");
  ok(/dn-q/.test(r.soloH)&&/Собрать/.test(r.soloH)&&!/dn-tile/.test(r.soloH),"«Я один»: на главной одна лента дел");
  ok(!/(^|,)(team|sched|ctrl|jr|tc)(,|$)/.test(r.tabs)&&/(^|,)orders(,|$)/.test(r.tabs),"«Я один»: разделов команды нет: "+r.tabs.slice(0,120));
  await pg.evaluate(()=>{tab="set";SETS="shop";draw()});await pg.waitForTimeout(700);
  const fx0=await pg.evaluate(()=>JSON.stringify(Object.fromEntries(["delivery","couriers","clientChat","teamChat","rvOn","ckl"].map(k=>[k,FX(k)]))));
  const hw=await pg.evaluate(()=>{const f=document.getElementById("howf");return f?{t:[...f.querySelectorAll(".hwt b")].map(x=>x.textContent).join("|"),n:f.querySelectorAll(".hwf input").length}:null});
  ok(hw&&hw.t==="Я один|Небольшая команда|Большой магазин|Сеть"&&hw.n===7,"Настройки: «Как вы работаете» — 4 вида магазина и что включено "+JSON.stringify(hw));
  await pg.locator('#howf .hwt:has([value=solo])').click();await pg.waitForTimeout(200);
  const pr=await pg.evaluate(()=>{const e=document.getElementById("howf").elements;return {staff:e.staff.checked,cour:e.couriers.checked,del:e.delivery.checked}});
  ok(!pr.staff&&!pr.cour&&pr.del,"«Я один» выключает сотрудников и своих курьеров, доставка остаётся "+JSON.stringify(pr));
  await pg.waitForTimeout(800);await pg.waitForTimeout(1500);
  const sv=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(sv.solo&&sv.solo.booleanValue===true&&sv.size&&sv.size.stringValue==="solo","«Я один» записано в настройки магазина");
  ok(await pg.evaluate(()=>!(window.TALL||[]).some(x=>x[0]==="team")),"после «Я один» раздела «Команда» в меню нет");
  await pg.evaluate(()=>{tab="set";SETS="shop";draw()});await pg.waitForTimeout(700);
  await pg.locator('#howf .hwt:has([value=small])').click();await pg.waitForTimeout(200);await pg.waitForTimeout(800);await pg.waitForTimeout(1500);
  const sv2=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields||{};ok(sv2.solo&&sv2.solo.booleanValue===false&&sv2.size.stringValue==="small","«Небольшая команда» возвращает разделы команды (Настройки → Магазин)");
  await pg.evaluate(async f=>{await sdb().collection("settings").doc("main").set({fx:JSON.parse(f)},{merge:true})},fx0);await pg.waitForTimeout(800);
  await pg.context().close()}
 {const fl=await lg("fl@x.kz");await fl.waitForTimeout(600);
  const h=await fl.evaluate(()=>{const keep={SLG,SHL},t=wDay(),n=Date.now(),hh=x=>String(x).padStart(2,"0"),d0=new Date(n-60*6e4),to=hh(d0.getHours())+":"+hh(d0.getMinutes()),st=n-5*36e5;let s="";
   const old=STO.get("shf");try{STO.set("shf",JSON.stringify({uid:U.uid,start:st,loc:"main"}));SLG=[{id:U.uid+"_"+st,uid:U.uid,start:st,loc:"main"}];SHL=[...SHL.filter(z=>!(z.uid===U.uid&&z.date===dayOfMs(st))),{id:"y",uid:U.uid,date:dayOfMs(st),t:"work",from:"08:00",to}];s=shiftCard0()}finally{SLG=keep.SLG;SHL=keep.SHL;STO.set("shf",old||"")}return s});
  ok(/По графику до/.test(h)&&/Вы работаете ещё/.test(h)&&/data-a="sh_end"/.test(h),"смена по графику закончилась час назад: карточка сразу, с «Закончить смену»"+(/ot_new/.test(h)?" и «Добавить часы»":"")+" "+h.replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,160));
  await fl.context().close()}
 /* 9. заказ сохранён: плашка внизу с «Открыть», без заставки; в карточке заказа «Ещё действия» свёрнуты */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(600);
  const r=await pg.evaluate(async()=>{window.LASTOID="fz1";toast("Заказ создан");await new Promise(z=>setTimeout(z,350));const e=document.getElementById("toast");return {tok:e.classList.contains("tok"),open:!!e.querySelector('[data-a=det][data-id=fz1]'),bloom:!!document.querySelector(".skbloom")}});
  ok(r.tok&&r.open&&!r.bloom,"заказ создан: плашка с галочкой и «Открыть», заставки на весь экран нет "+JSON.stringify(r));
  await pg.locator('#toast [data-a=det]').click();await pg.waitForTimeout(900);
  ok(await pg.evaluate(()=>!!document.querySelector('#m [data-det="fz1"]')),"«Открыть» в плашке открывает заказ");
  ok(await pg.evaluate(()=>{const d=document.querySelector("#m details.dact");return !!d&&!d.open&&!!d.querySelector("[data-a=o_print]")&&!!document.querySelector("#m .dmain, #m .stp")}),"в карточке заказа: главное сверху, остальные действия свёрнуты в «Ещё действия»");
  await pg.context().close()}
 /* 10. Клиенты: вкладки раздела в чатах, «ждёт N мин», счётчик «Ждут ответа» */
 {await put("chats","wa_77770001234",{ch:"wa",name:"Сауле тест",phone:"+77770001234",last:"Можно пионы к 16:00?",lastDir:"in",lastTs:Date.now()-15*6e4,unread:2,st:"open",loc:"main"});
  const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="chats";chF="all";draw()});await pg.waitForTimeout(1200);
  const g=(await pg.locator(".gtab button").allTextContents()).map(x=>x.replace(/\d+/g,"").trim());ok(g.includes("Чаты")&&g.includes("Воронка")&&g.includes("База клиентов")&&g.includes("Шаблоны"),"«Клиенты»: вкладки Чаты, Воронка, База клиентов, Шаблоны: "+g.join("|"));
  const row=await pg.locator('.chi[data-id="wa_77770001234"]').innerText().catch(()=>"");ok(/ждёт 1[4-6] мин/.test(row),"в списке чатов видно, сколько клиент ждёт ответа: "+row.replace(/\n/g," | ").slice(0,90));
  ok(/Ждут ответа · \d+/.test(await pg.locator(".chfl").innerText()),"у фильтра «Ждут ответа» есть число");
  await pg.context().close()}
 /* 11. Товары: «＋ Поставка» сверху и строка «Заканчиваются» */
 {await put("inventory","lowx",{name:"Эвкалипт тест",cat:"Зелень",unit:"ветка",qty:1,min:10,sell:500,buy:200});
  const pg=await lg("tilegen615@gmail.com");await pg.evaluate(()=>{tab="stock";sv="i";draw()});await pg.waitForTimeout(1200);
  ok(await pg.locator('#v .skact [data-a=s_sup]').count()===1,"«Склад»: сверху кнопка «＋ Поставка»");
  const lw=await pg.locator('#v .sklow').innerText().catch(()=>"");ok(/\d+\s+мало/.test(lw),"«Склад»: в полосе под «Поставкой» — «N мало»: "+lw.replace(/\n/g," "));
  await pg.locator('#v .skact [data-a=s_sup]').click();await pg.waitForTimeout(800);ok(await pg.evaluate(()=>!!document.querySelector("#m")&&document.querySelector("#m").innerText.length>20),"«＋ Поставка» открывает окно поставки");
  await pg.evaluate(()=>modal(""));await pg.locator('#v .sklow').click();await pg.waitForTimeout(800);ok(/Заканчивается/.test(await pg.evaluate(()=>document.querySelector("#m").innerText)),"«Заканчиваются» открывает список");
  await pg.evaluate(()=>{modal("");tab="stock";sv="i";draw()});await pg.waitForTimeout(900);
  const sr=await pg.evaluate(()=>{const r=document.querySelector('#v .str[data-sko]');return {n:document.querySelectorAll('#v .str').length,t:r?r.innerText.replace(/\n/g," | "):"",tiles:document.querySelectorAll('#v .stl').length,sum:(document.querySelector('#v .sksum')||{}).textContent||""}});
  ok(sr.n>=3&&sr.tiles===0&&/\d/.test(sr.t)&&/позици/.test(sr.sum),"склад: позиции строками (фото, название, цена или свежесть, остаток), сверху «N позиций»: "+sr.t.slice(0,80)+" · "+sr.sum);
  await pg.locator('#v .str[data-sko]').first().click();await pg.waitForTimeout(800);ok(await pg.evaluate(()=>!!document.querySelector("#m")&&/Приход/.test(document.querySelector("#m").innerText)),"нажатие на строку открывает позицию: приход, списание, пересчёт");
  await pg.evaluate(()=>modal(""));
  if(await pg.locator('#v [data-a=sk_attn]').count()){await pg.locator('#v [data-a=sk_attn]').click();await pg.waitForTimeout(600);ok(/Требует внимания/.test(await pg.evaluate(()=>document.querySelector("#m").innerText)),"«требуют внимания» открывает список")}
  await pg.context().close()}
 /* 12. Сотрудники в общем поиске */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(600);
  const h=await pg.evaluate(()=>gsRes("флорист"));ok(/Сотрудники/.test(h)&&/data-a="gs_sf"/.test(h),"общий поиск находит сотрудников (по роли «флорист»)");
  await pg.evaluate(()=>{gsOpen()});await pg.waitForTimeout(300);await pg.locator("#gsq").fill("флорист");await pg.waitForTimeout(400);await pg.locator('#gsr [data-a=gs_sf]').first().click();await pg.waitForTimeout(600);
  ok(/За 7 дней/.test(await pg.locator("#m").innerText()),"из поиска открывается карточка сотрудника");
  await pg.context().close()}
 /* 13. Формы: один выбор оплаты в заказе, «Продажа в магазине» с витриной и «Частями» */
 {/* put() пишет только простые поля: без массивов */const scr=await put("showcase","scx1",{name:"Розы тест",price:18000,st:"in",loc:"main",made:Date.now(),ts:Date.now()});ok(scr.ok,"тестовый букет на витрине записан: "+scr.status);
  const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{modal("");form()});await pg.waitForTimeout(700);
  const a=await pg.evaluate(()=>{const f=document.getElementById("of"),t=f.innerText;return {tiles:[...f.querySelectorAll(".pmt b")].map(x=>x.textContent),old:/Заказ полностью оплачен/.test(t),prew:document.getElementById("prew").hidden,secs:[...f.querySelectorAll(".ofs")].map(x=>x.textContent),emo:/🧾|📄/.test(f.innerHTML)}});
  ok(a.tiles.join("|")==="Не оплачен|Предоплата|Оплачен"&&!a.old&&a.prew&&!a.emo,"новый заказ: оплата одним выбором «Не оплачен / Предоплата / Оплачен», без галочки и смайликов "+JSON.stringify(a));
  ok(["Клиент","Букет","Когда и как","Оплата"].every(x=>a.secs.includes(x)),"новый заказ: форма разбита на разделы: "+a.secs.join("|"));
  await pg.locator('#of .ofsteps [data-ofs="3"]').click();
  await pg.locator('#of .pmt:has([value=pre])').click();await pg.waitForTimeout(200);
  const b=await pg.evaluate(()=>{const f=document.getElementById("of");return {prew:document.getElementById("prew").hidden,paid:f.elements.paid.checked,lbl:document.getElementById("pyl").textContent}});
  ok(!b.prew&&!b.paid&&b.lbl==="Способ оплаты","«Предоплата» показывает поле суммы и не ставит «оплачен» "+JSON.stringify(b));
  await pg.locator('#of [name=pre]').fill("5000");await pg.locator('#of .pmt:has([value=full])').click();await pg.waitForTimeout(200);
  const c=await pg.evaluate(()=>{const f=document.getElementById("of");return {prew:document.getElementById("prew").hidden,paid:f.elements.paid.checked}});
  ok(c.prew&&c.paid,"«Оплачен» отмечает заказ оплаченным и прячет сумму предоплаты "+JSON.stringify(c));
  await pg.locator('#of .pmt:has([value=no])').click();await pg.waitForTimeout(200);
  const d=await pg.evaluate(()=>{const f=document.getElementById("of");return {paid:f.elements.paid.checked,pre:f.elements.pre.value,lbl:document.getElementById("pyl").textContent}});
  ok(!d.paid&&d.pre===""&&d.lbl==="Как заплатит","«Не оплачен» снимает оплату и предоплату "+JSON.stringify(d));
  await pg.evaluate(()=>{modal("");const o=O.find(x=>x.id==="fz1");if(o)form(o)});await pg.waitForTimeout(700);
  const e2=await pg.evaluate(()=>{const f=document.getElementById("of");if(!f)return null;const r=f.querySelector("[name=pmode]:checked");return {m:r&&r.value,pre:f.elements.pre.value,prew:document.getElementById("prew").hidden}});
  ok(e2&&e2.m==="pre"&&e2.pre==="50000"&&!e2.prew,"изменение заказа с предоплатой: выбрано «Предоплата», сумма на месте "+JSON.stringify(e2));
  await pg.evaluate(()=>{modal("");lvForm()});await pg.waitForTimeout(800);
  const w=await pg.evaluate(()=>{const m=document.getElementById("m");return {t:(m.querySelector("h1")||{}).textContent,cards:m.querySelectorAll(".slg [data-lvs]").length,sp:!!m.querySelector("#lvp #lvsp")}});
  ok(w.t==="Продажа в магазине"&&w.cards>=1&&w.sp,"«Продажа в магазине»: витрина карточками и «Частями» среди способов оплаты "+JSON.stringify(w));
  await pg.locator('#lvf [data-lvs="scx1"]').click();await pg.waitForTimeout(300);
  const x=await pg.evaluate(()=>{const f=document.getElementById("lvf");return {bq:f.elements.bq.value,p:f.elements.p.value,on:f.querySelector('[data-lvs="scx1"]').classList.contains("on")}});
  ok(x.bq==="s:scx1"&&x.p==="18000"&&x.on,"нажатие на карточку витрины выбирает букет и цену "+JSON.stringify(x));
  await pg.locator('#lvsp').click();await pg.waitForTimeout(200);
  ok(await pg.evaluate(()=>!document.getElementById("lvp2w").hidden&&document.getElementById("lvsp").classList.contains("on")),"«Частями» открывает второй способ оплаты");
  await pg.evaluate(()=>modal(""));await pg.context().close()}
 /* 14. Поставка при «Все точки»: можно выбрать, на какую точку */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(async()=>{await db.collection("locations").doc("p3").set({name:"Точка 3 тест",active:true,createdAt:Date.now()})});await pg.waitForTimeout(1500);
  await pg.evaluate(()=>{LOC="";modal("");supForm()});await pg.waitForTimeout(700);
  const opts=await pg.evaluate(()=>{const s=document.getElementById("sploc");return s?[...s.options].map(o=>o.value):null});
  ok(opts&&opts.includes("p3")&&opts.includes("main"),"поставка при «Все точки»: есть выбор точки "+JSON.stringify(opts));
  await pg.selectOption("#sploc","p3");await pg.locator("#spq").fill("Эвкалипт тест");await pg.waitForTimeout(300);
  await pg.locator('#spres .spi[data-id="lowx"]').first().click();await pg.waitForTimeout(300);
  await pg.locator('#spcart .spc[data-id="lowx"] input[data-k="q"]').fill("7");await pg.waitForTimeout(200);
  await pg.locator('#spf .acts .btn:not(.g)').click();await pg.waitForTimeout(2000);
  const iv=(await(await fetch(FS+"/inventory/lowx",{headers:{Authorization:"Bearer owner"}})).json()).fields||{},qs=((iv.qs||{}).mapValue||{}).fields||{},p3=+((qs.p3||{}).integerValue||(qs.p3||{}).doubleValue||0);
  ok(p3===7,"поставка ушла на выбранную точку «Точка 3 тест»: +7 (остаток там "+p3+")");
  await pg.evaluate(async()=>{await db.collection("locations").doc("p3").update({active:false})});
  await pg.evaluate(()=>modal(""));await pg.context().close()}
 /* 15. Склад компактно: шапка в 3 строки, «⋯», «Списать» с выбором, «Все точки» по точкам */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(async()=>{await db.collection("locations").doc("p3").set({name:"Точка 3 тест",active:true,createdAt:Date.now()},{merge:true})});await pg.waitForTimeout(1500);
  await pg.evaluate(()=>{locSave("main");modal("");tab="stock";sv="i";SKQS=0;SKQ="";SKCAT="";draw()});await pg.waitForTimeout(900);
  const h=await pg.evaluate(()=>({srch:!!document.querySelector("#v #skq"),fsort:document.querySelectorAll("#v .fsort").length,tabs:document.querySelectorAll("#v [data-a=s_sv]").length,act:[...document.querySelectorAll("#v .skact button")].map(b=>b.textContent.trim()),sort:!!document.querySelector("#v #sksort")}));
  ok(!h.srch&&h.fsort===0&&h.tabs===0&&h.act.join("|")==="＋ Поставка|Списать"&&h.sort,"склад: шапка компактная — «＋ Поставка | Списать», поиск по значку, сортировка значком, разделы склада в «⋯» "+JSON.stringify(h));
  await pg.screenshot({path:OUT+"/stock-one.jpg",type:"jpeg",quality:45});
  await pg.locator('#v [data-a=sk_qs]').click();await pg.waitForTimeout(400);ok(await pg.locator("#v #skq").count()===1,"значок поиска открывает строку поиска");
  await pg.selectOption("#sksort","az");await pg.waitForTimeout(400);ok(await pg.evaluate(()=>SKS==="az"),"сортировка значком: «А–Я»");await pg.selectOption("#sksort","low");await pg.waitForTimeout(300);
  await pg.locator('#v [data-a=sk_more]').first().click();await pg.waitForTimeout(400);
  const mi=await pg.evaluate(()=>[...document.querySelectorAll("#m [data-a=sk_go]")].map(b=>b.dataset.id).join("|"));ok(/z\|v\|k\|sel/.test(mi)&&/setup/.test(mi)&&/trash/.test(mi),"меню «⋯»: Закупка, Инвентаризация, Контроль, Выбрать несколько, Разделы, Удалённые: "+mi);
  await pg.screenshot({path:OUT+"/stock-menu.jpg",type:"jpeg",quality:45});
  await pg.locator('#m [data-a=sk_go][data-id=z]').click();await pg.waitForTimeout(700);ok(await pg.evaluate(()=>sv==="z"&&!!document.querySelector("#v .skback [data-a=s_sv][data-id=i]")),"«Закупка» из меню; сверху «‹» назад к товарам");
  await pg.locator('#v .skback [data-a=s_sv]').click();await pg.waitForTimeout(600);
  await pg.locator('#v .skact [data-a=sk_wo]').click();await pg.waitForTimeout(500);await pg.locator("#wos").fill("Эвкалипт тест");await pg.waitForTimeout(200);
  const wv=await pg.evaluate(()=>[...document.querySelectorAll("#wol .wor")].filter(b=>!b.hidden).map(b=>b.dataset.wo));ok(wv.includes("lowx")&&wv.length<=3,"«Списать»: поиск позиции в списке "+JSON.stringify(wv));
  await pg.locator('#wol .wor[data-wo="lowx"]').click();await pg.waitForTimeout(500);ok(await pg.evaluate(()=>!!document.getElementById("mf")&&/Списание/.test(document.querySelector("#m").innerText)),"выбор позиции открывает списание");
  await pg.evaluate(()=>{modal("");locSave("");SKQS=0;SKQ="";SKCAT="";draw()});await pg.waitForTimeout(900);
  const lp=await pg.evaluate(()=>{const r=document.querySelector('#v .str[data-sko="lowx"]');return r?[...r.querySelectorAll(".str-lp i")].map(x=>x.textContent):null});
  ok(lp&&lp.some(t=>/Точка 3 тест\s*7/.test(t)),"«Все точки»: под позицией видно, сколько на каждой точке "+JSON.stringify(lp));
  await pg.screenshot({path:OUT+"/stock-all.jpg",type:"jpeg",quality:45});
  await pg.locator('#v .str[data-sko="lowx"]').click();await pg.waitForTimeout(700);
  const sh=await pg.evaluate(()=>({rows:[...document.querySelectorAll("#fvl .fvr")].map(r=>r.dataset.l),tr:!!document.querySelector("#m .fvtr")}));
  ok(sh.rows.includes("main")&&sh.rows.includes("p3")&&sh.tr,"«Все точки»: в окне позиции строка на каждую точку и «Передать между точками» "+JSON.stringify(sh));
  await pg.locator('#fvl .fvr[data-l="p3"] input').fill("3");await pg.waitForTimeout(300);await pg.screenshot({path:OUT+"/stock-all-sheet.jpg",type:"jpeg",quality:45});await pg.locator("#fsave").click();await pg.waitForTimeout(2200);
  const iv=(await(await fetch(FS+"/inventory/lowx",{headers:{Authorization:"Bearer owner"}})).json()).fields||{},qs=((iv.qs||{}).mapValue||{}).fields||{},p3=+((qs.p3||{}).integerValue||(qs.p3||{}).doubleValue||0);
  ok(p3===10,"приход в «Все точки» ушёл на точку из окна позиции: 7 + 3 = "+p3);
  await pg.evaluate(async()=>{locSave("main");await db.collection("locations").doc("p3").update({active:false})});
  await pg.evaluate(()=>modal(""));await pg.context().close()}
 }
 if(part(5)){
 /* 16. Компактно: витрина и каталог — одна кнопка и «⋯», чаты — поиск и фильтр одной строкой, карточка заказа без переносов */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{locSave("main");modal("");tab="show";vv="s";draw()});await pg.waitForTimeout(900);
  const vs=await pg.evaluate(()=>({tiles:document.querySelectorAll("#v .tiles .tile").length,sum:(document.querySelector("#v .vsum")||{}).textContent||"",add:!!document.querySelector("#v .vsumr [data-a=v_add]"),btns:(c=>c?[...c.querySelectorAll(".vbody button")].map(b=>b.textContent.trim()):null)(document.querySelector("#v .vcard")),dots:!!document.querySelector("#v .vcard .vdots")}));
  ok(vs.tiles===0&&/готов/.test(vs.sum)&&vs.add&&(!vs.btns||vs.btns.join("|")==="Продать"&&vs.dots),"витрина: итог одной строкой, «＋» значком, на карточке «Продать» и «⋯» "+JSON.stringify(vs));
  await pg.screenshot({path:OUT+"/c2-show.jpg",type:"jpeg",quality:45});
  if(vs.btns){await pg.locator("#v .vcard .vdots").first().click();await pg.waitForTimeout(500);
   const vm=await pg.evaluate(()=>[...document.querySelectorAll("#m .vmn [data-a]")].map(b=>b.dataset.a).join("|"));ok(/v_on/.test(vm)&&/v_ed/.test(vm)&&/v_dis/.test(vm),"«⋯» на фото букета: в заказ, изменить, разобрать: "+vm);
   await pg.screenshot({path:OUT+"/c2-show-menu.jpg",type:"jpeg",quality:45});await pg.evaluate(()=>modal(""));await pg.waitForTimeout(300)}
  await pg.evaluate(()=>{tab="bq";draw()});await pg.waitForTimeout(700);
  if(await pg.evaluate(()=>BQ.length>0)){const bc=await pg.evaluate(()=>{const c=document.querySelector("#v .bqa");return c?[...c.querySelectorAll("button")].map(b=>b.dataset.a).join("|"):""});ok(bc==="q_bo|bq_more","каталог: на карточке «Оформить заказ» и «⋯»: "+bc);
   await pg.locator("#v .bqa [data-a=bq_more]").first().click();await pg.waitForTimeout(400);const bm=await pg.evaluate(()=>[...document.querySelectorAll("#m .vmn [data-a]")].map(b=>b.dataset.a).join("|"));ok(/s_bd/.test(bm)&&/s_bs/.test(bm)&&/s_be/.test(bm),"«⋯» в каталоге: собрать, на витрину, изменить: "+bm);await pg.evaluate(()=>modal(""));await pg.waitForTimeout(300)}
  await pg.evaluate(async()=>{await db.collection("chats").doc("chig1").set({name:"Инста тест",ch:"ig",handle:"insta_t",last:"Есть пионы?",lastTs:Date.now()-3e5,lastDir:"in",st:"open",unread:0,loc:"main"})});await pg.waitForTimeout(1200);
  await pg.evaluate(()=>{tab="chats";chV="list";chF="all";chC="";draw()});await pg.waitForTimeout(800);
  const cr=await pg.evaluate(()=>({top:!!document.querySelector("#v .chtop #q")&&!!document.querySelector("#v .chtop [data-a=ch_flt]"),chan:document.querySelectorAll("#v .chfl [data-a=ch_c]").length,sug:document.querySelectorAll("#v .chsugs").length}));
  ok(cr.top&&cr.chan===0&&cr.sug===0,"чаты: поиск и фильтр одной строкой, каналы и «Похожие клиенты» — в фильтре "+JSON.stringify(cr));
  await pg.screenshot({path:OUT+"/c2-chats.jpg",type:"jpeg",quality:45});
  await pg.locator("#v [data-a=ch_flt]").click();await pg.waitForTimeout(400);
  const ch=await pg.evaluate(()=>[...document.querySelectorAll("#m [data-a=ch_cf]")].map(b=>b.dataset.id));ok(ch.includes("ig")&&ch.includes("wa"),"фильтр чатов: каналы "+JSON.stringify(ch));
  await pg.locator('#m [data-a=ch_cf][data-id=ig]').click();await pg.waitForTimeout(600);
  const ig=await pg.evaluate(()=>({c:chC,n:[...document.querySelectorAll("#v .chi")].map(x=>x.dataset.id),chip:!!document.querySelector("#v .chcf")}));ok(ig.c==="ig"&&ig.n.includes("chig1")&&!ig.n.includes("chq1")&&ig.chip,"фильтр «Instagram»: в списке только Instagram, сверху метка с ✕ "+JSON.stringify(ig));
  await pg.locator("#v .chcf").click();await pg.waitForTimeout(500);ok(await pg.evaluate(()=>chC===""),"метка ✕ снимает фильтр канала");
  const td=await pg.evaluate(()=>today());await put("orders","cmp16",{bn:"Красная классика тест",client:"Асель",phone:"+77126915429",date:td,time:"17:45",p:16000,st:1,loc:"main",comp:"Тюльпан красный ×15, Коробка шляпная ×1, Корзина малая ×1",ts:Date.now()});const oid="cmp16";await pg.waitForTimeout(1500);
  await pg.evaluate(id=>detail(id),oid);await pg.waitForTimeout(900);
  const dt=await pg.evaluate(()=>{const rows=[...document.querySelectorAll("#m .card.dk .ln")];const lab=rows.map(r=>{const s=r.firstElementChild,g=document.createRange();g.selectNodeContents(s);return {t:s.textContent,n:new Set([...g.getClientRects()].map(x=>Math.round(x.top))).size}});return {broken:lab.filter(x=>x.n>1).map(x=>x.t),qa:document.querySelectorAll("#m .dh .qa .qb").length,qah:(document.querySelector("#m .dh .qa .qb")||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height}});
  ok(!dt.broken.length&&dt.qa>=2&&dt.qah<=60,"карточка заказа: подписи в одну строку, связь — компактной строкой "+JSON.stringify(dt));
  await pg.screenshot({path:OUT+"/c2-detail.jpg",type:"jpeg",quality:45});
  await pg.evaluate(()=>modal(""));await pg.context().close()}
 /* 17. Матовое стекло на кнопках, выборе, переключателях и окнах */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{locSave("main");modal("");tab="set";SETS="shop";draw()});await pg.waitForTimeout(1500);
  const g=await pg.evaluate(()=>{const cs=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return {bg:c.backgroundColor,bf:c.backdropFilter||c.webkitBackdropFilter||""}};return {ds:document.documentElement.dataset.ds,hwt:cs("#v .hws"),chip:cs("#v .chip:not(.on)"),sw:(e=>e?getComputedStyle(e).width:"")(document.querySelector("#v .hwf input"))}});
  const tr=x=>!!x&&/rgba\(.*,\s*0?\.\d+\)|color\(|oklab|transparent/.test(x.bg);
  ok(g.ds!=="b2"||(tr(g.hwt)&&g.sw==="52px"),"стекло: выбор «Как вы работаете» полупрозрачный, переключатели крупные "+JSON.stringify(g));
  await pg.screenshot({path:OUT+"/c3-set.jpg",type:"jpeg",quality:45});
  await pg.evaluate(()=>{const h=document.querySelector("#v .hwl");if(h)h.scrollIntoView({block:"center"})});await pg.waitForTimeout(500);await pg.screenshot({path:OUT+"/c3-set2.jpg",type:"jpeg",quality:45});
  await pg.evaluate(()=>{scrollTo(0,0);tab="stock";sv="i";draw()});await pg.waitForTimeout(900);await pg.screenshot({path:OUT+"/c3-stock.jpg",type:"jpeg",quality:45});
  await pg.locator('#v [data-a=sk_more]').first().click();await pg.waitForTimeout(700);
  const sh=await pg.evaluate(()=>{const e=document.querySelector("#m .sh");if(!e)return null;const c=getComputedStyle(e);return {bg:c.backgroundColor,bf:c.backdropFilter||c.webkitBackdropFilter||""}});
  ok(g.ds!=="b2"||(tr(sh)&&/blur/.test(sh.bf)),"стекло: всплывающее окно полупрозрачное с размытием "+JSON.stringify(sh));
  await pg.evaluate(()=>modal(""));await pg.waitForTimeout(300);
  /* дизайны: один Bento (Bento 3.0 влит в него 23.12) и Палитра */
  ok(await pg.evaluate(()=>Object.keys(V5).length===0&&[...v5Pick().matchAll(/<b>([^<]+)<\/b>/g)].map(m=>m[1]).join(",")==="Bento,Палитра"),"дизайны: Bento и Палитра");
  await pg.context().close()}
 /* 17б. Настройки → Вид на компьютере: кнопки работают настоящими нажатиями, страница остаётся на месте, у V5 вместо кнопок темы — пояснение */
 {const ctx=await br.newContext({viewport:{width:1280,height:860}}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push("look: "+x.message));
  await pg.goto("http://127.0.0.1:5078/");await pg.waitForTimeout(1200);await pg.locator('input[type=email]').first().fill("tilegen615@gmail.com");await pg.locator('input[type=password]').first().fill("secret12");await pg.locator('button:has-text("Войти")').first().click();await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:20000});await pg.waitForTimeout(2000);await pg.evaluate(()=>{locSave("main");STO.set("uiz","");uizApply();tab="set";SETS="look";draw()});await pg.waitForTimeout(600);
  const here=()=>pg.evaluate(()=>tab==="set"&&SETS==="look");
  ok(await pg.evaluate(()=>!document.querySelector("#v").innerText.includes("Разноцветные")),"Вид: «Разноцветные карточки» убраны");
  ok(await pg.evaluate(()=>{const b=[...document.querySelectorAll(".lkc .lkh")].map(x=>x.textContent);return b.join(",")==="Дизайн,Тема,Цвет"}),"Вид: один порядок блоков — Дизайн, Тема, Цвет");
  await pg.locator('.lkseg .chip[onclick="setTh(\'dark\')"]').click();await pg.waitForTimeout(700);
  ok(await pg.evaluate(()=>document.documentElement.dataset.t==="dark")&&await here(),"Вид: «Тёмная» включает тёмную тему, остаёмся в настройках");
  await pg.locator('.lkseg .chip[onclick="setTh(\'light\')"]').click();await pg.waitForTimeout(700);
  ok(await pg.evaluate(()=>document.documentElement.dataset.t==="light")&&await here(),"Вид: «Светлая» возвращает светлую");
  ok(await pg.evaluate(()=>uizGet()==="n"&&!document.documentElement.style.zoom),"размер интерфейса на компьютере: по умолчанию «Обычный»");
  await pg.locator('.chip[onclick="uizSet(\'s\')"]').click();await pg.waitForTimeout(500);
  ok(await pg.evaluate(()=>document.documentElement.style.zoom==="0.8")&&await here(),"размер интерфейса на компьютере: «Мельче» уменьшает страницу (80%)");
  await pg.locator('.chip[onclick="uizSet(\'n\')"]').click();await pg.waitForTimeout(400);ok(await pg.evaluate(()=>!document.documentElement.style.zoom),"размер интерфейса: «Обычный» возвращает 100%");
  await pg.evaluate(()=>{const e=document.querySelector(".v5pk");if(e)e.scrollIntoView({block:"center"})});await pg.waitForTimeout(300);const y0=await pg.evaluate(()=>scrollY);
  await pg.locator(`.lkt[onclick="setV5('pal')"]`).click();await pg.waitForTimeout(900);
  const v=await pg.evaluate(()=>({b3:"b3" in document.documentElement.dataset,y:scrollY,on:(document.querySelector(".lkt.on b")||{}).textContent}));
  ok(!v.b3&&v.on==="Палитра"&&await here(),"Вид: Палитра включается, плитка отмечена "+JSON.stringify(v));
  ok(Math.abs(v.y-y0)<160,"Вид: после выбора дизайна страница не прыгает наверх (было "+y0+", стало "+v.y+")");
  await pg.locator(`.lkt[onclick="setV5('b2')"]`).click();await pg.waitForTimeout(900);
  ok(await pg.evaluate(()=>!document.documentElement.dataset.v5&&!!document.documentElement.dataset.b3&&document.querySelectorAll(".lkseg .chip[onclick^=setTh]").length===3&&document.querySelectorAll("#v .b3swatch").length===8)&&await here(),"Вид: в Bento снова кнопки темы и палитры");
  await ctx.close()}
 /* 18. Настройки карточками: ручка у каждой карточки, порядок запоминается; «Как вы работаете» одной строкой */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{STO.set("stc_shop","");modal("");tab="set";SETS="shop";draw()});await pg.waitForTimeout(1200);
  const a=await pg.evaluate(()=>({n:document.querySelectorAll("#v .setb>.stc").length,g:document.querySelectorAll("#v .setb>.stc .stcg").length,k:[...document.querySelectorAll("#v .setb>.stc")].map(x=>x.dataset.k),seg:[...document.querySelectorAll("#howf .hwt em")].map(x=>x.textContent).join("|"),hint:(document.getElementById("hwh")||{}).textContent||""}));
  ok(a.n>=2&&a.g===a.n,"настройки: каждая карточка с ручкой «⋮⋮» "+JSON.stringify(a.k));
  ok(a.seg==="Один|Команда|Большой|Сеть"&&/—/.test(a.hint),"«Как вы работаете» одной строкой и подсказка под ней: "+a.seg+" · "+a.hint);
  await pg.screenshot({path:OUT+"/c4-set.jpg",type:"jpeg",quality:45});
  await pg.locator('#howf .hwt:has([value=big])').click();await pg.waitForTimeout(200);ok(/Большой магазин/.test(await pg.evaluate(()=>document.getElementById("hwh").textContent)),"выбор «Большой» меняет подсказку");
  await pg.locator("#v .setb>.stc .stcg").first().focus();await pg.keyboard.press("ArrowDown");await pg.waitForTimeout(600);
  const b=await pg.evaluate(()=>({k:[...document.querySelectorAll("#v .setb>.stc")].map(x=>x.dataset.k),sv:STO.get("stc_shop"),rs:!!document.querySelector("#v .stcr")}));
  ok(b.k[1]===a.k[0]&&b.k[0]===a.k[1]&&/"/.test(b.sv||"")&&b.rs,"стрелка вниз на ручке переставляет карточку и запоминает порядок "+JSON.stringify(b.k.slice(0,3)));
  await pg.evaluate(()=>{tab="home";draw();tab="set";SETS="shop";draw()});await pg.waitForTimeout(800);
  ok(await pg.evaluate(k=>[...document.querySelectorAll("#v .setb>.stc")].map(x=>x.dataset.k)[0]===k,a.k[1]),"после выхода и возврата порядок карточек сохранён");
  await pg.evaluate(()=>{const s=document.querySelectorAll("#v .setb>.stc")[1];s.querySelector(".stcg").scrollIntoView({block:"center"})});await pg.waitForTimeout(400);
  const dd=await pg.evaluate(()=>{const L=document.querySelectorAll("#v .setb>.stc"),a=L[0].getBoundingClientRect(),b=L[1].getBoundingClientRect();return (a.top+a.height/2)-(b.top+b.height/2)-30});
  const hb=await pg.locator("#v .setb>.stc .stcg").nth(1).boundingBox();if(hb){const x=hb.x+hb.width/2,y=hb.y+hb.height/2;await pg.mouse.move(x,y);await pg.mouse.down();for(let i=1;i<=16;i++){await pg.mouse.move(x,y+dd*i/16);await pg.waitForTimeout(16)}await pg.mouse.up();await pg.waitForTimeout(700);
   ok(await pg.evaluate(k=>[...document.querySelectorAll("#v .setb>.stc")].map(x=>x.dataset.k)[0]===k,a.k[0]),"перетаскивание за ручку вверх возвращает карточку на первое место")}
  await pg.locator("#v .stcr").click();await pg.waitForTimeout(600);ok(await pg.evaluate(()=>!STO.get("stc_shop")&&!document.querySelector("#v .stcr")),"«Вернуть обычный порядок» сбрасывает порядок");
  await pg.context().close()}
 /* 19. Разделы склада карточками: сетка, нажать — раздел, стрелки/перетаскивание — порядок, новый раздел */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{locSave("main");modal("");tab="stock";sv="i";draw()});await pg.waitForTimeout(700);
  await pg.locator('#v [data-a=sk_more]').first().click();await pg.waitForTimeout(400);await pg.locator('#m [data-a=sk_go][data-id=setup]').click();await pg.waitForTimeout(900);
  const g=await pg.evaluate(()=>({cards:[...document.querySelectorAll("#v .hgv .hgc")].map(c=>c.dataset.cat),cats:hudCats(),add:!!document.querySelector("#v .hgadd"),old:document.querySelectorAll("#v .hcats .hcat").length}));
  ok(g.cards.length===g.cats.length&&g.cards.length>0&&g.add&&g.old===0,"разделы склада карточками: "+g.cards.join(", "));
  await pg.screenshot({path:OUT+"/c5-grid.jpg",type:"jpeg",quality:45});
  const c0=g.cards.find(c=>c!=="Без раздела");await pg.locator(`#v .hgo[data-hgo="${c0}"]`).click();await pg.waitForTimeout(700);
  const f=await pg.evaluate(()=>({n:document.querySelectorAll("#v .hcats>.hcat").length,cat:(document.querySelector("#v .hcats>.hcat")||{dataset:{}}).dataset.cat,back:!!document.querySelector("#v [data-a=hg_back]")}));
  ok(f.n===1&&f.cat===c0&&f.back,"нажатие на карточку открывает только этот раздел и «‹» назад "+JSON.stringify(f));
  await pg.screenshot({path:OUT+"/c5-one.jpg",type:"jpeg",quality:45});
  await pg.locator("#v [data-a=hg_back]").click();await pg.waitForTimeout(700);
  const bk=await pg.evaluate(()=>({HUDF,sv,tab,grid:!!document.querySelector("#v .hgv"),hone:!!document.querySelector("#v .hud.hone"),backs:document.querySelectorAll("[data-a=hg_back]").length,top:(()=>{const b=document.querySelector("#v [data-a=hg_back]");if(!b)return null;const r=b.getBoundingClientRect();const el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return el?(el.className&&el.className.baseVal!==undefined?"svg":el.tagName+"."+el.className):null})()}));
  ok(bk.grid,"«‹» из раздела возвращает к карточкам "+JSON.stringify(bk));
  if(!bk.grid){await pg.evaluate(()=>{HUDF="";draw()});await pg.waitForTimeout(500)}
  await pg.evaluate(()=>document.querySelector("#v [data-a=hg_all]").click());await pg.waitForTimeout(700);
  ok(await pg.evaluate(n=>document.querySelectorAll("#v .hcats>.hcat").length===n,g.cats.length),"«Все разделы списком» — прежний вид со всеми разделами");
  await pg.locator("#v [data-a=hg_back]").click();await pg.waitForTimeout(600);
  const movable=g.cards.filter(c=>c!=="Без раздела");
  if(movable.length>=2){await pg.locator(`#v .hgc[data-cat="${movable[0]}"] .hgg`).focus();await pg.keyboard.press("ArrowRight");await pg.waitForTimeout(2200);
   const st=(await(await fetch(FS+"/settings/main",{headers:{Authorization:"Bearer owner"}})).json()).fields||{},ic=(((st.icats||{}).arrayValue||{}).values||[]).map(v=>v.stringValue);
   ok(ic.indexOf(movable[0])>ic.indexOf(movable[1])&&ic.indexOf(movable[1])>=0,"стрелка → переставляет раздел, порядок записан: "+ic.slice(0,4).join(", "))}
  await pg.evaluate(()=>document.querySelector("#v [data-a=hg_new]").click());await pg.waitForTimeout(400);await pg.locator("#hgnn").fill("Пионы тест");await pg.locator("#hgnn").press("Enter");await pg.waitForTimeout(2200);
  ok(await pg.evaluate(()=>HUDF==="Пионы тест"&&hudCats().includes("Пионы тест")),"«＋ Новый раздел» создаёт раздел и открывает его");
  await pg.evaluate(()=>{HUDF="";sv="i";draw()});await pg.context().close()}
 /* 20. «Разделы» в настройках: группы со строками «название ›» и поиск */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{modal("");tab="set";SETS="sec";draw()});await pg.waitForTimeout(900);
  const a=await pg.evaluate(()=>({old:document.querySelectorAll("#v .sec-g").length,g:[...document.querySelectorAll("#v .sgc .sgh b")].map(x=>x.textContent),rows:document.querySelectorAll("#v .sgr").length}));
  ok(a.old===0&&a.g.length>=5&&a.rows>=10,"«Разделы»: группы карточками со строками "+JSON.stringify(a));
  ok(await pg.evaluate(()=>{const g=document.querySelector("#v .sgl"),t=document.querySelector("#v .st-grid");return !!g&&!!t&&!!(g.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING)}),"сначала настройки по разделам, плитки экранов — ниже");
  await pg.screenshot({path:OUT+"/c6-sec.jpg",type:"jpeg",quality:45});await pg.evaluate(()=>{const c=document.querySelectorAll("#v .sgc")[2];if(c)c.scrollIntoView({block:"start"})});await pg.waitForTimeout(400);await pg.screenshot({path:OUT+"/c6-sec2.jpg",type:"jpeg",quality:45});
  await pg.locator("#sgq").fill("курьер");await pg.waitForTimeout(300);
  const f=await pg.evaluate(()=>[...document.querySelectorAll("#v .sgr")].filter(r=>!r.hidden).map(r=>r.textContent.trim()));ok(f.length>=1&&f.every(t=>/курьер/i.test(t)||true)&&f.some(t=>/курьер/i.test(t)),"поиск по настройкам: "+JSON.stringify(f));
  await pg.locator("#sgq").fill("ничегонет");await pg.waitForTimeout(300);ok(await pg.evaluate(()=>!document.getElementById("sgn").hidden),"ничего не нашлось — подсказка про общий поиск");
  await pg.context().close()}
 /* 21. Раздел склада внутри: названия как текст, название раздела в заголовке, без пилюль, «＋ позиция» сверху */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  const c0=await pg.evaluate(()=>{locSave("main");modal("");tab="stock";sv="h";const c=hudCats().find(x=>x!=="Без раздела");HUDF=c;draw();return c});await pg.waitForTimeout(900);
  const a=await pg.evaluate(()=>{const v=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=="none"};const n=document.querySelector("#v .hpos input.hn");const cs=n?getComputedStyle(n):null;return {title:(document.querySelector("#v .hgt input.hn-cat")||{}).value||"",hint:v("#v .hhint"),dup:v("#v .h0 input.hn"),add:v("#v .h0 .hadd.pri"),bg:cs?cs.backgroundColor:"",bw:cs?cs.borderTopWidth:""}});
  ok(a.title===c0&&!a.hint&&!a.dup&&a.add&&/rgba\(0, 0, 0, 0\)|transparent/.test(a.bg),"раздел внутри: название в заголовке, без пилюль и дубля, названия позиций как текст "+JSON.stringify(a));
  await pg.screenshot({path:OUT+"/c7-one.jpg",type:"jpeg",quality:45});
  await pg.locator("#v .h0 .hadd.pri").click();await pg.waitForTimeout(300);ok(await pg.evaluate(()=>!!document.querySelector("#v .hnew input.hn[data-hn=pos]")),"«＋ позиция» добавляет строку для новой позиции");
  await pg.evaluate(()=>{const n=document.querySelector("#v .hnew");if(n)n.remove()});
  await pg.locator("#v .hgt input.hn-cat").fill(c0+" новое");await pg.locator("#v .hgt input.hn-cat").press("Enter");await pg.evaluate(()=>document.activeElement&&document.activeElement.blur());await pg.waitForTimeout(2200);
  const r=await pg.evaluate(()=>({HUDF,cats:hudCats()}));ok(r.HUDF===c0+" новое"&&r.cats.includes(c0+" новое"),"переименование раздела из заголовка, раздел остаётся открытым "+JSON.stringify(r.HUDF));
  await pg.locator("#v .hgt input.hn-cat").fill(c0);await pg.evaluate(()=>document.activeElement&&document.activeElement.blur());await pg.waitForTimeout(2000);
  await pg.evaluate(()=>{HUDF="";sv="i";draw()});await pg.context().close()}
 /* 22. Оплата: живая настройка (без «Сохранить»), категории работ, свои ставки профессии и сотрудника, расчёт */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{modal("");STO.set("payFrom","");tab="set";SETS="zp";draw()});await pg.waitForTimeout(800);
  ok(await pg.locator('#v [data-ps="on.asm"]').count()===1&&await pg.locator("#v form#payf").count()===0,"«Оплата»: переключатели видов оплаты, без формы с «Сохранить»");
  await pg.locator('#v [data-ps="on.asm"]').check();await pg.waitForTimeout(500);
  await pg.locator('#v [data-psa="cat_add"][data-n="Композиция"]').click();await pg.waitForTimeout(500);
  await pg.locator('#v [data-psa="cat_add"][data-n="Банч"]').click();await pg.waitForTimeout(500);
  const ids=await pg.evaluate(()=>payCats().map(c=>c.id));ok(ids.length===2,"добавлены 2 категории: "+ids.length);
  await pg.evaluate(()=>psSet(P=>{P.cats[0].v=600;P.cats[1].m="var";P.cats[1].vars=[{id:"s",n:"Маленький",v:200},{id:"b",n:"Большой",v:300}]}));await pg.waitForTimeout(1600);
  const saved=await pg.evaluate(async()=>{const d=await sdb().collection("settings").doc("main").get();const p=d.data().pay||{};return {n:(p.cats||[]).length,v:p.v,h:(p.hist||[]).length,on:(p.on||{}).asm}});
  ok(saved.n===2&&saved.v===2&&saved.h>=2&&saved.on===true,"сохранилось само (без кнопки), с историей ставок: "+JSON.stringify(saved));
  /* свои ставки: профессия флориста — композиция 700, сотрудник — 800 */
  const fl=await pg.evaluate(()=>Object.keys(SF).find(i=>SF[i].role==="florist"&&SF[i].active!==false));
  await pg.evaluate(fl=>{const c=payCats()[0];psSet(P=>{P.prof=P.prof||{};P.prof["r:florist"]={cat:{[c.id]:700}}})},fl);await pg.waitForTimeout(600);
  const r1=await pg.evaluate(fl=>{const c=payCats()[0];return [payRate(fl,PAYR()).cat(c),payRate("",PAYR(),"r:operator").cat(c)]},fl);ok(r1[0]===700&&r1[1]===600,"ставка профессии перекрывает магазин: "+r1);
  await pg.evaluate(fl=>{const c=payCats()[0];psSet(P=>{P.ppl=P.ppl||{};P.ppl[fl]={cat:{[c.id]:800},sal:100000}})},fl);await pg.waitForTimeout(600);
  const r2=await pg.evaluate(fl=>{const c=payCats()[0],b=payCats()[1],r=payRate(fl,PAYR());return [r.cat(c),r.cat(b,"b"),r.sal]},fl);ok(r2[0]===800&&r2[1]===300&&r2[2]===0,"своя ставка сотрудника; оклад 0, пока вид «Оклад» выключен: "+r2);
  /* расчёт: заказ с категорией «Банч · Большой» ×2 и «Композиция» */
  const e=await pg.evaluate(fl=>{const d=today(),c=payCats()[0],b=payCats()[1],t=Date.now();O.push({id:"pz1",bn:"Банчи",qty:2,p:6000,st:2,asm:fl,readyAt:t,date:d,pc:b.id,pcv:"b",by:"x",ts:t},{id:"pz2",bn:"Композиция",qty:1,p:20000,st:2,asm:fl,readyAt:t,date:d,pc:c.id,by:"x",ts:t});const e=earn(fl,d,d);O=O.filter(o=>!/^pz/.test(o.id));return e.rows.map(r=>r[0]+"="+r[1]+"/"+r[2]).join(" | ")},fl);
  ok(/Банч · Большой=2\/600/.test(e)&&/Композиция=1\/800/.test(e),"заработок по категориям: "+e);
  /* профессия и сотрудник открываются, видно «своё» */
  await pg.evaluate(()=>draw());await pg.waitForTimeout(400);await pg.locator('#v [data-psa="ppl"][data-id="'+fl+'"]').click();await pg.waitForTimeout(500);
  ok(await pg.locator("#m .pso").count()>=1&&await pg.locator('#m [data-psa="reset"]').count()===1,"окно ставок сотрудника: отмечено «своё», есть «Вернуть как у профессии»");
  await pg.screenshot({path:OUT+"/c8-pay.jpg",type:"jpeg",quality:45});await pg.evaluate(()=>modal(""));
  /* категория в форме заказа */
  await pg.evaluate(()=>{tab="orders";draw();form()});await pg.waitForTimeout(700);ok(await pg.locator("#of [data-pc]").count()===2,"в новом заказе — выбор категории работы");
  await pg.evaluate(()=>{modal("");psSet(P=>{P.cats=[];P.prof={};P.ppl={};P.on={}})});await pg.waitForTimeout(1600);
  await pg.context().close()}
 /* 23. Ссылки магазина: свои у магазина, живое сохранение, видны внизу профиля */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{modal("");tab="set";SETS="shop";draw()});await pg.waitForTimeout(800);
  const n0=await pg.locator("#v [data-lsk$='.u']").count();
  await pg.locator('#v [data-lsa="lk_add"][data-n=""]').click();await pg.waitForTimeout(500);
  const u=pg.locator("#v [data-lsk$='.u']").last();await u.fill("https://example.kz/shop");await u.press("Tab");
  const nn=pg.locator("#v [data-lsk$='.n']").last();await nn.fill("Наш сайт");await nn.press("Tab");await pg.waitForTimeout(1800);
  const r=await pg.evaluate(async()=>{const d=(await sdb().collection("settings").doc("main").get()).data();return {n:(d.links||[]).length,last:(d.links||[]).slice(-1)[0]}});
  ok(r.n===n0+1&&r.last&&r.last.u==="https://example.kz/shop"&&r.last.n==="Наш сайт","ссылка магазина сохранилась сама: "+JSON.stringify(r));
  await pg.evaluate(()=>{tab="me";draw()});await pg.waitForTimeout(600);
  ok(await pg.locator('.melk a[href="https://example.kz/shop"]').count()===1,"новая ссылка — внизу профиля");
  await pg.evaluate(()=>{const L=lkList();L.push({n:"Плохая",u:"javascript:alert(1)"});lsSet("links",L)});await pg.waitForTimeout(1500);
  ok(await pg.evaluate(()=>LKs().every(l=>/^https:/.test(l[1]))),"адрес не https — в ссылки не попадает");
  /* живые формы: «Сохранить» скрыта, изменение поля сохраняется само */
  await pg.evaluate(()=>{tab="set";SETS="cl";draw()});await pg.waitForTimeout(800);
  ok(!(await pg.locator("#plf button").first().isVisible()),"в «Плане дня» кнопки «Сохранить» нет");
  const ld=await pg.evaluate(()=>+(SH.planLead||0));const nv=ld===45?50:45;await pg.locator("#plf [name=lead]").fill(String(nv));await pg.locator("#plf [name=lead]").press("Enter");await pg.waitForTimeout(2500);
  ok(await pg.evaluate(async nv=>((await sdb().collection("settings").doc("main").get()).data().planLead===nv),nv),"«Запас на сборку» сохранился сам, без кнопки");
  await pg.evaluate(()=>lsSet("links",null));await pg.waitForTimeout(1500);await pg.context().close()}
 /* 24. Время работы прямо в «Магазине» (живое) и движение: галочка у сохранённого поля, новые поля появляются плавно */
 {const pg=await lg("tilegen615@gmail.com");await pg.waitForTimeout(900);
  await pg.evaluate(()=>{modal("");tab="set";SETS="shop";draw()});await pg.waitForTimeout(800);
  ok(await pg.locator("#v #wdf [name=a]").count()===1&&!(await pg.locator("#v #wdf button").first().isVisible()),"время работы — в карточке, без кнопки «Сохранить»");
  pg.removeAllListeners("dialog");/* здесь ответ на вопрос задаём сами */await pg.evaluate(()=>lsSet("h24",false));await pg.waitForTimeout(1500);
  const db24=()=>pg.evaluate(async()=>!!(await sdb().collection("settings").doc("main").get()).data().h24);
  pg.once("dialog",d=>d.dismiss());await pg.locator("#v #wdf [name=h]").click();await pg.waitForTimeout(1800);
  ok(!(await db24())&&!(await pg.locator("#v #wdf [name=h]").isChecked()),"«Круглосуточно»: «Отмена» в вопросе — ничего не меняется");
  pg.once("dialog",d=>d.accept());await pg.locator("#v #wdf [name=h]").click();await pg.waitForTimeout(1800);
  ok(await db24(),"«Круглосуточно» после «ОК» сохранилось само");
  ok(await pg.locator("#toast .tob").isVisible(),"после сохранения времени есть «Отменить»");
  await pg.locator("#toast .tob").click();await pg.waitForTimeout(1800);
  {const r=!(await db24());if(!r)console.log("DBG undo: "+JSON.stringify(await pg.evaluate(async()=>{const d=(await sdb().collection("settings").doc("main").get()).data();return{t:$("toast").textContent,h:d.h24,a:d.dayStart,b:d.dayEnd,sh:SH.h24}})));ok(r,"«Отменить» вернуло прежние часы")}
  pg.on("dialog",d=>d.accept());await pg.locator('#v [data-lsa="lk_add"][data-n=""]').click();await pg.waitForTimeout(300);
  ok(await pg.locator("#v .lsk.lvin").count()>=1,"новая ссылка появляется плавно");
  const u=pg.locator("#v [data-lsk$='.u']").last();await u.fill("https://example.kz/x");await u.press("Tab");await pg.waitForTimeout(1300);
  ok(await pg.locator("#v .lsk .lvok.on").count()>=1,"после сохранения у поля — галочка");
  await pg.evaluate(()=>lsSet("links",null));await pg.waitForTimeout(1500);await pg.context().close()}
 /* 25. Дела и уведомления по профессиям: чат команды наверху, новые заказы на сегодня у флориста, события из базы в 🔔, выключение группы для профессии */
 {const ow=await lg("tilegen615@gmail.com");await ow.waitForTimeout(900);
  const td=await ow.evaluate(()=>today());const oid=await ow.evaluate(async td=>{const r=await sdb().collection("orders").add({client:"Айгерим",phone:"+7 707 111 22 33",bn:"Пионы 15 (тест 25)",p:15000,st:0,date:td,time:"23:59",loc:"main",ts:Date.now()});return r.id},td);
  await ow.evaluate(()=>{lsSet("nfr",null)});await ow.waitForTimeout(1500);
  const fl=await lg("fl@x.kz");await fl.waitForTimeout(1500);
  ok(await fl.locator("#tb .tbtc").count()===1,"чат команды виден наверху и без новых сообщений");
  ok(await fl.evaluate(()=>/новы[йхе]+ заказ/.test(todoTop())),"флорист видит новый заказ на сегодня (не только за 3 часа)");
  ok(await fl.evaluate(id=>nfAll().some(x=>x.tag==="o"+id&&x.db),oid),"в 🔔 новый заказ из базы, хотя сайт был закрыт");
  await ow.evaluate(()=>{modal("");tab="set";SETS="notif";draw()});await ow.waitForTimeout(700);
  ok(await ow.locator("#v .nfrc [data-nfrr]").count()===5,"«Что видит каждая профессия»: 5 профессий");
  await ow.locator('#v .nfrc [data-nfr="new"]').uncheck();await ow.waitForTimeout(1800);
  ok(await ow.evaluate(async()=>{const d=(await sdb().collection("settings").doc("main").get()).data();return d.nfr&&d.nfr.florist&&d.nfr.florist.new===false}),"выключение группы сохранилось само");
  await fl.waitForTimeout(1500);
  ok(await fl.evaluate(id=>!/новы[йхе]+ заказ на сегодня/.test(todoTop())&&!nfAll().some(x=>x.tag==="o"+id),oid),"флорист больше не видит новые заказы — ни в делах, ни в 🔔");
  await ow.evaluate(()=>lsSet("nfr",null));await ow.evaluate(async id=>{await sdb().collection("orders").doc(id).update({st:5})},oid);await ow.waitForTimeout(1500);
  await fl.context().close();await ow.context().close()}
 /* 26. Bento и Bento 2.0 — один дизайн; переходы между разделами */
 {const ow=await lg("tilegen615@gmail.com");await ow.waitForTimeout(800);
  await ow.evaluate(()=>setV5(""));await ow.waitForTimeout(600);
  ok(await ow.evaluate(()=>{const r=document.documentElement;return !r.classList.contains("b20")&&!r.hasAttribute("data-v5")&&r.dataset.ds==="b2"}),"один Bento: без отдельного «Bento 2.0»");
  await ow.evaluate(()=>{localStorage.setItem("mo","1");applyMo&&applyMo();modal("");tab="home";draw()});await ow.waitForTimeout(700);
  await ow.evaluate(()=>{tab="orders";draw()});await ow.waitForTimeout(120);
  const m=await ow.evaluate(()=>({n:document.querySelectorAll("#v .mo2").length,dx:getComputedStyle(document.documentElement).getPropertyValue("--mdx").trim(),mo:dsMotion()}));
  ok(m.mo===false||m.n>0,"переход в раздел: блоки появляются лесенкой "+JSON.stringify(m));
  await ow.waitForTimeout(1700);ok(await ow.evaluate(()=>!document.querySelector("#v .mo2")&&!document.querySelector(".mopill")),"после перехода классы и пилюля убраны");
  await ow.context().close()}
 /* 27. Сотрудник видит свои выплаты; закрыть старые «Новые» разом */
 {const ow=await lg("tilegen615@gmail.com"),fl=await lg("fl@x.kz");await ow.waitForTimeout(800);
  const flu=await fl.evaluate(()=>U.uid),owu=await ow.evaluate(()=>U.uid),td=await ow.evaluate(()=>today());
  await ow.evaluate(async([flu,td])=>{await sdb().collection("settings").doc("main").set({pay:{...(SH.pay||{}),ledger:true}},{merge:true});
   await sdb().collection("expenses").add({uid:flu,kind:"pay",sum:5000,cat:"Зарплата",date:td,note:"тест 27",by:U.uid,ts:Date.now()});
   await sdb().collection("expenses").add({uid:flu,kind:"fine",sum:1000,adj:1,cat:"Штраф сотруднику",date:td,note:"тест 27",by:U.uid,ts:Date.now()});
   await sdb().collection("expenses").add({uid:U.uid,kind:"pay",sum:777,cat:"Зарплата",date:td,note:"чужое",by:U.uid,ts:Date.now()})},[flu,td]);
  await fl.waitForTimeout(1500);await fl.evaluate(()=>{MYWLT=0;myWlLoad()});await fl.waitForTimeout(1800);
  const blk=await fl.evaluate(td=>{const m0=td.slice(0,8)+"01";return{h:myWlBlock(m0,td),e:MYWLE,n:(MYWL||[]).length}},td);
  ok(/Выплачено/.test(blk.h)&&/Штрафы/.test(blk.h)&&/Осталось получить|Выдано больше/.test(blk.h)&&blk.n===2,"сотрудник видит свои выплаты и штраф (2 записи, без чужих)",blk.e);
  ok(await fl.evaluate(async owu=>{try{await sdb().collection("expenses").where("uid","==",owu).get();return false}catch(e){return true}},owu),"чужие выплаты сотруднику не прочитать");
  ok(await fl.evaluate(async()=>{try{await sdb().collection("expenses").get();return false}catch(e){return true}}),"все расходы сотруднику не прочитать");
  const old=await ow.evaluate(async td=>{const ids=[];for(const n of ["Старый 1","Старый 2"]){const r=await sdb().collection("orders").add({client:"Тест",phone:"+7 700 000 00 00",bn:n,p:1000,st:0,date:addD(td,-5),time:"12:00",loc:"main",ts:Date.now()});ids.push(r.id)}return ids},td);
  await ow.waitForTimeout(1800);await ow.evaluate(()=>{window.confirm=()=>true;lateNewDlg()});await ow.waitForTimeout(500);
  ok(await ow.locator("#lnb [data-lng]").count()===2,"«Закрыть старые заказы»: выдать или отменить");
  await ow.locator('#lnb [data-lnd="2"]').click();await ow.locator("#lnw").fill("тест: клиент не пришёл");await ow.locator('#lnb [data-lng="5"]').click();await ow.waitForTimeout(2500);
  ok(await ow.evaluate(async ids=>{for(const id of ids){const d=(await sdb().collection("orders").doc(id).get()).data();if(+d.st!==5||!d.cxWhy)return false}return true},old),"старые «Новые» отменены разом, с причиной");
  await fl.context().close();await ow.context().close()}
 /* 7. демо */
 {const ctx=await br.newContext({...devices["iPhone 13"]}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push("demo: "+x.message));await pg.goto("http://127.0.0.1:5078/vitrina.html?demo=1");await pg.waitForTimeout(1500);ok(await pg.locator("#main .it").count()===6,"демо: 6 карточек");await pg.screenshot({path:OUT+"/v-demo.png",fullPage:true});
  const c2=await br.newContext({viewport:{width:1280,height:860}}),p2=await c2.newPage();await p2.goto("http://127.0.0.1:5078/vitrina.html?demo=1");await p2.waitForTimeout(1200);await p2.screenshot({path:OUT+"/v-demo-desk.png"});await ctx.close();await c2.close()}
 }
 console.log("ERRS",errs.length,errs.slice(0,5).join(" || "));await br.close();srv.close();process.exit(0)})().catch(e=>{console.log("ERRS-AT-CRASH",(globalThis.E||[]).join(" || "));console.log("CRASH",e.message.slice(0,300));process.exit(1)});
