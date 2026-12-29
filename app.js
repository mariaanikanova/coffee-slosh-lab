"use strict";
const $=id=>document.getElementById(id);
const DATA={
 big:{label:"Большой",H:10.37,d0:5.8,d1:8.15,cap:406,gap:.87,depth:[1.75,3.26,4.59,5.80,6.95],b0:[1,.5,.4,.5,.4],b1:[3.2,2.9,1.7,1.3,1.5],f0m:[null,null,null,null,null],f1m:[2.5,3.7,3.7,3.6,3.1],flag0:[true,true,true,true,true],flag1:[true,true,false,true,false]},
 small:{label:"Маленький",H:8.22,d0:5.42,d1:7.39,cap:268,gap:.42,depth:[1.95,3.60,5.17,6.42,7.86],b0:[.9,.6,.6,.7,.9],b1:[2,1.8,2,.9,1],f0m:[3.50,3.65,3.60,null,null],f1m:[5.9,4,3.9,3.9,3.9],flag0:[false,false,false,true,true],flag1:[true,true,false,true,true]}
};
// Измеренные потери, мл, при 250 мл и 10 шагах. Каждая строка — три повтора.
const WALK=[
 {cup:"big",baffle:false,pace:"normal",values:[0,0,0]},
 {cup:"big",baffle:false,pace:"fast",values:[2,9,1]},
 {cup:"big",baffle:true,pace:"normal",values:[0,0,0]},
 {cup:"big",baffle:true,pace:"fast",values:[1,0,0]},
 {cup:"small",baffle:false,pace:"normal",values:[9,11,2]},
 {cup:"small",baffle:false,pace:"fast",values:[24,7,14]},
 {cup:"small",baffle:true,pace:"normal",values:[2,0,2]},
 {cup:"small",baffle:true,pace:"fast",values:[3,1,6]}
].map(row=>{
 const n=row.values.length,mean=row.values.reduce((a,b)=>a+b,0)/n;
 const sd=Math.sqrt(row.values.reduce((a,v)=>a+(v-mean)**2,0)/(n-1));
 return {...row,mean,sd,sem:sd/Math.sqrt(n)};
});
const getWalk=(cup,baffle,pace)=>WALK.find(row=>row.cup===cup&&row.baffle===baffle&&row.pace===pace);
const paceName=p=>p==="normal"?"Обычный":"Быстрый";
const V=[50,100,150,200,250],G=9.81,TAU=2*Math.PI;
const color={teal:"#205b8c",gold:"#ad4b35",grid:"#e3e9ee",ink:"#26343f",muted:"#52636e",red:"#786b65",light:"#eef3fa"};
const state={cup:"big",volume:150,baffle:false,pace:"normal",step:20/12.62,harm:1,acc:1,playing:!matchMedia("(prefers-reduced-motion: reduce)").matches,graphCup:"big"};
let model,phase=0,prevTime=0,animId=0;
function fmt(v,d=2){return Number(v).toLocaleString("ru-RU",{minimumFractionDigits:d,maximumFractionDigits:d})}
const getR=(c,h)=>(c.d0+(c.d1-c.d0)*h/c.H)/2;
function theory(c,h){const R=getR(c,h)/100,k=1.84118/R;return Math.sqrt(G*k*Math.tanh(k*h/100))/TAU;}
function calc(c,i,baffle){
 const h=c.depth[i],R=getR(c,h),beta=(baffle?c.b1:c.b0)[i],f=baffle?c.f1m[i]:theory(c,h);
 const w0=baffle?Math.sqrt((TAU*f)**2+beta**2):TAU*f;
 return {R,h,H:c.H,gap:c.gap,beta,w0,fd:Math.sqrt(Math.max(w0*w0-beta*beta,0))/TAU,fn:w0/TAU,free:c.H-h,baffle};
}
function displayFD(c,i){return c.f0m[i] ?? calc(c,i,false).fd;}
function amplitude(m,f,acc){const w=TAU*f;return ((m.R*acc/G)*m.w0*m.w0)/Math.hypot(m.w0*m.w0-w*w,2*m.beta*w)}
function recalc(){
 const c=DATA[state.cup],i=V.indexOf(state.volume),m0=calc(c,i,false),m1=calc(c,i,true),selected=state.baffle?m1:m0,f=state.step*state.harm;
 model={c,i,m0,m1,m:selected,f,A:amplitude(selected,f,state.acc)};
 return model;
}
function updateButtons(id,prop,val){$(id).querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset[prop]===String(val))))}
function update(){
 recalc();
 const {m,c,i,f,A}=model;
 updateButtons("cupSelect","cup",state.cup);updateButtons("pace","pace",state.pace);updateButtons("harmonic","harm",state.harm);updateButtons("graphCup","cup",state.graphCup);
 $("volume").value=state.volume;$("volOut").textContent=state.volume+" мл";
 $("stepFreq").value=state.step.toFixed(2);$("paceOut").textContent=fmt(state.step)+" Гц";
 $("accel").value=state.acc;$("accOut").textContent=fmt(state.acc)+" м/с²";
 $("baffle").setAttribute("aria-checked",String(state.baffle));$("baffleText").textContent=state.baffle?"Продольная перегородка":"Без перегородки";
 $("gapHint").textContent=state.baffle?"Зазор снизу: "+fmt(c.gap*10,1)+" мм · поперечный удар":"Эксперимент без перегородки";
 $("natural").innerHTML=fmt(m.fn)+" <small>Гц</small>";
 $("naturalNote").textContent=state.baffle?"Из оценки частоты ν_d и β":"Цилиндрическое приближение";
 // Display a readable subscript without special font support.
 if(state.baffle)$("naturalNote").innerHTML="Из оценки частоты ν<sub>d</sub> и β";
 $("damping").innerHTML=fmt(m.beta,1)+" <small>с⁻¹</small>";
 $("forcing").innerHTML=fmt(f)+" <small>Гц</small>";
 $("forcingNote").textContent=state.harm===1?"Основная гармоника":"Вторая гармоника";
 $("depth").textContent=fmt(m.h)+" см";$("freeboard").textContent=fmt(m.free)+" см";$("amplitude").textContent=fmt(A)+" см";$("resLabel").textContent= "ν = "+fmt(f)+" Гц";
 const risk=A>=m.free?"danger":A>=.8*m.free?"warn":"safe";
 $("risk").className="risk "+risk;
 $("riskTitle").textContent=risk==="danger"?"Возможен перелив":risk==="warn"?"Малый запас до края":"Уровень ниже края";
 $("riskText").textContent=risk==="danger"?"Расчётное A превышает запас на "+fmt(A-m.free)+" см. Линейная модель после перелива неприменима.":"Расчётный запас при максимальном подъёме: "+fmt(m.free-A)+" см.";
 const A0=amplitude(model.m0,f,state.acc),A1=amplitude(model.m1,f,state.acc);
 $("ratioLabel").textContent=A0>1e-8?"A с перегородкой / A без: "+fmt(A1/A0,2):"Воздействие отсутствует";
 $("play").setAttribute("aria-pressed",String(state.playing));$("play").setAttribute("aria-label",state.playing?"Остановить анимацию":"Запустить анимацию");
 $("play").innerHTML=state.playing?"Ⅱ <span>Пауза</span>":"▶ <span>Пуск</span>";
 updateObserved();updateWorkedExample();drawRes();drawTime();drawExperiment();drawCup(phase);
}
function connectGroup(id,prop,fn){$(id).addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;fn(b.dataset[prop]);update();});}
connectGroup("cupSelect","cup",v=>{state.cup=v;state.graphCup=v});connectGroup("graphCup","cup",v=>state.graphCup=v);
connectGroup("pace","pace",v=>{state.pace=v;if(v==="normal")state.step=20/12.62;if(v==="fast")state.step=20/9.55;});
connectGroup("harmonic","harm",v=>{state.harm=+v});
$("baffle").addEventListener("click",()=>{state.baffle=!state.baffle;update()});
$("volume").addEventListener("input",e=>{state.volume=+e.target.value;update()});$("stepFreq").addEventListener("input",e=>{state.step=+e.target.value;state.pace="manual";update()});$("accel").addEventListener("input",e=>{state.acc=+e.target.value;update()});
$("reset").addEventListener("click",()=>{Object.assign(state,{cup:"big",volume:150,baffle:false,pace:"normal",step:20/12.62,harm:1,acc:1,graphCup:"big"});phase=0;update()});
$("play").addEventListener("click",()=>{state.playing=!state.playing;prevTime=0;update();if(state.playing&&!animId)animId=requestAnimationFrame(animate)});
function canvas(id){
 const el=$(id),r=el.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height),dpr=Math.min(devicePixelRatio||1,2);
 const W=Math.round(w*dpr),H=Math.round(h*dpr);if(el.width!==W||el.height!==H){el.width=W;el.height=H}
 const ctx=el.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.font="12px system-ui, sans-serif";ctx.lineJoin="round";ctx.lineCap="round";return {ctx,w,h};
}
function chart(id,{xmin,xmax,ymin,ymax,xticks,yticks,xlabel,ylabel,yformat,xformat}){
 const {ctx,w,h}=canvas(id),L=w<330?40:48,R=14,T=12,B=35,pw=Math.max(1,w-L-R),ph=Math.max(1,h-T-B),X=x=>L+(x-xmin)/(xmax-xmin)*pw,Y=y=>T+(ymax-y)/(ymax-ymin)*ph;
 ctx.lineWidth=1;ctx.font="11px system-ui,sans-serif";ctx.textBaseline="middle";
 for(const y of yticks){let yy=Y(y);ctx.strokeStyle=color.grid;ctx.beginPath();ctx.moveTo(L,yy);ctx.lineTo(w-R,yy);ctx.stroke();ctx.fillStyle=color.muted;ctx.textAlign="right";ctx.fillText(yformat?yformat(y):fmt(y,Math.abs(y)<1&&y!==0?1:0),L-6,yy);}
 for(const x of xticks){let xx=X(x);ctx.strokeStyle=color.grid;ctx.beginPath();ctx.moveTo(xx,T);ctx.lineTo(xx,h-B);ctx.stroke();ctx.fillStyle=color.muted;ctx.textAlign="center";ctx.fillText(xformat?xformat(x):fmt(x,0),xx,h-B+13);}
 ctx.strokeStyle="#777777";ctx.beginPath();ctx.moveTo(L,T);ctx.lineTo(L,h-B);ctx.lineTo(w-R,h-B);ctx.stroke();
 ctx.fillStyle=color.muted;ctx.textAlign="center";ctx.fillText(xlabel||"",L+pw/2,h-5);
 return {ctx,w,h,L,R,T,B,pw,ph,X,Y,clip(){ctx.save();ctx.beginPath();ctx.rect(L,T,pw,ph);ctx.clip()},unclip(){ctx.restore()}};
}
function line(g,points,stroke,width=2,dash=[]){let {ctx,X,Y}=g;ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();let started=false;for(const p of points){if(!p||!Number.isFinite(p[1])){started=false;continue}if(!started){ctx.moveTo(X(p[0]),Y(p[1]));started=true}else ctx.lineTo(X(p[0]),Y(p[1]));}ctx.stroke();ctx.setLineDash([])}
function dots(g,points,stroke,r=3.5,fill=stroke){const {ctx,X,Y}=g;for(const p of points){if(!p||!Number.isFinite(p[1]))continue;ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(X(p[0]),Y(p[1]),r,0,TAU);ctx.fill();ctx.stroke()}}
function samples(a,b,n,fn){return Array.from({length:n+1},(_,i)=>{let x=a+(b-a)*i/n;return [x,fn(x)]})}
function niceUpper(x){if(x<=.25)return .25;let raw=x/4,mag=10**Math.floor(Math.log10(raw)),s=raw/mag;let step=(s<=1?1:s<=2?2:s<=2.5?2.5:s<=5?5:10)*mag;return step*4;}
function ticks(max,n=4){return Array.from({length:n+1},(_,i)=>max*i/n)}
function drawRes(){
 const {m0,m1,m,f,A}=model,xmax=Math.max(8,Math.ceil(f)),p0=samples(0,xmax,360,x=>amplitude(m0,x,state.acc)),p1=samples(0,xmax,360,x=>amplitude(m1,x,state.acc));
 const peak=Math.max(...p0.map(p=>p[1]),...p1.map(p=>p[1]),m.free*1.1,.5),ymax=niceUpper(peak*1.04);
 const g=chart("resCanvas",{xmin:0,xmax,ymin:0,ymax,xticks:[0,2,4,6,8].filter(x=>x<=xmax),yticks:ticks(ymax),xlabel:"Частота воздействия, Гц",yformat:v=>fmt(v,vmaxDigits(ymax))});
 const {ctx,X,Y,L,R,w,T,h,B}=g;
 g.clip();
 ctx.fillStyle="#f1eeee66";ctx.fillRect(L,T,g.pw,Math.max(0,Y(m.free)-T));
 line(g,[[0,m.free],[xmax,m.free]],color.red,1.5,[5,4]);
 line(g,p0,color.teal,state.baffle?1.8:2.6);line(g,p1,color.gold,state.baffle?2.6:1.8);
 line(g,[[f,0],[f,ymax]],"#6c8176",1.3,[4,4]);
 dots(g,[[f,amplitude(m0,f,state.acc)]],color.teal,4,"#fff");dots(g,[[f,amplitude(m1,f,state.acc)]],color.gold,4,"#fff");
 g.unclip();
}
function vmaxDigits(ymax){return ymax<2?2:ymax<10?1:0}
function drawTime(){
 const {m0,m1}=model,g=chart("timeCanvas",{xmin:0,xmax:4,ymin:-1.1,ymax:1.1,xticks:[0,1,2,3,4],yticks:[-1,-.5,0,.5,1],xlabel:"Время, с",yformat:v=>fmt(v,Math.abs(v)===.5?1:0)});
 g.clip();
 [m0,m1].forEach((m,i)=>{const s=i?color.gold:color.teal;line(g,samples(0,4,600,t=>Math.exp(-m.beta*t)*Math.cos(TAU*m.fd*t)),s,2);line(g,samples(0,4,100,t=>Math.exp(-m.beta*t)),s,1,[3,4]);line(g,samples(0,4,100,t=>-Math.exp(-m.beta*t)),s,1,[3,4])});
 g.unclip();
}
function drawCup(theta){
 if(!model)return;const {ctx,w,h}=canvas("cupCanvas"),{c,m,A}=model;
 const top=25,base=h-25,sc=Math.min((base-top)/c.H,(w-54)/c.d1),H=c.H*sc,yb=(h+H)/2-2,yt=yb-H,cx=w/2-7,r0=c.d0*sc/2,r1=c.d1*sc/2,eq=yb-m.h*sc,dy=A*sc*Math.cos(theta),r=m.R*sc;
 const left=cx-r1,right=cx+r1,li=4;
 ctx.strokeStyle="#e5e5e5";ctx.lineWidth=1;for(let i=1;i<=5;i++){let y=yt+H*i/6;ctx.beginPath();ctx.moveTo(Math.max(8,left-15),y);ctx.lineTo(Math.min(w-8,right+15),y);ctx.stroke()}
 function cupPath(){ctx.beginPath();ctx.moveTo(left,yt);ctx.lineTo(cx-r0,yb);ctx.lineTo(cx+r0,yb);ctx.lineTo(right,yt);ctx.closePath()}
 ctx.save();cupPath();ctx.clip();ctx.fillStyle="#ffffff";ctx.fillRect(left,yt,2*r1,H);
 const gradient=ctx.createLinearGradient(0,eq,0,yb);gradient.addColorStop(0,"#b4d4f0");gradient.addColorStop(1,"#81abd5");
 const slope=r>0?dy/r:0;
 const surface=x=>eq+slope*(x-cx);
 ctx.beginPath();ctx.moveTo(left-5,surface(left-5));ctx.lineTo(right+5,surface(right+5));ctx.lineTo(right+5,yb+4);ctx.lineTo(left-5,yb+4);ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
 ctx.beginPath();ctx.moveTo(left-5,surface(left-5));ctx.lineTo(right+5,surface(right+5));ctx.strokeStyle="#265f9a";ctx.lineWidth=2;ctx.stroke();
 ctx.setLineDash([5,4]);ctx.strokeStyle="#777777";ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(left,eq);ctx.lineTo(right,eq);ctx.stroke();ctx.setLineDash([]);
 ctx.restore();
 ctx.strokeStyle="#444444";ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(left,yt);ctx.lineTo(cx-r0,yb);ctx.lineTo(cx+r0,yb);ctx.lineTo(right,yt);ctx.stroke();ctx.fillStyle="#eaeaea";ctx.fillRect(left-3,yt-2,2*r1+6,3);
 ctx.strokeStyle="#555555";ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(left-5,yt);ctx.lineTo(right+5,yt);ctx.stroke();
 if(m.baffle){ctx.strokeStyle="#eeeeee";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(cx,yt-8);ctx.lineTo(cx,yb-m.gap*sc);ctx.stroke();ctx.strokeStyle="#555555";ctx.lineWidth=1;ctx.stroke();ctx.strokeStyle="#555555";ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(cx,yb-m.gap*sc+4);ctx.lineTo(cx,yb-1);ctx.stroke();ctx.setLineDash([])}
 // Mark the stationary surface and headroom outside the cup.
 let bx=Math.min(w-12,right+12);ctx.strokeStyle="#777777";ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(bx,yt);ctx.lineTo(bx,eq);ctx.moveTo(bx-4,yt);ctx.lineTo(bx+4,yt);ctx.moveTo(bx-4,eq);ctx.lineTo(bx+4,eq);ctx.stroke();
 ctx.fillStyle=color.muted;ctx.font="11px system-ui,sans-serif";ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillText("край",Math.max(3,left),yt-10);
 ctx.fillText("уровень покоя",Math.max(4,cx-r0),Math.max(yt+12,Math.min(yb-14,eq+11)));
 ctx.textAlign="center";ctx.fillStyle="#555555";ctx.font="11px system-ui,sans-serif";ctx.fillText("Схема · амплитуда в масштабе",w/2,h-7);
 if(A>=m.free&&Math.abs(dy)>m.free*sc){const sign=dy>0?-1:1,edge=cx+sign*r1;ctx.fillStyle="#1f5a9e";for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(edge+sign*(4+j*5),yt+6+j*8,2.1,3.5,.4,0,TAU);ctx.fill()}}
}
function animate(ts){animId=0;if(!state.playing)return;if(prevTime)phase=(phase+Math.min((ts-prevTime)/1000,.07)*TAU*model.f)%TAU;prevTime=ts;drawCup(phase);animId=requestAnimationFrame(animate)}
function drawExperiment(){
 const c=DATA[state.graphCup],g=chart("betaCanvas",{xmin:40,xmax:260,ymin:0,ymax:4,xticks:V,yticks:[0,1,2,3,4],xlabel:"Объём, мл"});
 g.clip();[c.b0,c.b1].forEach((aa,i)=>{const s=i?color.gold:color.teal,p=V.map((v,j)=>[v,aa[j]]);line(g,p,s,2);dots(g,p,s,4)});g.unclip();
 $("betaSummary").textContent="Для "+(state.graphCup==="big"?"большого":"маленького")+" стакана · β, с⁻¹.";
 const fchart=chart("freqCanvas",{xmin:40,xmax:260,ymin:2,ymax:6.5,xticks:V,yticks:[2,3,4,5,6],xlabel:"Объём, мл"});
 const p0=V.map((v,i)=>[v,displayFD(c,i)]),p1=V.map((v,i)=>[v,c.f1m[i]]);
 fchart.clip();line(fchart,p0,color.teal,2);dots(fchart,p0,color.teal,3.8);line(fchart,p1,color.gold,2);dots(fchart,p1,color.gold,3.8);fchart.unclip();
}
function table(){
 let html="";for(const c of Object.values(DATA))V.forEach((v,i)=>{
  const calculated=c.f0m[i]===null,source=calculated?'<small class="data-source">расч.</small>':'';
  html+="<tr><td>"+c.label+"</td><td>"+v+"</td><td>"+fmt(c.depth[i])+"</td><td>"+fmt(c.H-c.depth[i])+"</td><td>"+fmt(theory(c,c.depth[i]))+"</td><td>"+fmt(displayFD(c,i),2)+source+"</td><td>"+fmt(c.b0[i],1)+"</td><td>"+fmt(c.f1m[i],1)+"</td><td>"+fmt(c.b1[i],1)+"</td></tr>";
 });
 $("dataTable").querySelector("tbody").innerHTML=html;
}
$("csv").addEventListener("click",()=>{
 const lines=[["Стакан","Объём мл","Глубина см","Запас до края см","ν₀ теория Гц","νd без перегородки Гц","Источник νd без","β без перегородки с⁻¹","νd с перегородкой Гц","β с перегородкой с⁻¹","Повышенная неопределённость без","Повышенная неопределённость с"]];
 for(const c of Object.values(DATA))V.forEach((v,i)=>lines.push([c.label,v,fmt(c.depth[i]),fmt(c.H-c.depth[i]),fmt(theory(c,c.depth[i])),fmt(displayFD(c,i),2),c.f0m[i]===null?"расчёт":"измерение",fmt(c.b0[i],1),fmt(c.f1m[i],1),fmt(c.b1[i],1),c.flag0[i]?"да":"нет",c.flag1[i]?"да":"нет"]));
 const blob=new Blob(["﻿"+lines.map(a=>a.join(";")).join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="coffee_experiment.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
function updateObserved(){
 const row=state.volume===250?getWalk(state.cup,state.baffle,state.pace):null;
 $("observedSpill").textContent=row
  ? "Опыт при ходьбе (10 шагов, 3 повтора): в среднем пролилось "+fmt(row.mean,1)+" мл. Это измерение, а не результат модели."
  : "Испытания при ходьбе проведены только при 250 мл и двух заданных темпах.";
}
function updateWorkedExample(){
 const {m0,c}=model, R=m0.R/100, h=m0.h/100, k=1.84118/R;
 $("liveGeometry").textContent=c.label+" стакан, "+state.volume+" мл: h = "+fmt(h,4)+" м; Rₕ = "+fmt(R,4)+" м; k = 1,84118 / Rₕ ≈ "+fmt(k,1)+" м⁻¹.";
 $("liveFrequency").textContent="ω₀ = √(9,81 · "+fmt(k,1)+" · th("+fmt(k*h,3)+")) ≈ "+fmt(m0.w0,2)+" рад/с; ν₀ = ω₀/(2π) ≈ "+fmt(m0.fn,2)+" Гц.";
}
// Opening a section from a direct link also works after the section was collapsed.
function revealDerivation(){
 const target=document.getElementById(location.hash.slice(1));
 if(target?.matches("details.derivation")) target.open=true;
}
window.addEventListener("hashchange",revealDerivation);
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener("click",()=>{
 const target=document.getElementById(link.getAttribute("href").slice(1));
 if(target?.matches("details.derivation")) target.open=true;
}));
revealDerivation();
function drawWalk(cup,id){
 const g=chart(id,{xmin:0,xmax:2,ymin:0,ymax:25,xticks:[.5,1.5],yticks:[0,5,10,15,20,25],xformat:v=>v<1?"Обычный шаг":"Быстрый шаг",xlabel:"Средняя потеря, мл"});
 const {ctx,X,Y,pw}=g,barWidth=Math.min(46,pw/9);
 ["normal","fast"].forEach((pace,i)=>{
  [false,true].forEach((b,j)=>{
   const row=getWalk(cup,b,pace),x=X(i+.5)+(j?1:-1)*barWidth*.65,y=Y(row.mean),baseline=Y(0);
   ctx.fillStyle=b?color.gold:color.teal;
   ctx.fillRect(x-barWidth/2,y,barWidth,Math.max(1,baseline-y));
   const hi=Y(row.mean+row.sem),lo=Y(Math.max(0,row.mean-row.sem));
   ctx.strokeStyle="#333";ctx.lineWidth=1.3;
   ctx.beginPath();ctx.moveTo(x,hi);ctx.lineTo(x,lo);
   ctx.moveTo(x-5,hi);ctx.lineTo(x+5,hi);
   ctx.moveTo(x-5,lo);ctx.lineTo(x+5,lo);ctx.stroke();
   ctx.fillStyle="#222";ctx.textAlign="center";ctx.textBaseline="bottom";ctx.font="12px Arial";
   ctx.fillText(fmt(row.mean,1),x,hi-4);
  });
 });
}
function walkingTable(){
 $("walkingTable").querySelector("tbody").innerHTML=WALK.map(row=>"<tr><td>"+DATA[row.cup].label+"</td><td>"+(row.baffle?"Есть":"Нет")+"</td><td>"+paceName(row.pace)+"</td>"+row.values.map((v,i)=>"<td>"+v+(row.cup==="small"&&row.baffle&&row.pace==="fast"&&i===2?'<small class="data-source">принято</small>':"")+"</td>").join("")+"<td>"+fmt(row.mean,1)+"</td><td>"+fmt(row.sd,1)+"</td><td>"+fmt(row.sem,1)+"</td></tr>").join("");

}
$("walkingCsv").addEventListener("click",()=>{
 const lines=[["Стакан","Перегородка","Темп","Начальный объём мл","Шаги","Потеря 1 мл","Потеря 2 мл","Потеря 3 мл","Среднее мл","s мл","Стандартная ошибка среднего мл","Примечание"]];
 for(const row of WALK)lines.push([DATA[row.cup].label,row.baffle?"Есть":"Нет",paceName(row.pace),250,10,...row.values,fmt(row.mean,2),fmt(row.sd,2),fmt(row.sem,2),row.cup==="small"&&row.baffle&&row.pace==="fast"?"Последнее значение принято за 6 мл":""]);
 const blob=new Blob(["\ufeff"+lines.map(a=>a.join(";")).join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="coffee_walking.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
walkingTable();drawWalk("big","walkBig");drawWalk("small","walkSmall");
table();update();if(state.playing)animId=requestAnimationFrame(animate);
let resizePending=false;const resize=()=>{if(resizePending)return;resizePending=true;requestAnimationFrame(()=>{resizePending=false;drawRes();drawTime();drawExperiment();drawCup(phase);drawWalk("big","walkBig");drawWalk("small","walkSmall")})};
window.addEventListener("resize",resize);
if("ResizeObserver" in window){const ro=new ResizeObserver(resize);["cupCanvas","resCanvas","timeCanvas","betaCanvas","freqCanvas","walkBig","walkSmall"].forEach(id=>ro.observe($(id)))}
