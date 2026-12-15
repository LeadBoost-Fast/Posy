// ВРЕМЕННО: снимки «Профиль» и «Настройки» для согласования с владельцем. Удалить перед слиянием.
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
  await pg.evaluate(()=>{document.querySelectorAll(".nfb").forEach(e=>e.remove());const tt=document.getElementById("toast");if(tt)tt.hidden=true;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(/@/.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/[\w.+-]+@[\w.-]+/g,"почта@example.kz");scrollTo(0,0)});
  const [w,h]=await pg.evaluate(()=>{document.querySelectorAll("body *").forEach(e=>{const c=getComputedStyle(e);if(c.position==="fixed"){const r=e.getBoundingClientRect();if(r.top>innerHeight*0.6)e.style.display="none"}});return [Math.max(document.documentElement.scrollWidth,390),Math.max(document.documentElement.scrollHeight,innerHeight)]});const b=await pg.screenshot({fullPage:true,clip:{x:0,y:0,width:w,height:Math.min(h,/order|links-[12]/.test(name)?2600:12000)},type:"jpeg",quality:50});const x=b.toString("base64"),nm=`${PFX}-${name}`,K=Math.ceil(x.length/3000);for(let i=0;i<K;i++)process.stdout.write(`B64 ${nm} ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)}catch(e){console.log("SKIP "+name+" "+e.message.slice(0,120))}};
 {const pg=await lg("tilegen615@gmail.com");const NEW=await pg.evaluate(()=>typeof lvDraw==="function");
  const emit=(nm,b)=>{const x=b.toString("base64"),K=Math.ceil(x.length/3000);for(let i=0;i<K;i++)process.stdout.write(`B64 ${PFX}-${nm} ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)};
  /* серия кадров: действие act, кадр области вокруг sel каждые ~70 мс */
  const burst=async(nm,go,sel,act,n)=>{try{await calm(pg);await pg.evaluate(()=>{const s=document.getElementById("psq");if(s)s.remove()});await pg.evaluate(go);await pg.waitForTimeout(900);
    const box=await pg.evaluate(sel=>{const e=document.querySelector(sel);if(!e)return null;e.scrollIntoView({block:"center"});return 1},sel);if(!box){console.log("SKIP "+nm+" нет "+sel);return}await pg.waitForTimeout(400);
    const c=await pg.evaluate(sel=>{const r=document.querySelector(sel).getBoundingClientRect();const y=Math.max(0,r.top-150);return {x:0,y,width:390,height:Math.min(innerHeight-y,420)}},sel);
    await pg.evaluate(()=>{const t=document.getElementById("toast");if(t)t.style.visibility="hidden"});
    const t0=Date.now();await pg.evaluate(act);for(let i=0;i<n;i++){const b=await pg.screenshot({clip:c,type:"jpeg",quality:58,animations:"allow"});emit(nm+"-"+String(i).padStart(2,"0")+"-"+(Date.now()-t0),b)}}catch(e){console.log("SKIP "+nm+" "+e.message.slice(0,140))}};
  if(NEW){await pg.evaluate(()=>{STO.set("payFrom","");psSet(P=>{P.on={shift:true};P.shift=3000;P.cats=[{id:"c1",n:"Композиция",m:"fix",v:600}]})});await pg.waitForTimeout(1800);
   await burst("m1-toggle",()=>{tab="set";SETS="zp";draw()},'#v [data-ps="on.sal"]',()=>document.querySelector('#v [data-ps="on.sal"]').click(),18);
   await burst("m2-stepper",()=>{tab="set";SETS="zp";draw()},'#v [data-psd="shift"]',()=>{const b=[...document.querySelectorAll('#v [data-psd="shift"]')].find(x=>+x.dataset.st>0);b.click();setTimeout(()=>b.click(),260)},22);
   await burst("m3-cat",()=>{tab="set";SETS="zp";draw()},'#v [data-psa="cat_add"][data-n="Банч"]',()=>document.querySelector('#v [data-psa="cat_add"][data-n="Банч"]').click(),18);
   await burst("m4-var",()=>{tab="set";SETS="zp";draw()},'#v .psk0:last-of-type .pss',()=>{const b=[...document.querySelectorAll('#v .psk0')].pop().querySelector('[data-v="var"]');b.click()},18);
   await burst("m5-hours",()=>{tab="set";SETS="shop";draw()},'#v #wdf [name=h]',()=>document.querySelector('#v #wdf [name=h]').click(),20);
   await burst("m6-link",()=>{tab="set";SETS="shop";draw()},'#v [data-lsa="lk_add"][data-n=""]',()=>document.querySelector('#v [data-lsa="lk_add"][data-n=""]').click(),16)}
  await pg.context().close()}
 console.log("ERRORS "+JSON.stringify(errs.slice(0,10)));await br.close();srv.close();process.exit(0)
})().catch(e=>{console.log("CRASH",e.message.slice(0,300));process.exit(1)});
