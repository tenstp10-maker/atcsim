import cv2,numpy as np,json,math
from geo import xy,KX,KY,LA,LO
from skimage.morphology import skeletonize
import networkx as nx
R=156543.03392*math.cos(math.radians(39.177))
def frame(img,la,lo,z):
    h,w=img.shape[:2];f=w/1900;m=R/2**z/f;cx=w/2;cy=(55+990)/2*f;x0,y0=xy(la,lo);return lambda px,py:((px-cx)*m+x0,(py-cy)*m+y0),m,cx,cy,x0,y0
N=cv2.imread('N.jpg');S=cv2.imread('S.jpg')
fN=frame(N,39.183,-76.671,16);fS=frame(S,39.17001,-76.67101,16);print(N.shape,fN[1],fN[4:],fS[4:])
# mosaic in world metres, 2 m per pixel
MP=2.0;X0,Y0,X1,Y1=-1950,-1400,1650,1650;W=int((X1-X0)/MP);H=int((Y1-Y0)/MP)
def warp(img,f):
    m,cx,cy,x0,y0=f[1:];A=np.float32([[MP/m,0,(X0-x0)/m+cx],[0,MP/m,(Y0-y0)/m+cy]]);return cv2.warpAffine(img,A,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=(0,0,0))
def blank(im,f):
    im=im.copy();h,w=im.shape[:2];s=w/1900;im[:int(106*s) if False else int(56*s)]=0;im[:int(105*s),:int(350*s)]=0;im[:int(410*s),int(1860*s):]=0;im[int(970*s):,int(1460*s):]=0;im[int(945*s):,:int(110*s)]=0;return im
a=warp(blank(N,fN),fN);b=warp(blank(S,fS),fS);ov=(a.sum(2)>30)
mos=np.where(ov[...,None],a,b);cv2.imwrite('mos.png',mos)
def near(c,t=9):return (np.abs(mos.astype(int)-np.array(c)).max(2)<=t)
np.save('mos.npy',mos)
taxi=near((204,187,187),14);print('taxi px',taxi.sum())
RW={k:(xy(*p),xy(*q),w) for k,p,q,w in[('10/28',(39.17470169,-76.68959808),(39.17259979,-76.65270233),61),('15L/33R',(39.1874008,-76.6634979),(39.1762009,-76.6531982),30.5),('15R/33L',(39.1853981,-76.6819992),(39.1641998,-76.6623993),45.7)]}
px=lambda p:(int(round((p[0]-X0)/MP)),int(round((p[1]-Y0)/MP)))
m=taxi.astype(np.uint8)*255;m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8));m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
c,l,st,_=cv2.connectedComponentsWithStats(m);
for i in range(1,c):
    if st[i,4]<300:m[l==i]=0
inv=cv2.bitwise_not(m);c,l,st,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,c):
    if st[i,4]<160:m[l==i]=255
cv2.imwrite('taxi.png',m);sk=m.copy()
for k,(p,q,w) in RW.items():cv2.line(sk,px(p),px(q),0,int((w+4)/MP))
s=skeletonize(sk>0)
P=set(map(tuple,np.argwhere(s)));nb=lambda p:[(p[0]+i,p[1]+j) for i in(-1,0,1) for j in(-1,0,1) if (i or j) and (p[0]+i,p[1]+j) in P]
J={p for p in P if len(nb(p))!=2};
# cluster junction pixels
g=nx.Graph();g.add_nodes_from(J);g.add_edges_from((p,q) for p in J for q in nb(p) if q in J);cl={};C=[]
for i,cc in enumerate(nx.connected_components(g)):
    for p in cc:cl[p]=i
    C.append(tuple(np.mean(list(cc),axis=0)))
E=[];seen=set()
for p in J:
    for q in nb(p):
        if q in J or (p,q) in seen:continue
        path=[p,q];
        while path[-1] not in J:
            n=[r for r in nb(path[-1]) if r!=path[-2] and r not in path[-4:-2]]
            if not n:break
            jn=[r for r in n if r in J and cl[r]!=cl[p]] or n;path.append(jn[0])
            if len(path)>3000:break
        seen.add((path[-1],path[-2]));seen.add((p,q))
        if path[-1] in J:E.append((cl[p],cl[path[-1]],path))
G=nx.MultiGraph();W_=lambda r:(r[1]*MP+X0+MP/2,r[0]*MP+Y0+MP/2)
for i,c in enumerate(C):G.add_node(i,p=W_(c))
for a_,b_,p in E:
    d=len(p)*MP*1.15
    if a_==b_:continue
    G.add_edge(a_,b_,path=[W_(C[a_])]+[W_(r) for r in p[1:-1]]+[W_(C[b_])],d=d)
# prune spurs
ch=True
while ch:
    ch=False
    for n in list(G):
        if G.degree(n)==1:
            u,v,dd=list(G.edges(n,data=True))[0]
            if dd['d']<34:G.remove_node(n);ch=True
        elif G.degree(n)==0:G.remove_node(n);ch=True
import pickle;pickle.dump((G,RW),open('g.pkl','wb'));print(len(G),G.number_of_edges())
v=cv2.resize(mos,None,fx=1.0,fy=1.0);v=(v*.55+90).clip(0,255).astype(np.uint8)
for a_,b_,dd in G.edges(data=True):cv2.polylines(v,[np.array([px(p) for p in dd['path']],np.int32)],False,(0,0,230),1)
for n,dd in G.nodes(data=True):
    q=px(dd['p']);cv2.circle(v,q,3,(200,0,0),-1);cv2.putText(v,str(n),(q[0]+3,q[1]-3),0,.4,(0,0,0),1,cv2.LINE_AA)
for k,(p,q,w) in RW.items():cv2.line(v,px(p),px(q),(0,120,0),1)
cv2.imwrite('graph.png',v);cv2.imwrite('gA.png',cv2.resize(v[300:1150,250:1150],None,fx=1.7,fy=1.7,interpolation=cv2.INTER_CUBIC));cv2.imwrite('gB.png',cv2.resize(v[300:1150,1000:1800],None,fx=1.7,fy=1.7,interpolation=cv2.INTER_CUBIC));cv2.imwrite('gC.png',cv2.resize(v[850:1500,900:1500],None,fx=1.7,fy=1.7,interpolation=cv2.INTER_CUBIC))
