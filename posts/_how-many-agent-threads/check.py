"""Tests: the rule against brute force, the engine against the formula and against a second implementation."""
import heapq,itertools
import numpy as np
from model import best,crossing,many,rate,simulate
g=np.random.default_rng(0)
bad=0
for _ in range(20000):
    A,T,c=g.uniform(0,60),g.uniform(.5,15),g.uniform(0,5)
    r=[rate(A,T,c,n) for n in range(1,400)];n=best(A,T,c)
    if r[n-1]<max(r)-1e-9: bad+=1
print("rule vs brute force on 20000 random settings: wrong",bad)
x=[crossing(A,T,c)-1-A/(T+c*crossing(A,T,c)) for A,T,c in g.uniform([0,.5,0],[60,15,5],(1000,3))];print("closed form, largest error",np.abs(x).max())
print("no noise, always n open, 40 rounds a task: engine / formula")
for A,T,c in ((15,7,1),(30,5,.5),(5,7,2)):
    e=[simulate(A,T,c,(4000,4000),n,hours=20000,sd=0,eager=1,warm=100)[0,3] for n in range(1,9)];print("  ",A,T,c,np.round(e,3),np.round([rate(A,T,c,n) for n in range(1,9)],3))
print("one thread, 4 rounds: expect",round(60*4/(4*7+3*15),4),"got",round(simulate(15,7,1,(4,4),1,hours=200000,sd=0)[0,3],4))

def second(A,T,c,size,cap,eager,M,seed):
    """Written separately with a heap instead of a scan."""
    g=np.random.default_rng(seed)
    def f(n,mu=1,sd=.5,lo=0,hi=2):
        o=np.empty(0)
        while len(o)<n: x=g.normal(mu,sd,2*n);o=np.append(o,x[(x>=lo)&(x<=hi)])
        return o[:n].tolist()
    lo,hi=size;W,R,S,V=f(M),f(M),f(M),f(M);K=np.rint(f(M,(lo+hi)/2,(hi-lo)/4,lo,hi)).astype(int).tolist()
    wait=[];left={};t=val=sw=0.;last=None;i=0
    for k in range(M):
        back=bool(wait) and wait[0][0]<=t
        if len(left)<cap and (eager or not back): j=i;i+=1;left[j]=K[j];cost=0.
        else: r,j=heapq.heappop(wait);t=max(t,r);cost=c*len(left)*S[k] if j!=last else 0.
        t+=cost+T*R[k];sw+=cost;last=j;left[j]-=1
        if left[j]: heapq.heappush(wait,(t+A*W[k],j))
        else: del left[j];val+=V[j]
    return 60*val/t*(lo+hi)/2,60*sw/t,60*M/t
print("engine / second implementation, with noise: value/h, switching min/h, rounds/h")
for size,eager,cap in itertools.product((( 3,5),(30,50)),(0,1),(1,2,3,5,8)):
    a=many([dict(A=15,T=7,c=1,size=size,cap=cap,eager=eager,hours=60000,seed=s) for s in range(9)]).mean(0)
    b=np.array([second(15,7,1,size,cap,eager,150000,s) for s in range(3)]).mean(0);print("  ",size,"open first" if eager else "answer first",cap,np.round(a[[0,1,3]],2),np.round(b,2))
