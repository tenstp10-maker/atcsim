import math,re
LA,LO=39.1770,-76.6690;KY=111132.95-559.8*math.cos(2*math.radians(LA));KX=111412.84*math.cos(math.radians(LA))-93.5*math.cos(3*math.radians(LA))
xy=lambda la,lo:((lo-LO)*KX,(LA-la)*KY)  # metres, x east, y south
def load(f='kbwi.txt'):
    P=[];cur=None;ring=[];pend=None
    def bez(a,b,c1,c2,n=7):
        o=[]
        for i in range(1,n+1):
            t=i/n;m=1-t;o.append(tuple(m**3*a[k]+3*m*m*t*c1[k]+3*m*t*t*c2[k]+t**3*b[k] for k in(0,1)))
        return o
    N=[]
    def flush(close):
        nonlocal N
        if N and cur is not None:
            o=[N[0][0]];Q=N+([N[0]] if close else [])
            for A,B in zip(Q,Q[1:]):
                p,c=A[0],A[1];q,d=B[0],B[1]
                if p==q:continue
                if c or d:
                    c1=c or p;c2=(2*q[0]-d[0],2*q[1]-d[1]) if d else q;o+=bez(p,q,c1,c2)
                else:o.append(q)
            cur['r'].append(o);cur['a'].append([n[2] for n in N])
        N=[]
    for l in open(f):
        t=l.split()
        if not t:continue
        k=t[0]
        if k in('110','120','130'):
            cur={'k':k,'s':t[1] if k=='110' else '','n':' '.join(t[4:] if k=='110' else t[1:]),'r':[],'a':[]};P.append(cur)
        elif k in('111','112','113','114','115','116'):
            p=xy(float(t[1]),float(t[2]));cz=k in('112','114','116');c=xy(float(t[3]),float(t[4])) if cz else None
            N.append((p,c,t[5:] if cz else t[3:]))
            if k in('113','114'):flush(True)
            elif k in('115','116'):flush(False)
        else:cur=None if k not in() else cur
    return P
S=[l.split() for l in open('kbwi.txt') if l.strip()]
