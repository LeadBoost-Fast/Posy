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
 const lg=async e=>{const ctx=await br.newContext({...devices["iPhone 13"],deviceScaleFactor:2}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(e+": "+x.message));pg.on("dialog",d=>d.accept());
  await pg.goto(`http://127.0.0.1:${PORT}/`);await pg.waitForTimeout(1500);await pg.locator("input[type=email]").first().fill(e);await pg.locator("input[type=password]").first().fill("secret12");await pg.locator('button:has-text("Войти")').first().tap();
  await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:30000});await pg.waitForTimeout(3000);
  await pg.evaluate(()=>{try{locSave("main")}catch(e){}try{setPal("Нежная роза")}catch(e){}try{modal("")}catch(e){}});await pg.waitForTimeout(1200);return pg};
 const calm=pg=>pg.evaluate(()=>{const b=document.querySelector(".wlgo");if(b)b.click();if(!document.getElementById("psq")){const st=document.createElement("style");st.id="psq";st.textContent="*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}.rv{opacity:1!important;transform:none!important}";document.head.appendChild(st)}});
 const shot=async(pg,name,go)=>{try{await calm(pg);await pg.evaluate(go);await pg.waitForTimeout(1300);await calm(pg);await pg.evaluate(()=>document.querySelectorAll(".rv").forEach(e=>e.classList.add("rv-in")));await pg.waitForTimeout(300);
  await pg.evaluate(()=>{try{modal("")}catch(e){}document.querySelectorAll(".nfb,#toast").forEach(e=>e.remove());const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())if(/@/.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/[\w.+-]+@[\w.-]+/g,"почта@example.kz");scrollTo(0,0)});
  const [w,h]=await pg.evaluate(()=>{document.querySelectorAll("body *").forEach(e=>{const c=getComputedStyle(e);if(c.position==="fixed"){const r=e.getBoundingClientRect();if(r.top>innerHeight*0.6)e.style.display="none"}});return [Math.max(document.documentElement.scrollWidth,390),Math.max(document.documentElement.scrollHeight,innerHeight)]});const b=await pg.screenshot({fullPage:true,clip:{x:0,y:0,width:w,height:Math.min(h,12000)},type:"jpeg",quality:62});const x=b.toString("base64"),nm=`${PFX}-${name}`,K=Math.ceil(x.length/3000);for(let i=0;i<K;i++)process.stdout.write(`B64 ${nm} ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)}catch(e){console.log("SKIP "+name+" "+e.message.slice(0,120))}};
 for(const [who,em] of [["owner","tilegen615@gmail.com"],["creator","nash0082008@icloud.com"],["florist","fl1@x.kz"]]){
  const pg=await lg(em);
  await shot(pg,`${who}-profile`,()=>{tab="me";draw()});
  for(const t of ["home","me","orders","set"]){const r=await pg.evaluate(t=>{tab=t;draw();const W=document.documentElement.clientWidth,out=[];
   const nm=e=>(e.id?"#"+e.id:"")+"."+String(e.className||"").split(" ").slice(0,3).join(".")+"<"+e.tagName+">";
   for(const e of document.querySelectorAll("body *")){const b=e.getBoundingClientRect();if(b.width<=0||b.right<=W+1)continue;const pe=e.parentElement,pr=pe?pe.getBoundingClientRect():null;if(!pr||pr.right<=W+1)out.push(nm(e)+" r="+Math.round(b.right)+" w="+Math.round(b.width)+" in "+(pe?nm(pe):""))}
   return {W,sw:document.documentElement.scrollWidth,out:out.slice(0,12)}},t);console.log("WIDE "+who+" "+t+" "+JSON.stringify(r))}
  const secs=await pg.evaluate(()=>SETSEC().map(x=>x[0]));
  for(const k of secs)await shot(pg,`${who}-set-${k}`,new Function(`tab="set";try{setSec("${k}")}catch(e){SETS="${k}"};draw()`));
  await pg.context().close()}
 console.log("ERRORS "+JSON.stringify(errs.slice(0,10)));await br.close();srv.close();process.exit(0)
})().catch(e=>{console.log("CRASH",e.message.slice(0,300));process.exit(1)});
