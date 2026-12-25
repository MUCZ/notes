"""Replay the design of the real run under the noise model: how many of 54 challengers stay in the final 50?"""
import json, math, random, sys
from multiprocessing import Pool
from theory import inv
N0, KEEP1 = 3943, 497
def run(a):
    s1, s2, seed, runs, flags = a; r = random.Random(seed); g = r.gauss; out = []; hit = []; gate = []
    bar = inv(1-KEEP1/N0)*math.sqrt(1+s1*s1)
    for _ in range(runs):
        u = [g(0, 1) for _ in range(N0)]; true = set(sorted(range(N0), key=lambda i: -u[i])[:50])
        look = lambda i: u[i]+g(0, s2)
        kept = [i for i in range(N0) if u[i]+g(0, s1) > bar]; r.shuffle(kept)
        def rescue(losers, n):                      # marked close calls: best by one more noisy look, or random
            if flags == "random": return r.sample(losers, n)
            return sorted(losers, key=look, reverse=True)[:n]
        win = [max(kept[i:i+4], key=look) for i in range(0, len(kept), 4)]; ws = set(win)
        pool = win+rescue([i for i in kept if i not in ws], 255-len(win)); r.shuffle(pool)
        t = [None]*(85+256); t[85:85+255] = pool    # 4-way tree: 1+4+16+64 = 85 inner nodes
        def play(i):
            c = [t[4*i+j] for j in (1, 2, 3, 4) if t[4*i+j] is not None]
            t[i] = max(c, key=look) if len(c) > 1 else c[0] if c else None
        for i in range(84, -1, -1): play(i)
        top = []
        while len(top) < 50:
            w = t[0]; top.append(w); i = 0
            while i < 85: i = next(4*i+j for j in (1, 2, 3, 4) if t[4*i+j] == w)
            t[i] = None
            while i: i = (i-1)//4; play(i)
        first = set(top); ch = rescue([i for i in pool if i not in first], 54); wins = 0
        for c in ch:
            if look(c) > look(top[49]):
                wins += 1; lo, hi = 0, 49
                while lo < hi:
                    m = (lo+hi)//2
                    if look(c) > look(top[m]): hi = m
                    else: lo = m+1
                top.insert(lo, c); top.pop()
        out.append(sum(i not in first for i in top)); hit.append(len(true & set(top))); gate.append(wins)
    return out, hit, gate
if __name__ == "__main__":
    runs = int(sys.argv[1]); jobs = []; levels = [("low", .425, .125), ("medium", .85, .25), ("high", 1.7, .5)]
    for f in ("best", "random"):
        for n, a, b in levels: jobs += [((f, n), (a, b, k*991+7, runs//4, f)) for k in range(4)]
    with Pool(4) as p: res = p.map(run, [j[1] for j in jobs])
    agg = {}
    for (key, _), (o, h, g) in zip(jobs, res):
        x = agg.setdefault(key, ([], [], [])); x[0].extend(o); x[1].extend(h); x[2].extend(g)
    rows = []
    for (f, n), (o, h, g) in agg.items():
        hist = [o.count(i) for i in range(55)]
        rows.append(dict(flags=f, noise=n, runs=len(o), mean=sum(o)/len(o), ge18=sum(x >= 18 for x in o)/len(o), gate=sum(g)/len(g), hits=sum(h)/len(h), hist=hist))
        print({k: v for k, v in rows[-1].items() if k != "hist"})
    json.dump(dict(challengers=54, stayed=18, won_first=27, rows=rows), open("results/trial.json", "w"))
