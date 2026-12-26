// Offline regression test. Bento home of the owner with a minimal DOM, no customer data or Firebase.
const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");

const read=f=>fs.readFileSync(f,"utf8");
const fixture=`
const S={own:true,role:"admin"},soloOn=()=>false,U={uid:"qa"},STO={get:()=>null,set(){}},
th={},thGet=()=>th,fonPick=()=>"<fon>",fonGet=()=>({c:["#170D10","#F9E9EC","#F2A5B0","#7E4F5A","#B23A50"]}),today=()=>"2026-12-19",addD=()=>"2026-12-20",SLG=[],
O=Array.from({length:37},(_,i)=>({id:i,date:today(),st:4,p:i?11000:18111,paid:true})),
oH=()=>O,oK=o=>+o.st,oLate=()=>false,oNo=o=>o.id,esc=String,M=n=>String(n),oAv=()=>"",LAYEDIT=false,RV={},scrCfg=()=>null,
layGet=()=>[{id:"day"}];let block='<div class="wg"><div class="wg-b"><div class="card dn-hero"><span class="mut">До открытия</span><b>На сегодня заказов пока нет</b></div></div></div>';const wgHtml=()=>block,
wDay=today,wdOf=o=>o.shift||o.date,BentoShell={home:()=>"plain home"},keepY=fn=>fn(),dsMotion=()=>false,RMQ={matches:false};
let LANG="ru",fq="stale";
O.push({id:38,date:today(),st:5,p:999999},{id:39,date:addD(),st:0,p:500},{id:40,date:addD(),st:2,p:300,fee:100});
function dsHero(){}function meLine(){return '<div class="megr"><h1>Test</h1></div>'}function guestOn(){}function shl(){}function tbDraw(){}
function modal(html){document.querySelector("#m").innerHTML=html}
function draw(){document.querySelector("#v").innerHTML=shl().home()}`;
const extension=read("assets/bento3/bento3.js");
const clicks=[],v={},m={},root={dataset:{t:"dark"},classList:{contains:()=>guest}};let guest=false;
const window={},document={documentElement:root,made:{},head:{appendChild(){}},createElement(){return this.made},addEventListener:(n,f,c)=>{if(n==="click"&&!c)clicks.push(f)},querySelector:s=>s==="#v"?v:s==="#m"?m:null,querySelectorAll:()=>[]};
const ctx=vm.createContext({document,window});
const run=s=>vm.runInContext(s,ctx);
run(fixture);run(extension);run('draw()');
const choose=dataset=>clicks.at(-1)({target:{closest:()=>({dataset,classList:{contains:()=>false}})}});
assert.match(v.innerHTML,/414111/);assert.match(v.innerHTML,/37 \/ 37/);
assert.match(v.innerHTML,/выданы/);assert.match(v.innerHTML,/нет активных/);
choose({date3:""});assert.match(m.innerHTML,/Завтра/);choose({day3:"1"});
assert.match(v.innerHTML,/<strong>900<\/strong>/);assert.match(v.innerHTML,/data-fd="n" data-fz="unpaid">.*?<b>1<\/b>/);
assert.equal(v.innerHTML.match(/class="ticket3/g).length,2);
choose({stage3:"3"});assert.match(v.innerHTML,/статусе/);
run('LANG="kk";O[37].st=1;O[37].shift="2026-12-18";draw()');
assert.match(v.innerHTML,/белсенді/);run('O[37].shift=today();draw()');assert.match(v.innerHTML,/орындалуда · 1/);
run(`LANG="ru";block='<div class="wg"><div class="wg-b"><div class="dn-tiles">15</div><div class="card dn-hot"><b>Горит</b></div></div></div>';draw()`);
assert.match(v.innerHTML,/Горит/);assert.ok(v.innerHTML.indexOf("Горит")<v.innerHTML.indexOf("queue3"),"late orders above the queue");
assert.doesNotMatch(v.innerHTML,/dn-tiles/);assert.equal(v.innerHTML.split("<div").length,v.innerHTML.split("</div>").length,"balanced markup");
run('S.own=false;draw()');assert.match(v.innerHTML,/queue3/);
run('S.role="florist";draw()');assert.equal(v.innerHTML,"plain home");
// Включение и выключение: цвета берутся из фона, «Палитра» и вход убирают Bento без следа.
const D=root.dataset,sheet=()=>run('document').made.textContent;
assert.equal(D.b3,"1");assert.match(sheet(),/--bg:#170D10/);assert.match(run('meLine()'),/b3quick/);
clicks[0]({target:{closest:s=>s===".b3quick"?{}:null}});assert.match(m.innerHTML,/b3panel.*<fon>/s);
run('window.palOn=1;th.v5="pal";dsHero()');assert.ok(!("b3" in D)&&!sheet()&&!/b3quick/.test(run('meLine()')),"off under another design");
run('window.palOn=0;dsHero()');assert.equal(D.b3,"1","без файла «Палитры» работает Bento");
run('window.palOn=1;th.v5="";dsHero()');assert.equal(D.b3,"1");
guest=true;run('guestOn()');assert.ok(!("b3" in D)&&!sheet(),"guest");
console.log("Dashboard OK");
