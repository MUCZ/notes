"""Long runs for the post. Each part writes results/<part>.json. Usage: experiments.py months|habit|surface|grid|noise|fifth
q is the share of extra rounds for each open thread above 4. The charts of Section 5 use q = 10% unless the reader picks another value."""
import json,os,sys,time
import numpy as np
from model import POOL,crossing,many,rate,simulate
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"results");os.makedirs(OUT,exist_ok=True)
BASE=dict(A=15,T=7,c=1);S=("small","large");Q=(0,.1,.2)
def save(name,d):
    with open(os.path.join(OUT,name+".json"),"w") as f: json.dump(d,f,separators=(",",":"))
def r(x,k=3): return np.round(x,k).tolist()
extra=lambda n,q:1+q*np.maximum(np.asarray(n)-4,0)
simple=lambda a:np.minimum(np.floor(np.asarray(a)+2.5),4).astype(int)   # ratio + 2, nearest whole number, at most 4

def months(n=100000,caps=range(1,9),q=.1):
    """n months in a row for each cap; a month is 30 days of 8 working hours."""
    out={}
    for s in S:
        d=[]
        for cap in caps:
            x=np.concatenate(list(POOL.map(lambda k:simulate(**BASE,size=s,cap=cap,q=q,windows=n//10,seed=1000*cap+k),range(10))))
            v,edges=x[:,0],np.linspace(0,10,251);h=np.histogram(v,edges)[0]/len(v)
            d.append(dict(cap=cap,mean=v.mean(),se=v.std()/len(v)**.5,worst=np.quantile(v,.05),top=np.quantile(v,.95),switch=x[:,1].mean(),reply=x[:,2].mean(),wait=x[:,4].mean(),open=x[:,5].mean(),hist=r(1e4*h,1)))
            print(s,{k:round(float(z),4) for k,z in d[-1].items() if k!="hist"},flush=True)
        out[s]=d
    save("months",{"months":n,"q":q,"sizes":out})

def habit(hours=200000,caps=range(1,13)):
    """Answer first against open first, without extra rounds and with 10% and 20%."""
    out={}
    for s in S:
        for w,o in (("answer",{}),("open",{"eager":1})):
            for q in Q:
                x=many([dict(**BASE,**o,size=s,cap=n,q=q,hours=hours/9,seed=77+k) for n in caps for k in range(9)]).reshape(len(caps),9,7)
                m,e=x.mean(1),x.std(1,ddof=1)/3;out[f"{s}|{w}|{q}"]=r(m);v=m[:,6];print(s,w,"q",q,"useful rounds/h",np.round(v,2),"largest se",round(e[:,6].max(),3),"best",v.argmax()+1,"loss at 10 threads %.0f%%"%(100*(1-v[9]/v.max())),"open per reply",np.round(m[:,5],1),"switch",np.round(m[:,1],1),flush=True)
    save("habit",out)

def surface(hours=60000):
    As=[1,*np.arange(2.5,60.1,2.5)];caps=range(1,11);out={}
    for q in Q:
        x=many([dict(A=a,T=7,c=1,size="large",cap=n,q=q,hours=hours/3,seed=5+k) for a in As for n in caps for k in range(3)]).reshape(len(As),len(caps),3,7).mean(2)
        out[str(q)]=r(x[:,:,6],2);print("q",q,"best cap by A",dict(zip(map(float,As),x[:,:,6].argmax(1)+1)),flush=True)
    save("surface",{"A":list(map(float,As)),"rounds":out})

def grid(rounds=150000):
    """Everything in units of one reply time (T = 1). What the simple rules lose against the best limit of the simulation, and how good the formula is."""
    a=np.round(np.geomspace(.25,8,31),4);c=np.round(np.linspace(0,.6,25),4);caps=np.arange(1,17);out={"a":a.tolist(),"c":c.tolist()}
    base=np.array([[[rate(x,1,y,int(n)) for n in caps] for y in c] for x in a])
    for s in S:
        for q in Q:
            low=caps[caps<=4];need=caps if q==0 else caps[caps>4]
            X=many([dict(A=x,T=1,c=y,size=s,cap=int(n),q=q,hours=rounds/rate(x,1,y,int(n)),warm=200,seed=3) for x in a for y in c for n in need]).reshape(len(a),len(c),len(need),7)[...,6]
            if q==0: R0=X
            V=X if q==0 else np.concatenate([R0[:,:,:len(low)],X],2)   # up to 4 threads the extra rounds change nothing
            top=V.max(2);N=V.argmax(2)+1;F=(base/extra(caps,q)).argmax(2)+1;at=lambda n:np.take_along_axis(V,(n-1)[...,None],2)[...,0];loss=lambda n:100*(1-at(np.broadcast_to(n,N.shape))/top)
            L={"rule":loss(simple(a)[:,None]),"3":loss(np.array(3)),"4":loss(np.array(4)),"formula":loss(F)};out[f"{s}|{q}"]=dict(best=N.tolist(),**{k:r(L[k],1) for k in ("rule","3","4")})
            use=slice(1,None);d=N[:,use]-F[:,use];print(s,"q",q,"cells with c>0:",d.size,"| formula = simulation",round(np.mean(d==0),3),"within one",round(np.mean(abs(d)<=1),3))
            for name,x in L.items():
                x=x[:,use];ok=(c[use]<=.15);print(f"   {name:8} mean loss {x.mean():.1f}%, 95% of the cells below {np.quantile(x,.95):.1f}%, worst {x.max():.0f}%, within 5% in {np.mean(x<=5):.0%} | c up to 15% of a reply: mean {x[:,ok].mean():.1f}%, worst {x[:,ok].max():.0f}%, within 5% in {np.mean(x[:,ok]<=5):.0%}",flush=True)
    save("grid",out)

def noise(hours=200000,caps=range(1,9),q=.1):
    out={};g=np.random.default_rng(4);ln=lambda cv:(lambda s:np.exp(g.normal(-s*s/2,s,200000)))(np.log(1+cv*cv)**.5)
    kinds={"none":dict(sd=0),"quarter":dict(sd=.25),"half (main)":dict(sd=.5),"as large as the mean":dict(sd=1),"long tail, sd 1x mean":dict(As=15*ln(1),Ts=7*ln(1)),"long tail, sd 2x mean":dict(As=15*ln(2),Ts=7*ln(2))}
    for s in S:
        for k,o in kinds.items():
            x=many([dict(**BASE,**o,size=s,cap=n,q=q,hours=hours/9,seed=33+k) for n in caps for k in range(9)]).reshape(len(caps),9,7).mean(1);v=x[:,6];out[f"{s}|{k}"]=r(v)
            print(s,k,np.round(v,2),"best",v.argmax()+1,"3 threads lose %.1f%%, 4 lose %.1f%%"%(100*(1-v[2]/v.max()),100*(1-v[3]/v.max())),flush=True)
    save("noise",out)

def fifth(hours=40000):
    """From which ratio does a limit of 5 beat a limit of 4? Switching cost 5% and 14% of a reply per open thread, two shapes of the random times."""
    g=np.random.default_rng(1);tail=lambda s:(lambda x:x/x.mean())(np.exp(g.normal(0,s,100000)));runs,reply=tail(1.6),tail(.9);a=np.round(np.arange(2,14.1,.5),2);out={}
    for shape in ("normal","tail"):
        for s in S:
            for c in (.05,1/7):
                for q in Q:
                    kw=lambda x:dict(A=x,T=1) if shape=="normal" else dict(A=0,T=0,As=x*runs,Ts=reply)
                    x=many([dict(**kw(v),c=c,size=s,cap=n,q=q,hours=hours/9*(1 if shape=="normal" else 2),warm=400,seed=9+k) for v in a for n in (4,5) for k in range(9)]).reshape(len(a),2,9,7)[...,6].mean(2);gain=100*(x[:,1]/x[:,0]-1)
                    up=[float(v) for v,z in zip(a,gain) if z>0];out[f"{shape}|{s}|{round(c,3)}|{q}"]=r(gain,2);print(f"{shape:6} {s:5} c {c:.0%} of a reply, q {q:.0%}: a fifth thread pays from ratio {up[0] if up else 'none up to 14'}, gain at ratio 4/6/8/12:",*[f"{gain[list(a).index(k)]:+.1f}%" for k in (4,6,8,12)],flush=True)
    save("fifth",dict(ratio=a.tolist(),gain=out))

if __name__=="__main__":
    for part in sys.argv[1:]:
        t=time.time();globals()[part]();print(part,"took",round(time.time()-t),"s",flush=True)
