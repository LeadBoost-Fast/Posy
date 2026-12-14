// Bento 2.0: снимки экранов на iPhone для проверки дизайна (временный инструмент ветки). Основа — снимки для страницы продажи (sell.html): чистые данные, без тестовых названий. Запуск: node tests/shots.cjs (эмуляторы как для site.cjs), результат в tests/out/shots/
const fs=require("fs"),path=require("path"),http=require("http"),{chromium,devices}=require("playwright");
const ROOT=process.env.SITE||path.resolve(__dirname,".."),NM=process.env.FB_DIR||path.join(__dirname,"node_modules/firebase"),OUT=path.join(__dirname,"out");fs.mkdirSync(OUT,{recursive:true});
const fbfix=h=>h.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[0-9.]+\//g,"/fb/");
// Сайт берётся из корня готовым (после сборки), без правки текста кода: флаги для проверок задаются в начале страницы
let html=fbfix(fs.readFileSync(path.join(ROOT,"index.html"),"utf8")).replace("<head>","<head><script>window.__EMU=1;window.__NOGEO=1;window.__NATIVEASK=1;window.__FSREST='http://127.0.0.1:8080';try{localStorage.setItem('cacheV','3')}catch(e){}</script>");
const vhtml=fbfix(fs.readFileSync(path.join(ROOT,"vitrina.html"),"utf8")).replace("<script>\nconst $=","<script>window.__FSEMU=1;\nconst $=");
const srv=http.createServer((q,r)=>{const u=q.url.split("?")[0];if(/^\/d-[a-z0-9-]+\.js$/.test(u)){const ff=path.join(ROOT,u.slice(1));if(fs.existsSync(ff)){r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(ff))}}if(u.startsWith("/fb/")){const f=path.join(NM,u.slice(4));if(fs.existsSync(f)){r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(f))}}if(u==="/"){r.setHeader("content-type","text/html");return r.end(html)}if(u==="/status.html"){r.setHeader("content-type","text/html");return r.end(fbfix(fs.readFileSync(path.join(ROOT,"status.html"),"utf8")).replace("<script>\nconst cfg","<script>window.__FSEMU=1;\nconst cfg"))}if(u==="/vitrina.html"){r.setHeader("content-type","text/html");return r.end(vhtml)}const f=path.join(ROOT,u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){if(/\.css$/.test(u)){r.setHeader("content-type","text/css");return r.end(fs.readFileSync(f,"utf8").replaceAll("content-visibility:auto","content-visibility:visible"))}if(/\.js$/.test(u))r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(f))}r.statusCode=404;r.end()}).listen(5078);
const FS="http://127.0.0.1:8080/v1/projects/mirflowersbase/databases/(default)/documents";
const sign=async e=>(await(await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:e,password:"secret12",returnSecureToken:true})})).json()).localId;
const STEP=process.env.STEP||"login";
(async()=>{
 const br=await chromium.launch(),errs=[];
 const shot=async(pg,n)=>{await pg.screenshot({path:OUT+"/b2-"+n+".jpg",type:"jpeg",quality:50});console.log("shot",n)};
 const ph=async(init)=>{const ctx=await br.newContext({...devices["iPhone 13"]});if(init)await ctx.addInitScript(init);const pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(x.message+" @ "+String(x.stack||"").split("\n").slice(1,4).map(z=>z.trim().replace(/https?:\/\/[^/]+/,"")).join(" < ")));return pg};
 if(STEP.includes("login")){
  /* человек раньше заходил: сохранён тёмный дизайн. До входа его быть не должно */
  const pg=await ph(()=>{try{localStorage.setItem("th",JSON.stringify({p:"lav"}));localStorage.setItem("t","dark");localStorage.setItem("bp",JSON.stringify({bg:"#13111b",fg:"#eeeafa",ac:"#bdb0ea",dk:1}))}catch(e){}});
  await pg.goto("http://127.0.0.1:5078/",{waitUntil:"commit"});await pg.waitForTimeout(250);await shot(pg,"boot");
  await pg.waitForSelector("#lf",{timeout:20000});await pg.waitForTimeout(1800);await shot(pg,"login");
  await pg.fill("#em","nobody@x.kz");await pg.fill("#pw","wrongpass");await pg.click("#pwe");await pg.click(".lgbtn");await pg.waitForTimeout(2500);await shot(pg,"login-err");
  console.log("login-state",JSON.stringify(await pg.evaluate(()=>({pwType:document.querySelector("#pw").type,err:(document.querySelector(".lgerr,#toast")||{}).textContent||"",bg:getComputedStyle(document.querySelector(".lgw")).backgroundColor}))));
  await pg.click("#sgup");await pg.waitForTimeout(2500);await shot(pg,"signup");
  /* после входа оформление магазина возвращается */
  await require("./seed.cjs").seed();
  const p2=await ph(()=>{try{localStorage.setItem("th",JSON.stringify({p:"lav"}));localStorage.setItem("t","dark");localStorage.setItem("wlSkip","1")}catch(e){}});
  await p2.goto("http://127.0.0.1:5078/");await p2.waitForSelector("#lf",{timeout:20000});const g=await p2.evaluate(()=>({guest:document.documentElement.classList.contains("guest"),t:document.documentElement.dataset.t}));
  await p2.fill("#em","tilegen615@gmail.com");await p2.fill("#pw","secret12");await p2.click(".lgbtn");await p2.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:20000});await p2.waitForTimeout(2500);
  console.log("theme-state",JSON.stringify({before:g,after:await p2.evaluate(()=>({guest:document.documentElement.classList.contains("guest"),t:document.documentElement.dataset.t,thc:!(document.getElementById("thc")||{}).disabled}))}));await shot(p2,"home-after");
 }
 if(STEP.includes("shell")){
  if(!STEP.includes("login"))await require("./seed.cjs").seed();
  for(const [em,nm] of [["tilegen615@gmail.com","own"],["fl1@x.kz","fl"],["co1@x.kz","co"]]){
   const pg=await ph(()=>{try{localStorage.setItem("wlSkip","1")}catch(e){}});await pg.goto("http://127.0.0.1:5078/");await pg.waitForSelector("#lf",{timeout:20000});
   await pg.fill("#em",em);await pg.fill("#pw","secret12");await pg.click(".lgbtn");await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:20000});await pg.waitForTimeout(3000);
   await pg.evaluate(()=>{document.querySelectorAll(".nfb").forEach(e=>e.remove());const tt=document.getElementById("toast");if(tt)tt.style.opacity="0"});await shot(pg,"shell-"+nm+"-home");
   console.log("nav-"+nm,JSON.stringify(await pg.evaluate(()=>({nav:[...document.querySelectorAll("#nav button,#nav a")].map(b=>b.textContent.trim()).filter(Boolean),hdr:(document.querySelector("#tb,#b2h")||{}).innerText||""}))));
   await pg.evaluate(()=>{tab="more";draw();scrollTo(0,0)});await pg.waitForTimeout(900);await shot(pg,"shell-"+nm+"-more");
   if(nm==="own"){await pg.evaluate(()=>{tab="orders";draw();scrollTo(0,0)});await pg.waitForTimeout(900);await shot(pg,"shell-own-orders")}
   if(nm==="own"){/* прозрачное стекло: склад и главная в трёх видах */
    const go=async(t,n,y)=>{await pg.evaluate(([t,y])=>{tab=t;draw();scrollTo(0,y||0)},[t,y]);await pg.waitForTimeout(1100);await pg.evaluate(()=>{document.querySelectorAll(".nfb").forEach(e=>e.remove());const tt=document.getElementById("toast");if(tt)tt.style.opacity="0"});await shot(pg,n)};
    await go("stock","glass-cb-stock");await go("home","glass-cb-home2",520);
    await pg.evaluate(()=>setPal("Нежная роза"));await pg.waitForTimeout(800);await go("home","glass-rose-home");await go("stock","glass-rose-stock");
    await pg.evaluate(()=>{STO.set("t","dark");setPal("Ч/Б")});await pg.waitForTimeout(800);await go("home","glass-dk-home");await go("stock","glass-dk-stock");await go("orders","glass-dk-orders");
    await pg.evaluate(()=>{STO.set("t","auto");setPal("Ч/Б")})}
   /* шаг 2: плитки ведут в разделы, «Мои смены» */
   const sh2=async n=>{await pg.waitForTimeout(1000);await pg.evaluate(()=>{document.querySelectorAll(".nfb").forEach(e=>e.remove());const tt=document.getElementById("toast");if(tt)tt.style.opacity="0"});await shot(pg,n)};
   await pg.evaluate(()=>{modal("");tab="home";draw();scrollTo(0,0)});await pg.waitForTimeout(900);
   const tiles=await pg.evaluate(()=>[...document.querySelectorAll(".mest>div")].map(d=>[d.querySelector("span")&&d.querySelector("span").textContent,d.dataset.t||"",d.dataset.fz||d.dataset.fs||d.dataset.fd||""]));console.log("tiles-"+nm,JSON.stringify(tiles));
   const t0=await pg.$(".mest>div[data-a]");if(t0){await t0.click();await pg.waitForTimeout(900);console.log("tile-go-"+nm,JSON.stringify(await pg.evaluate(()=>({tab,fs,fz2,fdt}))));await sh2("step2-"+nm+"-tile")}
   await pg.evaluate(()=>{tab="msh";draw();scrollTo(0,0)});await sh2("step2-"+nm+"-msh");
   console.log("msh-"+nm,JSON.stringify(await pg.evaluate(()=>({tab,h1:(document.querySelector("#v h1")||{}).textContent,days:document.querySelectorAll(".msh-d").length,worked:document.querySelectorAll(".msh-d.w").length,plan:document.querySelectorAll(".msh-d.p").length}))));
   const dd=await pg.$(".msh-d.w")||await pg.$(".msh-d.t");if(dd){await dd.click();await sh2("step2-"+nm+"-day")}
   await pg.evaluate(()=>modal(""));
   if(nm==="own"||nm==="fl"){/* шаг 4: новый заказ — 3 частых количества и наценка */
    pg.once("dialog",d=>d.accept().catch(()=>{}));
    await pg.evaluate(()=>{modal("");tab="home";draw()});await pg.waitForTimeout(500);
    await pg.evaluate(()=>{newPick()});await pg.waitForTimeout(600);await pg.evaluate(()=>{const n2=document.querySelector('[data-a="new2"]');if(n2)n2.click()});await pg.waitForTimeout(1300);
    console.log("of-"+nm,JSON.stringify(await pg.evaluate(()=>({of:!!document.querySelector("#of"),bc:document.querySelectorAll("#bqs [data-bc]").length}))));
    /* история: 51 шт ×3, 25 шт ×2, 15 и 101 по разу → кнопки 15, 25, 51 (101 — реже) */
    const qid=await pg.evaluate(()=>{const ch=[...document.querySelectorAll('#bqs [data-bc]')].find(c=>{const i=inv(c.dataset.bc);return i&&!isPack(i)});if(!ch)return"";const id=ch.dataset.bc;[51,51,51,25,25,15,101].forEach((q,n)=>O.push({id:"qqt"+n,date:today(),st:4,dd:[{iid:id,q}]}));QQC=null;ch.click();return id});await pg.waitForTimeout(600);
    console.log("qq-top-"+nm,JSON.stringify(await pg.evaluate(id=>id?qqTop(id):null,qid)));
    const qq=await pg.evaluate(()=>[...document.querySelectorAll('#bqs .qqc button')].map(b=>b.textContent));console.log("qq-"+nm,JSON.stringify(qq));
    await pg.evaluate(()=>{const q0=document.querySelector('#bqs .qqc button');if(q0)q0.click()});await pg.waitForTimeout(500);
    console.log("qq-set-"+nm,JSON.stringify(await pg.evaluate(()=>({inp:(document.querySelector('#bqs input[data-bi]')||{}).value,on:(document.querySelector('#bqs .qqc button.on')||{}).textContent||""}))));
    await pg.evaluate(()=>{for(let i=O.length-1;i>=0;i--)if(String(O[i].id).startsWith("qqt"))O.splice(i,1);QQC=null});
    await pg.evaluate(()=>{const f=document.querySelector("#of");if(f&&!+f.elements.p.value)f.elements.p.value=10000;f&&f.elements.p.dispatchEvent(new Event("input",{bubbles:true}))});
    await pg.evaluate(()=>{const mb=document.querySelector('[data-qf="omk"][data-qv="%20"]');if(mb)mb.click()});await pg.waitForTimeout(500);
    console.log("omk-"+nm,JSON.stringify(await pg.evaluate(()=>{const f=document.querySelector("#of");return f?{p:f.elements.p.value,omk:f.elements.omk.value,omkp:f.elements.omkp.value,tot:(document.querySelector("#otot")||{}).textContent}:null})));
    await pg.evaluate(()=>{const x=document.querySelector('#of [name="omk"]');if(x)x.scrollIntoView({block:"center"})});await sh2("step4-"+nm+"-omk");
    await pg.evaluate(()=>{const x=document.querySelector('#bqs');if(x)x.scrollIntoView()});await sh2("step4-"+nm+"-qq");
    if(nm==="fl"){await pg.evaluate(()=>{const f=document.querySelector("#of");f.elements.phone.value="+77010009944";f.elements.client.value="Тест наценки";f.requestSubmit()});await pg.waitForTimeout(3500);
     console.log("omk-saved",JSON.stringify(await pg.evaluate(()=>{const o=(typeof O!=="undefined"?O:[]).find(x=>x.client==="Тест наценки");return o?{p:o.p,omk:o.omk,omkp:o.omkp,by:o.omkBy===U.uid}:null})))}
    await pg.evaluate(()=>modal(""))}
   if(nm==="own"){/* шаг 5: Товары → Цены — разом по разделу (+10%), букеты каталога, «Вернуть как было», таблица */
    await pg.evaluate(()=>{modal("");tab="prc";draw();scrollTo(0,0)});await sh2("step5-prc");
    const pr=await pg.evaluate(()=>{const it=prcItems().find(i=>(+i.sell||0)>0&&BQ.some(q=>(q.items||[]).some(x=>x.iid===i.id)))||prcItems().find(i=>(+i.sell||0)>0);if(!it)return null;PRC.cat=ivCat(it);PRC.grp="";PRC.md="%";PRC.v=10;draw();
      const L=prcSel(),bq=BQ.find(q=>(q.items||[]).some(x=>x.iid===it.id));return {cat:PRC.cat,n:L.length,id:it.id,old:+it.sell,bq:bq?{id:bq.id,p:+bq.price,q:+bq.items.find(x=>x.iid===it.id).q}:null,tabs:[...document.querySelectorAll(".gtab button")].map(x=>x.textContent).slice(0,6)}});
    console.log("prc-before",JSON.stringify(pr));await sh2("step5-prc-preview");
    if(pr){await pg.evaluate(()=>{const b=document.querySelector('[data-a="prc_go"]');if(b)b.click()});await pg.waitForTimeout(3000);
     console.log("prc-after",JSON.stringify(await pg.evaluate(x=>({sell:+inv(x.id).sell,want:Math.round(x.old*1.1),bq:x.bq?{p:+BQ.find(q=>q.id===x.bq.id).price,want:x.bq.p+(Math.round(x.old*1.1)-x.old)*x.bq.q}:null,undo:!!PRC.undo}),pr)));
     await pg.evaluate(()=>{const b=document.querySelector('[data-a="prc_undo"]');if(b)b.click()});await pg.waitForTimeout(3000);
     console.log("prc-undo",JSON.stringify(await pg.evaluate(x=>({sell:+inv(x.id).sell,old:x.old,bq:x.bq?+BQ.find(q=>q.id===x.bq.id).price:null,bqOld:x.bq?x.bq.p:null}),pr)));
     await pg.evaluate(x=>{const i=document.querySelector(`[data-prc="${x.id}"]`);if(i){i.value=String(x.old+50);i.dispatchEvent(new Event("input",{bubbles:true}))}},pr);await pg.waitForTimeout(500);
     await pg.evaluate(x=>{const i=document.querySelector(`[data-prc="${x.id}"]`);if(i)i.scrollIntoView({block:"center"})},pr);await sh2("step5-prc-table");
     await pg.evaluate(()=>{const b=document.querySelector('[data-a="prc_save"]');if(b)b.click()});await pg.waitForTimeout(3000);
     console.log("prc-table",JSON.stringify(await pg.evaluate(x=>({sell:+inv(x.id).sell,want:x.old+50}),pr)));
     await pg.evaluate(()=>{const b=document.querySelector('[data-a="prc_undo"]');if(b)b.click()});await pg.waitForTimeout(2500)}}
   if(nm==="own"){/* шаг 7 (разбор): как сейчас выглядят Клиенты, Аналитика, Настройки */
    for(const [t,y] of [["chats",0],["crm",0],["deals",0],["leads",0],["an",0],["an",900],["set",0]]){await pg.evaluate(([t,y])=>{modal("");tab=t;if(t==="set")SETS="";draw();scrollTo(0,y)},[t,y]);await pg.waitForTimeout(1200);await sh2("step7-"+t+(y?"-"+y:""))}
    const cl=await pg.evaluate(()=>{const c=(typeof CL!=="undefined"&&CL&&CL[0])||null;return c&&c.id||""});console.log("step7-cl",cl);
    await pg.evaluate(()=>{const r=document.querySelector('#v [data-a="cl"],#v [data-a="crm_o"],#v [data-a="cl_open"],#v .crm-r,#v [data-a="crmv"]');if(r)r.click()});await pg.waitForTimeout(900);await sh2("step7-crm-card");await pg.evaluate(()=>modal(""))
    // step 8: аналитика — плитки ведут в разделы, график по дням открывает заказы дня
    {await pg.evaluate(()=>{modal("");tab="an";draw();scrollTo(0,0)});await pg.waitForTimeout(900);
     const info=await pg.evaluate(()=>({tiles:[...document.querySelectorAll("#v .tile.an-go")].map(t=>t.dataset.t||t.dataset.id),bars:document.querySelectorAll("#v .an-bar").length}));console.log("step8-an",JSON.stringify(info));
     await pg.evaluate(()=>{const b=document.querySelector("#v .an-days");if(b)b.scrollIntoView({block:"center"})});await pg.waitForTimeout(500);await sh2("step8-an-days");
     const r1=await pg.evaluate(()=>{const t=document.querySelector('#v .tile.an-go[data-t="orders"]');t&&t.click();return tab});console.log("step8-tile-orders",r1);
     await pg.evaluate(()=>{tab="an";draw()});await pg.waitForTimeout(500);
     const r2=await pg.evaluate(()=>{const bs=[...document.querySelectorAll("#v .an-bar.b")];const b=bs[0];if(!b)return "nobar";const d=b.dataset.fd;b.click();return {tab,fdt,d,n:document.querySelectorAll("#v [data-a=\"o\"],#v .oc,#v .ord").length}});console.log("step8-bar",JSON.stringify(r2));
     await pg.waitForTimeout(1500);await sh2("step8-day-orders");
     await pg.evaluate(()=>{fdt="";modal("");tab="set";SETS="";draw();scrollTo(0,0)});await pg.waitForTimeout(800);await sh2("step8-lang")}
    // step 9: все палитры Bento, светлая и тёмная — Склад, Воронка, Аналитика (график)
    const PZL=await pg.evaluate(()=>PZ);for(const [pi,pz] of PZL.entries()){for(const md of ["light","dark"]){
      await pg.evaluate(([pz,md])=>{STO.set("t",md);setPal(pz)},[pz,md]);await pg.waitForTimeout(700);
      for(const t of ["stock","deals","an"]){await pg.evaluate(t=>{modal("");tab=t;draw();scrollTo(0,0);if(t==="an"){const b=document.querySelector("#v .an-days");if(b)b.scrollIntoView({block:"center"})}},t);await pg.waitForTimeout(600);await sh2("step9-"+pi+"-"+md+"-"+t)}}}
    await pg.evaluate(()=>{STO.set("t","auto");setPal("Ч/Б")});console.log("step9-done")
  }
   if(nm==="own"){/* шаг 6: Оплаты — очереди вкладками (Ждут / Без чека / Готово), без чека больше не над ожидающими */
    const pv0=await pg.evaluate(async()=>{const v=+(SH&&SH.pvFrom)||0;await sdb().collection("settings").doc("main").set({pvFrom:new Date(today()+"T00:00:00").getTime()},{merge:true});return v});await pg.waitForTimeout(1500);
    await pg.evaluate(()=>{modal("");PVF="w";tab="pv";draw();scrollTo(0,0)});await pg.waitForTimeout(900);
    console.log("pv-tabs",JSON.stringify(await pg.evaluate(()=>({tabs:[...document.querySelectorAll(".pvq button")].map(b=>b.textContent),chips:[...document.querySelectorAll(".pvq2 .chip")].map(b=>b.textContent),lvAboveWait:(()=>{const v=document.getElementById("v").innerHTML;return v.indexOf("Продажи без чека")>-1&&v.indexOf("Продажи без чека")<v.indexOf("pvq")})()}))));
    const q=await pg.$(".pvq");if(q)await q.scrollIntoViewIfNeeded();await sh2("step6-pv-wait");
    await pg.evaluate(()=>{const b=document.querySelector('.pvq [data-id="nochk"]');if(b)b.click()});await pg.waitForTimeout(700);
    console.log("pv-nochk",JSON.stringify(await pg.evaluate(()=>({f:PVF,lv:document.querySelectorAll("#lvq > *").length,h:(([...document.querySelectorAll("#v h2")].find(h=>/без чека/.test(h.textContent))||{}).textContent||"")}))));
    await sh2("step6-pv-nochk");
    await pg.evaluate(()=>{const b=document.querySelector('.pvq [data-id="ok"]');if(b)b.click()});await pg.waitForTimeout(600);await sh2("step6-pv-ok");
    await pg.evaluate(async v=>{PVF="w";await sdb().collection("settings").doc("main").set({pvFrom:v},{merge:true})},pv0);await pg.waitForTimeout(800)}
   if(nm==="own"){/* шаг 3: конструктор профессий */
    await pg.evaluate(()=>{modal("");tab="team";draw();const h=[...document.querySelectorAll("#v h2")].find(x=>x.textContent==="Профессии");if(h)h.scrollIntoView()});await sh2("step3-prof-list");
    await pg.evaluate(()=>{const b=document.querySelector('[data-a="pf_ed"][data-id="r:florist"]');if(b)b.click()});await sh2("step3-prof-florist");
    const fl=await pg.evaluate(()=>profMem("r:florist"));
    await pg.evaluate(()=>{const i=document.querySelector('#pff input[name="stock"]');if(i){i.checked=false;i.dispatchEvent(new Event("change",{bubbles:true}))}});await pg.waitForTimeout(300);
    await pg.evaluate(()=>{document.querySelector("#pff").requestSubmit()});await pg.waitForTimeout(2500);
    console.log("prof-off",JSON.stringify(await pg.evaluate(ids=>({rdef:(SH.rdef||{}).florist,staff:ids.map(id=>({n:SF[id].name,stock:permOf(SF[id],"stock")}))}),fl)));
    await pg.evaluate(()=>{PFE=profDef("r:florist");pfDraw()});await pg.waitForTimeout(500);
    await pg.evaluate(()=>{const i=document.querySelector('#pff input[name="stock"]');if(i){i.checked=true;i.dispatchEvent(new Event("change",{bubbles:true}))};document.querySelector("#pff").requestSubmit()});await pg.waitForTimeout(2500);
    console.log("prof-on",JSON.stringify(await pg.evaluate(ids=>ids.map(id=>permOf(SF[id],"stock")),fl)));
    await pg.evaluate(()=>{const b=document.querySelector('[data-a="pf_ed"][data-id="new"]');if(b)b.click()});await pg.waitForTimeout(500);
    await pg.evaluate(()=>{document.querySelector('#pfn').value="Декоратор";const c=document.querySelector('[data-a="pf_copy"][data-id="r:florist"]');if(c)c.click()});await pg.waitForTimeout(400);
    await pg.evaluate(()=>{const i=document.querySelector('#pff input[name="ab_stockAdj"]');if(i)i.checked=true;i&&i.dispatchEvent(new Event("change",{bubbles:true}))});await sh2("step3-prof-new");
    await pg.evaluate(()=>document.querySelector("#pff").requestSubmit());await pg.waitForTimeout(2500);
    console.log("prof-new",JSON.stringify(await pg.evaluate(()=>TT().map(t=>({n:t.name,b:t.base,ab:t.abil})))));
    if(fl[0]){await pg.evaluate(id=>{modal("");const b=document.createElement("button");b.dataset.a="t_perm";b.dataset.id=id;document.body.appendChild(b);b.click();b.remove()},fl[0]);await sh2("step3-prof-access")}
    await pg.evaluate(()=>modal(""))}
   if(nm==="own"){const u=await pg.evaluate(()=>sfIds().find(x=>SF[x].role==="florist")||"");if(u){await pg.evaluate(id=>{tab="team";draw();sfCard(id)},u);await pg.waitForTimeout(700);const bt=await pg.$('[data-a="msh"][data-u]');if(bt){await bt.click();await sh2("step2-own-staffmsh");console.log("own-staffmsh",JSON.stringify(await pg.evaluate(()=>({tab,h1:(document.querySelector("#v h1")||{}).textContent}))))}}}
  }
 }
 console.log("ERRS",errs.length,errs.slice(0,5).join(" || "));await br.close();srv.close();process.exit(0)})().catch(e=>{console.log("CRASH",e.message.slice(0,300));process.exit(1)});
