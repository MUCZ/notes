"""The distributions of my own logs for Fig. 8: agent runs, replies, and the extra time after a switch. Writes results/real.json, counts and shares only. Usage: real.py"""
import json,os,sys
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(1,os.path.join(HERE,"..","five","measure"))
import numpy as np
from scipy import stats
from analyze import episodes,load
from audit import draws,mine
from estimate import table
from shapes import by_day,effect,matched
E=np.geomspace(.05,204.8,25);R=lambda x,k=2:np.round(x,k).tolist()
def share(x,w=None):
    h=np.histogram(np.clip(x,E[0],E[-1]*.999),E,weights=w)[0].astype(float);return R(100*h/h.sum())
eps,sends=episodes(load());rows=table(sends);log=mine();out={"edges":R(E,4)}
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
json.dump(out,open(os.path.join(HERE,"results","real.json"),"w"),separators=(",",":"))
