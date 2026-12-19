// ВРЕМЕННО: снимки Bento 2.0 и ролики переходов для согласования с владельцем. Удалить перед слиянием.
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
 const login=async(pg,pal)=>{await pg.goto(`http://127.0.0.1:${PORT}/`);await pg.waitForTimeout(2300);await pg.locator("input[type=email]").first().fill("tilegen615@gmail.com");await pg.locator("input[type=password]").first().fill("secret12");await pg.locator('button:has-text("Войти")').first().tap();
  await pg.waitForFunction(()=>typeof S!=="undefined"&&S,null,{timeout:30000});await pg.waitForTimeout(2200);await pg.evaluate(p=>{const b=document.querySelector(".wlgo");if(b)b.click();try{locSave("main")}catch(e){}try{setV5("");setPal(p)}catch(e){}modal("");tab="home";draw()},pal);await pg.waitForTimeout(1500)};
 for(const pal of ["Ч/Б","Нежная роза"]){const ctx=await br.newContext({...devices["iPhone 13"],deviceScaleFactor:2}),pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(x.message));await login(pg,pal);
  await pg.evaluate(()=>{tab="more";draw()});await pg.waitForTimeout(1500);out("more-"+(pal==="Ч/Б"?"bw":"rose"),await pg.screenshot({type:"jpeg",quality:55}));
  await pg.evaluate(()=>{tab="home";draw();scrollTo(0,0)});await pg.waitForTimeout(1500);out("home-"+(pal==="Ч/Б"?"bw":"rose"),await pg.screenshot({type:"jpeg",quality:55}));if(pal==="Ч/Б"){await pg.evaluate(()=>{tab="set";SETS="look";draw();setTimeout(()=>{const e=document.querySelector(".v5pk");if(e)e.scrollIntoView({block:"start"})},60)});await pg.waitForTimeout(1500);out("look",await pg.screenshot({type:"jpeg",quality:55}))}await ctx.close()}
 /* ролики: переходы по нижнему меню и из «Ещё» */
 const vdir=require("os").tmpdir()+"/psv"+Date.now();
 const rec=async(nm,steps)=>{let ctx;try{ctx=await br.newContext({...devices["iPhone 13"],deviceScaleFactor:2,recordVideo:{dir:vdir+"/"+nm,size:{width:390,height:844}}});const pg=await ctx.newPage();pg.on("pageerror",x=>errs.push(nm+": "+x.message));await login(pg,"Нежная роза");
   const t1=Date.now();for(const [sel,w] of steps){const l=pg.locator(sel).first();if(await l.count())await l.click({force:true});await pg.waitForTimeout(w)}const vp=await pg.video().path();const all=Date.now();await ctx.close();
   const buf=fs.readFileSync(vp),x=buf.toString("base64"),K=Math.ceil(x.length/3000);console.log("VID "+nm+" "+buf.length+" tail "+(all-t1));for(let i=0;i<K;i++)process.stdout.write(`B64 ${PFX}-${nm} ${i}/${K} ${x.slice(i*3000,(i+1)*3000)}\n`)}catch(e){console.log("SKIP "+nm+" "+e.message.slice(0,160));try{ctx&&await ctx.close()}catch(_){}}};
 await rec("v1-nav",[['#nav button[data-t="orders"]',1100],['#nav button[data-t="stock"]',1100],['#nav button[data-t="home"]',1100]]);
 await rec("v2-more",[['#nav button[data-t="more"]',1200],['#v .b2t, #v .tile',1300]]);
 console.log("ERRORS "+JSON.stringify(errs.slice(0,10)));await br.close();srv.close();process.exit(0)
})().catch(e=>{console.log("CRASH",e.message.slice(0,300));process.exit(1)});
