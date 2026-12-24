"""Long runs for the post. Each part writes results/<part>.json. Usage: experiments.py months|habit|surface|grid|noise"""
import json,sys,time
import numpy as np
from model import POOL,best,crossing,many,rate,simulate
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"results");os.makedirs(OUT,exist_ok=True)
BASE=dict(A=15,T=7,c=1);S=("small","large")
def save(name,d):
    with open(os.path.join(OUT,name+".json"),"w") as f: json.dump(d,f,separators=(",",":"))
def r(x,k=3): return np.round(x,k).tolist()

def months(n=100000,caps=range(1,9)):
    """n months in a row for each cap; a month is 30 days of 8 working hours."""
    out={}
    for s in S:
        d=[]
        for cap in caps:
            x=np.concatenate(list(POOL.map(lambda q:simulate(**BASE,size=s,cap=cap,windows=n//10,seed=1000*cap+q),range(10))))
            v,edges=x[:,0],np.linspace(0,10,251);h=np.histogram(v,edges)[0]/len(v)
            d.append(dict(cap=cap,mean=v.mean(),se=v.std()/len(v)**.5,worst=np.quantile(v,.05),top=np.quantile(v,.95),switch=x[:,1].mean(),reply=x[:,2].mean(),wait=x[:,4].mean(),open=x[:,5].mean(),hist=r(1e4*h,1)))
            print(s,{k:round(float(z),4) for k,z in d[-1].items() if k!="hist"},flush=True)
        out[s]=d
    save("months",{"months":n,"sizes":out})

def habit(hours=200000,caps=range(1,13)):
    """Answer first against open first; also newest result first, and paying for switching when a thread opens."""
    ways={"answer":{},"open":{"eager":1},"newest":{"newest":1},"openpay":{"openpay":1}};out={}
    for s in S:
        for w,o in ways.items():
            x=many([dict(**BASE,**o,size=s,cap=n,hours=hours/9,seed=77+q) for n in caps for q in range(9)]).reshape(len(caps),9,6)
            m,e=x.mean(1),x.std(1,ddof=1)/3;out[f"{s}|{w}"]=r(m);print(s,w,"rounds/h",np.round(m[:,3],2),"largest se",round(e[:,3].max(),3),"best",m[:,3].argmax()+1,"open per reply",np.round(m[:,5],1),"switch",np.round(m[:,1],1),flush=True)
    save("habit",out)

def surface(hours=60000):
    As=[1,*np.arange(2.5,60.1,2.5)];cs=(.5,1,2);caps=range(1,11);out={}
    for w,e in (("answer",0),("open",1)):
        for c in cs:
            x=many([dict(A=a,T=7,c=c,size="large",cap=n,eager=e,hours=hours/3,seed=5+q) for a in As for n in caps for q in range(3)]).reshape(len(As),len(caps),3,6).mean(2)
            out[f"{w}|{c}"]=r(x[:,:,3],2);print(w,c,"best cap by A",dict(zip(map(float,As),x[:,:,3].argmax(1)+1)),flush=True)
    save("surface",{"A":list(map(float,As)),"c":cs,"rounds":out})

def grid(rounds=150000):
    """Everything in units of one reply time (T = 1). Best cap in the simulation against the rule, and the loss with 3 threads."""
    a=np.round(np.geomspace(.25,8,31),4);c=np.round(np.linspace(0,.6,25),4);caps=np.arange(1,15);out={"a":a.tolist(),"c":c.tolist()}
    for s in S:
        # hours are set so that each cell holds about the same number of rounds
        jobs=[dict(A=x,T=1,c=y,size=s,cap=int(n),hours=rounds/rate(x,1,y,int(n)),warm=200,seed=3) for x in a for y in c for n in caps]
        X=many(jobs).reshape(len(a),len(c),len(caps),6);R=X[...,3];top=R.max(2);N=R.argmax(2)+1
        F=np.array([[best(x,1,y) for y in c] for x in a]);at=lambda n:np.take_along_axis(R,(np.minimum(n,14)-1)[...,None],2)[...,0]
        lossF=100*(1-at(F)/top);loss3=100*(1-R[:,:,2]/top);J=R/(1+2*X[...,1]/60);G=J.argmax(2)+1
        out[s]=dict(best=N.tolist(),rule=F.tolist(),loss3=r(loss3,1),lossRule=r(lossF,1),goal2=G.tolist(),loss3goal2=r(100*(1-J[:,:,2]/J.max(2)),1))
        use=slice(1,None);d=N[:,use]-F[:,use]
        print(s,"cells",N.size,"with c>0:",d.size,"| rule = simulation",round(np.mean(d==0),3),"within one",round(np.mean(abs(d)<=1),3),"| loss from the rule: median",np.median(lossF[:,use]).round(2),"95%",np.quantile(lossF[:,use],.95).round(2),"max",lossF[:,use].max().round(2),"| 3 threads within 5%:",round(np.mean(loss3[:,use]<=5),3),"within 10%",round(np.mean(loss3[:,use]<=10),3),"| goal 2 minus goal 1:",dict(zip(*map(lambda v:v.tolist(),np.unique(G[:,use]-N[:,use],return_counts=True)))),flush=True)
        for q in (.05,.1,.15,.3):
            j=int(abs(c-q).argmin());ok=a[loss3[:,j]<=5];print("   c/T",c[j],"3 threads lose at most 5% for A/T from",ok.min() if len(ok) else None,"to",ok.max() if len(ok) else None)
    save("grid",out)

def noise(hours=200000,caps=range(1,9)):
    out={};g=np.random.default_rng(4);ln=lambda cv:(lambda s:np.exp(g.normal(-s*s/2,s,200000)))(np.log(1+cv*cv)**.5)
    kinds={"none":dict(sd=0),"quarter":dict(sd=.25),"half (main)":dict(sd=.5),"as large as the mean":dict(sd=1),"long tail, sd 1x mean":dict(As=15*ln(1),Ts=7*ln(1)),"long tail, sd 2x mean":dict(As=15*ln(2),Ts=7*ln(2))}
    for s in S:
        for k,o in kinds.items():
            x=many([dict(**BASE,**o,size=s,cap=n,hours=hours/9,seed=33+q) for n in caps for q in range(9)]).reshape(len(caps),9,6).mean(1);v=x[:,3];out[f"{s}|{k}"]=r(v)
            j=v/(1+2*x[:,1]/60);print(s,k,np.round(v,2),"best",v.argmax()+1,"3 threads lose %.1f%%"%(100*(1-v[2]/v.max())),"| goal 2 best",j.argmax()+1,np.round(j,2),flush=True)
    save("noise",out)

if __name__=="__main__":
    for part in sys.argv[1:]:
        t=time.time();globals()[part]();print(part,"took",round(time.time()-t),"s",flush=True)
