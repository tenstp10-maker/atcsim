import pandas as pd,json,collections
b=pd.read_pickle('b.pkl');n=lambda s:pd.to_numeric(s,errors='coerce').fillna(0).astype(int)
print('blank aa',(b.aa=='').sum(),(b.aa=='0').sum(),b[(b.cx=='')&(b.off.isin(['','0']))].shape,b[(b.cx=='')&(b.on.isin(['','0']))].shape, b['x36'].value_counts().to_dict())
MAP={'B38M':'B38M','B737':'B737','B738':'B738','A21N':'A21N','A321':'A321','B739':'B739','E75L':'E75L','E75S':'E75L','E170':'E75L','E195':'E75L','A320':'A320','B39M':'B39M','A319':'A319','A20N':'A20N','B712':'B712','B752':'B752','BCS1':'BCS1','BCS3':'BCS3'}
DEF={'WN':'B737','F9':'A20N','AS':'B739','DL':'A321','UA':'B738','AA':'A321','YX':'E75L','MQ':'E75L','B6':'BCS3','YV':'E75L'}
FIX={'N8877Q':'B38M','N8925Q':'B38M','N8778Q':'B38M'} # Southwest 737 MAX 8 registrations follow the same N8xxxQ block, checked below
r=pd.read_csv('ac.gz',sep=';',header=None,dtype=str,compression='gzip',on_bad_lines='skip',quoting=3,usecols=[1,2]);r=r[r[1].str.match(r'^N8[789]\d\dQ$',na=False)];print(r[2].value_counts().to_dict())
hm=lambda v:(v//100)*60+v%100
W={}
for l in open('wx.txt'):
    d,x=l.strip().split('|');W[int(d)]=[[float(v) if v else None for v in z.split(',')[:5]]+[z.split(',')[5]]+[int(z.split(',')[6]) if z.split(',')[6] else None] for z in x.split(';')];assert len(W[int(d)])==24,d
out={};tot={}
for day,w in W.items():
    dt=f'202610{day:02d}';x=b[b.dt==dt]
    A=[];Dp=[]
    for _,f in x.iterrows():
        dep=f.o=='BWI';ty=MAP.get(f.ty) or FIX.get(f['tail']) or DEF[f.op];sd,ad,sa,aa,on,off=[hm(int(f[k] or 0)) for k in('sd','ad','sa','aa','on','off')];cx=f.cx
        c=[int(f[k] or 0) for k in('c1','c2','c3','c4','c5')]
        if dep:
            dd=int(f.dd or 0)
            if not cx:
                ad=sd+dd;to=int(f.to or 0);off=ad+to
            else:ad=off=0
            Dp.append(dict(op=f.op,mk=f.mk,fl=int(f.fl),city=f.d,s=sd,a=ad,w=off,cx=cx,tail=f['tail'],ty=ty,c=c,da=int(f.da or 0)))
        else:
            da=int(f.da or 0);dv=int(f['x36'] or 0)
            sdk=sa+(1440 if sa<hm(int(f.sd)) and sa<300 else 0)
            if not cx and not dv:
                ti=int(f.ti or 0);aa=sdk+da;on=aa-ti
            else:aa=on=0
            A.append(dict(op=f.op,mk=f.mk,fl=int(f.fl),city=f.o,s=sdk,a=aa,w=on,cx=cx,dv=dv,tail=f['tail'],ty=ty,c=c,dd=int(f.dd or 0)))
    # link turns by tail
    bt=collections.defaultdict(list)
    for a in A:bt[a['tail']].append((a['a'] or a['s'],0,a))
    for d_ in Dp:bt[d_['tail']].append((d_['a'] or d_['s'],1,d_))
    F=[]
    for t,l in bt.items():
        l.sort(key=lambda z:(z[0],z[1]));cur=None
        for _,k,f in l:
            bad=f['cx'] or f.get('dv') or not t
            if bad:F.append((None,f) if k else (f,None));continue
            if k==0:
                if cur:F.append((cur,None))
                cur=f
            else:
                if cur and f['a']-cur['a']>=15:F.append((cur,f))
                elif cur:F.append((cur,None));F.append((None,f))
                else:F.append((None,f))
                cur=None
        if cur:F.append((cur,None))
    row=[]
    g=lambda f,k:0 if f is None else f[k]
    for a,d_ in F:
        z=a or d_
        row.append([z['mk'],z['op'],z['ty'],z['tail'],None if not a else [a['fl'],a['city'],a['s'],a['a'],a['w'],a['cx'] or ('V' if a['dv'] else ''),*a['c']],None if not d_ else [d_['fl'],d_['city'],d_['s'],d_['a'],d_['w'],d_['cx'],*d_['c']]])
    row.sort(key=lambda r:(r[4][3] or r[4][2]) if r[4] else 0)
    fl=[d_ for d_ in Dp if not d_['cx']];ot=sum(d_['a']-d_['s']<15 for d_ in fl)/len(Dp)
    st=dict(dep=len(Dp),arr=len(A),cxd=sum(bool(d_['cx']) for d_ in Dp),cxa=sum(bool(a['cx']) for a in A),div=sum(a['dv']>0 for a in A),otp=round(ot*100,1),avg=round(sum(max(0,d_['a']-d_['s']) for d_ in fl)/len(fl),1),to=round(sum(d_['w']-d_['a'] for d_ in fl)/len(fl),1),cause=[sum(f['c'][i] for f in Dp) for i in range(5)])
    out[day]=dict(f=row,st=st,wx=w);print(day,st,'turns',sum(1 for r in row if r[4] and r[5]),'night',sum(1 for r in row if not r[4] and r[5] and not r[5][5]),'stay',sum(1 for r in row if r[4] and not r[5] and not r[4][5]))
# month
D=b[b.o=='BWI'];M=[]
for dt,x in D.groupby('dt'):
    ok=((x.cx=='')&(n(x.dd)<15)).sum();M.append([int(dt[-2:]),len(x),round(ok/len(x)*100,1),int((x.cx!='').sum())])
al=[[k,len(x),round(((x.cx=='')&(n(x.dd)<15)).mean()*100,1)] for k,x in D.groupby('mk')];ds=D.d.value_counts().head(12).to_dict()
s=json.dumps(dict(days=out,month=M,al=sorted(al,key=lambda z:-z[1]),dest=ds,n=len(b)),separators=(',',':'));open('data.json','w').write(s);print(len(s),al,ds)
