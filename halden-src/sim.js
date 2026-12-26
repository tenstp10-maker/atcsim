// ---------- Simulation core (no DOM) ----------
// World: a = metres along the runway, c = metres across. West side 0..530, east side mirrored about 530.
const L=3000,MID=530,NM=1852,STANDS=8,EXU=[1960,2380];
const TYPES={
 AT76:{n:'ATR 72-600',t:23,seat:70,span:27,len:27,code:'C',cat:'M',vr:58,vt:52,k:.62,turn:35,prop:1},
 E190:{n:'Embraer E190',t:52,seat:100,span:28.7,len:36,code:'C',cat:'M',vr:72,vt:64,k:.75,turn:40},
 A20N:{n:'Airbus A320neo',t:79,seat:180,span:35.8,len:37.6,code:'C',cat:'M',vr:76,vt:68,k:1,turn:50},
 B738:{n:'Boeing 737-800',t:79,seat:186,span:35.8,len:39.5,code:'C',cat:'M',vr:78,vt:70,k:1,turn:50},
 A21N:{n:'Airbus A321neo',t:97,seat:220,span:35.8,len:44.5,code:'C',cat:'M',vr:79,vt:71,k:1.15,turn:55},
 B763F:{n:'Boeing 767-300F',t:187,seat:0,span:47.6,len:54.9,code:'E',cat:'H',vr:82,vt:71,k:1.7,turn:95},
 A333:{n:'Airbus A330-300',t:242,seat:300,span:60.3,len:63.7,code:'E',cat:'H',vr:82,vt:71,k:1.7,turn:90},
 B789:{n:'Boeing 787-9',t:254,seat:290,span:60.1,len:62.8,code:'E',cat:'H',vr:84,vt:73,k:1.7,turn:90},
 B77W:{n:'Boeing 777-300ER',t:351,seat:365,span:64.8,len:73.9,code:'E',cat:'H',vr:87,vt:75,k:2,turn:105}};
const AIR={
 KSA:{n:'Kestrel Air',col:'#d8232f',types:['A20N','A21N']},
 NRL:{n:'Norlink Regional',col:'#0f7f8c',types:['AT76','E190']},
 SLA:{n:'Solara Holidays',col:'#f59300',types:['B738']},
 TDX:{n:'Tundra Express',col:'#3a4fc4',types:['AT76','B738']},
 AUR:{n:'Aurelia',col:'#8a2d8f',types:['E190','A21N']},
 HCY:{n:'Halcyon Airways',col:'#12386b',types:['A20N','B789','A333']},
 MPC:{n:'Meridian Pacific',col:'#0a8a5c',types:['B789','B77W']},
 CVC:{n:'Corvid Cargo',col:'#2b2b33',types:['B763F']}};
const NEAR='AMS CDG DUB EDI CPH OSL ARN MAD BCN LIS FCO MUC ZRH VIE GVA BRU HEL PRG'.split(' ');
const FAR='JFK BOS ORD YYZ DXB DOH SIN HND BKK CPT GRU LAX'.split(' ');
const UNIT={
 ramp:{n:'Ramp team',d:'Chocks, bags and holds',buy:70e3,day:2000},
 fuel:{n:'Fuel bowser',d:'Refuelling',buy:95e3,day:1300},
 cater:{n:'Catering truck',d:'Galley restock',buy:80e3,day:1100},
 clean:{n:'Cleaning crew',d:'Cabin turnaround',buy:45e3,day:900},
 tug:{n:'Pushback tug',d:'Push and engine start',buy:85e3,day:950},
 ice:{n:'De-icer',d:'Needed near freezing or in snow',buy:120e3,day:850}};
const TASK={chock:'Chocks and bridge',deb:'Deboarding',unl:'Unload bags',fuel:'Refuel',clean:'Clean cabin',cater:'Catering',load:'Load bags',board:'Boarding',ice:'De-icing',tug:'Tug connected'};
const DCODE={93:'Late inbound aircraft',32:'Ramp and baggage',36:'Refuelling',37:'Catering',34:'Cabin cleaning',35:'Pushback tug',75:'De-icing',85:'Security queues',77:'Ramp closed by weather',89:'Tower and taxiway flow',71:'Weather at airport'};
const UCODE={ramp:32,fuel:36,cater:37,clean:34,tug:35,ice:75};
const PRICE={stand:240e3,wide:200e3,lane:90e3,shop:110e3,cat3:350e3,east:2500e3};
let G=null;
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const hm=s=>{s=Math.max(0,Math.floor(s/60));return String(Math.floor(s/60)%24).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const money=x=>{const s=x<0?'-':'',v=Math.abs(x);return s+'$'+(v>=1e6?(v/1e6).toFixed(2)+'M':v>=1e4?(v/1e3).toFixed(0)+'k':v>=1e3?(v/1e3).toFixed(1)+'k':v.toFixed(0))};
const fl=id=>G.fl.find(f=>f.id===id);
const T=f=>TYPES[f.ty];
const mir=(side,c)=>side?2*MID-c:c;
const uA=u=>G.dir>0?u:L-u;
const standA=s=>1150+100*(s%STANDS),sideOf=s=>s>=STANDS?1:0;
const sName=s=>s<0?'none':(sideOf(s)?'B':'A')+(s%STANDS+1);
const rwyName=(side,d=G.dir)=>(d>0?'08':'26')+(G.east?(d>0?(side?'R':'L'):(side?'L':'R')):'');
function log(m,k=''){G.log.unshift({t:G.t,m,k});G.log.length=Math.min(G.log.length,60);G.nlog=(G.nlog||0)+1}
function pay(kind,x){G.cash+=x;const b=x>=0?G.rev:G.cost;b[kind]=(b[kind]||0)+Math.abs(x)}
const rep=x=>{G.rep=clamp(G.rep+x,0,100)};

// ---- paths ----
function mkPath(p,r=38){
 const q=p.filter((v,i)=>!i||Math.hypot(v[0]-p[i-1][0],v[1]-p[i-1][1])>.5),o=[q[0]];
 for(let i=1;i<q.length-1;i++){const A=q[i-1],B=q[i],C=q[i+1],d1=Math.hypot(A[0]-B[0],A[1]-B[1]),d2=Math.hypot(C[0]-B[0],C[1]-B[1]),k=Math.min(r,d1/2,d2/2);
  const s=[B[0]+(A[0]-B[0])*k/d1,B[1]+(A[1]-B[1])*k/d1],e=[B[0]+(C[0]-B[0])*k/d2,B[1]+(C[1]-B[1])*k/d2];
  for(let j=0;j<=6;j++){const t=j/6,m=1-t;o.push([m*m*s[0]+2*m*t*B[0]+t*t*e[0],m*m*s[1]+2*m*t*B[1]+t*t*e[1]])}}
 o.push(q[q.length-1]);let d=0;
 return o.map((v,i)=>{if(i)d+=Math.hypot(v[0]-o[i-1][0],v[1]-o[i-1][1]);return[+v[0].toFixed(1),+v[1].toFixed(1),+d.toFixed(2)]})}
const pLen=p=>p[p.length-1][2];
function at(p,s){s=clamp(s,0,pLen(p));let i=1;while(i<p.length-1&&p[i][2]<s)i++;const A=p[i-1],B=p[i],k=(s-A[2])/((B[2]-A[2])||1);return[A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k,Math.atan2(B[1]-A[1],B[0]-A[0])]}
const P=(side,l)=>mkPath(l.map(([u,c])=>[uA(u),mir(side,c)]));
const sU=s=>G.dir>0?standA(s):L-standA(s);
function setP(f,p,rev){f.path=p;f.s=0;f.rev=rev?1:0;place(f)}
function place(f){const[a,c,h]=at(f.path,f.s);f.a=a;f.c=c;f.h=f.rev?h+Math.PI:h}
const parkC=f=>405-T(f).len/2;

// ---- weather ----
function genWx(){
 const w=[],m=G.date.m,cold=[2,2,5,8,12,16,18,18,14,10,5,2][m],r=G.day===1?.1:Math.random();
 let kind=r<.34?'fair':r<.52?'cloud':r<.68?'rain':r<.78?'fog':r<.88?'storm':r<.95?'wind':'snow';
 if(kind==='snow'&&cold>6)kind='rain';if(kind!=='snow'&&cold<=5&&Math.random()<.22)kind='snow';if(G.day===1)kind='fair';
 let wd=Math.random()<.65?rnd(220,300):rnd(40,120),front=G.day>1&&Math.random()<.45?Math.floor(rnd(9,18)):99,ws=kind==='wind'?rnd(20,30):kind==='fog'?3:rnd(6,14);
 const base=cold+rnd(-3,3)+(kind==='snow'?-4:0),h0=Math.floor(rnd(8,16)),sn=Math.floor(rnd(7,14));
 for(let h=0;h<25;h++){
  if(h===front)wd=(wd+rnd(130,200))%360;
  const x={wd:(wd+rnd(-12,12)+360)%360,ws:clamp(ws+rnd(-3,3),1,38),g:0,vis:9999,cl:'FEW035',p:'',tp:base+4*Math.sin((h-9)/24*6.283)};
  if(kind==='cloud')x.cl='BKN018';
  if(kind==='rain'&&h>=h0-4&&h<h0+5){x.p='RA';x.vis=5000;x.cl='OVC012'}
  if(kind==='fog'&&h>=4&&h<10){x.p='FG';x.vis=[600,450,300,250,500,900][h-4];x.cl='VV001';x.ws=2}
  if(kind==='storm'){x.cl='SCT025CB';if(h>=h0&&h<h0+2){x.p='TS';x.vis=3000;x.g=x.ws+18;x.cl='BKN015CB'}else if(h>=h0-1&&h<h0+4){x.p='RA';x.vis=6000}}
  if(kind==='wind')x.g=x.ws+rnd(8,14);
  if(kind==='snow'&&h>=sn&&h<sn+5){x.p='SN';x.vis=1400;x.cl='OVC008';x.tp=Math.min(x.tp,-1)}
  w.push(x)}
 G.wx=w;G.kind=kind}
function wxAt(t){const h=clamp(t/3600,0,23.99),i=Math.floor(h),k=h-i,A=G.wx[i],B=G.wx[i+1],dd=((B.wd-A.wd+540)%360)-180,q=(a,b)=>a+(b-a)*k;
 return{wd:(A.wd+dd*k+360)%360,ws:q(A.ws,B.ws),g:A.g?q(A.g,B.g||A.g):0,vis:A.vis===9999&&B.vis===9999?9999:q(A.vis,B.vis),cl:A.cl,p:A.p,tp:q(A.tp,B.tp)}}
const head=(w,d)=>w.ws*Math.cos((w.wd-(d>0?80:260))*Math.PI/180),cross=w=>Math.abs((w.g||w.ws)*Math.sin((w.wd-80)*Math.PI/180));
function metar(){const w=G.w,z=n=>String(Math.round(n)).padStart(2,'0'),tt=n=>(n<0?'M':'')+z(Math.abs(n));
 return`XHDB ${z(G.date.d)}${hm(G.t).replace(':','')}Z ${String((Math.round(w.wd/10)*10)||360).padStart(3,'0')}${z(w.ws)}${w.g?'G'+z(w.g):''}KT ${w.vis>=9000?'9999':String(Math.round(w.vis/50)*50).padStart(4,'0')} ${w.p==='TS'?'TSRA ':w.p?w.p+' ':''}${w.cl} ${tt(w.tp)}/${tt(w.tp-(w.p?1:4))} Q${G.q}`}
function minima(){return G.cat3?75:550}

// ---- contracts and schedule ----
function mkRot(n,ty,quiet){const o=[],turn=TYPES[ty].turn*60;
 for(let i=0;i<n;i++){let best=null;for(let k=0;k<(quiet?14:3);k++){let h=i/n*14+6.7+rnd(0,14/n);h=clamp(h,6.6,20.6);const s=Math.round(h*12)*300,l=load(s,s+turn);if(!best||l<best.l)best={s,l}}o.push(best.s);G._tmp=(G._tmp||[]).concat([[best.s,best.s+turn]])}
 G._tmp=null;return o.sort((a,b)=>a-b)}
function spans(){const o=[];for(const c of G.con){const tr=TYPES[c.ty].turn*60;for(const s of c.rot)o.push([s,s+tr]);if(c.night)o.push([0,c.night[0]],[c.night[1],86400])}return o.concat(G._tmp||[])}
function load(a,b){let m=0;const S=spans();for(let t=a;t<=b;t+=600)m=Math.max(m,S.filter(x=>x[0]<=t&&x[1]+600>t).length);return m}
const curve=()=>Array.from({length:38},(_,i)=>{const t=(5+i/2)*3600;return spans().filter(x=>x[0]<=t&&x[1]>t).length});
function addCon(al,ty,n,night,fee,days){const c={id:G.nid++,al,ty,fee,left:days,sat:62,n:0,ok:0,rot:[],night:null,no:100+Math.floor(rnd(800)),city:[]};
 c.rot=mkRot(n,ty);if(night)c.night=[Math.round(rnd(6.4,7.8)*12)*300,Math.round(rnd(20.8,22)*12)*300];
 c.city=[...Array(n+1)].map(()=>pick(T({ty}).code==='E'?FAR:NEAR));G.con.push(c);return c}
function genOffers(){G.off=G.off.filter(o=>--o.exp>0);
 while(G.off.length<3){const big=Math.random()<(G.rep>58?.4:.18),k=Object.keys(AIR).filter(x=>AIR[x].types.some(t=>(TYPES[t].code==='E')===big)),al=pick(k),ty=pick(AIR[al].types.filter(t=>(TYPES[t].code==='E')===big));
  const n=big?1+Math.floor(rnd(2.4)):2+Math.floor(rnd(3+G.rep/40));
  G.off.push({id:G.nid++,al,ty,n,night:!big&&Math.random()<.35,fee:+(rnd(.9,1.12)+G.rep/600-(G.fee-1)*.4).toFixed(2),days:8+Math.floor(rnd(14)),exp:3})}}
function accept(id,quiet){const i=G.off.findIndex(o=>o.id===id);if(i<0)return;const o=G.off[i];G.off.splice(i,1);
 const c=addCon(o.al,o.ty,0,o.night,quiet?+(o.fee*.88).toFixed(2):o.fee,o.days);c.rot=mkRot(o.n,o.ty,quiet);c.city=[...Array(o.n+1)].map(()=>pick(TYPES[o.ty].code==='E'?FAR:NEAR));c.from=G.day+1;
 log(`${AIR[o.al].n} signed. First flight tomorrow.`,'good')}
const turnValue=(ty,fee=1)=>{const t=TYPES[ty],e=t.code==='E',p=t.seat*.82;return(t.t*12+p*(e?27:18)+(t.seat?700+t.k*900:9500))*fee*G.fee+p*(5+G.shops*.6)};
const fits=(s,ty)=>G.st[s]>=(TYPES[ty].code==='E'?2:1);
function newFlight(c,i,sta,std,o={}){const t=TYPES[c.ty],r=Math.random(),late=r<.09?rnd(20,55):r<.2?rnd(8,20):rnd(-9,7);
 return Object.assign({id:G.nid++,con:c.id,al:c.al,ty:c.ty,cs:c.al+(c.no+i*2),city:c.city[i]||c.city[0],sta,std,eta:sta+late*60,st:'sch',stand:-1,side:0,pax:Math.round(t.seat*rnd(.68,.96)),air:0,shown:0,clr:0,fuel:rnd(24,42)*60,dist:25,pri:0,tasks:[],path:null,s:0,v:0,a:0,c:0,h:0,alt:0,dl:{},rdy:0,ga:0},o)}
function genDay(){G.fl=[];G.sq=[];
 for(const c of G.con){if(c.from&&c.from>G.day)continue;c.n=c.ok=0;
  c.rot.forEach((s,i)=>G.fl.push(newFlight(c,i+1,s,s+TYPES[c.ty].turn*60)));
  if(c.night){const m=newFlight(c,0,0,c.night[0],{am:1}),e=newFlight(c,c.rot.length+1,c.night[1],99e3,{pm:1,pax:Math.round(TYPES[c.ty].seat*.8)});e.city=m.city;
   const s=freeStand(m);if(s<0){log(`${m.cs} cancelled: no overnight stand`,'bad');c.sat-=10}else{m.stand=s;m.side=sideOf(s);G.fl.push(m);onStand(m,1)}G.fl.push(e)}}
 G.fl.sort((a,b)=>a.sta-b.sta)}
const OCC=['stand','ready','park'],COME=['app','roll','in'],GROUND=['roll','in','push','start','out','wait','line'];
const occ=s=>G.fl.find(f=>f.stand===s&&OCC.includes(f.st)),coming=(s,x)=>G.fl.find(f=>f!==x&&f.stand===s&&COME.includes(f.st));
function freeStand(f,now){let best=-1,bs=1e9;const big=T(f).code==='E';
 G.st.forEach((lv,s)=>{if(!lv||!fits(s,f.ty)||(sideOf(s)&&!G.east))return;if(now&&(occ(s)||coming(s,f)))return;
  let sc=(lv===2&&!big?50:0)+(sideOf(s)?G.sideBias||0:0);const e0=Math.max(f.eta,G.t);
  for(const g of G.fl)if(g!==f&&g.stand===s&&!['gone','sch','to','clb','out','wait','line','div','start','push'].includes(g.st)){
   const end=(g.pm?99e3:Math.max(g.std,G.t+300))+480,beg=g.st==='stand'||g.st==='ready'?0:g.eta;if(beg<(f.pm?99e3:f.std+480)&&end>e0)sc+=1000+(end-e0)/60}
  sc+=G.fl.filter(g=>g.side===sideOf(s)&&COME.includes(g.st)).length*8+Math.abs(s%8-3.5);
  if(sc<bs){bs=sc;best=s}});return best}
const onFieldE=()=>G.st.some(x=>x===2);

// ---- turnaround ----
function onStand(f,am){const t=T(f),k=t.k,w=G.w,cg=!t.seat,q=[];const add=(id,min,need,dep=[])=>q.push({k:id,d:min*60*rnd(.92,1.1),need,dep,p:0,st:0,u:0});
 f.st='stand';f.v=0;f.ata=G.t;f.side=sideOf(f.stand);
 if(f.am){f.a=standA(f.stand);f.c=mir(f.side,parkC(f));f.h=f.side?-Math.PI/2:Math.PI/2}
 if(!am){add('chock',2.5,'ramp');if(!cg)add('deb',7*k,null,['chock']);add('unl',(cg?22:9)*k,'ramp',['chock'])}
 if(f.pm){f.tasks=q;return}
 const a=am?[]:cg?['chock']:['deb'];
 add('fuel',12*k,'fuel',a);if(!cg){if(!am)add('clean',8*k,'clean',a);add('cater',9*k,'cater',a)}
 add('load',(cg?26:10)*k,'ramp',am?[]:['unl']);
 const b=q.filter(x=>['fuel','clean','cater'].includes(x.k)).map(x=>x.k);
 if(!cg)add('board',14*k,null,b);
 const last=cg?['fuel','load']:['board','load'];
 if(w.tp<=1.5||w.p==='SN'){add('ice',6*k,'ice',[...last]);last.push('ice')}
 add('tug',1.2,'tug',last);f.tasks=q}
const OFF={ramp:[-13,58],fuel:[15,46],cater:[13,14],clean:[-15,16],tug:[0,-7],ice:[-24,34]};
function vPath(u,a,c){const s0=u.c>MID?1:0,s1=c>MID?1:0,r=x=>mir(x,418),p=[[u.a,u.c],[u.a,r(s0)]];if(s0!==s1)p.push([2040,r(s0)],[2040,r(s1)]);p.push([a,r(s1)],[a,c]);u.path=mkPath(p,8);u.s=0}
const home=u=>{const k=Object.keys(UNIT).indexOf(u.ty);return[1960+(u.id%4)*13,438+k*14]};
function rampClosed(){return G.w.p==='TS'}
function stepStand(f,dt){let all=true;
 for(const t of f.tasks){if(t.st===3)continue;all=false;
  const ready=t.dep.every(d=>f.tasks.find(x=>x.k===d).st===3);if(!ready)continue;
  if(t.st===0){t.rq=t.rq||G.t;if(!t.need)t.st=2;else{const c=UCODE[t.need];f.dl[c]=(f.dl[c]||0)+dt;continue}}
  if(t.st===2){const out=!['deb','clean','board'].includes(t.k);
   if(out&&rampClosed()){f.dl[77]=(f.dl[77]||0)+dt;continue}
   let r=1;if(G.slow&&t.need)r*=.8;if(t.k==='fuel'&&G.fuelSlow>G.t)r*=.65;if(f.pri&&t.need)r*=1.12;
   if(t.k==='board'){const cap=t.d*(f.air/f.pax);if(t.p>=cap-.01){f.dl[85]=(f.dl[85]||0)+dt;if(G.t>f.std+720&&f.air<f.pax){const m=Math.round(f.pax-f.air);f.miss=m;f.pax-=m;f.air=f.pax;G.sq=G.sq.filter(q=>q[0]!==f.id);pay('comp',-m*140);rep(-.4);log(`${f.cs} closed the doors without ${m} passengers still in security`,'bad')}continue}t.p=Math.min(cap,t.p+dt*r)}
   else t.p+=dt*r;
   if(t.p>=t.d-.01){t.st=3;if(t.u&&t.k!=='tug'){const u=G.un.find(x=>x.id===t.u);if(u)u.job=null}}}}
 if(all){if(f.pm){f.st='park';return}f.st='ready';f.rdy=G.t}}
function dispatch(){const req=[];for(const f of G.fl)if(f.st==='stand')for(const t of f.tasks)if(t.st===0&&t.need&&t.rq)req.push([f,t]);
 req.sort((x,y)=>(y[0].pri-x[0].pri)||(x[0].std-y[0].std));
 for(const[f,t]of req){let b=null,bd=1e9;const[oa,oc]=OFF[t.need],a=f.a+oa,c=mir(f.side,405-oc);
  for(const u of G.un)if(u.ty===t.need&&!u.job&&!(u.down>G.t)){const d=Math.abs(u.a-a)+Math.abs(u.c-c);if(d<bd){bd=d;b=u}}
  if(b){t.st=1;t.u=b.id;b.job=[f.id,t.k];b.home=0;vPath(b,a,c)}}}
function stepUnits(dt){for(const u of G.un){
 if(u.path){u.s+=9*dt;const e=pLen(u.path);[u.a,u.c,u.h]=at(u.path,u.s);if(u.s>=e){u.path=null;if(u.job){const f=fl(u.job[0]),t=f&&f.tasks.find(x=>x.k===u.job[1]);if(t&&t.st===1)t.st=2;else if(!t)u.job=null}}}
 else if(!u.job&&!u.home){const[a,c]=home(u);u.idle=(u.idle||0)+dt;if(u.idle>90){u.idle=0;u.home=1;vPath(u,a,c)}}}}

// ---- runway and taxi ----
const isBig=f=>T(f).cat==='H';
const sepNM=(a,b)=>isBig(a)?(isBig(b)?4:5):3;
function busy(side,x){if(G.closed[side]>G.t)return'closed';for(const f of G.fl){if(f===x||f.side!==side)continue;if(f.st==='line')return f.cs;if(f.st==='to'&&!f.alt)return f.cs;if(f.st==='roll')return f.cs}return''}
const nearApp=(side)=>G.fl.reduce((m,f)=>f.st==='app'&&f.side===side?Math.min(m,f.dist):m,99);
function appBlock(f){ // reason an arrival cannot start the approach, or ''
 const w=G.w,s=f.stand;if(G.pend)return'Runway change in progress';
 if(s<0)return'No stand assigned';if(occ(s))return`Stand ${sName(s)} occupied`;if(coming(s,f))return`Stand ${sName(s)} taken by another arrival`;
 const side=sideOf(s);if(G.closed[side]>G.t+200)return`Runway closed until ${hm(G.closed[side])}`;
 if(w.vis<minima())return`Visibility ${Math.round(w.vis)} m, below ${minima()} m minima`;
 if(head(w,G.dir)<-10)return'Tailwind over 10 kt, change runway';if(G.snow>.7)return'Runway needs snow clearing';if(w.p==='TS'&&(w.g||0)>42)return'Storm over the field';
 let far=-1,l=null;for(const g of G.fl)if(g.st==='app'&&g.side===side&&g.dist>far){far=g.dist;l=g}
 if(l){let need=Math.max(sepNM(l,f),G.gap);if(w.vis<1500)need=Math.max(need,6);if(f.dist-far<need)return`Spacing ${Math.max(0,f.dist-far).toFixed(1)} of ${need} NM behind ${l.cs}`}
 return''}
function depBlock(f,safe){const w=G.w,b=busy(f.side);if(b)return b==='closed'?`Runway closed until ${hm(G.closed[f.side])}`:`Runway occupied by ${b}`;
 if(w.vis<125)return'Below take-off minima';if(G.snow>.7)return'Runway needs snow clearing';if(w.p==='TS'&&w.g>40)return'Storm over the field';
 const ld=G.ld[f.side];if(ld){const n=ld.h&&!isBig(f)?120:60;if(G.t-ld.t<n)return`Wake separation, ${Math.ceil(n-(G.t-ld.t))} s`}
 const n=nearApp(f.side);if(n<(safe?3.2:1.4))return`Arrival at ${n.toFixed(1)} NM`;return''}
function pushBlock(f){if(G.pend)return'Runway change in progress';if(rampClosed())return'Ramp closed, lightning';
 const u0=sU(f.stand);for(const g of G.fl)if(g!==f&&g.side===f.side&&GROUND.includes(g.st)&&g.c&&Math.abs(mir(g.side,g.c)-290)<52){const du=(G.dir>0?g.a:L-g.a)-u0;if(du>-95&&du<190)return`Taxilane blocked by ${g.cs}`}
 const q=G.fl.filter(g=>g.side===f.side&&['push','start','out','wait'].includes(g.st)).length;if(q>=9)return'Departure queue full';return''}
function goPush(f){const U=sU(f.stand);setP(f,P(f.side,[[U,parkC(f)],[U,290],[U+45,290]]),1);f.st='push';f.v=0;offBlock(f)}
function offBlock(f){const d=(G.t-f.std)/60,c=G.con.find(x=>x.id===f.con);f.off=G.t;f.delay=d;G.dep++;G.paxd+=f.pax;
 const ok=d<=15;if(ok)G.ok++;if(c){c.n++;if(ok){c.ok++;c.sat=clamp(c.sat+.9,0,100)}else c.sat=clamp(c.sat-Math.min(7,d/11),0,100)}
 rep(ok?.09:-Math.min(.8,d/90));
 if(!ok){let b='89',m=0;const late=Math.max(0,(f.ata||0)-f.sta);const x={...f.dl,93:late};for(const k in x)if(x[k]>m){m=x[k];b=k}f.code=b;G.codes[b]=(G.codes[b]||0)+d;log(`${f.cs} ${Math.round(d)} min late: ${DCODE[b].toLowerCase()} (${b})`,'bad');if(d>120)pay('comp',-f.pax*45)}
 const t=T(f),e=t.code==='E',fee=(c?c.fee:1)*G.fee;pay('pax',f.pax*(e?27:18)*fee);pay('hand',(t.seat?700+t.k*900:9500)*fee);pay('retail',f.pax*(5+G.shops*.6)*(G.wait>25?.6:1))}
function blocked(f){const hx=Math.cos(f.h),hy=Math.sin(f.h);for(const g of G.fl){if(g===f||g.side!==f.side||!GROUND.includes(g.st))continue;const dx=g.a-f.a,dy=g.c-f.c,d=Math.hypot(dx,dy);if(d>(T(f).len+T(g).len)/2+26||d<1)continue;
  if(dx*hx+dy*hy>d*.55){const back=-(dx*Math.cos(g.h)+dy*Math.sin(g.h))>d*.55;if(back&&f.id<g.id)continue;return g}}return null}
// true only when a chain of waiting aircraft closes on itself, so real queues never pass through each other
function loop(g,f){for(let i=0;i<12&&g;i++){if(g===f)return true;if(!['roll','in','out'].includes(g.st))return false;g=blocked(g)}return false}
function taxi(f,dt,top){const left=pLen(f.path)-f.s;let v=top;
 const n=at(f.path,f.s+22),turn=Math.abs(Math.atan2(Math.sin(n[2]-(f.rev?f.h+Math.PI:f.h)),Math.cos(n[2]-(f.rev?f.h+Math.PI:f.h))));if(turn>.25)v=Math.min(v,5.5);
 if(left<60&&f.st==='in')v=Math.min(v,Math.max(1.4,left/12));
 const b=f.st==='push'?null:blocked(f);f.hold=b?b.cs:'';if(b){f.stuck=loop(b,f)?(f.stuck||0)+dt:0;if(f.stuck<60)v=0;else if(f.stuck>110)f.stuck=0}else f.stuck=0;
 f.v+=clamp(v-f.v,-1.6*dt,.8*dt);if(f.v<0)f.v=0;f.s+=f.v*dt;place(f);return f.s>=pLen(f.path)-.3}
function goAround(f,why){f.st='inb';f.dist=17;f.ga++;f.alt=0;G.gas++;if(!G.auto.arr)f.clr=0;const c=G.con.find(x=>x.id===f.con);if(c)c.sat=clamp(c.sat-1.5,0,100);log(`${f.cs} going around: ${why}`,'bad')}
function divert(f){f.st='div';G.divs++;pay('comp',-(8000+f.pax*60));rep(-2);const c=G.con.find(x=>x.id===f.con);if(c)c.sat=clamp(c.sat-9,0,100);log(`${f.cs} diverted, out of holding fuel`,'bad')}
function stepFlight(f,dt){const t=T(f);switch(f.st){
 case'sch':if(G.t>=f.eta-800){f.st='inb';f.dist=25;if(G.auto.stand&&f.stand<0)f.stand=freeStand(f)}break;
 case'inb':case'hold':{
  if(f.st==='inb'){f.dist-=230/3600*dt;if(f.dist<=10){f.dist=10;f.st='hold';f.hs=G.t}}
  if(f.st==='hold'){
   if(G.auto.stand&&(f.stand<0||occ(f.stand)||coming(f.stand,f))){const s=freeStand(f,1);if(s>=0)f.stand=s}
   if((G.auto.arr||f.clr)&&!appBlock(f)){const mine=x=>x.pri*1e6-x.hs;const rival=G.fl.find(g=>g!==f&&g.st==='hold'&&(G.auto.arr||g.clr)&&mine(g)>mine(f)&&!appBlock(g)&&sideOf(g.stand)===sideOf(f.stand));
    if(!rival){f.st='app';f.side=sideOf(f.stand);f.v=0;f.sh=0;break}}
   f.fuel-=dt;if(f.fuel<600&&!f.min){f.min=1;f.pri=1;log(`${f.cs} declares minimum fuel, about 10 min left in the hold`,'bad');G.alert=1}
   if(f.fuel<=0)divert(f)}break}
 case'app':{const kt=f.dist>4?165:t.prop?120:140;f.dist-=kt/3600*dt;f.alt=Math.max(0,f.dist*97);const u=300-f.dist*NM;f.a=uA(u);f.c=mir(f.side,0);f.h=G.dir>0?0:Math.PI;
  if(f.dist<1&&!f.sh){f.sh=1;const w=G.w;if(cross(w)>33&&Math.random()<.5)return goAround(f,'crosswind out of limits');if(w.vis<minima())return goAround(f,'runway not in sight at minima');if(w.p==='TS'&&Math.random()<.35)return goAround(f,'windshear')}
  if(f.dist<.45&&f.dist>.1){const b=busy(f.side,f);if(b)return goAround(f,b==='closed'?'runway closed':`${b} still on the runway`)}
  if(f.dist<=0){f.st='roll';f.alt=0;const E=EXU[(isBig(f)||(G.w.p&&G.w.p!=='FG'))?1:0],U=sU(f.stand);
   const l=[[300,0],[E,0],[E,180]];if(E>1960)l.push([1960,180]);l.push([1960,290],[U,290],[U,parkC(f)]);setP(f,P(f.side,l));f.ex=E-300;f.v=t.vt;pay('land',t.t*12*((G.con.find(x=>x.id===f.con)||{fee:1}).fee)*G.fee);
   if(f.emg){G.closed[f.side]=G.t+720;log(`${f.cs} is down safely. Fire crews following, runway closed for inspection`,'good');rep(3)}}break}
 case'roll':{const rem=f.ex-25-f.s;if(rem>0){const vm=Math.sqrt(100+2*1.55*rem);f.v=Math.min(f.v,vm);f.v=Math.max(10,f.v-.4*dt);f.s+=f.v*dt;place(f)}else{taxi(f,dt,9);if(Math.abs(mir(f.side,f.c))>80+t.len/4)f.st='in'}break}
 case'in':if(taxi(f,dt,10))onStand(f);break;
 case'stand':stepStand(f,dt);break;
 case'ready':{if(G.t<f.std-180)break;const b=pushBlock(f);if((G.auto.dep||f.clr)&&!b){f.clr=0;goPush(f)}else if(G.t>f.std){const k=rampClosed()?77:89;f.dl[k]=(f.dl[k]||0)+dt}break}
 case'push':{const u=G.un.find(x=>x.job&&x.job[0]===f.id);if(taxi(f,dt,1.7)){f.st='start';f.tm=G.t+rnd(55,90);if(u)u.job=null}else if(u){u.path=null;u.a=f.a+Math.cos(f.h)*(t.len/2+4);u.c=f.c+Math.sin(f.h)*(t.len/2+4);u.h=f.h}break}
 case'start':if(G.t>f.tm){const U=sU(f.stand);f.v=0;setP(f,P(f.side,[[U+45,290],[1040,290],[1040,180],[60,180],[60,82]]));f.st='out'}break;
 case'out':if(taxi(f,dt,9)){f.st='wait';f.v=0;f.ws=G.t}break;
 case'wait':if((G.auto.dep||f.clr)&&!depBlock(f,G.auto.dep)){f.clr=0;f.st='line';setP(f,P(f.side,[[60,82],[60,0],[190,0]]))}break;
 case'line':if(taxi(f,dt,8)&&!G.hl){f.st='to';f.v=3;f.u=190;f.alt=0;G.ld[f.side]={t:G.t,h:isBig(f)};f.air=1;f.snd=1}break;
 case'to':{f.v+=(isBig(f)?1.75:2.2)*dt;f.v=Math.min(f.v,t.vr+18);f.u+=f.v*dt;if(f.v>t.vr)f.alt+=11*dt;f.a=uA(f.u);f.c=mir(f.side,0);f.h=G.dir>0?0:Math.PI;if(f.u>L+(G.demo?6e4:4500))f.st='gone';break}}}

// ---- tower automation ----
function towerAuto(){const w=G.w;
 if(G.auto.arr){const q=G.fl.filter(f=>['out','wait'].includes(f.st)).length;G.gap=q>3?7:q>0?6:4;
  if(!G.pend&&head(w,G.dir)<-6)askChange();if(G.snow>.45&&!G.pend)for(let s=0;s<=(G.east?1:0);s++)if(G.closed[s]<G.t&&!busy(s)&&nearApp(s)>8){sweep(s);break}}
 if(G.pend&&!G.fl.some(f=>['app','roll','in','push','start','out','wait','line','to'].includes(f.st)&&!(f.st==='to'&&f.alt))){G.dir*=-1;G.pend=0;log(`Runway ${rwyName(0)} now in use`,'good')}}
function askChange(){if(G.pend)return;G.pend=1;log(`Changing to runway ${rwyName(0,-G.dir)}. Approaches and pushbacks stop until traffic clears`)}
function sweep(s){if(G.closed[s]>G.t||busy(s))return;G.closed[s]=G.t+720;G.swept=G.t+700;pay('winter',-6500);log(`Runway ${rwyName(s)} closed 12 min for snow clearing`)}

// ---- terminal ----
const cdf=x=>{x=clamp(x,0,1);return x<.4?x*x/.4:1-(1-x)*(1-x)/.6};
const paxShow=(f,t)=>f.pax*cdf((7500-(f.std-t))/5000);
function demand(t0,t1){let n=0;for(const f of G.fl)if(!f.pm&&f.st!=='div'&&T(f).seat)n+=Math.max(0,paxShow(f,t1)-paxShow(f,t0));return n}
function stepTerm(dt){for(const f of G.fl){if(f.pm||f.off||!T(f).seat||f.st==='div')continue;const n=paxShow(f,G.t)-f.shown;if(n>.5){f.shown+=n;G.sq.push([f.id,n])}else if(f.std-G.t<2500&&f.shown<f.pax){const m=f.pax-f.shown;f.shown=f.pax;if(m>0)G.sq.push([f.id,m])}}
 const down=(G.laneDown>G.t?1:0),q=G.sq.reduce((s,x)=>s+x[1],0);
 if(G.auto.lane)G.open=clamp(Math.ceil((demand(G.t,G.t+1800)*2+q*1.5)/165),1,G.lanes);
 const on=G.secStop>G.t?0:Math.max(0,Math.min(G.open,G.lanes-down));let cap=on*165/3600*dt;G.qn=q;G.on=on;G.wait=on?q/(on*165)*60:q?99:0;G.maxw=Math.max(G.maxw,G.wait<99?G.wait:0);
 while(cap>0&&G.sq.length){const x=G.sq[0],m=Math.min(cap,x[1]),f=fl(x[0]);x[1]-=m;cap-=m;if(f&&!f.off)f.air=Math.min(f.pax,f.air+m);if(x[1]<.01){G.sq.shift();if(f&&f.shown>=f.pax-.01&&!G.sq.some(y=>y[0]===f.id))f.air=f.pax}}
 pay('sec',-G.open*140/3600*dt);if(G.wait>30)rep(-.012*dt/60)}

// ---- events ----
const EV={
 bird:{t:'Bird strike reported',ok:()=>1,mk:()=>({}),x:()=>'A departing crew reports a bird strike on rotation. There may be debris on the runway.',o:[['Inspect now','Runway closed 8 min',()=>{G.closed[0]=Math.max(G.closed[0],G.t+480);log('Runway inspection under way')}],['Stay open','Small chance of tyre damage',()=>{if(Math.random()<.28){pay('comp',-85e3);G.closed[0]=G.t+1500;rep(-4);log('Debris cut a tyre. Runway closed 25 min and a claim paid','bad')}else log('No debris found on the scheduled check')}]]},
 xray:{t:'X-ray machine fault',ok:()=>G.lanes>1,mk:()=>({}),x:()=>'One security lane has failed its image test and is out of use.',o:[['Call out engineer, $6k','Back in 10 min',()=>{pay('maint',-6e3);G.laneDown=G.t+600}],['Wait for day shift','Lane down 90 min',()=>{G.laneDown=G.t+5400}]]},
 med:{t:'Medical on board',ok:()=>G.fl.some(f=>['inb','hold'].includes(f.st)&&!f.pri),mk:()=>({f:G.fl.find(f=>['inb','hold'].includes(f.st)&&!f.pri).id}),x:d=>`${(fl(d.f)||{}).cs} has a passenger with chest pain and asks for priority.`,o:[['Give priority','Moves to the front of the arrivals',d=>{const f=fl(d.f);if(f){f.pri=1;f.clr=1}rep(1);log('Ambulance meeting the aircraft','good')}],['Keep sequence','Reputation will suffer',()=>rep(-4)]]},
 tug:{t:'Vehicle breakdown',ok:()=>G.un.some(u=>!u.job&&!u.down),mk:()=>({u:pick(G.un.filter(u=>!u.job&&!u.down)).id}),x:d=>`A ${UNIT[G.un.find(u=>u.id===d.u).ty].n.toLowerCase()} has gone unserviceable.`,o:[['Hire a replacement, $5k','No downtime',()=>pay('maint',-5e3)],['Repair in the workshop','Out for 2 h 30',d=>{const u=G.un.find(u=>u.id===d.u);if(u)u.down=G.t+9000}]]},
 pay:{t:'Handlers want overtime',ok:()=>!G.slow&&G.t<13*3600,mk:()=>({}),x:()=>'The ramp union says today is short-staffed and asks for an overtime payment.',o:[['Pay $18k','Normal pace',()=>pay('staff',-18e3)],['Refuse','Ground tasks 20% slower today',()=>{G.slow=1}]]},
 fuel:{t:'Fuel delivery late',ok:()=>!(G.fuelSlow>G.t),mk:()=>({}),x:()=>'The morning fuel train is stuck. The tank farm is low.',o:[['Truck it in, $22k','No impact',()=>pay('maint',-22e3)],['Ration','Refuelling 35% slower for 3 h',()=>{G.fuelSlow=G.t+10800}]]},
 emg:{t:'Hydraulic failure inbound',ok:()=>G.fl.some(f=>['inb','hold'].includes(f.st)&&!f.pri),mk:()=>({f:G.fl.find(f=>['inb','hold'].includes(f.st)&&!f.pri).id}),x:d=>`${(fl(d.f)||{}).cs} declares PAN PAN with a hydraulic failure and wants your runway with fire cover.`,o:[['Accept the aircraft','Priority, then runway closed 12 min',d=>{const f=fl(d.f);if(f){f.pri=1;f.clr=1;f.emg=1}log('Fire crews at standby')}],['Send to alternate','Counts as a diversion',d=>{const f=fl(d.f);if(f&&['inb','hold'].includes(f.st))divert(f)}]]},
 conn:{t:'Connecting passengers running late',ok:()=>G.fl.some(f=>f.st==='stand'&&!f.pm&&f.std-G.t<1500&&T(f).seat),mk:()=>({f:G.fl.find(f=>f.st==='stand'&&!f.pm&&f.std-G.t<1500&&T(f).seat).id}),x:d=>`14 passengers for ${(fl(d.f)||{}).cs} are off a late flight. The airline asks you to hold.`,o:[['Hold 10 minutes','Airline is grateful',d=>{const f=fl(d.f),b=f&&f.tasks.find(t=>t.k==='board');if(b&&b.st<3)b.d+=600;const c=f&&G.con.find(c=>c.id===f.con);if(c)c.sat=clamp(c.sat+5,0,100)}],['Go without them','Keeps the slot',d=>{const f=fl(d.f),c=f&&G.con.find(c=>c.id===f.con);if(c)c.sat-=2.5}]]},
 bag:{t:'Unattended bag at security',ok:()=>G.qn>10,mk:()=>({}),x:()=>'A rucksack has been left beside the search area.',o:[['Clear the hall','Security stops for 15 min',()=>{G.secStop=G.t+900;log('Security hall cleared as a precaution')}],['Local cordon','One in five chance of a fine',()=>{if(Math.random()<.2){pay('comp',-55e3);rep(-5);log('Regulator fines the airport for the cordon decision','bad')}else log('Owner found. Bag removed','good')}]]}};
function stepEvents(){if(G.ev||G.t<G.nextEv)return;G.nextEv=G.t+rnd(2.2,5)*3600;if(G.t<6.3*3600||G.t>21*3600)return;const k=pick(Object.keys(EV).filter(k=>EV[k].ok()));G.ev={k,d:EV[k].mk(),t:G.t}}
function answer(i){const e=G.ev;if(!e)return;G.ev=null;EV[e.k].o[i][2](e.d)}

// ---- goals ----
const GOALS=[
 ['On time, first time','Finish a day with 80% of departures within 15 minutes',100e3,()=>G.last&&G.last.dep>5&&G.last.otp>=80],
 ['Busy little airport','Handle 25 departures in a day',150e3,()=>G.dep>=25],
 ['Heavy metal','Turn round a wide-body aircraft',200e3,()=>G.fl.some(f=>f.off&&T(f).code==='E')],
 ['Good name','Reach a reputation of 70',200e3,()=>G.rep>=70],
 ['Terminal hum','Send off 6,000 passengers in a day',300e3,()=>G.paxd>=6000],
 ['Two runways','Open the east complex',250e3,()=>G.east],
 ['Hub','Handle 80 departures in a day, 80% on time',500e3,()=>G.last&&G.last.dep>=80&&G.last.otp>=80]];
function checkGoals(){const g=GOALS[G.goal];if(g&&g[3]()){G.goal++;pay('grant',g[2]);log(`Goal met: ${g[0]}. Grant of ${money(g[2])}`,'good')}}

// ---- building ----
function buyUnit(ty){const p=UNIT[ty].buy;if(G.cash<p)return;pay('build',-p);const u={id:G.nid++,ty,job:null,path:null,s:0,h:0,home:1,down:0,a:0,c:0};[u.a,u.c]=home(u);G.un.push(u)}
function sellUnit(ty){const u=G.un.filter(u=>u.ty===ty);if(u.length<2)return;const x=u.find(v=>!v.job);if(!x)return;G.un=G.un.filter(v=>v!==x);pay('sale',UNIT[ty].buy*.5)}
function build(k,s){const p=PRICE[k];if(G.cash<p)return false;if(k==='stand'){if(G.st[s])return;G.st[s]=1}else if(k==='wide'){if(G.st[s]!==1)return;G.st[s]=2}else if(k==='lane')G.lanes++;else if(k==='shop')G.shops++;else if(k==='cat3'){if(G.cat3)return;G.cat3=1}else if(k==='east'){if(G.east)return;G.east=1;G.st[8]=G.st[9]=1;G.st[10]=2}pay('build',-p);log({stand:`Stand ${sName(s)} opened`,wide:`Stand ${sName(s)} now takes wide-bodies`,lane:'New security lane installed',shop:'New shop open airside',cat3:'Cat III landing system live: arrivals down to 75 m visibility',east:'East runway and three stands open'}[k],'good');return true}
function loan(x){if(x>0){x=Math.min(x,3e6-G.debt);if(x<=0)return;G.debt+=x;G.cash+=x}else{x=Math.min(-x,G.debt,G.cash);if(x<=0)return;G.debt-=x;G.cash-=x}}

// ---- day cycle ----
const DIM=[31,28,31,30,31,30,31,31,30,31,30,31],MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function startDay(){Object.assign(G,{t:5*3600,dep:0,ok:0,paxd:0,gas:0,divs:0,codes:{},rev:{},cost:{},closed:[0,0],ld:[null,null],pend:0,slow:0,fuelSlow:0,laneDown:0,secStop:0,snow:0,swept:0,ev:null,nextEv:rnd(6.6,8.5)*3600,maxw:0,wait:0,qn:0,gap:4,report:0});
 G.q=Math.round(rnd(996,1030));genWx();G.w=wxAt(G.t);G.dir=head(G.w,1)>=0?1:-1;
 for(const u of G.un){u.job=null;u.path=null;u.down=0;u.home=1;[u.a,u.c]=home(u)}genDay()}
function endDay(){for(const f of G.fl)if(!f.off&&!f.pm&&f.st!=='div'){log(`${f.cs} cancelled at close of day`,'bad');pay('comp',-f.pax*70);const c=G.con.find(x=>x.id===f.con);if(c)c.sat=clamp(c.sat-10,0,100)}
 let un=0;for(const u of G.un)un+=UNIT[u.ty].day;pay('staff',-un);pay('fixed',-(13e3+G.st.filter(x=>x).length*600+G.shops*400+(G.east?14e3:0)));if(G.debt)pay('int',-G.debt*.0012);
 const sum=o=>Object.values(o).reduce((a,b)=>a+b,0),op=sum(G.rev)-(G.rev.grant||0)-(G.rev.sale||0),oc=sum(G.cost)-(G.cost.build||0);
 G.last={day:G.day,dep:G.dep,otp:G.dep?Math.round(G.ok/G.dep*100):0,pax:G.paxd,profit:op-oc,rev:{...G.rev},cost:{...G.cost},codes:{...G.codes},gas:G.gas,divs:G.divs,maxw:G.maxw,lost:[]};
 for(const c of[...G.con]){if(c.from>G.day)continue;c.left--;c.sat=clamp(c.sat-(G.fee-1)*4,0,100);if(c.sat<22||(c.left<=0&&c.sat<45)){G.con=G.con.filter(x=>x!==c);G.last.lost.push(AIR[c.al].n);rep(-3)}else if(c.left<=0)c.left=14}
 G.hist.push({d:G.day,p:Math.round(op-oc),o:G.last.otp,n:G.dep});if(G.hist.length>40)G.hist.shift();checkGoals();G.report=1;G.last.cash=G.cash;if(G.cash<-400e3)G.over=1}
function nextDay(){G.day++;G.date.d++;if(G.date.d>DIM[G.date.m]){G.date.d=1;G.date.m=(G.date.m+1)%12}startDay();genOffers();log(`Day ${G.day} begins`)}
function newGame(manual){G={v:1,nid:1,day:1,date:{d:3,m:10},cash:900e3,debt:0,rep:50,fee:1,goal:0,st:[1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0],east:0,cat3:0,lanes:3,open:2,shops:2,un:[],con:[],off:[],hist:[],log:[],fl:[],auto:{arr:!manual,dep:!manual,stand:true,lane:true},last:null};
 G.t=0;G.w={};for(const[t,n]of Object.entries({ramp:3,fuel:2,cater:2,clean:2,tug:2,ice:1}))for(let i=0;i<n;i++)G.un.push({id:G.nid++,ty:t,job:null,path:null,s:0,h:0,home:1,down:0,a:0,c:0});
 addCon('KSA','A20N',4,1,1.05,30);addCon('NRL','AT76',5,1,1,30);addCon('SLA','B738',3,0,1.05,24);startDay();genOffers();log('Welcome to Halden Bay. First departures push around 06:30')}
let acc=0;
function step(dt){G.t+=dt;G.w=wxAt(G.t);
 if(G.w.p==='SN')G.snow=Math.min(1,G.snow+dt/3600*.35);if(G.swept&&G.t>G.swept){G.snow=0;G.swept=0}else if(G.w.tp>2)G.snow=Math.max(0,G.snow-dt/7200);
 towerAuto();for(const f of G.fl)stepFlight(f,dt);dispatch();stepUnits(dt);
 acc+=dt;if(acc>=10){stepTerm(acc);acc=0;stepEvents();if(!G.report)checkGoals()}
 if(G.demo)return;const left=G.fl.some(f=>!['gone','div','park'].includes(f.st));if(G.t>=86000||(G.t>22.2*3600&&!left))endDay()}
function hint(f){switch(f.st){case'sch':return'Scheduled';case'inb':return`Inbound, ${f.dist.toFixed(0)} NM`;case'hold':return'Holding at 10 NM';case'app':return`Final, ${f.dist.toFixed(1)} NM`;case'roll':return'Landing roll';case'in':return f.hold?`Taxiing in, behind ${f.hold}`:'Taxiing in';case'stand':{const t=f.tasks.filter(t=>t.st===2||t.st===1).map(t=>TASK[t.k]);return t[0]||'Waiting for a crew'}case'ready':return G.t<f.std-180?'Ready early':'Ready to push';case'push':return'Pushing back';case'start':return'Starting engines';case'out':return f.hold?`Taxiing out, behind ${f.hold}`:'Taxiing out';case'wait':return'Holding short';case'line':return'Lining up';case'to':return f.alt?'Airborne':'Take-off roll';case'gone':return'Departed';case'park':return'Parked overnight';case'div':return'Diverted'}return''}
