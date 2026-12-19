// ВРЕМЕННО: проверка заставки и анимаций на ноутбуке для согласования с владельцем. Удалить перед слиянием.
// Запуск (после node tests/seed.cjs, в эмуляторах): SITE=<папка сайта> PFX=before node tests/ps-shots.cjs
// Печатает снимки в журнал между строками «SHOT имя» и «ENDSHOT» (base64 JPEG).
const fs=require("fs"),path=require("path"),http=require("http"),{chromium,devices}=require("playwright");
const ROOT=process.env.SITE||path.resolve(__dirname,".."),NM=process.env.FB_DIR||path.join(__dirname,"node_modules/firebase"),PFX=process.env.PFX||"shot";
const fbfix=h=>h.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[0-9.]+\//g,"/fb/");
const html=fbfix(fs.readFileSync(path.join(ROOT,"index.html"),"utf8")).replace("<head>","<head><script>window.__EMU=1;window.__NOGEO=1;window.__NATIVEASK=1;window.__FSREST='http://127.0.0.1:8080';try{localStorage.setItem('cacheV','3')}catch(e){}</script>");
const PORT=5000+Math.floor(Math.random()*900);
const srv=http.createServer((q,r)=>{const u=q.url.split("?")[0];
 if(u.startsWith("/fb/")){const f=path.join(NM,u.slice(4));if(fs.existsSync(f)){r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(f))}}
 if(u==="/"){r.setHeader("content-type","text/html");return r.end(html)}
 const f=path.join(ROOT,u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){if(/\.css$/.test(u)){r.setHeader("content-type","text/css");return r.end(fs.readFileSync(f,"utf8").replaceAll("content-visibility:auto","content-visibility:visible"))}if(/\.js$/.test(u))r.setHeader("content-type","text/javascript");return r.end(fs.readFileSync(f))}
 r.statusCode=404;r.end()}).listen(PORT);
(async()=>{
 const br=await chromium.launch(),errs=[];
 const out=(name,b)=>{const x=b.toString("base64"),K=Math.ceil(x.length/3000);for(let i=0;i<K;i++)process.stdout.write(`B64 ${PFX}-${name} ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)};
 const diag=pg=>pg.evaluate(()=>{const r=document.documentElement,q=s=>{const e=document.querySelector(s);return e?getComputedStyle(e).animationName+"|"+getComputedStyle(e).animationPlayState:null};return{cls:r.className,ds:r.dataset.ds||"",t:r.dataset.t||"",boot:!!document.querySelector(".boot"),ov:(()=>{const o=document.getElementById("bootov");return o?getComputedStyle(o).opacity:null})(),rm:matchMedia("(prefers-reduced-motion: reduce)").matches,hc:navigator.hardwareConcurrency,dm:navigator.deviceMemory,wm3:q(".wm3 span"),rg:q(".ring .rg"),dust:q(".boot .dust"),lite:typeof LITE!=="undefined"?LITE:"?",mo:typeof dsMotion==="function"?dsMotion():"?",anim:(()=>{try{return JSON.stringify(thGet().anim)}catch(e){return"?"}})(),lo:localStorage.getItem("lite"),moSet:localStorage.getItem("mo")}});
 const sc=[["norm",{}],["rm",{reducedMotion:"reduce"}],["hc2",{},1]];
 for(const [n,opt,hc] of sc){const ctx=await br.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,...opt}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(n+": "+x.message));
  if(hc)await pg.addInitScript(()=>{Object.defineProperty(navigator,"hardwareConcurrency",{get:()=>2})});
  const t0=Date.now();await pg.goto(`http://127.0.0.1:${PORT}/`,{waitUntil:"commit"});
  const seen=[];for(const ms of [150,450,900,1400,2600]){const w=ms-(Date.now()-t0);if(w>0)await pg.waitForTimeout(w);try{const d=await diag(pg);seen.push([ms,d.boot]);if(ms===450||ms===900||ms===1400){console.log("DIAG "+n+" "+ms+" "+JSON.stringify(d));out(n+"-boot"+ms,await pg.screenshot({type:"jpeg",quality:55}))}}catch(e){seen.push([ms,"err"])}}
  console.log("BOOTSEEN "+n+" "+JSON.stringify(seen));
  await pg.locator("input[type=email]").first().fill("tilegen615@gmail.com");await pg.locator("input[type=password]").first().fill("secret12");await pg.locator('button:has-text("Войти")').first().click();
  const t1=Date.now();const seen2=[];for(let k=0;k<12;k++){await pg.waitForTimeout(150);try{seen2.push([Date.now()-t1,(await diag(pg)).boot,await pg.evaluate(()=>typeof S!=="undefined"&&!!S)])}catch(e){}}
  console.log("AFTERLOGIN "+n+" "+JSON.stringify(seen2));
  await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:30000});await pg.waitForTimeout(2500);
  await pg.evaluate(()=>{const b=document.querySelector(".wlgo");if(b)b.click();try{locSave("main")}catch(e){}});await pg.waitForTimeout(1500);
  console.log("DIAGIN "+n+" "+JSON.stringify(await diag(pg)));
  out(n+"-home",await pg.screenshot({type:"jpeg",quality:55}));
  await ctx.close()}
 /* телефон: выплаты сотрудника и закрытие старых заказов */
 {const lgp=async e=>{const ctx=await br.newContext({...devices["iPhone 13"],deviceScaleFactor:2}),pg=await ctx.newPage();await pg.goto(`http://127.0.0.1:${PORT}/`);await pg.waitForTimeout(2200);await pg.locator("input[type=email]").first().fill(e);await pg.locator("input[type=password]").first().fill("secret12");await pg.locator('button:has-text("Войти")').first().tap();await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:30000});await pg.waitForTimeout(2500);await pg.evaluate(()=>{const b=document.querySelector(".wlgo");if(b)b.click();try{locSave("main")}catch(e){}try{setPal("Нежная роза")}catch(e){}modal("")});await pg.waitForTimeout(1000);return pg};
  const ow=await lgp("tilegen615@gmail.com"),fl=await lgp("fl1@x.kz");const flu=await fl.evaluate(()=>U.uid),td=await ow.evaluate(()=>today());
  await ow.evaluate(async([flu,td])=>{await sdb().collection("settings").doc("main").set({pay:{...(SH.pay||{}),sal:150000,ledger:true}},{merge:true});
   await sdb().collection("expenses").add({uid:flu,kind:"adv",sum:20000,cat:"Зарплата",date:td,by:U.uid,ts:Date.now()});
   await sdb().collection("expenses").add({uid:flu,kind:"bonus",sum:3000,adj:1,cat:"Премия сотруднику",date:td,by:U.uid,ts:Date.now()});
   for(const n of ["Пионы 9","Розы 15","Тюльпаны 25"])await sdb().collection("orders").add({client:"Клиент",phone:"+7 700 000 00 00",bn:n,p:12000,st:0,date:addD(td,-4),time:"12:00",loc:"main",ts:Date.now()})},[flu,td]);
  await fl.waitForTimeout(1500);await fl.evaluate(()=>{MYWLT=0;tab="me";draw()});await fl.waitForTimeout(2500);
  await fl.evaluate(()=>{const e=document.querySelector(".mywl")||[...document.querySelectorAll("h2")].find(h=>/Мой заработок/.test(h.textContent));if(e)e.scrollIntoView({block:"center"});document.querySelectorAll("#nav,.fab").forEach(x=>x.style.visibility="hidden")});await fl.waitForTimeout(500);
  out("ph-myearn",await fl.screenshot({type:"jpeg",quality:55}));
  await ow.waitForTimeout(1200);await ow.evaluate(()=>{if(typeof lateNewDlg==="function")lateNewDlg();else dbCheck()});await ow.waitForTimeout(800);out("ph-latenew",await ow.screenshot({type:"jpeg",quality:55}))}
 console.log("ERRORS "+JSON.stringify(errs.slice(0,10)));await br.close();srv.close();process.exit(0)
})().catch(e=>{console.log("CRASH",e.message.slice(0,300));process.exit(1)});
