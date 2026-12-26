// ---------- BWI simulation core (no DOM). Metres, x east, y south. Times in seconds after midnight, local. ----------
const NM=1852,P2=Math.PI*2;
const TY={B38M:['Boeing 737 MAX 8',39.5,35.9,175],B737:['Boeing 737-700',33.6,35.8,143],B738:['Boeing 737-800',39.5,35.8,175],B739:['Boeing 737-900ER',42.1,35.8,179],B39M:['Boeing 737 MAX 9',42.2,35.9,179],A319:['Airbus A319',33.8,34.1,128],A320:['Airbus A320',37.6,34.1,156],A20N:['Airbus A320neo',37.6,35.8,186],A321:['Airbus A321',44.5,35.8,191],A21N:['Airbus A321neo',44.5,35.8,200],B712:['Boeing 717',37.8,28.4,110],B752:['Boeing 757-200',47.3,38,199],BCS1:['Airbus A220-100',35,35.1,109],BCS3:['Airbus A220-300',38.7,35.1,140],E75L:['Embraer E175',31.7,28.7,76]};
const AL={WN:['Southwest','#304cb2','#f9b612'],DL:['Delta','#a6192e','#13294b'],AA:['American','#8c98a3','#c8102e'],UA:['United','#1b3f8b','#5b9bd5'],F9:['Frontier','#1f7a4d','#1f7a4d'],B6:['JetBlue','#0b2d72','#7aa7e0'],AS:['Alaska','#12395f','#53b1a8'],YX:['Republic','#888','#888'],MQ:['Envoy','#888','#888'],YV:['Mesa','#888','#888'],'9E':['Endeavor','#888','#888'],OH:['PSA','#888','#888']};
const CAUSE=['Airline (crew, maintenance)','Weather','Air traffic system','Security','Late arriving aircraft'];
const CX={A:'airline',B:'weather',C:'air traffic system',D:'security',V:'diverted'};
const UN={ramp:['Ramp crews','Chocks and bags',26],fuel:['Fuelers','Refueling',13],clean:['Cabin crews','Cleaning',12],cater:['Catering trucks','Galley restock',10],tug:['Pushback tugs','Push and start',14]};
const TASK={chock:'Chocks and bridge',deb:'Deplaning',unl:'Unload bags',fuel:'Refuel',clean:'Clean cabin',cater:'Catering',load:'Load bags',board:'Boarding',tug:'Tug connected'};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),hm=s=>{let m=Math.floor(s/60+1e-6);m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
let G=null;
// ---- airfield ----
const RW={};for(const k in GEO.rw){const[a,b,w]=GEO.rw[k],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];const[p,q]=k.split('/');RW[p]={n:p,o:a,u,L,w};RW[q]={n:q,o:b,u:[-u[0],-u[1]],L,w}}
const onR=(r,s)=>[r.o[0]+r.u[0]*s,r.o[1]+r.u[1]*s],proj_=(r,p)=>(p[0]-r.o[0])*r.u[0]+(p[1]-r.o[1])*r.u[1],perp=(r,p)=>Math.abs((p[0]-r.o[0])*-r.u[1]+(p[1]-r.o[1])*r.u[0]);
const FLOW={W:{arr:'33L',dep:'28',ent:GEO.x[54],ex:[GEO.x[21],GEO.x[5],GEO.x[81]],bit:1,disp:0},E:{arr:'10',dep:'15R',ent:GEO.x[29],ex:[GEO.x[87],GEO.x[135],GEO.x[54]],bit:2,disp:168}};
const cross_=(a,b)=>{const d=a.u[0]*b.u[1]-a.u[1]*b.u[0],dx=b.o[0]-a.o[0],dy=b.o[1]-a.o[1];return(dx*b.u[1]-dy*b.u[0])/d};
for(const k in FLOW){const f=FLOW[k];f.xa=cross_(RW[f.arr],RW[f.dep]);f.xd=cross_(RW[f.dep],RW[f.arr])}
const ADJ={1:{},2:{}};GEO.e.forEach(([a,b,bit,p],i)=>{let d=0;for(let j=2;j<p.length;j+=2)d+=Math.hypot(p[j]-p[j-2],p[j+1]-p[j-1]);for(const z of[1,2])if(bit&z)(ADJ[z][a]=ADJ[z][a]||[]).push([b,d,i])});
function dij(bit,s){const D={[s]:0},P={},Q=new Set([s]);while(Q.size){let u=null;for(const x of Q)if(u===null||D[x]<D[u])u=x;Q.delete(u);for(const[v,w,i]of ADJ[bit][u]||[]){const n=D[u]+w;if(D[v]===undefined||n<D[v]){D[v]=n;P[v]=[u,i];Q.add(v)}}}return{D,P}}
function walk(r,s,t){const o=[];let v=t;while(v!==s){const x=r.P[v];if(!x)return null;const p=GEO.e[x[1]][3],q=[];for(let j=0;j<p.length;j+=2)q.push([p[j],p[j+1]]);o.unshift(q);v=x[0]}return[].concat(...o)}
const GATE=GEO.g.map(([n,x,y,h,nd],i)=>({n,x,y,h,nd,i,c:n[0]}));
function mkPath(p,r=26){const q=[];for(const v of p)if(!q.length||Math.hypot(v[0]-q[q.length-1][0],v[1]-q[q.length-1][1])>.8)q.push(v);const o=[q[0]];
 for(let i=1;i<q.length-1;i++){const A=q[i-1],B=q[i],C=q[i+1],d1=Math.hypot(A[0]-B[0],A[1]-B[1]),d2=Math.hypot(C[0]-B[0],C[1]-B[1]),k=Math.min(r,d1/2,d2/2),e=[B[0]+(C[0]-B[0])*k/d2,B[1]+(C[1]-B[1])*k/d2],s=[B[0]+(A[0]-B[0])*k/d1,B[1]+(A[1]-B[1])*k/d1],n=k>8?5:2;for(let j=0;j<=n;j++){const t=j/n,m=1-t;o.push([m*m*s[0]+2*m*t*B[0]+t*t*e[0],m*m*s[1]+2*m*t*B[1]+t*t*e[1]])}}
 o.push(q[q.length-1]);let d=0;return o.map((v,i)=>{if(i)d+=Math.hypot(v[0]-o[i-1][0],v[1]-o[i-1][1]);return[+v[0].toFixed(1),+v[1].toFixed(1),+d.toFixed(1)]})}
const pLen=p=>p[p.length-1][2];
function at(p,s,f){s=clamp(s,0,pLen(p));let i=f&&f.pi&&f.pi<p.length&&p[f.pi-1][2]<=s?f.pi:1;while(i<p.length-1&&p[i][2]<s)i++;if(f)f.pi=i;const A=p[i-1],B=p[i],k=(s-A[2])/((B[2]-A[2])||1);return[A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k,Math.atan2(B[1]-A[1],B[0]-A[0])]}
const PC={};
const gc=(g,t)=>[g.x-Math.cos(g.h)*(t[1]/2+4),g.y-Math.sin(g.h)*(t[1]/2+4)];
function inPath(fl,g,ty,wet){const k='i'+fl+g.i+ty+wet;if(PC[k])return PC[k];const F=FLOW[fl],r=RW[F.arr],td=300+F.disp;let best=null;
 for(const x of F.ex){const p=GEO.n[x],s=proj_(r,p);if(s<td+(wet?1450:1150))continue;const R=dij(F.bit,x);if(R.D[g.nd]===undefined)continue;const c=R.D[g.nd]+(s-td)*.35;if(!best||c<best.c)best={c,s,R,x}}
 if(!best)return null;const w=walk(best.R,best.x,g.nd)||[];return PC[k]={p:mkPath([onR(r,td),onR(r,best.s-95),GEO.n[best.x],...w,GEO.n[g.nd],gc(g,TY[ty])]),ex:best.s-95-td}}
function outPath(fl,g,ty){const k='o'+fl+g.i+ty;if(PC[k])return PC[k];const F=FLOW[fl],r=RW[F.dep],R=dij(F.bit,g.nd),w=walk(R,g.nd,F.ent);if(!w)return null;const n=GEO.n[g.nd],e=w.find(v=>Math.hypot(v[0]-n[0],v[1]-n[1])>14)||w[1],d=Math.hypot(e[0]-n[0],e[1]-n[1]),b=[n[0]-(e[0]-n[0])/d*40,n[1]-(e[1]-n[1])/d*40],s=Math.max(20,proj_(r,GEO.n[F.ent]));
 const p=mkPath([b,n,...w,onR(r,s+25),onR(r,s+120)]);let h=p.findIndex((v,i)=>i>4&&perp(r,v)<78&&pLen(p)-v[2]<500);return PC[k]={push:mkPath([gc(g,TY[ty]),n,b],22),p,hold:p[Math.max(1,h)][2]-TY[ty][1]/2,s0:s+120}}
// ---- weather ----
const mi=v=>v*1609;
function wxAt(t){const h=clamp(t/3600-.9,0,22.999),i=Math.floor(h),w=G.wx[i];return{i,ws:w[0]||0,wd:w[1],g:w[2]||0,vis:w[3],tp:w[4],p:w[5]||'',ceil:w[6]}}
const comp=(w,h)=>w.wd===null?0:w.ws*Math.cos((w.wd-h)*Math.PI/180),xw=(w,h)=>w.wd===null?0:Math.abs(Math.max(w.ws,w.g)*Math.sin((w.wd-h)*Math.PI/180));
const HDG={'28':274,'33L':324,'10':94,'15R':144};
const tail=(w,f)=>Math.max(-comp(w,HDG[FLOW[f].arr]),-comp(w,HDG[FLOW[f].dep]));
function flowPlan(wx){let f='W';return wx.map(r=>{const w={ws:r[0]||0,wd:r[1],g:0};if(tail(w,f)>5&&tail(w,f==='W'?'E':'W')<tail(w,f))f=f==='W'?'E':'W';else if(f==='E'&&w.ws<4)f='W';return f})}
const imc=w=>w.vis<3||(w.ceil!==null&&w.ceil<1000);
// ---- day setup ----
const ZONE={WN:['A','B','C','E'],AA:['C'],DL:['D'],UA:['D'],F9:['D','E'],B6:['D','E'],AS:['D','E']};
function setDay(day,mode){const d=DATA.days[day];let id=1;G={v:2,day:+day,mode,t:5*3600,wx:d.wx,plan:flowPlan(d.wx),log:[],nlog:0,fl:[],pool:{},auto:{arr:mode!=='tower',dep:mode!=='tower',lane:true},pend:0,gap:4,ld:0,dep:0,ok:0,arr:0,gas:0,tox:0,dly:0,lanes:24,open:10,sq:[],qn:0,wait:0,maxw:0,cost:0,codes:{},done:0,err:[]};
 G.w=wxAt(G.t);G.flow=G.plan[G.w.i];for(const k in UN)G.pool[k]={n:UN[k][2],b:0};
 const spread={};
 for(const r of d.f){const[mk,op,ty,tl,a,e]=r,f={id:id++,mk,op,ty,tail:tl,st:'sch',g:-1,x:0,y:0,h:0,s:0,v:0,alt:0,tasks:[],pri:0,clr:0};
  const o=z=>z&&{fl:z[0],city:z[1],s:z[2]*60,a:z[3]*60,w:z[4]*60,cx:z[5],c:z.slice(6)};f.A=o(a);f.D=o(e);
  if(f.A&&f.A.cx)f.st=f.A.cx==='V'?'div':'cxl';if(f.D&&f.D.cx)f.st='cxl';
  f.cs=mk+(f.A&&!f.D?f.A.fl:f.D?f.D.fl:0);f.csA=f.A?mk+f.A.fl:f.cs;
  for(const z of[f.A,f.D])if(z&&!z.cx){const k=(z===f.A?'a':'d')+z.w;spread[k]=(spread[k]||[]);spread[k].push(z)}
  if(f.D)f.pax=Math.round(TY[ty][3]*(.72+((f.D.fl*37)%23)/100));f.shown=0;f.air=0;G.fl.push(f)}
 for(const k in spread){const L=spread[k];L.forEach((z,i)=>z.w+=60*(i+.5)/L.length)}
 // gates: airline concourses are real, the gate within the concourse is assigned here
 const free=GATE.map(()=>[]),act=G.fl.filter(f=>f.st==='sch').map(f=>{f.t0=f.A?f.A.a-240:0;f.t1=f.D?f.D.a+(mode==='replay'?150:900):1e6;return f}).sort((a,b)=>a.t0-b.t0);
 const ok=(i,f,m)=>free[i].every(([p,q])=>f.t0>q+m||f.t1<p-m);
 const longFirst=[...act].sort((a,b)=>(a.t0?1:0)-(b.t0?1:0)||a.t0-b.t0);
 for(const f of longFirst){let best=-1,bs=1e9;for(const z of(ZONE[f.mk]||['D']).concat('*'))if(best<0)GATE.forEach((g,i)=>{if(z!=='*'&&g.c!==z)return;if(TY[f.ty][2]>36&&['B13','B15'].includes(g.n))return;if(!ok(i,f,240))return;const last=free[i].reduce((m,q)=>Math.max(m,q[1]),0),sc=f.t0-last+((f.id*7+i*13)%29)*40+(z==='*'?5000:0);if(sc<bs){bs=sc;best=i}});
  if(best<0){let b2=1e9;GATE.forEach((g,i)=>{const o=free[i].reduce((m,[p,q])=>m+Math.max(0,Math.min(f.t1,q)-Math.max(f.t0,p)),0);if(o<b2){b2=o;best=i}});f.tight=1;G.tight=(G.tight||0)+1}
  f.g=best;free[best].push([f.t0,f.t1])}
 for(const f of act)if(!f.A)park(f);
 G.last=Math.max(...act.map(f=>Math.max(f.A?f.A.a:0,f.D?f.D.w:0)))+900;log(`${G.fl.length} aircraft movements loaded for October ${day}`)}
function log(m,k=''){G.log.unshift({t:G.t,m,k});G.log.length=Math.min(60,G.log.length);G.nlog++}
const T=f=>TY[f.ty],lab=f=>['inb','hold','app','roll','in'].includes(f.st)||(f.st==='sch'&&f.A)?f.csA:f.cs,fl=id=>G.fl.find(f=>f.id===id);
function place(f){const[x,y,h]=at(f.path,f.s,f);f.x=x;f.y=y;f.h=f.rev?h+Math.PI:h}
function setP(f,p,rev){f.path=p;f.s=0;f.pi=1;f.rev=rev?1:0;place(f)}
function park(f){const g=GATE[f.g],c=gc(g,T(f));f.st='gate';f.x=c[0];f.y=c[1];f.h=g.h;f.v=0;f.path=null;f.inT=f.A?G.t:0;if(G.mode!=='replay'&&f.D)tasks(f);else if(f.D&&f.A){const real=f.D.a-f.A.a;f.gt=real}}
// ---- turnaround (your modes) ----
function tasks(f){const k=T(f)[3]/175,q=[],add=(id,m,need,dep=[],nb=0)=>q.push({k:id,d:m*60,need,dep,nb,p:0,st:0});const tn=!!f.A;
 if(tn){add('chock',2,'ramp');add('deb',7*k,null,['chock']);add('unl',9*k,'ramp',['chock'])}
 const nb=tn?0:f.D.s-4200,a=tn?['deb']:[];add('fuel',9*k,'fuel',a,nb);if(tn)add('clean',6*k,'clean',a);if((f.D.fl*7+f.id)%10<6)add('cater',6*k,'cater',a,nb);add('load',10*k,'ramp',tn?['unl']:[],nb);
 add('board',17*k,null,q.filter(x=>['fuel','clean'].includes(x.k)).map(x=>x.k),f.D.s-2400);add('tug',1.5,'tug',['board','load'].concat(q.some(x=>x.k==='cater')?['cater']:[]));f.tasks=q;f.wait={}}
const release=f=>f.D.s+60*Math.min(f.D.c[0]+f.D.c[1]+f.D.c[2]+f.D.c[3],Math.max(0,(f.D.a-f.D.s)/60));
function stepGate(f,dt){let all=true;for(const t of f.tasks){if(t.st===3)continue;all=false;if(G.t<t.nb||!t.dep.every(d=>f.tasks.find(x=>x.k===d).st===3))continue;
  if(t.st===0){t.rq=t.rq||G.t;if(!t.need){t.st=2}else{f.wait[t.need]=(f.wait[t.need]||0)+dt;continue}}
  if(t.st===1){t.tr-=dt;if(t.tr<=0)t.st=2;continue}
  let cap=t.d;if(t.k==='board'){cap=t.d*Math.min(1,f.air/f.pax);if(t.p>=cap-.01&&cap<t.d){f.wait.sec=(f.wait.sec||0)+dt;if(G.t>f.D.s+900){f.air=f.pax}continue}}
  if(G.w.p.includes('TS')&&t.need){f.wait.ts=(f.wait.ts||0)+dt;continue}
  t.p=Math.min(cap,t.p+dt*(f.pri&&t.need?1.12:1));if(t.p>=t.d-.01){t.st=3;if(t.need&&t.k!=='tug')G.pool[t.need].b--}}
 if(all){f.st='ready';f.rdy=G.t}}
function dispatch(){const q=[];for(const f of G.fl)if(f.st==='gate')for(const t of f.tasks)if(t.st===0&&t.need&&t.rq)q.push([f,t]);q.sort((a,b)=>b[0].pri-a[0].pri||a[0].D.s-b[0].D.s);for(const[f,t]of q){const p=G.pool[t.need];if(p.b<p.n){p.b++;t.st=1;t.tr=70+((f.id*17)%50)}}}
const cdf=x=>{x=clamp(x,0,1);return x<.4?x*x/.4:1-(1-x)*(1-x)/.6},LOC=.72,shows=(f,t)=>f.pax*LOC*cdf((8100-(f.D.s-t))/5700);
function demand(a,b){let n=0;for(const f of G.fl)if(f.D&&!f.D.cx)n+=Math.max(0,shows(f,b)-shows(f,a));return n}
function stepTerm(dt){for(const f of G.fl){if(!f.D||f.D.cx||f.off)continue;if(!f.conn){f.conn=1;f.air=f.pax*(1-LOC)}const n=shows(f,G.t)-f.shown;if(n>.5){f.shown+=n;G.sq.push([f.id,n])}else if(f.D.s-G.t<2700&&f.shown<f.pax*LOC-.01){const m=f.pax*LOC-f.shown;f.shown=f.pax*LOC;G.sq.push([f.id,m])}}
 const q=G.sq.reduce((s,x)=>s+x[1],0);if(G.auto.lane)G.open=clamp(Math.ceil((demand(G.t,G.t+1800)*2+q*1.5)/165),4,G.lanes);let cap=G.open*165/3600*dt;G.qn=q;G.wait=G.open?q/(G.open*165)*60:99;G.maxw=Math.max(G.maxw,G.wait);
 while(cap>0&&G.sq.length){const x=G.sq[0],m=Math.min(cap,x[1]),f=fl(x[0]);x[1]-=m;cap-=m;if(!f.off)f.air=Math.min(f.pax,f.air+m);if(x[1]<.01){G.sq.shift();if(f.pax-f.air<1)f.air=f.pax}}
 G.cost+=G.open*140/3600*dt;for(const k in G.pool)G.cost+=G.pool[k].n*62*3/3600*dt}
// ---- tower ----
const GND=['roll','in','push','start','out','wait','line'];
function blocked(f){const hx=Math.cos(f.h),hy=Math.sin(f.h);let b=null,bd=1e9;for(const g of G.fl){if(g===f||!GND.includes(g.st)||g.st==='roll')continue;const dx=g.x-f.x,dy=g.y-f.y,fx=dx*hx+dy*hy;if(fx<3||fx>75)continue;if(Math.abs(dx*hy-dy*hx)>21||fx>(T(f)[1]+T(g)[1])/2+20)continue;const back=-(dx*Math.cos(g.h)+dy*Math.sin(g.h));if(back>3&&Math.abs(dx*Math.sin(g.h)-dy*Math.cos(g.h))<21&&f.id<g.id)continue;if(fx<bd){bd=fx;b=g}}return b}
function loop(g,f){for(let i=0;i<14&&g;i++){if(g===f)return true;if(!['in','out'].includes(g.st))return false;g=blocked(g)}return false}
function taxi(f,dt,top,end,free){let v=top;const n=at(f.path,f.s+20),a=f.rev?f.h+Math.PI:f.h,tn=Math.abs(Math.atan2(Math.sin(n[2]-a),Math.cos(n[2]-a)));if(tn>.3)v=Math.min(v,free?top*.75:6);const left=end-f.s;if(left<60)v=Math.min(v,Math.max(.9,left/9));
 if(!free&&f.st!=='push'){const b=blocked(f);f.beh=b?lab(b):'';if(b){f.stk=loop(b,f)?(f.stk||0)+dt:0;if(f.stk<45)v=0;else if(f.stk>95)f.stk=0}else f.stk=0}
 f.v+=clamp(v-f.v,-1.8*dt,.9*dt);if(f.v<0)f.v=0;f.s=Math.min(end,f.s+f.v*dt);place(f);return f.s>=end-.4}
const appNear=()=>G.fl.reduce((m,f)=>f.st==='app'?Math.min(m,f.dist):m,99);
function depBlock(f,safe){for(const g of G.fl){if(g===f)continue;if(g.st==='line')return`${g.cs} is on the runway`;if(g.st==='to'&&g.u<1900&&!(g.alt>30&&g.u>1500))return`${g.cs} is departing`;if(g.st==='roll'&&g.s<g.xs)return`${g.csA} is landing across the runway`}
 if(G.t-G.ld<62)return`Departure spacing, ${Math.ceil(62-(G.t-G.ld))} s`;const n=appNear();if(n<(safe?3.7:3))return`Arrival at ${n.toFixed(1)} miles, needs 3`;return''}
function appBlock(f){if(G.pend)return'Runways are changing';const g=G.fl.find(x=>x!==f&&x.g===f.g&&['gate','ready','push'].includes(x.st));if(g){const o=GATE.findIndex((z,i)=>(ZONE[f.mk]||['D']).includes(z.c)&&!G.fl.some(x=>x!==f&&x.g===i&&!['sch','to','gone','out','wait','line','start','div','cxl'].includes(x.st))&&!G.fl.some(x=>x!==f&&x.g===i&&x.st==='sch'&&x.t0<(f.D?f.D.a:9e5)+600));if(o>=0&&G.mode!=='tower')f.g=o;else if(o>=0){f.g=o}else return`Gate ${GATE[f.g].n} still occupied by ${g.cs}`}
 let far=-1,l=null;for(const x of G.fl)if(x.st==='app'&&x.dist>far){far=x.dist;l=x}const need=Math.max(G.gap,imc(G.w)?4:3);if(l&&f.dist-far<need)return`Spacing ${(f.dist-far).toFixed(1)} of ${need} miles behind ${l.csA}`;return''}
function pushBlock(f){if(G.pend)return'Runways are changing';if(G.t<release(f))return`Held until ${hm(release(f))}: recorded ${CAUSE[f.D.c.slice(0,4).indexOf(Math.max(...f.D.c.slice(0,4)))].toLowerCase()} delay`;if(G.w.p.includes('TS'))return'Ramp closed for lightning';const n=GEO.n[GATE[f.g].nd];for(const g of G.fl)if(g!==f&&GND.includes(g.st)&&g.st!=='wait'&&Math.hypot(g.x-n[0],g.y-n[1])<78)return`${lab(g)} is behind the gate`;return''}
const isWet=()=>/RA|DZ|SN/.test(G.w.p);
function push(f){const o=outPath(G.flow,GATE[f.g],f.ty);f.o=1;f.of=G.flow;setP(f,o.push,1);f.st='push';f.off=G.t;const d=(G.mode==='replay'?f.D.a-f.D.s:G.t-f.D.s)/60;f.dl=d;G.dep++;if(d<15)G.ok++;G.dly+=Math.max(0,d);
 if(G.mode!=='replay'){if(d>=15){const real=f.D.c,w=f.wait||{},m={ramp:w.ramp||0,fuel:w.fuel||0,clean:w.clean||0,cater:w.cater||0,tug:w.tug||0,sec:w.sec||0,ts:w.ts||0,late:f.A?Math.max(0,f.inT-f.A.s):0,rec:release(f)-f.D.s,tower:Math.max(0,G.t-Math.max(f.rdy,release(f),f.D.s))};const k=Object.keys(m).reduce((a,b)=>m[b]>m[a]?b:a);f.why=k;G.codes[k]=(G.codes[k]||0)+d;if(d>=30)log(`${f.cs} to ${f.D.city} left ${Math.round(d)} min late: ${WHY[k].toLowerCase()}`,'bad')}}
 else if(d>=60)log(`${f.cs} to ${f.D.city} pushes ${Math.round(d)} min late`,'bad')}
const WHY={ramp:'Waiting for ramp crew',fuel:'Waiting for fuel',clean:'Waiting for cleaners',cater:'Waiting for catering',tug:'Waiting for a tug',sec:'Security queue',ts:'Lightning, ramp closed',late:'Aircraft arrived late',rec:'Recorded airline, weather or air traffic delay',tower:'Taxiway and tower flow'};
const KT=d=>d>4?165:140;
function stepF(f,dt){const R=G.mode==='replay',t=T(f);switch(f.st){
 case'sch':{if(!f.A)break;if(R){if(G.t>=f.A.w-234){f.st='app';f.dist=10;f.fw=G.flow}}else if(G.t>=f.A.w-312){f.st='inb';f.dist=15}break}
 case'inb':f.dist-=230/3600*dt;if(f.dist<=10){f.dist=10;f.st='hold';f.hs=G.t}break;
 case'hold':if((G.auto.arr||f.clr)&&!appBlock(f)&&!G.fl.some(x=>x!==f&&x.st==='hold'&&(G.auto.arr||x.clr)&&(x.pri>f.pri||(x.pri===f.pri&&x.hs<f.hs)))){f.st='app';f.fw=G.flow;f.clr=0}break;
 case'app':{const F=FLOW[f.fw],r=RW[F.arr];if(R){const s=Math.max(0,f.A.w-G.t);f.dist=s>103?4+(s-103)*165/3600:s*140/3600}else f.dist-=KT(f.dist)/3600*dt;const td=300+F.disp,p=onR(r,td-f.dist*NM);f.x=p[0];f.y=p[1];f.h=Math.atan2(r.u[1],r.u[0]);f.alt=Math.max(0,f.dist*97);
  if(!R&&f.dist<.4&&f.dist>.1){const g=G.fl.find(x=>x!==f&&((x.st==='to'&&x.u<FLOW[f.fw].xd-x.s0+60)||(x.st==='roll'&&x.s<x.ex)));if(g){f.st='inb';f.dist=15;f.alt=0;G.gas++;log(`${f.csA} goes around: ${lab(g)} still crossing`,'bad');break}}
  if(f.dist<=0){const q=inPath(f.fw,GATE[f.g],f.ty,isWet()?1:0);f.st='roll';f.alt=0;setP(f,q.p);f.ex=q.ex;f.v=70;f.xs=F.xa-td+120;f.on=G.t;f.snd=0;G.arr++}break}
 case'roll':{const rem=f.ex-f.s;if(rem>0){const vm=Math.sqrt(170+2*1.6*rem);f.v=Math.max(13,Math.min(f.v-.5*dt,vm));f.s+=f.v*dt;place(f)}else{if(R)replayIn(f,dt);else taxi(f,dt,11,pLen(f.path));if(f.s>f.ex+170)f.st='in'}break}
 case'in':if(R?replayIn(f,dt):taxi(f,dt,9.5,pLen(f.path))){park(f)}break;
 case'gate':if(R){if(f.D&&!f.D.cx&&G.t>=f.D.a){const n=GEO.n[GATE[f.g].nd],b=G.fl.find(g=>g!==f&&GND.includes(g.st)&&Math.hypot(g.x-n[0],g.y-n[1])<50);if(!b||G.t>f.D.a+75)push(f)}}else if(f.D)stepGate(f,dt);break;
 case'ready':if(G.t>=f.D.s-240&&(G.auto.dep||f.clr)&&!pushBlock(f)){f.clr=0;push(f)}break;
 case'push':if(taxi(f,dt,2,pLen(f.path),1)){f.st='start';f.tm=G.t+(R?45:70);if(!R)G.pool.tug.b--}break;
 case'start':if(G.t>f.tm){const o=outPath(f.of,GATE[f.g],f.ty);f.v=0;setP(f,o.p);f.hs2=o.hold;f.s0=o.s0;if(R)f.beh='';f.st='out'}break;
 case'out':case'wait':{if(R){let k=0;for(const g of G.fl)if(g!==f&&g.D&&['push','start','out','wait'].includes(g.st)&&g.D.w<f.D.w)k++;const lim=Math.max(f.s,f.hs2-k*58),need=(f.hs2-f.s)/Math.max(20,f.D.w-76-G.t);taxi(f,dt,clamp(need*1.15,8.5,17),lim,1);f.st=f.s>f.hs2-k*58-2&&f.v<1?'wait':'out';if(f.s>=f.hs2-1&&G.t>=f.D.w-76&&!G.fl.some(g=>g.st==='line'||(g.st==='to'&&g.v<30))){f.st='line'}}
  else if(f.st==='out'){if(taxi(f,dt,9.5,f.hs2)){f.st='wait';f.v=0;f.ws=G.t}}else if((G.auto.dep||f.clr)&&!depBlock(f,G.auto.dep)){f.clr=0;f.st='line'}break}
 case'line':{const e=pLen(f.path);if(taxi(f,dt,R?11:9,e,1)&&(R?G.t>=f.D.w-55:appNear()>2&&!G.fl.some(x=>x.st==='roll'&&x.s<x.xs))){f.st='to';f.v=4;f.u=0;f.p0=[f.x,f.y];f.alt=0;G.ld=G.t;f.snd=1;f.depT=G.t}break}
 case'to':{const r=RW[FLOW[f.of].dep];f.v=Math.min(92,f.v+2.15*dt);f.u+=f.v*dt;if(f.v>76){if(!f.air2){f.air2=1;f.offT=G.t;const x=(G.t-f.off)/60;G.tox+=x;if(R)G.err.push(G.t-f.D.w)}f.alt+=12*dt}f.x=f.p0[0]+r.u[0]*f.u;f.y=f.p0[1]+r.u[1]*f.u;f.h=Math.atan2(r.u[1],r.u[0]);if(f.u>9000)f.st='gone';break}}}
function replayIn(f,dt){const e=pLen(f.path),tl=f.A.a+20-G.t,need=(e-f.s)/Math.max(8,tl);if(tl>95&&f.s>e-300){taxi(f,dt,9,Math.max(f.s,e-190),1);return false}return taxi(f,dt,clamp(need*1.12,4.5,20),e,1)}
function step(dt){G.t+=dt;G.w=wxAt(G.t);const want=G.plan[G.w.i];
 if(G.mode==='replay'){if(want!==G.flow){G.flow=want;log(`Runways change to ${want==='W'?'West':'East'} flow: land ${FLOW[want].arr}, depart ${FLOW[want].dep}`)}}
 else{if(G.auto.arr&&want!==G.flow&&!G.pend)change();if(G.auto.arr){const q=G.fl.filter(f=>['out','wait'].includes(f.st)).length;G.gap=imc(G.w)?5:q>5?5:4}
  if(G.pend&&!G.fl.some(f=>['app','roll','in','push','start','out','wait','line'].includes(f.st))){G.flow=G.flow==='W'?'E':'W';G.pend=0;log(`Now landing ${FLOW[G.flow].arr}, departing ${FLOW[G.flow].dep}`,'good')}}
 for(const f of G.fl)if(f.st!=='gone'&&f.st!=='cxl'&&f.st!=='div')stepF(f,dt);
 if(G.mode!=='replay'){dispatch();G.ac=(G.ac||0)+dt;if(G.ac>=10){stepTerm(G.ac);G.ac=0}}
 if(!G.done&&G.t>20*3600&&!G.fl.some(f=>['sch','inb','hold','app','roll','in','push','start','out','wait','line'].includes(f.st)||(f.D&&!f.D.cx&&['gate','ready'].includes(f.st)))||G.t>28*3600)G.done=1}
function change(){if(G.pend)return;G.pend=1;log('Changing runways. Approaches and pushbacks pause until traffic clears')}
function hint(f){switch(f.st){case'sch':return f.A?`From ${f.A.city}`:'Parked';case'inb':return`Inbound, ${f.dist.toFixed(0)} miles`;case'hold':return'Holding at 10 miles';case'app':return`Final for ${FLOW[f.fw].arr}, ${f.dist.toFixed(1)} miles`;case'roll':return'Landing';case'in':return f.beh?`Taxiing in, behind ${f.beh}`:'Taxiing in';case'gate':{if(!f.D)return'Parked for the night';if(G.mode==='replay')return f.A?'At the gate, turning round':'At the gate';const t=f.tasks.filter(t=>t.st===1||t.st===2)[0];return t?TASK[t.k]:f.tasks.some(t=>t.rq&&!t.st)?'Waiting for a crew':'At the gate'}case'ready':return'Ready to push';case'push':return'Pushing back';case'start':return'Starting engines';case'out':return f.beh?`Taxiing out, behind ${f.beh}`:'Taxiing out';case'wait':return`Holding for ${FLOW[f.of].dep}`;case'line':return'Lining up';case'to':return f.alt?'Airborne':'Takeoff roll';case'gone':return'Departed';case'div':return'Diverted elsewhere';case'cxl':return`Cancelled: ${CX[(f.D&&f.D.cx)||(f.A&&f.A.cx)]||''}`}return''}
