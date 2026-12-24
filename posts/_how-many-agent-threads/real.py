"""The final model on measured times: my own logs, and the public TraceLab developers. Writes results/real.json, counts and shares only.
Usage: real.py <pickle with (waits, replies, switched, open threads, ...) per developer, made by five/measure/others.py>"""
import json,os,pickle,sys
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(1,os.path.join(HERE,"..","five","measure"))
import numpy as np
from scipy import stats
from analyze import episodes,load
from audit import draws,mine
from estimate import table
from shapes import by_day,effect,matched
from model import many
E=np.geomspace(.05,204.8,25);CS=(.05,.1,.2,.4);CAPS=range(1,11);R=lambda x,k=2:np.round(x,k).tolist()
def share(x,w=None):
    h=np.histogram(np.clip(x,E[0],E[-1]*.999),E,weights=w)[0].astype(float);return R(100*h/h.sum())
def curve(As,Ts,c,size,eager=0,hours=20000,parts=9,caps=CAPS):
    x=many([dict(A=0,T=0,c=c,size=size,cap=n,eager=eager,hours=hours/parts,As=As,Ts=Ts,seed=50+q) for n in caps for q in range(parts)]).reshape(len(caps),parts,6)
    return x.mean(1),x.std(1,ddof=1)/parts**.5
eps,sends=episodes(load());rows=table(sends);log=mine();out={"edges":R(E,4),"c":CS}
wait={"all":np.array([e["first"]/60 for e in eps]),**{a:np.array([e["first"]/60 for e in eps if e["agent"]==a]) for a in ("claude","codex","pi")}}
out["A"]={}
for k,x in wait.items():
    y=np.log(np.maximum(x,1/60));out["A"][k]=dict(n=len(x),count=share(x),time=share(x,x),fit=R(100*np.diff(stats.norm.cdf((np.log(E)-y.mean())/y.std()))),q=R(np.percentile(x,[50,90,99])),mean=round(x.mean(),2),top=round(100*np.sort(x)[::-1][:len(x)//10].sum()/x.sum()))
    print(k,{q:v for q,v in out["A"][k].items() if q not in("count","time","fit")})
T={"low":draws(log,"low"),"high":draws(log,"high")};print("reply",{k:(len(v),round(v.mean(),2),round(np.median(v),2)) for k,v in T.items()})
stay,move=[r for r in rows if not r["switch"]],[r for r in rows if r["switch"]];ws,wm=matched(stay,move)
out["T"]=dict(stay=share([r["D"] for r in stay],ws),move=share([r["D"] for r in move],wm),n=[len(stay),len(move)],mean=[round(T["low"].mean(),2),round(T["high"].mean(),2)])
q=list(range(5,96,5))
def gain(rs): a,b,ma,mb=effect(rs,q);return np.append(b-a,mb-ma)
est,(lo,hi)=gain(rows),by_day(rows,gain);out["C"]=dict(q=q,est=R(est,3),lo=R(lo,3),hi=R(hi,3));print("extra time after a switch: mean",est[-1].round(2),"95% range",lo[-1].round(2),hi[-1].round(2))
S={}
for size in ("small","large"):
    for c in CS:
        for t in T:
            for name,a,b in (("measured",wait["all"],T[t]),("average",wait["all"].mean(keepdims=True),T[t].mean(keepdims=True))):
                m,e=curve(a,b,c,size,hours=200000 if name=="measured" else 20000);S[f"{size}|{c}|{t}|{name}"]=dict(rate=R(m[:,3]),switch=R(m[:,1]))
                j=m[:,3]/(1+2*m[:,1]/60);v=m[:,3]
                if name=="measured" or c==.1: print(size,"c",c,"T",t,name,"rounds/h",np.round(v,1),"se %.3f"%e[:,3].max(),"share of best",np.round(100*v/v.max()),"| best",v.argmax()+1,"| goal 2",np.round(100*j/j.max()),"best",j.argmax()+1,"| switch min/h",np.round(m[:,1],1)[:5],flush=True)
            if c==.1:
                m,_=curve(wait["all"],T[t],c,size,eager=1,hours=200000);print("    open first",np.round(m[:,3],1),"share",np.round(100*m[:,3]/m[:,3].max()))
out["S"]=S
P=pickle.load(open(sys.argv[1],"rb"));D=[]
for a,t,sw,live,_ in P:
    d=dict(A=round(a.mean(),2),T=0,open=round(live.mean(),2),n=len(a));t=t[(t<=15)&~sw];d["T"]=round(t.mean(),2)
    for size in ("small","large"): m,_=curve(a,t,.1,size,hours=300000,caps=range(1,17));v=m[:,3];j=v/(1+2*m[:,1]/60);d[size]=R(100*v/v.max(),1);d[size+"2"]=R(100*j/j.max(),1)
    D.append(d)
out["dev"]=D;f=lambda v:"/".join(f"{x:.1f}" for x in np.percentile(v,[10,50,90]))
for size in ("small","large"):
    v=np.array([d[size] for d in D]);near=(v>=95).argmax(1)+1;w=np.array([d[size+"2"] for d in D]);near2=(w>=95).argmax(1)+1
    print(size,"27 developers p10/median/p90: smallest cap within 5%",f(near),np.bincount(near)[1:],"best",f(v.argmax(1)+1),"| share of best at 1",f(v[:,0]),"2",f(v[:,1]),"3",f(v[:,2]),"4",f(v[:,3]),"5",f(v[:,4]),"| 3 is within 5% for",(v[:,2]>=95).sum(),"| goal 2 best",f(w.argmax(1)+1),np.bincount(w.argmax(1)+1)[1:],"3 within 5% on goal 2",(w[:,2]>=95).sum())
print("threads they really keep open",f([d["open"] for d in D]),"A",f([d["A"] for d in D]),"T",f([d["T"] for d in D]),"A/T",f([d["A"]/d["T"] for d in D]))
json.dump(out,open(os.path.join(HERE,"results","real.json"),"w"),separators=(",",":"))
