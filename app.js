"use strict";
const{useState,useEffect,useRef,useMemo,createElement:h}=React;

/* ═══════════════════════ TOKENS ═══════════════════════ */
const T={
  bg:"#0d1526",bgDeep:"#080f1c",
  surface:"#1a2035",surfaceAlt:"#1e2d4a",surfaceHigh:"#243352",
  ink:"#e8edf5",sub:"#8a9bb8",faint:"#4a5a78",line:"#253048",
  orange:"#f5a623",orangeSoft:"rgba(245,166,35,.15)",orangeDeep:"#c8870f",
  green:"#2ecc71",greenSoft:"rgba(46,204,113,.15)",greenDeep:"#27ae60",
  red:"#e74c3c",redSoft:"rgba(231,76,60,.15)",
  blue:"#3498db",blueSoft:"rgba(52,152,219,.15)",
  purple:"#9b59b6",
};

/* ═══════════════════════ CONSTANTES ═══════════════════════ */
const ACTIVITY={
  sedentaire:{f:1.2,label:"Sédentaire"},
  leger:{f:1.375,label:"Léger"},
  modere:{f:1.55,label:"Modéré"},
  eleve:{f:1.725,label:"Élevé"}
};
const MET={
  Marche:{Faible:2.8,"Modérée":4.3,"Élevée":5.5},
  Vélo:{Faible:4.0,"Modérée":6.8,"Élevée":10.0},
  Muscu:{Faible:3.5,"Modérée":5.0,"Élevée":6.0},
  Natation:{Faible:5.0,"Modérée":7.0,"Élevée":9.8},
  Course:{Faible:7.0,"Modérée":9.8,"Élevée":11.5},
  Yoga:{Faible:2.0,"Modérée":3.0,"Élevée":4.0}
};
const INTENSITIES=["Faible","Modérée","Élevée"];
const MEALS=[
  {key:"pdej",label:"Petit-déj",emoji:"☕"},
  {key:"dejeuner",label:"Déjeuner",emoji:"☀️"},
  {key:"diner",label:"Dîner",emoji:"🌙"},
  {key:"collation",label:"Collation",emoji:"🍪"}
];

/* ═══════════════════════ HELPERS ═══════════════════════ */
const todayKey=()=>new Date().toISOString().slice(0,10);
const fmtDate=k=>new Date(k+"T00:00:00").toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});
const round=n=>Math.round(n);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const cn=v=>String(v).replace(/[^0-9.]/g,"").replace(/^0+(?=\d)/,"");
const dBetween=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
const addDays=(k,d)=>{const x=new Date(k+"T00:00:00");x.setDate(x.getDate()+d);return x.toISOString().slice(0,10);};
const nTxt=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

function mifflin({sex,weight,height,age}){
  const b=10*weight+6.25*height-5*age;
  return sex==="homme"?b+5:b-161;
}
function buildPlan(p){
  const bmr=mifflin(p),tdee=bmr*ACTIVITY[p.activity].f,maint=tdee;
  const floor=p.sex==="homme"?1500:1200;
  const kgToLose=Math.max(0,p.weight-p.targetWeight);
  const reqW=Math.max(1,dBetween(todayKey(),p.targetDate)/7);
  const reqRate=kgToLose/reqW,maxRate=Math.min(1,p.weight*.01);
  let rate=Math.min(reqRate,maxRate),deficit=rate*7700/7,target=maint-deficit,capped=false;
  if(target<floor){target=floor;deficit=maint-floor;rate=deficit*7/7700;capped=true;}
  const wReal=rate>0?kgToLose/rate:0;
  const projected=kgToLose>0?addDays(todayKey(),Math.ceil(wReal*7)):todayKey();
  return{bmr:round(bmr),tdee:round(tdee),maintenance:round(maint),dailyTarget:round(target),
    dailyDeficit:round(deficit),kgToLose:Math.round(kgToLose*10)/10,
    rate:Math.round(rate*100)/100,floor,projected,
    unrealistic:reqRate>maxRate+1e-6||capped};
}

/* ═══════════════════════ STOCKAGE LOCAL ═══════════════════════ */
const SK={profile:"wl:profile",logs:"wl:logs",weights:"wl:weights"};
const lsGet=(k,fb)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):fb;}catch{return fb;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};

/* ═══════════════════════ BASE ALIMENTAIRE ═══════════════════════ */
const FOOD_DB=[
  {n:"Poulet cuit",k:165,p:31,c:0,s:0,f:3.6},
  {n:"Dinde escalope",k:135,p:29,c:0,s:0,f:1},
  {n:"Bœuf haché 5%",k:137,p:21,c:0,s:0,f:5},
  {n:"Jambon blanc",k:107,p:18,c:1,s:1,f:3.5},
  {n:"Saumon",k:208,p:20,c:0,s:0,f:13},
  {n:"Thon",k:132,p:28,c:0,s:0,f:1.3},
  {n:"Crevettes",k:99,p:24,c:.2,s:0,f:.3},
  {n:"Œuf",k:143,p:13,c:1.1,s:1.1,f:9.5,u:50},
  {n:"Tofu",k:76,p:8,c:1.9,s:.6,f:4.8},
  {n:"Riz blanc cuit",k:130,p:2.7,c:28,s:.1,f:.3},
  {n:"Pâtes cuites",k:158,p:5.8,c:31,s:.6,f:.9},
  {n:"Quinoa cuit",k:120,p:4.4,c:21,s:.9,f:1.9},
  {n:"Lentilles cuites",k:116,p:9,c:20,s:1.8,f:.4},
  {n:"Pois chiches",k:164,p:9,c:27,s:5,f:2.6},
  {n:"Flocons d'avoine",k:389,p:17,c:66,s:1,f:7},
  {n:"Pain complet",k:247,p:13,c:41,s:6,f:3.4},
  {n:"Baguette",k:274,p:9,c:56,s:2,f:1.5,u:30},
  {n:"Croissant",k:406,p:8,c:46,s:11,f:21,u:50},
  {n:"Pomme de terre",k:77,p:2,c:17,s:.8,f:.1},
  {n:"Frites",k:312,p:3.4,c:41,s:.3,f:15},
  {n:"Courgette",k:17,p:1.2,c:3.1,s:2.5,f:.3},
  {n:"Tomate",k:18,p:.9,c:3.9,s:2.6,f:.2,u:120},
  {n:"Carotte",k:41,p:.9,c:10,s:4.7,f:.2,u:80},
  {n:"Brocoli",k:34,p:2.8,c:7,s:1.7,f:.4},
  {n:"Épinards",k:23,p:2.9,c:3.6,s:.4,f:.4},
  {n:"Salade verte",k:15,p:1.4,c:2.9,s:.8,f:.2},
  {n:"Pomme",k:52,p:.3,c:14,s:10,f:.2,u:150},
  {n:"Banane",k:89,p:1.1,c:23,s:12,f:.3,u:120},
  {n:"Orange",k:47,p:.9,c:12,s:9,f:.1,u:130},
  {n:"Fraise",k:32,p:.7,c:7.7,s:4.9,f:.3},
  {n:"Avocat",k:160,p:2,c:9,s:.7,f:15,u:140},
  {n:"Yaourt nature",k:61,p:3.5,c:4.7,s:4.7,f:3.3,u:125},
  {n:"Fromage blanc 0%",k:47,p:8,c:4,s:4,f:.2,u:100},
  {n:"Skyr",k:57,p:10,c:4,s:4,f:.2,u:150},
  {n:"Emmental",k:380,p:28,c:.5,s:.5,f:30},
  {n:"Mozzarella",k:280,p:28,c:3,s:1,f:17},
  {n:"Amandes",k:579,p:21,c:22,s:4,f:50},
  {n:"Chocolat noir",k:546,p:4.9,c:61,s:48,f:31},
  {n:"Pizza margherita",k:266,p:11,c:33,s:3.6,f:10},
  {n:"Burger",k:250,p:13,c:19,s:4,f:13},
  {n:"Café noir",k:1,p:.1,c:0,s:0,f:0},
  {n:"Coca-Cola",k:42,p:0,c:10.6,s:10.6,f:0},
  {n:"Biscotte",k:385,p:12,c:75,s:6,f:6,u:10},
  {n:"Cookie",k:480,p:5,c:64,s:35,f:23,u:15},
  {n:"Muesli",k:363,p:10,c:66,s:16,f:6},
  {n:"Saucisson",k:411,p:25,c:1,s:1,f:34},
  {n:"Lardons",k:290,p:15,c:.5,s:.5,f:25},
  {n:"Huile d'olive",k:884,p:0,c:0,s:0,f:100},
  {n:"Beurre",k:717,p:.9,c:.1,s:.1,f:81},
  {n:"Beurre de cacahuète",k:588,p:25,c:20,s:9,f:50},
];
function normItem(it){
  const n=v=>Number.isFinite(+v)?Math.round(+v):0;
  return{id:Math.random().toString(36).slice(2),name:String(it.name||"Aliment"),
    grams:n(it.grams),calories:n(it.calories),protein:n(it.protein),
    carbs:n(it.carbs),sugar:n(it.sugar||0),fat:n(it.fat)};
}
function fromDB(food,grams){
  const r=(grams||0)/100;
  return normItem({name:food.n,grams,calories:food.k*r,protein:food.p*r,
    carbs:food.c*r,sugar:food.s*r,fat:food.f*r});
}

/* ═══════════════════════ IA CLAUDE (online seulement) ═══════════════════════ */
function parseJSON(txt){
  let t=String(txt).replace(/```json/gi,"").replace(/```/g,"").trim();
  const oi=t.indexOf("{"),ai=t.indexOf("[");
  let start,close;
  if(oi===-1&&ai===-1)throw new Error("pas de JSON");
  if(ai===-1||oi!==-1&&oi<ai){start=oi;close="}";}else{start=ai;close="]";}
  return JSON.parse(t.slice(start,t.lastIndexOf(close)+1));
}
async function callClaude(messages){
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1000,messages})});
  const d=await r.json();
  if(!r.ok||d?.error)throw new Error(d?.error?.message||"erreur "+r.status);
  const txt=d.content.filter(b=>b.type==="text").map(b=>b.text).join("\n").trim();
  return parseJSON(txt);
}
async function aiPhoto(b64){
  const prompt='Analyse cette assiette. Pour chaque aliment: name, grams, calories, protein, carbs, sugar, fat. JSON uniquement: {"items":[...]}';
  const out=await callClaude([{role:"user",content:[
    {type:"image",source:{type:"base64",media_type:"image/jpeg",data:b64}},
    {type:"text",text:prompt}
  ]}]);
  return(Array.isArray(out)?out:out.items||[]).map(normItem);
}
async function aiLookup(name,qty,mode){
  const d=mode==="u"?`${qty} unité(s)`:`${qty}g`;
  const out=await callClaude([{role:"user",content:
    `Valeurs nutritionnelles pour ${d} de "${name}". JSON: {"name":"...","grams":N,"calories":N,"protein":N,"carbs":N,"sugar":N,"fat":N} — valeurs TOTALES.`}]);
  return normItem({...out,name:out.name||name});
}
function resizeImg(file,max=1024){
  return new Promise((res,rej)=>{
    const r=new FileReader();
    r.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        let{width:w,height:hh}=img;
        if(w>hh&&w>max){hh=hh*max/w;w=max;}else if(hh>max){w=w*max/hh;hh=max;}
        const c=document.createElement("canvas");c.width=w;c.height=hh;
        c.getContext("2d").drawImage(img,0,0,w,hh);
        res(c.toDataURL("image/jpeg",.82).split(",")[1]);
      };
      img.onerror=rej;img.src=r.result;
    };
    r.onerror=rej;r.readAsDataURL(file);
  });
}

/* ═══════════════════════ TOTAUX JOURNALIERS ═══════════════════════ */
function dayTotals(day){
  const f=(day?.food||[]).reduce((a,i)=>({cal:a.cal+i.calories,p:a.p+i.protein,
    c:a.c+i.carbs,s:a.s+(i.sugar||0),f:a.f+i.fat}),{cal:0,p:0,c:0,s:0,f:0});
  const b=(day?.sport||[]).reduce((a,i)=>a+i.calories,0);
  return{...f,burned:b};
}

/* ═══════════════════════ COMPOSANTS UI ═══════════════════════ */
const Card=({children,style,p=18,glow})=>h("div",{style:{
  background:T.surface,borderRadius:16,border:`1px solid ${T.line}`,
  padding:p,boxShadow:glow?`0 0 20px ${glow}30`:undefined,...style}},children);

const Lbl=({ch,col=T.orange})=>h("div",{style:{
  fontSize:10.5,fontWeight:700,letterSpacing:".14em",textTransform:"uppercase",
  color:col,display:"flex",alignItems:"center",gap:6,marginBottom:2}},
  h("span",{style:{width:8,height:2,background:col,display:"inline-block",borderRadius:1}}),ch);

const Fld=({label,children})=>h("label",{style:{display:"block"}},
  h("div",{style:{fontSize:11,color:T.sub,marginBottom:5,letterSpacing:".04em"}},label),children);

const iSt={width:"100%",boxSizing:"border-box",border:`1px solid ${T.line}`,
  borderRadius:10,padding:"10px 12px",fontSize:14,color:T.ink,
  background:T.surfaceAlt,outline:"none"};

function Btn({children,onClick,v="p",disabled,style,type="button"}){
  const vs={
    p:{background:`linear-gradient(135deg,${T.orange},${T.orangeDeep})`,color:"#0d1526",border:"none"},
    g:{background:"transparent",color:T.orange,border:`1px solid ${T.orange}`},
    grn:{background:`linear-gradient(135deg,${T.green},${T.greenDeep})`,color:"#0d1526",border:"none"},
    s:{background:T.surfaceAlt,color:T.orange,border:`1px solid ${T.line}`},
    d:{background:T.redSoft,color:T.red,border:`1px solid ${T.red}`}
  }[v]||{};
  return h("button",{type,onClick,disabled,style:{...vs,
    opacity:disabled?.4:1,cursor:disabled?"default":"pointer",
    borderRadius:10,padding:"10px 14px",fontWeight:700,fontSize:14,
    display:"inline-flex",alignItems:"center",gap:7,transition:"transform .1s",...style},
    onMouseDown:e=>!disabled&&(e.currentTarget.style.transform="scale(.97)"),
    onMouseUp:e=>e.currentTarget.style.transform="scale(1)",
    onMouseLeave:e=>e.currentTarget.style.transform="scale(1)"},children);
}

/* ── JAUGE RÉSERVOIR ── */
function Tank({label,val,max,col=T.orange,unit="kcal"}){
  const pct=clamp(val/Math.max(max,1)*100,0,100);
  const c=pct>100?T.red:pct>90?T.orange:col;
  return h("div",{style:{marginBottom:10}},
    h("div",{style:{display:"flex",justifyContent:"space-between",fontSize:11,
      color:T.sub,marginBottom:4}},
      h("span",null,label),
      h("span",{style:{color:c,fontWeight:700}},Math.round(val)," / ",Math.round(max)," ",unit)
    ),
    h("div",{style:{height:13,background:T.surfaceHigh,borderRadius:3,
      overflow:"hidden",position:"relative",border:`1px solid ${T.line}`}},
      h("div",{style:{position:"absolute",left:0,top:0,bottom:0,
        width:`${Math.min(pct,100)}%`,
        background:`linear-gradient(90deg,${c}99,${c})`,
        transition:"width .5s",borderRadius:3}}),
      ...[25,50,75].map(t=>h("div",{key:t,style:{position:"absolute",
        left:`${t}%`,top:0,bottom:0,width:1,background:T.bgDeep,opacity:.5}}))
    )
  );
}

/* ── ALTIMÈTRE / RING ── */
function Ring({target,consumed,burned}){
  const net=consumed-burned,rem=target-net;
  const pct=clamp(net/Math.max(target,1),0,1.2);
  const col=pct>1.1?T.red:pct>0.95?T.orange:T.green;
  const R=78,C=2*Math.PI*R,off=C*(1-clamp(pct,0,1));
  return h("div",{style:{position:"relative",width:196,height:196,margin:"0 auto"}},
    h("svg",{width:"196",height:"196",style:{transform:"rotate(-90deg)"}},
      h("circle",{cx:98,cy:98,r:R,fill:"none",stroke:T.surfaceHigh,strokeWidth:13}),
      ...[...Array(24)].map((_,i)=>{
        const a=(i/24)*2*Math.PI,r1=R+8,r2=R+(i%6===0?18:12);
        return h("line",{key:i,x1:98+r1*Math.cos(a),y1:98+r1*Math.sin(a),
          x2:98+r2*Math.cos(a),y2:98+r2*Math.sin(a),stroke:T.faint,
          strokeWidth:i%6===0?2:1});
      }),
      h("circle",{cx:98,cy:98,r:R,fill:"none",stroke:col,strokeWidth:13,
        strokeLinecap:"round",strokeDasharray:C,strokeDashoffset:off,
        style:{transition:"stroke-dashoffset .8s cubic-bezier(.4,0,.2,1),stroke .4s",
          filter:`drop-shadow(0 0 7px ${col}99)`}})
    ),
    h("div",{style:{position:"absolute",inset:0,display:"flex",
      flexDirection:"column",alignItems:"center",justifyContent:"center"}},
      h("div",{style:{fontSize:9,color:T.sub,letterSpacing:".1em",marginBottom:2}},
        rem>=0?"RESTANT":"DÉPASSEMENT"),
      h("div",{style:{fontSize:40,fontWeight:700,color:col,lineHeight:1}},
        Math.abs(round(rem))),
      h("div",{style:{fontSize:10,color:T.faint}},"kcal / ",target)
    )
  );
}

/* ── GRAPHIQUE SVG (pas de dépendance externe) ── */
function LineGraph({data,dataKey,color,refY,height:H=160,width:W=320}){
  const vals=data.map(d=>d[dataKey]).filter(v=>v!=null&&!isNaN(v));
  if(vals.length<2)return h("div",{style:{height:H,display:"flex",alignItems:"center",
    justifyContent:"center",color:T.faint,fontSize:12}},"Pas assez de données");
  const mn=Math.min(...vals,...(refY!=null?[refY]:[]));
  const mx=Math.max(...vals,...(refY!=null?[refY]:[]));
  const pad={l:34,r:10,t:10,b:24};
  const iW=W-pad.l-pad.r,iH=H-pad.t-pad.b,rng=mx-mn||1;
  const xOf=(i,tot)=>pad.l+i/(tot-1)*iW;
  const yOf=v=>pad.t+iH*(1-(v-mn)/rng);
  const pts=data.map((d,i)=>({d,i,v:d[dataKey]})).filter(x=>x.v!=null&&!isNaN(x.v));
  const path=pts.map((x,j)=>(j===0?"M":"L")+`${xOf(x.i,data.length).toFixed(1)},${yOf(x.v).toFixed(1)}`).join(" ");
  const aPath=path+` L${xOf(pts.at(-1).i,data.length).toFixed(1)},${(pad.t+iH).toFixed(1)} L${xOf(pts[0].i,data.length).toFixed(1)},${(pad.t+iH).toFixed(1)} Z`;
  const gid="g"+color.replace(/[^a-z0-9]/gi,"");
  const labelStep=Math.max(1,Math.floor(data.length/5));
  return h("svg",{width:"100%",viewBox:`0 0 ${W} ${H}`,style:{overflow:"visible"}},
    h("defs",null,h("linearGradient",{id:gid,x1:"0",y1:"0",x2:"0",y2:"1"},
      h("stop",{offset:"0%",stopColor:color,stopOpacity:.3}),
      h("stop",{offset:"100%",stopColor:color,stopOpacity:0}))),
    ...[0,.25,.5,.75,1].map((f,i)=>{
      const tv=mn+f*rng;
      return[h("line",{key:"l"+i,x1:pad.l,y1:yOf(tv),x2:pad.l+iW,y2:yOf(tv),
        stroke:T.line,strokeDasharray:"3 3"}),
        h("text",{key:"t"+i,x:pad.l-4,y:yOf(tv)+4,fontSize:9,fill:T.faint,
          textAnchor:"end"},Math.round(tv))];
    }),
    h("path",{d:aPath,fill:`url(#${gid})`,opacity:.6}),
    h("path",{d:path,fill:"none",stroke:color,strokeWidth:2.5,strokeLinejoin:"round"}),
    ...pts.map(x=>h("circle",{key:x.i,cx:xOf(x.i,data.length),cy:yOf(x.v),
      r:3,fill:color,stroke:T.surface,strokeWidth:1.5})),
    refY!=null&&h("line",{x1:pad.l,y1:yOf(refY),x2:pad.l+iW,y2:yOf(refY),
      stroke:T.red,strokeDasharray:"5 3",strokeWidth:1.5}),
    ...data.filter((_,i)=>i===0||i===data.length-1||i%labelStep===0)
      .map((d,i)=>h("text",{key:"xl"+i,x:xOf(data.indexOf(d),data.length),
        y:H-4,fontSize:8.5,fill:T.faint,textAnchor:"middle"},d.label||""))
  );
}

/* ═══════════════════════ ONBOARDING ═══════════════════════ */
function Onboarding({onDone}){
  const[f,setF]=useState({sex:"femme",age:"",height:"",weight:"",
    targetWeight:"",activity:"leger",targetDate:addDays(todayKey(),120)});
  const set=(k,v)=>setF(s=>({...s,[k]:v}));
  const n={age:+f.age,height:+f.height,weight:+f.weight,targetWeight:+f.targetWeight};
  const prev=useMemo(()=>{
    if(!n.weight||!n.height||!n.age||!n.targetWeight||n.targetWeight>=n.weight)return null;
    return buildPlan({...f,...n});
  },[f]);
  return h("div",{style:{maxWidth:520,margin:"0 auto",padding:"20px 14px 100px"}},
    h("div",{style:{textAlign:"center",marginBottom:24}},
      h("div",{style:{fontSize:11,letterSpacing:".2em",color:T.orange,marginBottom:8}},"✈ COACH MINCEUR — INITIALISATION"),
      h("h1",{style:{fontSize:24,color:T.ink,margin:"0 0 6px"}},"CONFIGURATION DU PLAN"),
      h("p",{style:{color:T.sub,fontSize:13,fontFamily:"Inter,sans-serif"}},"Renseignez vos paramètres.")
    ),
    h(Card,{p:20},
      h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}},
        h(Fld,{label:"SEXE"},
          h("div",{style:{display:"flex",gap:8}},
            ["femme","homme"].map(s=>h("button",{key:s,onClick:()=>set("sex",s),style:{
              flex:1,padding:"10px",borderRadius:10,cursor:"pointer",fontWeight:700,fontSize:13,
              border:`1px solid ${f.sex===s?T.orange:T.line}`,
              background:f.sex===s?T.orangeSoft:T.surfaceAlt,
              color:f.sex===s?T.orange:T.sub}},s))
          )
        ),
        h(Fld,{label:"ÂGE"},h("input",{inputMode:"numeric",placeholder:"35",
          style:iSt,value:f.age,onChange:e=>set("age",cn(e.target.value))})),
        h(Fld,{label:"TAILLE (cm)"},h("input",{inputMode:"numeric",placeholder:"165",
          style:iSt,value:f.height,onChange:e=>set("height",cn(e.target.value))})),
        h(Fld,{label:"POIDS ACTUEL (kg)"},h("input",{inputMode:"decimal",placeholder:"70",
          style:iSt,value:f.weight,onChange:e=>set("weight",cn(e.target.value))})),
        h(Fld,{label:"POIDS CIBLE (kg)"},h("input",{inputMode:"decimal",placeholder:"62",
          style:iSt,value:f.targetWeight,onChange:e=>set("targetWeight",cn(e.target.value))})),
        h(Fld,{label:"DATE CIBLE"},h("input",{type:"date",style:iSt,
          value:f.targetDate,min:addDays(todayKey(),7),
          onChange:e=>set("targetDate",e.target.value)})),
        h("div",{style:{gridColumn:"1/-1"}},
          h(Fld,{label:"NIVEAU D'ACTIVITÉ"},
            h("div",{style:{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:7}},
              Object.entries(ACTIVITY).map(([k,v])=>h("button",{key:k,
                onClick:()=>set("activity",k),style:{
                  padding:"9px 4px",borderRadius:9,cursor:"pointer",fontWeight:700,fontSize:11.5,
                  border:`1px solid ${f.activity===k?T.orange:T.line}`,
                  background:f.activity===k?T.orangeSoft:T.surfaceAlt,
                  color:f.activity===k?T.orange:T.sub}},v.label))
            )
          )
        )
      )
    ),
    prev&&h(Card,{style:{marginTop:12,
      background:prev.unrealistic?T.orangeSoft:T.greenSoft,
      border:`1px solid ${prev.unrealistic?T.orange:T.green}`},p:14},
      h("div",{style:{fontWeight:700,fontSize:12,marginBottom:4,
        color:prev.unrealistic?T.orange:T.green}},
        prev.unrealistic?"⚠ PLAN AJUSTÉ":"✅ PLAN OPTIMAL"),
      h("p",{style:{margin:0,fontSize:13,color:T.ink,lineHeight:1.6,fontFamily:"Inter,sans-serif"}},
        h("b",null,prev.dailyTarget," kcal/jour"),", ",
        h("b",null,prev.rate," kg/sem"),". Arrivée estimée ",
        h("b",null,fmtDate(prev.projected)),".")
    ),
    h(Btn,{style:{width:"100%",justifyContent:"center",marginTop:14,padding:"14px",fontSize:15},
      disabled:!n.weight||!n.targetWeight||n.targetWeight>=n.weight,
      onClick:()=>onDone({...f,...n,createdAt:todayKey()})
    },"✈ LANCER MON PROGRAMME"),
    n.targetWeight>=n.weight&&n.weight>0&&h("p",{style:{textAlign:"center",
      color:T.faint,fontSize:11.5,marginTop:8}},"⚠ POIDS CIBLE DOIT ÊTRE < POIDS ACTUEL")
  );
}

/* ═══════════════════════ DASHBOARD ═══════════════════════ */
function Dashboard({profile,plan,logs,setLogs,weights,onWeight}){
  const day=logs[todayKey()]||{};
  const t=dayTotals(day);
  const net=t.cal-t.burned,ratio=net/plan.dailyTarget;
  const[w,setW]=useState("");
  const water=day.water||0;
  const addWater=n=>setLogs(L=>{
    const dk=todayKey(),d=L[dk]||{food:[],sport:[]};
    return{...L,[dk]:{...d,water:Math.max(0,(d.water||0)+n)}};
  });
  const streak=useMemo(()=>{
    let s=0;
    for(let i=0;i<60;i++){
      const k=addDays(todayKey(),-i),d=logs[k];
      if(!d||!d.food?.length){if(i===0)continue;else break;}
      const tt=dayTotals(d);
      if(tt.cal-tt.burned<=plan.dailyTarget*1.02)s++;else break;
    }
    return s;
  },[logs,plan.dailyTarget]);
  const lost=weights.length?profile.weight-Math.min(...weights.map(x=>x.kg)):0;
  const msg=!day.food?.length
    ?{c:T.blue,h:"EN ATTENTE",m:"Ajoutez votre premier repas."}
    :ratio<=.95?{c:T.green,h:"OBJECTIF TENU ✅",m:"Vous êtes dans la trajectoire prévue."}
    :ratio<=1.1?{c:T.orange,h:"LÉGÈREMENT AU-DESSUS ⚠",m:"Restez vigilant au prochain repas."}
    :{c:T.red,h:"BUDGET DÉPASSÉ ⛔",m:"Un dîner léger ou 20 min de marche aideront."};
  return h("div",{style:{display:"grid",gap:12}},
    h(Card,{p:20,glow:msg.c},
      h("div",{style:{display:"flex",justifyContent:"space-between",
        alignItems:"flex-start",marginBottom:8}},
        h(Lbl,{ch:fmtDate(todayKey()).toUpperCase()}),
        streak>0&&h("div",{style:{display:"flex",alignItems:"center",gap:5,
          background:T.orangeSoft,color:T.orange,borderRadius:6,
          padding:"3px 9px",fontSize:11,fontWeight:700,
          border:`1px solid ${T.orange}30`}},"🔥 ",streak," J")
      ),
      h(Ring,{target:plan.dailyTarget,consumed:t.cal,burned:t.burned}),
      h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginTop:14}},
        ...[["CONSOMMÉ",t.cal,"kcal",T.blue],
            ["SPORT",t.burned,"kcal",T.green],
            ["NET",net,"kcal",net<=plan.dailyTarget?T.green:T.red]]
          .map(([l,v,u,c])=>h("div",{key:l,style:{background:T.surfaceAlt,
            borderRadius:10,padding:"10px 12px",border:`1px solid ${T.line}`,textAlign:"center"}},
            h("div",{style:{fontSize:10,color:T.sub,letterSpacing:".06em"}}," "+l),
            h("div",{style:{fontSize:19,fontWeight:700,color:c,lineHeight:1.15}},v,
              h("span",{style:{fontSize:10,color:T.faint,marginLeft:3}},u))
          ))
      )
    ),
    h(Card,{style:{borderLeft:`3px solid ${msg.c}`}},
      h("div",{style:{fontWeight:700,fontSize:13,color:msg.c,marginBottom:4}},msg.h),
      h("p",{style:{margin:0,color:T.sub,fontSize:13,lineHeight:1.5,
        fontFamily:"Inter,sans-serif"}},msg.m)
    ),
    h(Card,null,
      h(Lbl,{ch:"MACRONUTRIMENTS"}),
      h("div",{style:{marginTop:10}},
        h(Tank,{label:"Protéines",val:t.p,max:round(profile.weight*1.6),unit:"g",col:T.green}),
        h(Tank,{label:"Glucides",val:t.c,max:round(plan.dailyTarget*.45/4),unit:"g",col:T.orange}),
        h(Tank,{label:"Lipides",val:t.f,max:round(plan.dailyTarget*.3/9),unit:"g",col:T.purple}),
        h(Tank,{label:"Sucres",val:t.s,max:50,unit:"g",col:T.red})
      )
    ),
    h(Card,null,
      h("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center"}},
        h(Lbl,{ch:"HYDRATATION",col:T.blue}),
        h("span",{style:{fontSize:15,fontWeight:700,color:T.blue}},
          (water*.25).toLocaleString("fr-FR",{maximumFractionDigits:2})," L")
      ),
      h("div",{style:{height:14,background:T.surfaceHigh,borderRadius:3,
        margin:"10px 0",overflow:"hidden",border:`1px solid ${T.line}`,position:"relative"}},
        h("div",{style:{height:"100%",width:`${clamp(water/8*100,0,100)}%`,
          background:`linear-gradient(90deg,${T.blue}88,${T.blue})`,
          borderRadius:3,transition:"width .4s"}}),
        ...[25,50,75].map(t=>h("div",{key:t,style:{position:"absolute",
          left:`${t}%`,top:0,bottom:0,width:1,background:T.bgDeep,opacity:.5}}))
      ),
      h("div",{style:{display:"flex",gap:7}},
        h(Btn,{v:"g",onClick:()=>addWater(-1),disabled:water<=0,
          style:{padding:"9px 13px",borderColor:T.blue,color:T.blue}},"−"),
        h(Btn,{v:"s",onClick:()=>addWater(1),
          style:{flex:1,justifyContent:"center",color:T.blue,borderColor:T.blue}},
          "+ 1 verre (25cl)")
      ),
      h("div",{style:{fontSize:10.5,color:T.faint,marginTop:7}},
        water>=8?"✅ OBJECTIF ATTEINT":`⚠ ENCORE ${8-water} VERRE${8-water>1?"S":""} POUR 2L`)
    ),
    h(Card,null,
      h(Lbl,{ch:"PESÉE DU JOUR"}),
      h("div",{style:{display:"flex",gap:8,marginTop:10}},
        h("input",{inputMode:"decimal",placeholder:"kg",
          style:{...iSt,flex:1},value:w,onChange:e=>setW(cn(e.target.value))}),
        h(Btn,{v:"grn",disabled:!w,onClick:()=>{onWeight(+w);setW("");}},
          "⚖ Enregistrer")
      ),
      weights.length>0&&h("div",{style:{fontSize:11.5,color:T.sub,marginTop:8}},
        "DERNIER : ",h("b",{style:{color:T.orange}},weights.at(-1).kg," kg"),
        lost>0&&h("span",{style:{color:T.green,marginLeft:10}},"▼ ",lost.toFixed(1)," KG"))
    ),
    h(Card,null,
      h(Lbl,{ch:"PARAMÈTRES DU PLAN"}),
      h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:10}},
        ...[["OBJECTIF/J",plan.dailyTarget,"kcal",T.orange],
            ["MAINTENANCE",plan.maintenance,"kcal",T.sub],
            ["DÉFICIT/J",plan.dailyDeficit,"kcal",T.green],
            ["RYTHME",plan.rate,"kg/sem",T.blue]]
          .map(([l,v,u,c])=>h("div",{key:l,style:{background:T.surfaceAlt,
            borderRadius:10,padding:"10px 12px",border:`1px solid ${T.line}`}},
            h("div",{style:{fontSize:10,color:T.sub}}," "+l),
            h("div",{style:{fontSize:18,fontWeight:700,color:c}},v,
              h("span",{style:{fontSize:10,color:T.faint,marginLeft:3}},u))
          ))
      )
    )
  );
}

/* ═══════════════════════ JOURNAL ALIMENTAIRE ═══════════════════════ */
function FoodJournal({logs,setLogs}){
  const dk=todayKey(),day=logs[dk]||{food:[],sport:[]};
  const[busy,setBusy]=useState(false);
  const[detected,setDetected]=useState(null);
  const[err,setErr]=useState("");
  const[man,setMan]=useState(null);
  const[mv,setMv]=useState({kcal:"",prot:"",carb:"",fat:""});
  const fileRef=useRef();
  const addItems=(meal,items)=>setLogs(L=>{
    const d=L[dk]||{food:[],sport:[]};
    return{...L,[dk]:{...d,food:[...(d.food||[]),...items.map(i=>({...i,meal}))]}};
  });
  const rmItem=id=>setLogs(L=>({...L,[dk]:{...day,food:day.food.filter(i=>i.id!==id)}}));
  const gM=()=>{const hh=new Date().getHours();return hh<11?"pdej":hh<15?"dejeuner":hh<21?"diner":"collation";};
  const onPhoto=async e=>{
    const file=e.target.files?.[0];if(!file)return;
    setErr("");setBusy(true);setDetected(null);
    try{
      const b64=await resizeImg(file);
      const items=await aiPhoto(b64);
      if(!items.length)setErr("Aucun aliment détecté. Réessayez.");
      else setDetected({meal:gM(),items});
    }catch(e2){setErr("IA indisponible (hors ligne?) : "+(e2?.message||""));}
    setBusy(false);if(fileRef.current)fileRef.current.value="";
  };
  const t=dayTotals(day);
  const sugg=man&&man.name.trim()&&!man.selected
    ?FOOD_DB.filter(f=>nTxt(f.n).includes(nTxt(man.name))).slice(0,5):[];
  const prevG=man?.selected?(man.mode==="u"?Math.round(+man.grams*(man.selected.u||0)):+man.grams):0;
  const prev=man?.selected?fromDB(man.selected,prevG):null;
  return h("div",{style:{display:"grid",gap:12}},
    h(Card,{p:20,style:{border:`1px solid ${T.orange}40`}},
      h(Lbl,{ch:"ANALYSE IA — SCAN ASSIETTE"}),
      h("p",{style:{margin:"6px 0 12px",fontSize:13,color:T.sub,
        fontFamily:"Inter,sans-serif",lineHeight:1.5}},
        "Photographiez votre assiette pour une analyse automatique.",
        h("br",null),
        h("small",{style:{color:T.faint}},"(Connexion internet requise)")),
      h("input",{ref:fileRef,type:"file",accept:"image/*",capture:"environment",
        onChange:onPhoto,style:{display:"none"}}),
      h(Btn,{disabled:busy,onClick:()=>fileRef.current?.click(),
        style:{width:"100%",justifyContent:"center",padding:"13px"}},
        busy?"⏳ ANALYSE…":"📷 PRENDRE / CHOISIR UNE PHOTO"),
      err&&h("div",{style:{marginTop:8,fontSize:12,color:T.red,
        background:T.redSoft,padding:"7px 10px",borderRadius:8}},err)
    ),
    detected&&h(Card,{p:16,style:{border:`1.5px solid ${T.green}`}},
      h("div",{style:{display:"flex",justifyContent:"space-between",
        alignItems:"center",marginBottom:10}},
        h(Lbl,{ch:"DÉTECTÉS — VÉRIFIEZ",col:T.green}),
        h("button",{onClick:()=>setDetected(null),style:{background:"none",
          border:"none",cursor:"pointer",color:T.faint,fontSize:17}},"✕")
      ),
      h("div",{style:{display:"flex",gap:5,marginBottom:10,flexWrap:"wrap"}},
        MEALS.map(m=>h("button",{key:m.key,onClick:()=>setDetected(d=>({...d,meal:m.key})),
          style:{padding:"4px 8px",borderRadius:6,cursor:"pointer",fontWeight:700,
            fontSize:11.5,border:`1px solid ${detected.meal===m.key?T.orange:T.line}`,
            background:detected.meal===m.key?T.orangeSoft:T.surfaceAlt,
            color:detected.meal===m.key?T.orange:T.sub}},m.emoji," ",m.label))
      ),
      ...detected.items.map((it,i)=>h("div",{key:it.id,style:{display:"flex",
        alignItems:"center",gap:7,padding:"8px 10px",background:T.surfaceAlt,
        borderRadius:9,marginBottom:5,border:`1px solid ${T.line}`}},
        h("input",{value:it.name,onChange:e=>setDetected(d=>{
          const x=[...d.items];x[i]={...x[i],name:e.target.value};return{...d,items:x};
        }),style:{flex:1,border:"none",background:"none",fontWeight:600,
          fontSize:13,color:T.ink,outline:"none"}}),
        h("span",{style:{fontSize:10.5,color:T.faint}},it.grams,"g"),
        h("span",{style:{fontWeight:700,color:T.orange,fontSize:13}},it.calories," kcal")
      )),
      h(Btn,{v:"grn",style:{width:"100%",justifyContent:"center",marginTop:8},
        onClick:()=>{addItems(detected.meal,detected.items);setDetected(null);}},
        "✅ AJOUTER ",detected.items.length," ALIMENT",detected.items.length>1?"S":"")
    ),
    ...MEALS.map(m=>{
      const items=(day.food||[]).filter(i=>i.meal===m.key);
      const mc=items.reduce((a,i)=>a+i.calories,0);
      return h(Card,{key:m.key},
        h("div",{style:{display:"flex",justifyContent:"space-between",
          alignItems:"center",marginBottom:items.length?8:0}},
          h("div",{style:{display:"flex",alignItems:"center",gap:8}},
            h("div",{style:{width:32,height:32,borderRadius:8,background:T.orangeSoft,
              border:`1px solid ${T.orange}30`,display:"flex",alignItems:"center",
              justifyContent:"center",fontSize:17}},m.emoji),
            h("span",{style:{fontWeight:700,color:T.ink,fontSize:14}},m.label)
          ),
          h("div",{style:{display:"flex",alignItems:"center",gap:9}},
            mc>0&&h("span",{style:{fontWeight:700,color:T.orange,fontSize:13}},mc," kcal"),
            h("button",{onClick:()=>{setMan({meal:m.key,name:"",grams:"100",mode:"g",selected:null});setMv({kcal:"",prot:"",carb:"",fat:""});setErr("");},
              style:{background:T.orangeSoft,border:`1px solid ${T.orange}30`,
                borderRadius:8,width:28,height:28,cursor:"pointer",
                display:"flex",alignItems:"center",justifyContent:"center",
                color:T.orange,fontSize:18}},"+")
          )
        ),
        ...items.map(i=>h("div",{key:i.id,style:{display:"flex",alignItems:"center",
          gap:7,padding:"7px 0",borderTop:`1px solid ${T.line}`}},
          h("div",{style:{flex:1}},
            h("div",{style:{fontSize:13.5,color:T.ink,fontWeight:600,
              fontFamily:"Inter,sans-serif"}},i.name),
            h("div",{style:{fontSize:11,color:T.faint}},
              i.unitCount?`${i.unitCount}×`:`${i.grams}g`," · P",i.protein," G",i.carbs," L",i.fat)
          ),
          h("span",{style:{fontWeight:700,color:T.orange,fontSize:13}},i.calories," kcal"),
          h("button",{onClick:()=>rmItem(i.id),style:{background:"none",border:"none",
            cursor:"pointer",color:T.faint,fontSize:15}},"🗑")
        ))
      );
    }),
    h(Card,{style:{background:T.surfaceAlt,border:`1px solid ${T.orange}30`}},
      h("div",{style:{display:"flex",justifyContent:"space-between",alignItems:"center"}},
        h("span",{style:{fontWeight:700,fontSize:13,color:T.sub}},"TOTAL"),
        h("span",{style:{fontWeight:700,fontSize:22,color:T.orange}},t.cal,
          h("span",{style:{fontSize:12,opacity:.7}}," kcal"))
      ),
      h("div",{style:{display:"flex",gap:14,marginTop:5,fontSize:11.5,color:T.faint}},
        "P ",t.p,"g · G ",t.c,"g · L ",t.f,"g")
    ),
    /* MODAL AJOUT MANUEL */
    man&&h("div",{style:{position:"fixed",inset:0,background:"rgba(8,15,28,.8)",
      backdropFilter:"blur(7px)",display:"flex",alignItems:"flex-end",
      justifyContent:"center",zIndex:50},onClick:()=>setMan(null)},
      h("div",{onClick:e=>e.stopPropagation(),style:{background:T.surface,
        borderRadius:"18px 18px 0 0",padding:20,width:"100%",maxWidth:480,
        border:`1px solid ${T.line}`,borderBottom:"none",
        maxHeight:"85vh",overflowY:"auto"}},
        h("div",{style:{width:34,height:4,background:T.line,borderRadius:9,margin:"0 auto 14px"}}),
        h(Lbl,{ch:"AJOUTER — "+(MEALS.find(x=>x.key===man.meal)?.label||"")}),
        h("div",{style:{display:"grid",gap:10,marginTop:12}},
          h(Fld,{label:"ALIMENT"},h("input",{style:iSt,placeholder:"Poulet, riz…",
            value:man.name,onChange:e=>setMan(m=>({...m,name:e.target.value,selected:null}))})),
          sugg.length>0&&h("div",{style:{display:"grid",gap:4}},
            sugg.map(fd=>h("button",{key:fd.n,onClick:()=>setMan(m=>({...m,selected:fd,name:fd.n})),
              style:{textAlign:"left",padding:"8px 10px",borderRadius:8,
                border:`1px solid ${T.line}`,background:T.surfaceAlt,cursor:"pointer",
                display:"flex",justifyContent:"space-between",fontFamily:"Inter,sans-serif"}},
              h("span",{style:{fontSize:13,color:T.ink,fontWeight:600}},fd.n),
              h("span",{style:{fontSize:11,color:T.faint}},fd.k," kcal/100g",fd.u?` · 1×≈${fd.u}g`:"")))
          ),
          h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}},
            h(Fld,{label:"MODE"},
              h("div",{style:{display:"flex",gap:6}},
                [["g","Grammes"],["u","Unités"]].map(([k,lb])=>{
                  const off=k==="u"&&man.selected&&!man.selected.u;
                  return h("button",{key:k,disabled:off,
                    onClick:()=>setMan(m=>({...m,mode:k,
                      grams:k==="u"&&+m.grams>20?"1":k==="g"&&+m.grams<=20?"100":m.grams})),
                    style:{flex:1,padding:"9px 4px",borderRadius:9,
                      cursor:off?"default":"pointer",fontWeight:700,fontSize:12,
                      border:`1px solid ${man.mode===k?T.orange:T.line}`,
                      background:man.mode===k?T.orangeSoft:T.surfaceAlt,
                      color:off?T.faint:man.mode===k?T.orange:T.sub,opacity:off?.4:1}},lb);
                })
              )
            ),
            h(Fld,{label:man.mode==="u"?"PIÈCES":"GRAMMES"},
              h("input",{inputMode:"numeric",style:iSt,value:man.grams,
                onChange:e=>setMan(m=>({...m,grams:cn(e.target.value)}))}))
          ),
          prev
            ?h("div",null,
                h("div",{style:{display:"flex",justifyContent:"space-between",
                  alignItems:"center",background:T.surfaceAlt,borderRadius:10,
                  padding:"11px 13px",border:`1px solid ${T.orange}30`,marginBottom:8}},
                  h("div",null,
                    h("div",{style:{fontWeight:700,color:T.orange,fontSize:13}},prev.name),
                    h("div",{style:{fontSize:11,color:T.sub}},
                      man.mode==="u"?`${man.grams}×≈${prev.grams}g`:`${prev.grams}g`,
                      " · P",prev.protein," G",prev.carbs," L",prev.fat)),
                  h("span",{style:{fontWeight:700,fontSize:20,color:T.orange}},prev.calories," kcal")
                ),
                h(Btn,{onClick:()=>{
                  const q=+man.grams,g=man.mode==="u"?Math.round(q*(man.selected.u||0)):q;
                  const it=fromDB(man.selected,g);if(man.mode==="u")it.unitCount=q;
                  addItems(man.meal,[it]);setMan(null);
                },style:{width:"100%",justifyContent:"center",padding:"12px"}},"✅ AJOUTER")
              )
            :man.name.trim()
              ?h("div",{style:{display:"grid",gap:8,padding:12,background:T.surfaceAlt,
                  borderRadius:12,border:`1px solid ${T.line}`}},
                  h("div",{style:{fontSize:11,color:T.sub}},
                    "VALEURS POUR ",man.grams||0," ",man.mode==="u"?"PIÈCE(S)":"G :"),
                  h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}},
                    h(Fld,{label:"CALORIES"},h("input",{inputMode:"numeric",style:iSt,
                      value:mv.kcal,onChange:e=>setMv(v=>({...v,kcal:cn(e.target.value)}))})),
                    h(Fld,{label:"PROTÉINES (g)"},h("input",{inputMode:"numeric",style:iSt,
                      value:mv.prot,onChange:e=>setMv(v=>({...v,prot:cn(e.target.value)}))})),
                    h(Fld,{label:"GLUCIDES (g)"},h("input",{inputMode:"numeric",style:iSt,
                      value:mv.carb,onChange:e=>setMv(v=>({...v,carb:cn(e.target.value)}))})),
                    h(Fld,{label:"LIPIDES (g)"},h("input",{inputMode:"numeric",style:iSt,
                      value:mv.fat,onChange:e=>setMv(v=>({...v,fat:cn(e.target.value)}))}))
                  ),
                  h(Btn,{disabled:!(+mv.kcal>0),onClick:()=>{
                    const it=normItem({name:man.name.trim(),grams:+man.grams,
                      calories:+mv.kcal,protein:+mv.prot||0,carbs:+mv.carb||0,
                      sugar:0,fat:+mv.fat||0});
                    addItems(man.meal,[it]);setMan(null);
                  },style:{width:"100%",justifyContent:"center",padding:"12px"}},"✅ AJOUTER"),
                  h("button",{onClick:async()=>{
                    if(!man.name.trim())return;setBusy(true);
                    try{const it=await aiLookup(man.name,+man.grams,man.mode);
                      addItems(man.meal,[it]);setMan(null);
                    }catch(e){setErr("IA: "+e.message);}setBusy(false);
                  },disabled:busy,style:{background:"none",border:"none",color:T.orange,
                    fontWeight:700,fontSize:12.5,cursor:"pointer",
                    display:"flex",alignItems:"center",gap:5,justifyContent:"center",padding:4}},
                  busy?"⏳ IA…":"✨ Estimer avec l'IA (si connecté)")
              )
              :null
        ),
        err&&h("div",{style:{marginTop:8,fontSize:12,color:T.red}},err)
      )
    )
  );
}

/* ═══════════════════════ SPORT ═══════════════════════ */
function Sport({profile,logs,setLogs}){
  const dk=todayKey(),day=logs[dk]||{food:[],sport:[]};
  const[s,setS]=useState({activity:"Marche",duration:30,intensity:"Modérée"});
  const kcal=a=>round((MET[a.activity]?.[a.intensity]??4)*profile.weight*(a.duration/60));
  const add=()=>{
    const it={id:Math.random().toString(36).slice(2),...s,calories:kcal(s)};
    setLogs(L=>{const d=L[dk]||{food:[],sport:[]};return{...L,[dk]:{...d,sport:[...(d.sport||[]),it]}};});
  };
  const rm=id=>setLogs(L=>({...L,[dk]:{...day,sport:day.sport.filter(i=>i.id!==id)}}));
  const total=(day.sport||[]).reduce((a,i)=>a+i.calories,0);
  return h("div",{style:{display:"grid",gap:12}},
    h(Card,{p:20},
      h(Lbl,{ch:"ENREGISTRER UNE SÉANCE",col:T.green}),
      h("div",{style:{display:"grid",gap:11,marginTop:12}},
        h(Fld,{label:"ACTIVITÉ"},
          h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:7}},
            Object.keys(MET).map(a=>h("button",{key:a,onClick:()=>setS(x=>({...x,activity:a})),
              style:{padding:"9px 4px",borderRadius:9,cursor:"pointer",fontWeight:700,fontSize:11.5,
                border:`1px solid ${s.activity===a?T.green:T.line}`,
                background:s.activity===a?T.greenSoft:T.surfaceAlt,
                color:s.activity===a?T.green:T.sub}},a))
          )
        ),
        h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}},
          h(Fld,{label:`DURÉE : ${s.duration} MIN`},
            h("input",{type:"range",min:"5",max:"180",step:"5",value:s.duration,
              onChange:e=>setS(x=>({...x,duration:+e.target.value})),
              style:{width:"100%",accentColor:T.green}})
          ),
          h(Fld,{label:"INTENSITÉ"},
            h("select",{style:iSt,value:s.intensity,
              onChange:e=>setS(x=>({...x,intensity:e.target.value}))},
              INTENSITIES.map(k=>h("option",{key:k},k)))
          )
        ),
        h("div",{style:{background:T.greenSoft,borderRadius:10,padding:"11px 13px",
          border:`1px solid ${T.green}30`,display:"flex",justifyContent:"space-between",alignItems:"center"}},
          h("span",{style:{fontSize:12,color:T.sub}},"DÉPENSE ESTIMÉE"),
          h("span",{style:{fontWeight:700,fontSize:20,color:T.green}},"~ ",kcal(s)," kcal")
        ),
        h(Btn,{v:"grn",onClick:add,style:{justifyContent:"center",padding:"13px"}},"➕ ENREGISTRER")
      )
    ),
    (day.sport||[]).length>0&&h(Card,null,
      h("div",{style:{display:"flex",justifyContent:"space-between",
        alignItems:"center",marginBottom:8}},
        h(Lbl,{ch:"SÉANCES DU JOUR",col:T.green}),
        h("span",{style:{fontWeight:700,color:T.green,fontSize:16}},total," kcal")
      ),
      ...(day.sport||[]).map(i=>h("div",{key:i.id,style:{display:"flex",alignItems:"center",
        gap:8,padding:"9px 0",borderTop:`1px solid ${T.line}`}},
        h("div",{style:{width:32,height:32,borderRadius:8,background:T.greenSoft,
          display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}},"🏃"),
        h("div",{style:{flex:1}},
          h("div",{style:{fontSize:13.5,fontWeight:600,color:T.ink}},i.activity),
          h("div",{style:{fontSize:11,color:T.faint}},i.duration," MIN · ",i.intensity)
        ),
        h("span",{style:{fontWeight:700,color:T.green,fontSize:13}},i.calories," kcal"),
        h("button",{onClick:()=>rm(i.id),style:{background:"none",border:"none",
          cursor:"pointer",color:T.faint,fontSize:15}},"🗑")
      ))
    )
  );
}

/* ═══════════════════════ PROJECTION ═══════════════════════ */
function Projection({profile,plan,weights}){
  const data=useMemo(()=>{
    const out=[],start=weights[0]?.kg??profile.weight;
    const weeks=Math.ceil(plan.kgToLose/Math.max(plan.rate,.05));
    for(let w=0;w<=weeks;w++){
      const k=addDays(weights[0]?.date||todayKey(),w*7);
      out.push({week:w,label:"S"+w,prevu:Math.round((start-plan.rate*w)*10)/10});
    }
    weights.forEach(wt=>{
      const wk=Math.round(dBetween(weights[0].date,wt.date)/7);
      if(out[wk])out[wk].reel=wt.kg;
    });
    return out;
  },[weights,plan]);
  const lost=weights.length?profile.weight-Math.min(...weights.map(x=>x.kg)):0;
  const pct=plan.kgToLose>0?clamp(lost/plan.kgToLose*100,0,100):0;
  return h("div",{style:{display:"grid",gap:12}},
    h(Card,{p:20},
      h(Lbl,{ch:"INDICATEUR GPS"}),
      h("div",{style:{marginTop:12}},
        h("div",{style:{display:"flex",justifyContent:"space-between",
          fontSize:11,color:T.sub,marginBottom:8}},
          h("span",null,"DÉPART ",profile.weight," KG"),
          h("span",{style:{color:T.orange}},"CIBLE ",profile.targetWeight," KG")
        ),
        h("div",{style:{position:"relative",height:22,background:T.surfaceHigh,
          borderRadius:4,border:`1px solid ${T.line}`}},
          h("div",{style:{position:"absolute",left:0,top:0,bottom:0,width:`${pct}%`,
            background:`linear-gradient(90deg,${T.orange}88,${T.orange})`,
            borderRadius:4,transition:"width .6s"}}),
          ...[25,50,75].map(t=>h("div",{key:t,style:{position:"absolute",
            left:`${t}%`,top:0,bottom:0,width:1,background:T.bgDeep,opacity:.5}})),
          h("div",{style:{position:"absolute",top:-9,left:`calc(${pct}% - 14px)`,
            width:28,height:28,borderRadius:"50%",background:T.orange,
            display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,
            boxShadow:`0 0 14px ${T.orange}99`,border:`2px solid ${T.orangeDeep}`}},"✈")
        ),
        h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginTop:12}},
          ...[["ACTUEL",weights.at(-1)?.kg??profile.weight,"kg",T.ink],
              ["PERDU",Math.round(lost*10)/10,"kg",T.green],
              ["PROGRESSION",Math.round(pct),"%",T.orange]]
            .map(([l,v,u,c])=>h("div",{key:l,style:{background:T.surfaceAlt,
              borderRadius:10,padding:"10px 12px",border:`1px solid ${T.line}`,textAlign:"center"}},
              h("div",{style:{fontSize:10,color:T.sub}}," "+l),
              h("div",{style:{fontSize:18,fontWeight:700,color:c}},v,
                h("span",{style:{fontSize:10,color:T.faint,marginLeft:2}},u))
            ))
        )
      )
    ),
    h(Card,{p:18},
      h(Lbl,{ch:"TRAJECTOIRE POIDS"}),
      h("div",{style:{fontWeight:700,fontSize:12,color:T.sub,margin:"6px 0 12px"}},
        "ARRIVÉE ESTIMÉE : ",h("span",{style:{color:T.ink}},fmtDate(plan.projected).toUpperCase())),
      h("div",{style:{overflowX:"auto"}},
        h(LineGraph,{data,dataKey:"prevu",color:T.orange,refY:profile.targetWeight,height:160,width:320})),
      weights.length>1&&h("div",{style:{marginTop:10}},
        h("div",{style:{fontSize:11,color:T.green,marginBottom:4,fontWeight:700}},"● POIDS RÉEL"),
        h("div",{style:{overflowX:"auto"}},
          h(LineGraph,{data:data.filter(d=>d.reel!=null),dataKey:"reel",
            color:T.green,refY:profile.targetWeight,height:120,width:320}))
      )
    ),
    h(Card,null,
      h(Lbl,{ch:"MÉTABOLISME"}),
      h("div",{style:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginTop:10}},
        ...[["BMR",plan.bmr,"kcal",T.sub],["TDEE",plan.tdee,"kcal",T.blue],
            ["OBJECTIF/J",plan.dailyTarget,"kcal",T.orange],["RYTHME",plan.rate,"kg/sem",T.green]]
          .map(([l,v,u,c])=>h("div",{key:l,style:{background:T.surfaceAlt,
            borderRadius:10,padding:"10px 12px",border:`1px solid ${T.line}`}},
            h("div",{style:{fontSize:10,color:T.sub}}," "+l),
            h("div",{style:{fontSize:18,fontWeight:700,color:c}},v,
              h("span",{style:{fontSize:10,color:T.faint,marginLeft:3}},u))
          ))
      )
    )
  );
}

/* ═══════════════════════ HISTORIQUE ═══════════════════════ */
function History({profile,plan,logs,weights}){
  const days=Object.keys(logs).sort().reverse();
  const wData=weights.map(w=>({label:fmtDate(w.date),kg:w.kg}));
  return h("div",{style:{display:"grid",gap:12}},
    weights.length>1&&h(Card,{p:18},
      h(Lbl,{ch:"ÉVOLUTION DU POIDS"}),
      h("div",{style:{marginTop:12,overflowX:"auto"}},
        h(LineGraph,{data:wData,dataKey:"kg",color:T.orange,
          refY:profile.targetWeight,height:170,width:320}))
    ),
    h(Card,null,
      h(Lbl,{ch:"JOURNAL COMPLET"}),
      h("div",{style:{marginTop:10}},
        days.length===0&&h("div",{style:{color:T.faint,fontSize:12,
          textAlign:"center",padding:20,letterSpacing:".06em"}},"AUCUNE DONNÉE"),
        ...days.map(k=>{
          const t=dayTotals(logs[k]),net=t.cal-t.burned,ok=net<=plan.dailyTarget*1.02;
          return h("div",{key:k,style:{display:"flex",alignItems:"center",gap:9,
            padding:"10px 0",borderTop:`1px solid ${T.line}`}},
            h("div",{style:{width:8,height:8,borderRadius:"50%",
              background:ok?T.green:T.red,flexShrink:0,
              boxShadow:`0 0 5px ${ok?T.green:T.red}`}}),
            h("div",{style:{flex:1}},
              h("div",{style:{fontSize:13,fontWeight:700,color:T.ink}},fmtDate(k).toUpperCase()),
              h("div",{style:{fontSize:11,color:T.faint}},
                t.cal," KCAL · -",t.burned," SPORT · NET ",net)
            ),
            h("span",{style:{fontSize:12,fontWeight:700,color:ok?T.green:T.red}},
              ok?"✅ OK":"⛔ KO")
          );
        })
      )
    )
  );
}

/* ═══════════════════════ APP ═══════════════════════ */
const NAV=[
  {k:"dash",l:"TABLEAU",e:"🎯"},
  {k:"food",l:"REPAS",e:"🍽"},
  {k:"sport",l:"SPORT",e:"💪"},
  {k:"proj",l:"PLAN",e:"📊"},
  {k:"hist",l:"LOG",e:"📋"}
];

function App(){
  const[loaded,setLoaded]=useState(false);
  const[profile,setProfile]=useState(null);
  const[logs,setLogs]=useState({});
  const[weights,setWeights]=useState([]);
  const[view,setView]=useState("dash");

  useEffect(()=>{
    setProfile(lsGet(SK.profile,null));
    setLogs(lsGet(SK.logs,{}));
    setWeights(lsGet(SK.weights,[]));
    setLoaded(true);
  },[]);
  useEffect(()=>{if(loaded&&profile)lsSet(SK.profile,profile);},[profile,loaded]);
  useEffect(()=>{if(loaded)lsSet(SK.logs,logs);},[logs,loaded]);
  useEffect(()=>{if(loaded)lsSet(SK.weights,weights);},[weights,loaded]);

  const plan=useMemo(()=>profile?buildPlan(profile):null,[profile]);
  const addWeight=kg=>setWeights(W=>{
    const f=W.filter(x=>x.date!==todayKey());
    return[...f,{date:todayKey(),kg}].sort((a,b)=>a.date.localeCompare(b.date));
  });
  const day=logs[todayKey()]||{};
  const t=dayTotals(day);
  const net=t.cal-t.burned;
  const ok=!day.food?.length||net<=plan?.dailyTarget*1.02;

  if(!loaded)return h("div",{style:{minHeight:"100vh",background:T.bg,
    display:"flex",alignItems:"center",justifyContent:"center",
    color:T.orange,fontSize:14,letterSpacing:".15em"}},"✈ CHARGEMENT…");

  if(!profile)return h("div",{style:{minHeight:"100vh",background:T.bg}},
    h(Onboarding,{onDone:setProfile}));

  return h("div",{style:{minHeight:"100vh",background:T.bg,color:T.ink}},
    /* HEADER */
    h("header",{style:{background:T.bgDeep,borderBottom:`2px solid ${T.line}`,
      padding:"9px 14px 8px",display:"flex",alignItems:"center",
      justifyContent:"space-between",position:"sticky",top:0,zIndex:30}},
      h("div",{style:{fontWeight:700,color:T.orange,fontSize:14,letterSpacing:".1em"}},
        "✈ COACH MINCEUR"),
      h("div",{style:{display:"flex",alignItems:"center",gap:8}},
        h("div",{style:{display:"inline-flex",alignItems:"center",gap:5,
          padding:"4px 10px",borderRadius:7,
          background:ok?T.greenSoft:T.redSoft,
          border:`1px solid ${ok?T.green:T.red}`,
          fontWeight:700,fontSize:11,color:ok?T.green:T.red}},
          h("span",{style:{width:7,height:7,borderRadius:"50%",
            background:ok?T.green:T.red,
            boxShadow:`0 0 6px ${ok?T.green:T.red}`}}),
          t.cal," KCAL"),
        h("button",{onClick:()=>{if(confirm("Effacer le profil et recommencer ?"))setProfile(null);},
          style:{background:"none",border:`1px solid ${T.line}`,borderRadius:7,
            padding:"4px 8px",cursor:"pointer",color:T.faint,fontSize:10.5}},"RESET")
      )
    ),
    /* CONTENU */
    h("main",{style:{padding:"14px 14px 88px",maxWidth:580,margin:"0 auto"}},
      view==="dash"&&h(Dashboard,{profile,plan,logs,setLogs,weights,onWeight:addWeight}),
      view==="food"&&h(FoodJournal,{logs,setLogs}),
      view==="sport"&&h(Sport,{profile,logs,setLogs}),
      view==="proj"&&h(Projection,{profile,plan,
        weights:weights.length?weights:[{date:todayKey(),kg:profile.weight}]}),
      view==="hist"&&h(History,{profile,plan,logs,weights})
    ),
    /* NAV BAS */
    h("nav",{style:{position:"fixed",bottom:0,left:0,right:0,
      background:T.bgDeep,borderTop:`2px solid ${T.line}`,
      display:"flex",zIndex:40,
      paddingBottom:"env(safe-area-inset-bottom,0px)"}},
      NAV.map(n=>h("button",{key:n.k,onClick:()=>setView(n.k),style:{
        flex:1,background:"none",border:"none",cursor:"pointer",
        padding:"9px 4px 11px",display:"flex",flexDirection:"column",
        alignItems:"center",gap:3,
        borderTop:`2px solid ${view===n.k?T.orange:"transparent"}`,marginTop:-2}},
        h("span",{style:{fontSize:17}},n.e),
        h("span",{style:{fontSize:9,fontWeight:700,letterSpacing:".08em",
          color:view===n.k?T.orange:T.faint}},n.l)
      ))
    )
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(h(App,null));
