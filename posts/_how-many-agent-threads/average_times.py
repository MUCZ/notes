"""Why do the developers need more threads than the formula? Compares fixed average times, normal noise and their own samples. Usage: average_times.py <people.pkl>"""
import pickle,sys
import numpy as np
import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from model import many,crossing
P=pickle.load(open(sys.argv[1],"rb"));CAPS=range(1,21);N=9
def need(kw,eager=0,hours=100000):
    x=many([dict(c=.1,size="large",cap=n,eager=eager,hours=hours/N,seed=70+q,**kw) for n in CAPS for q in range(N)]).reshape(len(CAPS),N,6).mean(1)[:,3]
    return int((x>=.95*x.max()).argmax()+1),x
rows=[]
for a,t,sw,live,_ in P:
    t=t[(t<=15)&~sw];A,T=a.mean(),t.mean()
    fixed=need(dict(A=A,T=T,sd=0))[0];normal=need(dict(A=A,T=T,sd=.5))[0];own=need(dict(A=0,T=0,As=a,Ts=t))[0];runs=need(dict(A=0,T=0,As=a,Ts=np.array([T])))[0]
    rows.append((A/T,crossing(A,T,.1),fixed,normal,own,runs))
rows.sort();print("A/T  formula  fixed  normal  own  own runs+fixed reply")
for r in rows: print("%.2f  %.2f  %d  %d  %d  %d"%r)
x=np.array(rows);print("need minus formula crossing: fixed %.2f normal %.2f own %.2f"%tuple((x[:,k]-x[:,1]).mean() for k in (2,3,4)))
print("own above fixed in",(x[:,4]>x[:,2]).sum(),"equal",(x[:,4]==x[:,2]).sum(),"below",(x[:,4]<x[:,2]).sum(),"mean difference",(x[:,4]-x[:,2]).mean())
print("ceil(formula)==fixed",(np.ceil(x[:,1])==x[:,2]).sum(),"fixed<=ceil",(x[:,2]<=np.ceil(x[:,1])).sum())
