// Run with node tests/bento3.test.cjs. One Bento: colour, wallpaper, account isolation and the move from Bento 3.0. No Firebase.
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('src/app.js');
const extension=read('assets/bento3/bento3.js');
const assert=(ok,label)=>{if(!ok)throw Error(label)};
function test(){
  const PZN=JSON.parse(source.match(/const PZ=(\[.*?\]);/)[1]);
  const PALS=Object.fromEntries(PZN.map(n=>{
    const match=source.split('"'+n+'":{l:')[1].split('}')[0].split(',d:');
    return [n,{l:JSON.parse(match[0]),d:JSON.parse(match[1])}]
  }));
  const start=(theme,look)=>new Function("PZN","PALS","theme","look", `
    const S={own:true,role:"admin"}, RMQ={matches:false}, window={};
    let preferences=theme, sheet={},guest=false,LANG="ru",click;
    const U={uid:"owner"}, saved=new Map(look?[["posy.b3.owner",JSON.stringify(look)]]:[]);
    const lum=()=>.1, thGet=()=>({...preferences}), STO={get:k=>saved.get(k),set:(k,v)=>{if(k==="th")preferences=JSON.parse(v);else saved.set(k,v)}};
    const localStorage={removeItem:k=>saved.delete(k)};
    const root={dataset:{t:"light"},classList:{contains:()=>guest}};
    const document={documentElement:root,head:{appendChild(){}},createElement:()=>sheet,addEventListener:(_,f)=>click=f,querySelector:()=>null};
    function dsHero(){}
    function guestOn(){guest=true}
    function meLine(){return '<div class="megr"><h1>Test</h1></div>'}
    function draw(){dsHero()}
    function applyTheme(){dsHero()}
    function setPal(n){preferences={...preferences,p:n};draw()}
    const keepY=fn=>fn(),dsMotion=()=>true;
    ${extension}
    const press=dataset=>click({target:{closest:()=>({dataset,classList:{contains:()=>false},closest:()=>null})}});
    return {S,U,look:()=>JSON.parse(saved.get("posy.b3."+U.uid)||"{}"),root,sheet,thGet,guestOn,draw,meLine,setPal,panel:window.bentoLook,reset:window.bentoReset,
      design:k=>{preferences={...preferences,v5:k||"b2"};window.palOn=k==="pal"?1:0;draw()},
      wall:i=>press({look3:"wall",choice:i}),lang:k=>LANG=k,pick:i=>press({b3Pick:i})}
  `)(PZN,PALS,theme,look);
  const a=start({p:"Мята"});
  assert(a.root.dataset.b3==="5","on by default, common colour");
  assert(a.meLine().includes("b3quick"),"shortcut");
  assert(!/Bento 3/.test(extension.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g,"")),"one name");
  for(const mode of ["light","dark"]){
    a.root.dataset.t=mode;
    for(let i=0;i<8;i++){
      a.pick(i);
      assert(a.thGet().p===PZN[i],"one palette for the whole site");
      assert(a.root.dataset.wall3==="9","follow palette by default");
      assert(a.root.dataset.b3===String(i),"active index");
      assert(a.sheet.textContent.includes(PALS[PZN[i]][mode==="dark"?"d":"l"][0]),"background");
      assert(a.panel().split('class="custom3"')[0].split('aria-pressed="true"').length===2,"one swatch");
    }
  }
  assert(a.panel().match(/class="options3"/g).length===2,"wall and symbol groups");
  assert(a.panel().split('aria-pressed="true"').length===4,"one selection per group");
  a.wall(3);
  assert(a.root.dataset.wall3==="2","silk override");
  a.setPal(PZN[4]);assert(a.root.dataset.wall3==="9","override isolated");
  a.pick(7);assert(a.root.dataset.wall3==="2","restore override");
  a.wall(0);assert(a.root.dataset.wall3==="9","reset to palette");
  a.wall(3);a.U.uid="second";a.draw();assert(a.root.dataset.wall3==="9","separate account");
  a.U.uid="owner";a.draw();assert(a.root.dataset.wall3==="2","restore account");
  a.reset();a.draw();assert(a.root.dataset.wall3==="9","full reset");
  a.lang("kk");assert(a.panel().includes("Ымырт"),"Kazakh");
  a.design("pal");assert(!a.sheet.textContent&&!a.root.dataset.b3&&a.panel()===""&&!a.meLine().includes("b3quick"),"off under another design");
  a.design("");assert(a.root.dataset.b3==="7","back");
  a.S.own=false;a.S.role="courier";a.draw();assert(a.root.dataset.b3==="7"&&a.panel(),"staff");
  a.guestOn();assert(!a.sheet.textContent&&!a.root.dataset.b3,"guest");
  // The owner had Bento 3.0 with its own colour and wallpaper.
  const old=start({p:"Мята",v5:"b3",acl:"#ff0000"},{palette:"Туман",finishes:{7:{wall:2},5:{wall:4}}});
  assert(old.thGet().p==="Туман"&&!("v5" in old.thGet())&&!old.thGet().acl,"colour moved");
  assert(old.root.dataset.b3==="7"&&old.root.dataset.wall3==="2","wallpaper kept");
  assert(!("palette" in old.look())&&old.look().finishes[5].wall===4,"other colours kept");
  // Tiles match the page: a colour with its own wallpaper shows it, a colour without one shows none.
  const tile=(x,i)=>x.panel().match(new RegExp('<button[^>]*data-b3-pick="'+i+'"[^>]*>'))[0];
  assert(tile(old,5).includes("w3-4")&&tile(old,7).includes("w3-2")&&!/--scene|w3-/.test(tile(old,1)),"tile shows the saved wallpaper");
  const bare=start({p:"Мята"},{finishes:{5:{wall:0},6:{wall:0},7:{strength:0}}});
  assert([5,6,7].every(i=>tile(bare,i).includes("--scene:none"))&&!tile(bare,2).includes("--scene"),"tile without wallpaper");
  // First Bento 3.0 version: one wallpaper for everything.
  const first=start({p:"Мята",v5:"b3"},{palette:"Персик",wall:3,glass:60});
  assert(first.look().finishes[3].wall===3&&first.look().finishes[3].glass===60,"oldest settings");
  // Bento was active, an unused Bento 3.0 colour must not win.
  const plain=start({p:"Мята"},{palette:"Туман",finishes:{}});
  assert(plain.thGet().p==="Мята"&&plain.root.dataset.b3==="5","current colour wins");
  return "Bento OK";
}
console.log(test());
