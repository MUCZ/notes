"""What helps most: fewer rounds, faster replies, faster agents or cheaper switching? Each one gets 20% smaller, with the example times and with my own logs.
A task keeps its value, so the value per hour follows the number of tasks per hour. Rounds are whole numbers, so the task sizes here are 40 -> 32 and 5 -> 4 rounds on average."""
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(1,os.path.join(HERE,"..","five","measure"))
import numpy as np
from analyze import episodes,load
from audit import draws,mine
from model import many
W=np.array([e["first"]/60 for e in episodes(load())[0]]);log=mine()
def tasks(A,T,c,cap,size,hours=300000):
    times=dict(A=0,T=0,As=A,Ts=T) if isinstance(A,np.ndarray) else dict(A=A,T=T)
    return many([dict(**times,c=c,size=size,cap=cap,hours=hours/9,seed=11+q) for q in range(9)])[:,3].mean()/sum(size)*2
for name,A,T,c in (("example",15,7,1),("my logs, short replies",W,draws(log,"low"),.1),("my logs, long replies",W,draws(log,"high"),.1)):
    for size,less in (((30,50),(24,40)),((4,6),(3,5))):
        for cap in (2,3,4):
            base=tasks(A,T,c,cap,size);gain=lambda a,t,s,k=size:f"{100*(tasks(a,t,s,cap,k)/base-1):+.1f}%"
            print(f"{name:22} {size} rounds, limit {cap}: fewer rounds {gain(A,T,c,less)}, faster replies {gain(A,T*.8,c)}, faster agents {gain(A*.8,T,c)}, cheaper switching {gain(A,T,c*.8)}",flush=True)
