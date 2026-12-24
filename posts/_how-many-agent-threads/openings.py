"""When I open a new thread, are other results already waiting for me? A result counts as waiting only if I answered it later (within `keep` minutes)."""
import os,sys
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(1,os.path.join(HERE,"..","five","measure"))
import numpy as np
from audit import mine
log=sorted(mine());seen=set();first=[]
for i,(t,s,r) in enumerate(log):
    if s not in seen: first.append((t,s));seen.add(s)
for keep in (30,60,120,240):
    waits=[(r,t,s) for t,s,r in log if r is not None and t-r<=keep]
    n=np.array([sum(r<t0<t for r,t,s in waits if s!=s0) for t0,s0 in first[1:]])
    # the same question at every later reply, for comparison
    m=np.array([sum(r<t0<t for r,t,s in waits if s!=s0) for t0,s0,r0 in log if r0 is not None])
    print(f"answered later within {keep} min: {len(n)} openings, with a result waiting {np.mean(n>0):.0%}, two or more {np.mean(n>1):.0%}, mean {n.mean():.2f} | at other replies {np.mean(m>0):.0%}")
