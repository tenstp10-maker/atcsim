import cv2,numpy as np,json,math,pickle,networkx as nx
from vec import *
M_=cv2.imread('M17.jpg')
def ck(im,x,y):return im[y,x]
cols={'apron':ck(N,1000,430),'term':M_[440,700],'wood':ck(S,250,560),'grassN':ck(N,450,400),'bldg':ck(N,1455,540),'road':ck(N,580,150),'red':np.array([160,146,232]),'park':ck(N,700,400),'land':ck(S,600,560)};print({k:v.tolist() for k,v in cols.items()})
def mask(c,t=8,close=5,open_=3,src=mos):
    m=(np.abs(src.astype(int)-np.array(c)).max(2)<=t).astype(np.uint8)*255
    if close:m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(close,close)))
    if open_:m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(open_,open_)))
    return m
def polys(m,mn=150,eps=.8,s=MP,ox=X0,oy=Y0,fill=0):
    if fill:
        c,l,st,_=cv2.connectedComponentsWithStats(cv2.bitwise_not(m))
        for i in range(1,c):
            if st[i,4]<fill:m[l==i]=255
    m=cv2.GaussianBlur(m,(0,0),1.1);_,m=cv2.threshold(m,127,255,0);cs,h=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);O=[]
    for c in cs:
        if cv2.contourArea(c)<mn:continue
        a=cv2.approxPolyDP(c,eps,True)[:,0]
        if len(a)>2:O.append([round(v) for p in a for v in (p[0]*s+ox+s/2,p[1]*s+oy+s/2)])
    return O
L={}
L['wood']=polys(mask(cols['wood'],12,7,5),400,2.2,fill=400)
ap=mask([227,221,222],6,9,5);full=cv2.bitwise_or(ap,0);
L['grass']=polys(mask(cols['grassN'],10,7,3),120,1.1,fill=260)
L['apron']=polys(cv2.morphologyEx(ap,cv2.MORPH_CLOSE,np.ones((13,13),np.uint8)),400,1.6,fill=900)
L['taxi']=polys(cv2.imread('taxi.png',0),200,.8)
L['bldg']=polys(mask(cols['bldg'],5,3,3),60,1.2)
L['road']=polys(cv2.bitwise_or(mask(cols['road'],12,7,3),mask(cols['red'],22,7,3)),250,1.2,fill=200)
L['lot']=polys(mask(cols['park'],3,7,5),350,1.6,fill=300)
# terminal at 1 m
M=cv2.imread('M17.jpg');E=cv2.imread('E17.jpg');fM=frame(M,39.179,-76.669,17);fE=frame(E,39.183,-76.668,17)
tx0,ty0,tw,th=-420,-900,1000,1100
def w1(img,f):
    m_,cx,cy,x0,y0=f[1:];A=np.float32([[1/m_,0,(tx0-x0)/m_+cx],[0,1/m_,(ty0-y0)/m_+cy]]);return cv2.warpAffine(img,A,(tw,th),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
def bl(im):
    im=im.copy();im[:46]=0;im[:390,:282]=0;im[:330,1486:]=0;im[776:,1168:]=0;return im
A=w1(bl(M),fM);B_=w1(E,fE);t=np.where((A.sum(2)>30)[...,None],A,B_);cv2.imwrite('term.png',t);tc=M[440,700];tm=mask(tc,9,9,5,t);
n_,l_,st_,_=cv2.connectedComponentsWithStats(tm);big=1+np.argsort(-st_[1:,4])[:3];print(st_[big])
L['term']=polys(np.where(np.isin(l_,big),255,0).astype(np.uint8),900,1.0,1,tx0,ty0,fill=2500)
print({k:(len(v),sum(map(len,v))) for k,v in L.items()})
# ---- gates (M17 pixel positions read off the map) ----
q=lambda x,y:((x-760.5)*1.15654+0,(y-418)*1.15654-222.06)
q2=lambda x,y:q(x+74.6,y-384)
d=np.array([.584,.812]);nW=np.array([-.812,.584]);nE=-nW
G8=[]
def side(names,pts,ax0,axd,nrm,half,pitch=41,tip=None,rot=0,conv=q):
    a=np.array(conv(*ax0));u=np.array(axd,float);u/=np.linalg.norm(u);n=np.array(nrm,float);n/=np.linalg.norm(n)
    s=[float((np.array(conv(*p))-a)@u) for p in pts];o=np.argsort(s);s2=[s[i] for i in o]
    for _ in range(400):
        for i in range(len(s2)-1):
            g=pitch-(s2[i+1]-s2[i])
            if g>0:s2[i]-=g*.6;s2[i+1]+=g*.4
        if tip and s2[-1]>tip:s2=[v-(s2[-1]-tip) if i==len(s2)-1 else v for i,v in enumerate(s2)]
    for k,i in enumerate(o):
        r=0;p=a+u*s2[k]+n*half
        if rot and k==len(o)-1:r=rot
        nn=n*math.cos(r)+u*math.sin(r);G8.append((names[i],p.tolist(),nn.tolist()))
side(['A15','A13','A11','A9','A7'],[(391,200),(404,225),(430,260),(456,295),(474,319)],(410,200),d,nW,14)
side(['A16','A12','A10','A6'],[(415,185),(441,218),(463,252),(508,316)],(410,200),d,nE,14)
side(['A5','A4','A3','A2','A1','B2','B4','B6','B8','B10','B12','B14'],[(530,385),(545,410),(562,435),(580,460),(597,485),(612,507),(628,536),(652,570),(678,608),(700,641),(722,672),(740,692)],(545,375),d,nW,22,41)
side(['B1','B3','B5','B7','B9','B11','B13','B15'],[(652,505),(672,546),(692,572),(712,604),(732,630),(747,651),(757,672),(768,690)],(640,500),d,nE,-2,40)
side(['C2','C4','C6','C8','C10','C12','C14'],[(833,453),(853,487),(873,520),(892,545),(910,570),(930,597),(944,612)],(838,427),d,nW,14,40)
side(['C1','C3','C5','C7','C9','C11'],[(868,425),(892,465),(912,500),(932,530),(952,560),(968,582)],(838,427),d,nE,14,41)
side(['D2','D4'],[(925,303),(965,311)],(910,291),(.97,.24),(-.24,.97),12,42)
side(['D1','D3'],[(912,262),(948,270)],(905,287),(.97,.24),(.24,-.97),14,42)
e=(.738,-.675)
side(['D5','D21','D23','D25','D29'],[(1018,278),(1050,250),(1080,225),(1108,200),(1150,165)],(1005,303),e,(-.675,-.738),12,41)
side(['D20','D22','D26'],[(1060,280),(1092,250),(1135,212)],(1005,303),e,(.675,.738),20,43)
side(['D8','D10','D12','D14','D16'],[(1016,345),(1036,374),(1058,407),(1078,433),(1096,455)],(1010,315),d,nW,12,40)
side(['D7','D11','D13','D15'],[(1050,350),(1078,390),(1100,420),(1118,446)],(1010,315),d,nE,12,41)
e2=(.819,-.573)
side(['E1','E3','E5'],[(770,430),(815,398),(868,362)],(740,475),e2,(-.573,-.819),14,46,conv=q2)
side(['E6','E8','E10'],[(790,470),(840,436),(888,402)],(740,475),e2,(.573,.819),14,46,conv=q2)
side(['E4','E2'],[(800,515),(822,565)],(790,500),(.35,.93),(.93,-.35),8,48,conv=q2)
# ---- taxi graph ----
G,RW=pickle.load(open('g.pkl','rb'));nodes={n:G.nodes[n]['p'] for n in G}
def smooth(p):
    p=np.array(p,float);dd=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];n=max(2,int(dd[-1]/6));s=np.linspace(0,dd[-1],n+1);o=np.c_[np.interp(s,dd,p[:,0]),np.interp(s,dd,p[:,1])]
    for _ in range(14):o[1:-1]=(o[:-2]+2*o[1:-1]+o[2:])/4
    k=[0]
    from shapely.geometry import LineString
    return [list(map(lambda v:round(v,1),c)) for c in LineString(o).simplify(.6).coords]
ED={}
for a_,b_,dd in G.edges(data=True):
    if (a_,b_) in ED or (b_,a_) in ED:continue
    pth=dd['path'] if math.dist(dd['path'][0],nodes[a_])<math.dist(dd['path'][-1],nodes[a_]) else dd['path'][::-1]
    ED[(a_,b_)]=smooth(pth)
print('near15R',sorted([(round(math.dist(nodes[n],RW['15R/33L'][0])),n) for n in nodes])[:5])
json.dump({'nodes':{str(k):[round(v[0],1),round(v[1],1)] for k,v in nodes.items()},'edges':[[a,b,p] for (a,b),p in ED.items()],'gates':G8,'layers':L,'rw':{k:[p,qq,w] for k,(p,qq,w) in RW.items()}},open('geo0.json','w'))

import json
U=lambda pts:[(x-590.,y-740.) for x,y in pts]
seq={'W':[[81,18,1,123,65,99,16,34,102,44,71,48,62,2,12,32,30,54],[42,82,83,48],[18,10,60,74,105,47,62,58,38,6,106,42,122],[10,99],[60,16],[105,34],[58,82],[83,3,128],[3,71],[102,115],[4,11,72,106],[21,74],[5,60]],
'E':[[48,71,44,102,34,16,99,65,123,1,29],[62,48],[42,82,83,48],[102,115],[83,3,128],[3,71],[47,62,58,38,6,106,42,122],[58,82],[4,11,72,106],[47,105,34],[87,47],[135,2,62],[54,30,32,12,2]]}
geo=lambda a,b:ED.get((a,b)) or (ED[(b,a)][::-1] if (b,a) in ED else None)
DE={}  # (a,b)->[poly, flows]
for f,LL in seq.items():
    for l in LL:
        for a,b in zip(l,l[1:]):
            p=geo(a,b)
            if p is None:
                dd=math.dist(nodes[a],nodes[b]);print('gap',a,b,round(dd));p=[list(nodes[a]),list(nodes[b])]
            DE.setdefault((a,b),[p,'']);DE[(a,b)][1]+=f
def lane(a,b,pts,fl='WE'):
    p=([list(nodes[a])] if a in nodes else [])+[list(z) for z in U(pts)]+([list(nodes[b])] if b in nodes else []);nodes.setdefault(a,tuple(p[0]));nodes.setdefault(b,tuple(p[-1]));DE[(a,b)]=[smooth(p),fl]
from shapely.geometry import LineString,Point
def split(key,pt):
    p,fl=DE.pop(key);L_=LineString(p);s=L_.project(Point(pt));n='n%d'%len(nodes);
    q=L_.interpolate(s);c=(q.x,q.y);nodes[n]=c;ds=[L_.project(Point(z)) for z in p]
    A_=[z for z,t in zip(p,ds) if t<s-.5]+[list(c)];B2=[list(c)]+[z for z,t in zip(p,ds) if t>s+.5];DE[(key[0],n)]=[A_,fl];DE[(n,key[1])]=[B2,fl]
    return n
def onedge(a,b,pt):
    # split whichever directed copies of the edge exist (W and E may run opposite ways)
    ks=[k for k in[(a,b),(b,a)] if k in DE];n=split(ks[0],pt)
    for k in ks[1:]:
        p,fl=DE.pop(k);c=nodes[n];L_=LineString(p);s=L_.project(Point(c));ds=[L_.project(Point(z)) for z in p];DE[(k[0],n)]=[[z for z,t in zip(p,ds) if t<s-.5]+[list(c)],fl];DE[(n,k[1])]=[[list(c)]+[z for z,t in zip(p,ds) if t>s+.5],fl]
    return n
lane(115,'bcI',[(690,845),(577,672),(545,627)]);lane('bcI',71,[(570,608),(620,605),(652,632),(691,687),(790,822),(815,860),(820,900)])
o=onedge(3,71,U([(905,786)])[0]);lane(128,'cdI',[(934,645),(912,588),(853,506),(828,470)]);lane('cdI',o,[(800,458),(768,470),(768,501),(818,571),(880,657),(906,720),(908,760)])
m1=onedge(42,82,U([(1200,480)])[0]);m2=onedge(m1,82,U([(1122,598)])[0]);lane(m1,'deI',[(1165,452),(1088,345),(1062,328),(1018,372)]);lane('deI',m2,[(990,402),(1013,444),(1100,566)])
lane(122,'dnI',[(1105,80),(1080,92),(910,239),(850,290)]);lane('dnI','eT',[(822,280),(813,218),(795,170),(803,138),(923,54)]);lane('eT',4,[(1010,0),(1085,-28)])
lane('eT','eN',[(945,-10),(915,-90),(860,-110),(764,-42),(651,35)]);lane('eN',4,[(612,25),(628,-40),(880,-205),(1040,-120),(1110,-60)])
lane(65,'aN',[(60,215),(110,178),(180,175),(222,190)]);lane('aN','aS',[(295,289),(345,360)]);
for a,b in[(65,'aN'),('aN','aS')]:DE[(b,a)]=[DE[(a,b)][0][::-1],'WE']
GT=[]
for nm,p,n in G8:
    c=(p[0]+n[0]*26,p[1]+n[1]*26);ray=LineString([c,(c[0]+n[0]*130,c[1]+n[1]*130)]);best=None
    for k,(pl,fl) in DE.items():
        if not pl or len(pl)<2:continue
        if nm in('A6','A10','A12','A16') and k not in(('aN','aS'),) and not (isinstance(k[0],str) and k[0].startswith('n') and k[1]=='aS') and k[0]!='aN':continue
        i=ray.intersection(LineString(pl))
        if i.is_empty:continue
        s=i.distance(Point(c))
        if s>14 and (best is None or s<best[0]):best=(s,k,i.representative_point())
    if not best:
        k,(pl,fl)=min(((k,v) for k,v in DE.items() if len(v[0])>1 and (nm[0]!='A' or nm not in('A6','A10','A12','A16') or 'aN' in k or 'aS' in k)),key=lambda kv:LineString(kv[1][0]).distance(Point(c)));pp=LineString(pl).interpolate(LineString(pl).project(Point(c)));best=(pp.distance(Point(c)),k,pp);print('nearest',nm,round(best[0]),k)
    node=onedge(best[1][0],best[1][1],(best[2].x,best[2].y));GT.append([nm,round(p[0],1),round(p[1],1),round(math.atan2(-n[1],-n[0]),3),node])
    if best[0]<36 or best[0]>90:print('dist',nm,round(best[0]))
ids={k:i for i,k in enumerate(nodes)}
rr=lambda pl:[round(v) if 0 else round(v,1) for z in pl for v in z]
out={'n':[[round(p[0],1),round(p[1],1)] for p in nodes.values()],'e':[[ids[a],ids[b],{'W':1,'E':2,'WE':3}[''.join(sorted(set(fl),reverse=True))],rr(pl)] for (a,b),(pl,fl) in DE.items()],'g':[g[:4]+[ids[g[4]]] for g in GT],'x':{str(k):ids[k] for k in(21,5,81,87,135,54,29)},'rw':{k:[[round(v,1) for v in p],[round(v,1) for v in qq],w] for k,(p,qq,w) in RW.items()},'L':L}
s=json.dumps(out,separators=(',',':'));open('geo.json','w').write(s);print(len(s),len(out['n']),len(out['e']))
v=(mos*.5+100).clip(0,255).astype(np.uint8);v=cv2.resize(v[270:900,680:1400],None,fx=2,fy=2);P2=lambda p:(int(p[0]+590),int(p[1]+860))
for r in L['term']:cv2.polylines(v,[np.array([P2(z) for z in zip(r[::2],r[1::2])],np.int32)],True,(180,0,0),1)
for (a,b),(pl,fl) in DE.items():
    if len(pl)>1:cv2.polylines(v,[np.array([P2(z) for z in pl],np.int32)],False,(0,0,230) if len(set(fl))==2 else (0,150,255),1);m_=len(pl)//2;cv2.arrowedLine(v,P2(pl[m_-1]),P2(pl[m_]),(160,0,160),1,tipLength=.6)
for nm,x,y,h,nd in GT:
    c=(x-math.cos(h)*26,y-math.sin(h)*26);cv2.circle(v,P2(c),18,(0,140,0),1);cv2.line(v,P2(c),P2(nodes[[k for k in ids if ids[k]==ids[nd]][0]]),(0,140,0),1);cv2.putText(v,nm,P2(c),0,.36,(0,0,0),1,cv2.LINE_AA)
cv2.imwrite('gates.png',v)
