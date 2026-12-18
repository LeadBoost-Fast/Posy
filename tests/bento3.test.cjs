// Run with node tests/bento3.test.cjs. Tests the native picker contract and the optional extension without Firebase.
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('src/app.js');
const bundle=read(read('index.html').match(/src="(assets\/app\.[a-z0-9]+\.js)"/)[1]);
const extension=read('assets/bento3/bento3.js');
const assert=(ok,label)=>{if(!ok)throw Error(label)};
function test(){
  const PZN=JSON.parse(source.match(/const PZ=(\[.*?\]);/)[1]);
  const PALS=Object.fromEntries(PZN.map(n=>{
    const match=source.split('"'+n+'":{l:')[1].split('}')[0].split(',d:');
    return [n,{l:JSON.parse(match[0]),d:JSON.parse(match[1])}]
  }));
  const pick=bundle.slice(bundle.indexOf("function v5Pick("),bundle.indexOf("function dsHero("));
  assert(pick.startsWith("function v5Pick(")&&pick.endsWith("}"),"native design picker");
  const check=new Function("PZN","PALS", `
    const S={own:true}, V5={solis:{n:"Solis",d:"x"}}, PAL0=PZN[0],RMQ={matches:false};
    let preferences={p:"Мята"}, sheet={},guest=false,moved=0,LANG="ru",click;
    const thGet=()=>({...preferences}), STO={set:(_,v)=>preferences=JSON.parse(v)};
    const root={dataset:{t:"light"},classList:{contains:()=>guest}};
    const document={documentElement:root,head:{appendChild(){}},createElement:()=>sheet,addEventListener:(_,f)=>click=f,querySelector:()=>null};
    function dsHero(){}
    function guestOn(){guest=true}
    function meLine(){return '<div class="megr"><h1>Test</h1></div>'}
    function draw(){dsHero()}
    function applyTheme(){dsHero()}
    function setV5(k){preferences.v5=k;draw()}
    const keepY=fn=>fn(),dsMotion=()=>true;
    ${pick}
    ${extension}
    return {S,root,sheet,thGet,setV5,v5Pick,guestOn,draw,meLine,
      lang:k=>LANG=k, pick:i=>click({target:{closest:()=>({dataset:{b3Pick:i},classList:{contains:()=>false},closest:()=>null})}})}
  `)(PZN,PALS);
  const a=check;
  assert(a.v5Pick().indexOf("Bento 3.0")>0,"separate option");
  a.setV5("b3");
  assert(a.root.dataset.b3==="5","inherit first palette");
  assert(a.meLine().includes("b3quick"),"shortcut");
  for(const mode of ["light","dark"]){
    a.root.dataset.t=mode;
    for(let i=0;i<8;i++){
      a.pick(i);
      assert(a.thGet().b3p===PZN[i]&&a.thGet().p==="Мята","separate palette");
      assert(a.root.dataset.b3===String(i),"active index");
      assert(a.sheet.textContent.includes(PALS[PZN[i]][mode==="dark"?"d":"l"][0]),"background");
      assert(a.v5Pick().split('aria-pressed="true"').length===3,"one design, one swatch");
    }
  }
  a.lang("kk");assert(a.v5Pick().includes("Ымырт"),"Kazakh");
  a.setV5("");assert(!a.sheet.textContent&&!a.meLine().includes("b3quick"),"original");
  a.setV5("b3");assert(a.root.dataset.b3==="7","restore");
  a.S.own=false;a.draw();assert(a.v5Pick()===""&&!a.sheet.textContent,"staff");
  a.S.own=true;a.draw();a.guestOn();assert(!a.sheet.textContent,"guest");
  return "Bento 3.0 OK";
}
console.log(test());
