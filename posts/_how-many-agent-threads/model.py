"""Python side of the engine. `simulate` returns one row per window: value per hour (one round is worth 1 on average),
switching minutes per hour, reply minutes per hour, rounds per hour, minutes a result waits, open threads per reply, useful replies per hour.
The last number is the value per hour without the noise of the task values, because one planned round is worth 1.
q and limit are the quality coefficient: above limit open threads, each further thread adds the share q to the rounds that a task needs."""
import ctypes as ct,os,subprocess
from concurrent.futures import ThreadPoolExecutor
from math import sqrt
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));LIB=os.path.join(HERE,"engine_final.so");SRC=os.path.join(HERE,"engine.cpp")
if not os.path.exists(LIB) or os.path.getmtime(LIB)<os.path.getmtime(SRC):
    subprocess.run(["c++","-O3","-std=c++17","-shared","-fPIC",SRC,"-o",LIB],check=True)
F=ct.CDLL(LIB).run;F.restype=None
F.argtypes=[ct.c_double]*4+[ct.c_int]*6+[ct.c_void_p,ct.c_int]*2+[ct.c_double]*2+[ct.c_long,ct.c_ulonglong,ct.c_double,ct.c_int,ct.c_void_p]
SIZE={"small":(3,5),"large":(30,50)};POOL=ThreadPoolExecutor(9)

def simulate(A,T,c,size,cap,hours=240.,windows=1,warm=240.,sd=.5,eager=0,openpay=0,newest=0,As=None,Ts=None,seed=1,q=0.,limit=4):
    lo,hi=SIZE.get(size,size);x=np.empty((windows,7));p=lambda v:(None,0) if v is None else (v.ctypes.data,len(v))
    As,Ts=(None if v is None else np.ascontiguousarray(v,float) for v in (As,Ts))
    F(A,T,c,sd,lo,hi,cap,eager,openpay,newest,*p(As),*p(Ts),60*warm,60*hours,windows,seed,q,limit,x.ctypes.data)
    n=np.maximum(x[:,3],1);k=.5*(lo+hi)
    return np.column_stack([k*x[:,0]/hours,x[:,1]/hours,x[:,2]/hours,x[:,3]/hours,x[:,4]/n,x[:,5]/n,x[:,6]/hours])

def many(jobs,f=lambda x:x.mean(0)):
    """jobs: dicts of keyword arguments. Runs them on all cores, keeps f of each."""
    return np.array(list(POOL.map(lambda j:f(simulate(**j)),jobs)))

def rate(A,T,c,n):
    """Rounds per hour without noise when n threads are always open."""
    return 60/(A+T) if n==1 else 60*min(n/(A+T+c*n),1/(T+c*n))
def crossing(A,T,c): return 1+2*A/(T+c+sqrt((T+c)**2+4*c*A))
def best(A,T,c):
    """Whole number of threads with the highest noise-free rate, by the thread-by-thread rule."""
    if A<=2*c: return 1
    n=2
    while A>(n-1)*T+c*n*n: n+=1
    return n
