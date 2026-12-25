"""Closed-form reference: expected top-50 overlap when each item gets one noisy score."""
import math, random
N, K = 5000, 50
phi = lambda x: math.exp(-x*x/2)/math.sqrt(2*math.pi)
Phi = lambda x: 0.5*math.erfc(-x/math.sqrt(2))
def inv(p):
    lo, hi = -10., 10.
    for _ in range(100):
        m = (lo+hi)/2
        if Phi(m) < p: lo = m
        else: hi = m
    return (lo+hi)/2
def overlap(s, keep=K, total=N):
    """Share of the true top K inside the best `keep` of `total` items by u + noise(s)."""
    t = inv(1-K/total); c = inv(1-keep/total)*math.sqrt(1+s*s)
    n = 4000; h = (9-t)/n; tot = 0
    for i in range(n+1):
        u = t+i*h; w = 1 if i in (0, n) else 4 if i % 2 else 2
        tot += w*phi(u)*(Phi((u-c)/s) if s > 0 else 1)
    return tot*h/3/(K/total)
def wrong(rank, s, base=50):
    """Chance that the item at `rank` beats the item at `base` in one pair."""
    q = lambda r: inv(1-(r-.5)/N)
    return Phi(-(q(base)-q(rank))/(s*math.sqrt(2)))
if __name__ == "__main__":
    t = inv(1-K/N); dens = N*phi(t)
    print("cutoff", round(t,3), "items per unit at the cutoff", round(dens,1), "gap", round(1/dens,5), "miss share per unit noise", round(dens/math.sqrt(2*math.pi)/K,3))
    for s in (.0,.025,.05,.0625,.1,.125,.25,.425,.5,.85,1.7): print("s",s,"overlap",round(overlap(s),4), "linear",round(1-1.0638*s,4))
    for s in (.125,.25,.5,.425,.85,1.7): print("s",s,{r:round(wrong(r,s),4) for r in (51,60,75,100,200,500,1000,2500)})
    for s in (.425,.85,1.7): print("ceiling s1",s,{M:round(overlap(s,M),4) for M in (250,400,600,800,1000,1300,1600,2000,2500)})
