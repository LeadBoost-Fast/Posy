// Offline regression test. Uses Bento 3.0 with a minimal DOM, no customer data or Firebase.
const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");

const read=f=>fs.readFileSync(f,"utf8");
const source=read("src/app.js");
const PZN=JSON.parse(source.match(/const PZ=(\[.*?\]);/)[1]);
const PALS=Object.fromEntries(PZN.map(n=>[n,{d:["#101018","#1c1c22","#303038","#fafafa"],l:["#fafafa","#fff","#eee","#121218"]}]));
const fixture=`
const PZN=${JSON.stringify(PZN)},PALS=${JSON.stringify(PALS)},S={own:true},U={uid:"qa"},STO={get:()=>null,set(){}},
thGet=()=>({p:"Ч/Б",v5:"b3"}),today=()=>"2026-12-19",addD=()=>"2026-12-20",SLG=[],
O=Array.from({length:37},(_,i)=>({id:i,date:today(),st:4,p:i?11000:18111,paid:true})),
oH=()=>O,oK=o=>+o.st,oLate=()=>false,oNo=o=>o.id,esc=String,M=n=>String(n),oAv=()=>"",LAYEDIT=false,RV={},scrCfg=()=>null,
layGet=()=>[{id:"day"}],wgHtml=()=>'<div class="wg"><div class="wg-b"><div class="card dn-hero"><span class="mut">До открытия</span><b>На сегодня заказов пока нет</b></div></div></div>',
wDay=today,wdOf=o=>o.shift||o.date,BentoShell={},keepY=fn=>fn(),dsMotion=()=>false,RMQ={matches:false};
let LANG="ru",fq="stale";
O.push({id:38,date:today(),st:5,p:999999},{id:39,date:addD(),st:0,p:500},{id:40,date:addD(),st:2,p:300,fee:100});
function dsHero(){}function setV5(){}function v5Pick(){}function meLine(){}function guestOn(){}function shl(){}function tbDraw(){}
function modal(html){document.querySelector("#m").innerHTML=html}
function draw(){document.querySelector("#v").innerHTML=shl().home()}`;
const extension=read("assets/bento3/bento3.js");
const clicks=[],v={},m={},root={dataset:{t:"dark"},classList:{contains:()=>false}};
const document={documentElement:root,head:{appendChild(){}},createElement:()=>({}),addEventListener:(n,f,c)=>{if(n==="click"&&!c)clicks.push(f)},querySelector:s=>s==="#v"?v:s==="#m"?m:null,querySelectorAll:()=>[]};
const ctx=vm.createContext({document});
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
console.log("Dashboard OK");
