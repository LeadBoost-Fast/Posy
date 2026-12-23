// Магазины: Mirflowers лежит в корне базы (shop=""), остальные — в папках shops/<магазин>. Функции одни на всех:
// каждая получает магазин и обращается к данным только через D() и C() — так данные магазинов не смешиваются.
const {HttpsError}=require("firebase-functions/v2/https");
const admin=require("firebase-admin");
if(!admin.apps.length)admin.initializeApp();
// владелец Mirflowers и главный админ. Второй — создатель Posy: ему одному можно работать в любом магазине (как isCreator в правилах базы)
const TOP=["tilegen615@gmail.com","nash0082008@icloud.com"],CREATOR=TOP[1];
const SHOP_RE=/^[a-z0-9_-]{1,40}$/;
const pre=s=>s?"shops/"+s+"/":"";
const D=(s,p)=>admin.firestore().doc(pre(s)+p);
const C=(s,p)=>admin.firestore().collection(pre(s)+p);
const mail=x=>String(x||"").toLowerCase();
const isTopMail=(s,m)=>s?mail(m)===CREATOR:TOP.includes(mail(m));
async function blocked(s){if(!s)return false;const d=await D("","shops/"+s).get();return !d.exists||d.data().blocked===true}

// Магазины для расписаний: Mirflowers и все незаблокированные папки
async function shopIds(){const q=await admin.firestore().collection("shops").get();return["",...q.docs.filter(d=>d.data().blocked!==true).map(d=>d.id)]}
// Ошибка в одном магазине не останавливает остальные; в конце функция всё равно завершается ошибкой, чтобы сбой был виден в журнале Google
async function eachShop(name,fn){
  const bad=[];
  for(const s of await shopIds()){try{await fn(s)}catch(err){bad.push(s||"основной");console.error(name,s||"основной",err)}}
  if(bad.length)throw new Error(name+": ошибка в магазинах "+bad.join(", "));
}

// Кто вызывает функцию и в каком магазине. Сайт передаёт магазин в data.sid; открытая у сотрудника старая версия сайта
// его не передаёт — тогда магазин берём, как при входе: сначала Mirflowers, потом справочник members.
// Возвращает {s,uid,top,role,active}: top — владелец этого магазина или создатель Posy.
async function caller(req){
  if(!req.auth)throw new HttpsError("unauthenticated","Войдите в систему");
  const uid=req.auth.uid,em=mail(req.auth.token.email),sid=req.data&&req.data.sid;
  let s="";
  if(sid!==undefined&&sid!==null){s=String(sid);if(s&&!SHOP_RE.test(s))throw new HttpsError("invalid-argument","Неверный магазин")}
  else if(!TOP.includes(em)&&!(await D("","staff/"+uid).get()).exists){
    const m=await D("","members/"+uid).get(),x=m.exists?String(m.data().shop||""):"";if(SHOP_RE.test(x))s=x}
  const st=await D(s,"staff/"+uid).get(),d=st.exists?st.data():{};
  if(s&&em!==CREATOR&&await blocked(s))throw new HttpsError("permission-denied","Магазин временно заблокирован");
  const active=d.active===true,top=isTopMail(s,em)||(!!s&&active&&d.role==="owner");
  return{s,uid,em,top,role:d.role||"",active};
}
// Владелец, создатель Posy или действующий админ магазина
async function adminOnly(req,msg){const c=await caller(req);if(!c.top&&!(c.active&&c.role==="admin"))throw new HttpsError("permission-denied",msg||"Только владелец и администратор");return c}

module.exports={TOP,CREATOR,SHOP_RE,D,C,pre,mail,isTopMail,blocked,shopIds,eachShop,caller,adminOnly};
