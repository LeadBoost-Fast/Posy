// ВРЕМЕННО: снимки «Дела и уведомления по профессиям», чат наверху, время работы для согласования с владельцем. Удалить перед слиянием.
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
 const lg=async e=>{const ctx=await br.newContext({...devices["iPhone 13"],deviceScaleFactor:2}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(e+": "+x.message+" @ "+String(x.stack||"").split("\n").slice(1,4).join(" < ")));pg.on("dialog",d=>d.accept());
  await pg.goto(`http://127.0.0.1:${PORT}/`);await pg.waitForTimeout(1500);await pg.locator("input[type=email]").first().fill(e);await pg.locator("input[type=password]").first().fill("secret12");await pg.locator('button:has-text("Войти")').first().tap();
  await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:30000});await pg.waitForTimeout(3000);
  await pg.evaluate(()=>{try{locSave("main")}catch(e){}try{setPal("Нежная роза")}catch(e){}try{modal("")}catch(e){}});await pg.waitForTimeout(1200);return pg};
 const calm=pg=>pg.evaluate(()=>{const b=document.querySelector(".wlgo");if(b)b.click();if(!document.getElementById("psq")){const st=document.createElement("style");st.id="psq";st.textContent="*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}.rv{opacity:1!important;transform:none!important}";document.head.appendChild(st)}});
 const shot=async(pg,name,go)=>{try{await calm(pg);await pg.evaluate(go);await pg.waitForTimeout(1300);await calm(pg);await pg.evaluate(()=>document.querySelectorAll(".rv").forEach(e=>e.classList.add("rv-in")));await pg.waitForTimeout(300);
  await pg.evaluate(()=>{document.querySelectorAll(".nfb").forEach(e=>e.remove());const tt=document.getElementById("toast");if(tt&&!window.__keepT)tt.hidden=true;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(/@/.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/[\w.+-]+@[\w.-]+/g,"почта@example.kz");scrollTo(0,0)});
  const [w,h]=await pg.evaluate(()=>{document.querySelectorAll("body *").forEach(e=>{const c=getComputedStyle(e);if(c.position==="fixed"){const r=e.getBoundingClientRect();if(r.top>innerHeight*0.6)e.style.display="none"}});return [Math.max(document.documentElement.scrollWidth,390),Math.max(document.documentElement.scrollHeight,innerHeight)]});const b=await pg.screenshot({fullPage:true,clip:{x:0,y:0,width:w,height:Math.min(h,/home|bell/.test(name)?1900:4200)},type:"jpeg",quality:50});const x=b.toString("base64"),nm=`${PFX}-${name}`,K=Math.ceil(x.length/3000);for(let i=0;i<K;i++)process.stdout.write(`B64 ${nm} ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)}catch(e){console.log("SKIP "+name+" "+e.message.slice(0,120))}};
 const ow=await lg("tilegen615@gmail.com");
 await ow.evaluate(async()=>{const td=today(),y=addD(td,-1);for(const o of [{client:"Айгерим",bn:"Пионы 15",p:15000,st:0,date:td,time:"23:59"},{client:"Дана",bn:"Розы 25",p:20000,st:0,date:td,time:"21:00"},{client:"Мария",bn:"Тюльпаны 11",p:9000,st:0,date:y,time:"12:00"}])await sdb().collection("orders").add({...o,phone:"+7 707 000 00 00",loc:"main",ts:Date.now()-36e5})});
 await ow.waitForTimeout(1500);
 const fl=await lg("fl1@x.kz");
 await shot(fl,"fl-home",()=>{modal("");tab="home";draw()});
 await shot(fl,"fl-bell",()=>{STO.set("nfs_"+U.uid,"0");nfCenter()});
 await shot(ow,"ow-notif",()=>{modal("");tab="set";SETS="notif";draw()});
 await shot(ow,"ow-home",()=>{modal("");tab="home";draw()});
 await ow.evaluate(()=>{modal("");tab="set";SETS="shop";draw()});await ow.waitForTimeout(900);
 await ow.evaluate(()=>{const b=document.querySelector("#v #wdf [name=b]");if(b){b.value=b.options[(b.selectedIndex+1)%b.options.length].value;b.dispatchEvent(new Event("change",{bubbles:true}))}});await ow.waitForTimeout(2200);
 await ow.evaluate(()=>{window.__keepT=1;const e=document.querySelector("#v #wdf");if(e)e.scrollIntoView({block:"center"})});
 {const b=await ow.screenshot({type:"jpeg",quality:50});const x=b.toString("base64"),K=Math.ceil(x.length/3000);for(let i=0;i<K;i++)process.stdout.write(`B64 ${PFX}-ow-hours ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)}
 console.log("ERRORS "+JSON.stringify(errs.slice(0,10)));await br.close();srv.close();process.exit(0)
})().catch(e=>{console.log("CRASH",e.message.slice(0,300));process.exit(1)});
