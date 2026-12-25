"""Tests: the rule for the next thread against brute force, the engine against the formula and against a second implementation, all with and without extra rounds."""
import heapq,itertools
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from model import best,crossing,many,rate,simulate
extra=lambda n,q:1+q*max(0,n-4)   # rounds that a task needs with n open threads, compared with four or fewer

def whole(A,T,c,q):
    """The rule of Fig. 3: open the next thread while an agent run is longer than this edge."""
    edge=lambda n:2*c if n==1 else n*extra(n+1,q)/extra(n,q)*(T+c*(n+1))-T-c*n
    n=1
    while A>edge(n)+1e-9: n+=1
    return n

def second(A,T,c,size,cap,eager,q,M,seed):
    """Written separately with a heap instead of a scan. M replies. Returns finished value, switching minutes, replies and useful replies per hour."""
    g=np.random.default_rng(seed)
    def f(n,mu=1,sd=.5,lo=0,hi=2):
        o=np.empty(0)
        while len(o)<n: x=g.normal(mu,sd,2*n);o=np.append(o,x[(x>=lo)&(x<=hi)])
        return o[:n].tolist()
    lo,hi=size;W,R,S,V=f(M),f(M),f(M),f(M);K=np.rint(f(M,(lo+hi)/2,(hi-lo)/4,lo,hi)).astype(int).tolist();luck=g.random(M).tolist()
    wait=[];left={};t=val=sw=0.;last=None;i=good=0
    for k in range(M):
        back=bool(wait) and wait[0][0]<=t
        if len(left)<cap and (eager or not back): j=i;i+=1;left[j]=K[j];cost=0.
        else: r,j=heapq.heappop(wait);t=max(t,r);cost=c*len(left)*S[k] if j!=last else 0.
        t+=cost+T*R[k];sw+=cost;last=j
        if luck[k]*extra(len(left),q)<1: left[j]-=1;good+=1
        if left[j]: heapq.heappush(wait,(t+A*W[k],j))
        else: del left[j];val+=V[j]
    return 60*val/t*(lo+hi)/2,60*sw/t,60*M/t,60*good/t

if __name__=="__main__":
    g=np.random.default_rng(0);bad=0
    for _ in range(20000):
        A,T,c=g.uniform(0,60),g.uniform(.5,15),g.uniform(0,5);r=[rate(A,T,c,n) for n in range(1,400)];bad+=r[best(A,T,c)-1]<max(r)-1e-9
    print("rule against brute force on 20000 random settings: wrong",bad)
    for q in (.1,.2):
        bad=0
        for _ in range(20000):   # the range of the sliders of Fig. 3
            A,T,c=g.uniform(1,60),g.uniform(1,20),g.uniform(0,5);r=[rate(A,T,c,n)/extra(n,q) for n in range(1,200)];bad+=r[whole(A,T,c,q)-1]<max(r)-1e-9
        print(f"the same with {q:.0%} extra rounds: wrong",bad)
    x=[crossing(A,T,c)-1-A/(T+c*crossing(A,T,c)) for A,T,c in g.uniform([0,.5,0],[60,15,5],(1000,3))];print("closed form, largest error",np.abs(x).max())
    print("no noise, always n open, 40 rounds a task: engine / formula")
    for A,T,c in ((15,7,1),(30,5,.5),(5,7,2)):
        e=[simulate(A,T,c,(4000,4000),n,hours=20000,sd=0,eager=1,warm=100)[0,3] for n in range(1,9)];print("  ",A,T,c,np.round(e,3),np.round([rate(A,T,c,n) for n in range(1,9)],3))
    print("one thread, 4 rounds: expect",round(60*4/(4*7+3*15),4),"got",round(simulate(15,7,1,(4,4),1,hours=200000,sd=0)[0,3],4))
    for q in (.1,.2):
        o=[(lambda y:round(y[3]/y[6],3))(many([dict(A=15,T=7,c=1,size="large",cap=n,eager=1,q=q,hours=30000,seed=s) for s in range(9)]).mean(0)) for n in (3,4,5,6,8)];print(f"rounds per useful round with 3, 4, 5, 6, 8 threads always open, {q:.0%} extra rounds: {o}, expected {[round(extra(n,q),2) for n in (3,4,5,6,8)]}")
    print("engine against the second implementation, with random times: value, switching min, rounds, useful rounds per hour")
    P=[(size,eager,cap,q) for size,eager,q in itertools.product(((3,5),(30,50)),(0,1),(0,.1,.2)) for cap in ((1,2,3,5,8) if q==0 else (4,5,8))]
    with ProcessPoolExecutor(9) as pool: B=np.array(list(pool.map(second,*zip(*[(15,7,1,size,cap,eager,q,150000,s) for size,eager,cap,q in P for s in range(3)]),chunksize=3))).reshape(len(P),3,4).mean(1)
    worst=np.zeros(4)
    for (size,eager,cap,q),b in zip(P,B):
        a=many([dict(A=15,T=7,c=1,size=size,cap=cap,eager=eager,q=q,hours=60000,seed=s) for s in range(9)]).mean(0)[[0,1,3,6]];d=np.abs(b-a)/np.maximum(a,1);worst=np.maximum(worst,d)
        print("  ",size,"open first  " if eager else "answer first",f"limit {cap}, {q:.0%}:",np.round(a,2),np.round(b,2),"difference",np.round(100*d,2))
    print("largest difference in percent: value %.2f, switching %.2f, rounds %.2f, useful rounds %.2f"%tuple(100*worst))
