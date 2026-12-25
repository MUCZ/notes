"""Best limit on open threads for other developers, each with the own agent runs and replies (drawn at random from the recorded ones).
The input holds only durations. The result has no names, no lengths in minutes and no counts per person. Writes results/others.json. Usage: others.py <people.pkl>
Ways to count: main = a silence inside a run counts for at most 15 minutes, replies up to 15 minutes. whole = runs as recorded. short, longer = replies up to 5 and 30 minutes.
Switching cost 6 s per open thread, 0, 10 and 20% extra rounds for each thread above 4, limits 1 to 20, large tasks."""
import json,os,pickle,sys,time
import numpy as np
from model import many
WAYS=dict(main=("B",15),whole=("A",15),short=("B",5),longer=("B",30));CAPS=np.arange(1,21);Q=(0,.1,.2);PARTS=3
HERE=os.path.dirname(os.path.abspath(__file__));P=pickle.load(open(sys.argv[1],"rb"));out={}
rule=lambda r:np.minimum(np.floor(r+2.5),4).astype(int)   # ratio + 2, nearest whole number, at most 4
for way in sys.argv[2:] or WAYS:
    t0=time.time();key,high=WAYS[way];D=sorted(((p[key],p["R"][p["R"]<=high]) for p in P),key=lambda d:d[0].mean()/d[1].mean());r=np.array([a.mean()/t.mean() for a,t in D])
    # enough replies for an error below about 1%: the longer the tail of the runs, the more
    H=[min(2e4*max(5,(a*a).mean()/a.mean()**2),1.5e6)/(60*min(4/(a.mean()+t.mean()),1/t.mean()))/PARTS for a,t in D]
    v=many([dict(A=0,T=0,As=a,Ts=t,c=.1,size="large",cap=int(n),q=q,hours=h,warm=max(100,.05*h),seed=40+s) for (a,t),h in zip(D,H) for q in Q for n in CAPS for s in range(PARTS)]).reshape(len(D),len(Q),len(CAPS),PARTS,7)[...,6].mean(-1)
    b=v.argmax(2)+1;S=v/v.max(2,keepdims=True);out[way]=dict(ratio=r.round(2).tolist(),best=b.T.tolist())
    print(f"{way}: {len(D)} people, ratio 25/50/75%",np.percentile(r,[25,50,75]).round(2),f"smallest {r.min():.2f}, largest {r.max():.2f}, below 1: {(r<1).sum()}, 1 to 2: {((r>=1)&(r<2)).sum()}, 2 to 4: {((r>=2)&(r<4)).sum()}, above 4: {(r>=4).sum()}, {time.time()-t0:.0f} s")
    for j,q in enumerate(Q):
        x=np.take_along_axis(S[:,j],(rule(r)-1)[:,None],1)[:,0];n=b[:,j];print(f"   q {q:.0%}: best",{int(k):int((n==k).sum()) for k in np.unique(n)},"| 3 or 4 for",np.isin(n,(3,4)).sum(),"| 4 threads give at least 90% for",(S[:,j,3]>=.9).sum(),f"| simple rule: mean {100*x.mean():.1f}%, worst {100*x.min():.0f}%, at most one thread off for {(abs(n-rule(r))<=1).sum()}")
if len(sys.argv)==2: json.dump(out,open(os.path.join(HERE,"results","others.json"),"w"),separators=(",",":"))
