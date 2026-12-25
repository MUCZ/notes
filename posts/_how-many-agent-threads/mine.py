"""My own logs: which limit is best, and does the answer survive a wrong switching cost? Writes results/mine.json.
One switch costs 1 to 33 s in the logs (95% range), and other ways to calculate it start below 0. With three open threads this is 0 to 11 s per open thread.
Two ways to count replies (short, long), large and small tasks. q = share of extra rounds for each open thread above `limit`. Usage: mine.py"""
import json,os,sys,time
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(1,os.path.join(HERE,"..","five","measure"))
import numpy as np
from model import many
from analyze import episodes,load
from audit import draws,mine
t0=time.time();W=np.array([e["first"]/60 for e in episodes(load())[0]]);log=mine();REPLY=dict(short=draws(log,"low"),long=draws(log,"high"))
SEC=(0,1,2,4,6,8,11);COEF=[(0,4)]+[(q,l) for l in (4,2,3,5,6) for q in (.1,.2)];CAPS=range(1,11);PARTS=4;SIZES=("large","small")
grid=[(r,z,s,q,l) for r in REPLY for z in SIZES for s in SEC for q,l in COEF]
x=many([dict(A=0,T=0,As=W,Ts=REPLY[r],c=s/60,size=z,cap=n,q=q,limit=l,hours=6000,seed=70+k) for r,z,s,q,l in grid for n in CAPS for k in range(PARTS)]).reshape(len(grid),len(CAPS),PARTS,7)
v=x[...,6].mean(-1);sw=x[...,1].mean(-1);i={g:k for k,g in enumerate(grid)};best=lambda y:int(np.argmax(y)+1)
cases=[(r,z) for r in REPLY for z in SIZES]
out=dict(run=round(W.mean(),2),reply={r:round(T.mean(),2) for r,T in REPLY.items()},seconds=SEC,value={f"{r}|{z}|{q}":np.round(v[i[r,z,6,q,4]],2).tolist() for r,z in cases for q in (0,.1,.2)},
    best={str(q):[[best(v[i[r,z,s,q,4]]) for r,z in cases] for s in SEC] for q in (0,.1,.2)})
json.dump(out,open(os.path.join(HERE,"results","mine.json"),"w"),separators=(",",":"))
print("average run %.2f min, reply %s, ratio %s, %d s"%(W.mean(),out["reply"],{r:round(W.mean()/T.mean(),2) for r,T in REPLY.items()},time.time()-t0))
for q,l in COEF:
    y=np.array([v[i[r,z,s,q,l]] for r,z in cases for s in SEC]);b=y.argmax(1)+1;f=lambda n:100*(y[:,n-1]/y.max(1)).min()
    print(f"q {q:.0%} above {l} threads: best limit over all 28 cases",{k:int((b==k).sum()) for k in sorted(set(b.tolist()))},f"| worst case for 3 threads {f(3):.1f}%, 4 threads {f(4):.1f}% of the best")
for q in (0,.1,.2):
    for r,z in cases:
        y=v[i[r,z,6,q,4]];j=y/(1+2*sw[i[r,z,6,q,4]]/60);print(f"6 s per open thread, q {q:.0%}, {r} replies, {z} tasks: best {best(y)}, 3 threads {100*y[2]/y.max():.1f}%, 4 threads {100*y[3]/y.max():.1f}%, the 4th adds {100*(y[3]/y[2]-1):+.1f}%, the 5th {100*(y[4]/y[3]-1):+.1f}% | goal 2: best {best(j)}, 3 threads {100*j[2]/j.max():.1f}%, 4 threads {100*j[3]/j.max():.1f}%")
