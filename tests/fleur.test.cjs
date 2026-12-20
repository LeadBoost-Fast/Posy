// node tests/fleur.test.cjs — exercise the production design picker without Firebase
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html');
const js=read(html.match(/src="(assets\/app\.\w+\.js)"/)[1]);
const picker=js.slice(js.indexOf("function v5Pick("),js.indexOf("function dsHero("));
const saved=new Map(),handlers={},root={dataset:{t:"light"},classList:{contains:()=>false}};
const s={document:{documentElement:root,head:{appendChild(){}},createElement:()=>({}),querySelector:()=>null,
 addEventListener:(t,f)=>(handlers[t]??=[]).push(f)},S:{own:true,role:'owner'},U:{uid:"owner"},
 STO:{get:k=>saved.get(k),set:(k,v)=>saved.set(k,v)},sessionStorage:{getItem:()=>null},
 LANG:"ru",PZN:["Мята"],PAL0:"Мята",PALS:{"Мята":{l:["#fff","","","","#000"]}},V5:{},RMQ:{matches:false},
 BentoShell:{home:()=>"native"},LAYEDIT:false,RV:{},scrCfg:()=>false,today:()=>"today",O:[],oK:o=>o.st,
 oNo:o=>o.id,oAv:()=>'',stL:()=>"status",esc:String,dvFree:()=>false,ocfV:()=>true,compOf:()=>"rose 2/90",mgr:()=>false,
 dsHero(){},guestOn(){},meLine(){return ""},dsMotion:()=>false,keepY:f=>f(),applyTheme:()=>s.dsHero(),
 draw:()=>s.dsHero(),thGet:()=>JSON.parse(saved.get("th")||"{}"),setV5(){saved.set("th","{}");s.draw()},eLog:e=>{throw e}};
s.setB=()=>({look:()=>'<div class="card lkc">'+s.v5Pick()+'<div class="lkb">Theme</div></div>'});
const settings=()=>s.setB(false).look();
s.draw.T=[["orders"]];
vm.createContext(s);
for(const code of [picker,read('assets/bento3/bento3.js'),read('assets/fleur/fleur.js')])vm.runInContext(code,s);
const choose=fl=>handlers.click.at(-1)({target:{closest:()=>({dataset:{fl},hasAttribute:()=>false})}});
assert.ok(!s.v5Pick().includes("Флёр"));
assert.match(settings(),/data-fl="fleur"/);
s.setV5("b3");choose("fleur");
assert.equal(root.dataset.fleur,"shop");
assert.equal(settings().match(/data-fl="/g).length,5);
s.O=[{date:"today",st:1,id:"aaa",bn:"one",takenBy:"owner"},{date:"today",st:2,id:"bbb",bn:"two",dv:true,courier:"staff"}];
for(const style of ["shop","boutique","iris","mak"]){
 choose(style);assert.equal(root.dataset.fleur,style);
 assert.equal(settings().match(/aria-pressed="true"/g).length,2);
 assert.ok(settings().includes('data-fl="'+style+'" aria-pressed="true"'));
 assert.match(s.BentoShell.home(),/fl-ticket/);assert.match(s.BentoShell.home(),/native/);
}
assert.match(s.BentoShell.home(),/data-fl-tick/);
s.S={role:"courier"};s.U.uid="staff";s.draw();
assert.equal(s.BentoShell.home(),"native");assert.ok(!settings().includes('Bento 3.0'));assert.match(settings(),/data-fl="fleur"/);
choose("fleur");assert.ok(!s.BentoShell.home().includes('aaa'));assert.ok(s.BentoShell.home().includes("bbb"));
s.LANG="kk";assert.ok(s.BentoShell.home().includes("Жеткізу"));
s.LAYEDIT=true;assert.equal(s.BentoShell.home(),"native");s.LAYEDIT=false;
choose("bento");assert.equal(root.dataset.fleur,undefined);
s.U.uid="owner";s.S={role:"owner",own:true};s.draw();assert.equal(root.dataset.fleur,"mak");
s.setV5("b3");assert.equal(root.dataset.fleur,undefined);
console.log("Fleur OK");
