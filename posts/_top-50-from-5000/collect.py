"""Merge raw simulation output into results/post.json and print the numbers that the text uses."""
import json, glob
from pathlib import Path
HERE = Path(__file__).resolve().parent; RAW = HERE/"results/raw"
load = lambda p: [json.loads(l) for l in open(p)]
SPEED = {"fast": (1, 1, 1), "all": (1.27, 1.51, 1.51), "big": (1, 1, 1.35)}   # previews, groups up to 4, groups of 8 or more
mins = lambda r, s="fast": sum(a*b for a, b in zip(r["sec"], SPEED[s]))/60
def scatter():
    out = {}
    for n in ("low", "medium", "high"):
        out[n] = []
        for r in load(RAW/f"final-{n}.jsonl")+[r for r in load(RAW/"other.jsonl") if r["id"].startswith(n+"/")]:
            _, kind, par = r["id"].split("/")
            out[n].append(dict(kind=kind, par=int(par), M=r["M"], kept=round(r["kept"]), sec=[round(x, 1) for x in r["sec"]], q=round(r["questions"]),
                               acc=round(2*r["hits"], 2), p10=2*r["p10"], p90=2*r["p90"], in100=round(2*r["in100"], 2)))
    return out
def keep():
    return {n: [dict(B=int(r["B"]), M=r["M"], acc=round(2*r["hits"], 2)) for r in load(RAW/f"keep-{n}-8.jsonl")] for n in ("low", "medium", "high")}
TARGETS = [85, 90, 95, 98]
def goals():
    """Shortest time that reaches both targets on average, over the items kept, the list length and the rank that late questions aim at."""
    R = [r for f in sorted(glob.glob(str(RAW/"goal-*.jsonl"))) for r in load(f)]
    B = sorted({r["B"] for r in R}); ways = sorted({(r["F"], r["M"]) for r in R}); at = {(r["F"], r["M"], r["B"]): r["H"] for r in R}
    def shortest(p, q, lengths=range(35, 81)):
        best = None
        for F, M in ways:
            for L in lengths:
                Bs = [b for b in B if (F, M, b) in at]
                f = [min(at[F, M, b][L-1]/L*100-p, at[F, M, b][L-1]*2-q) for b in Bs]       # both targets met when >= 0
                for i, b in enumerate(Bs):
                    if f[i] >= 0:
                        t = b if i == 0 or f[i-1] >= 0 else Bs[i-1]+(b-Bs[i-1])*(-f[i-1])/(f[i]-f[i-1])
                        if best is None or t < best["t"]-1e-9: best = dict(t=round(t, 1), M=M, L=L, F=F)
                        break
        return best
    cell = {f"{p}-{q}": shortest(p, q) for p in TARGETS for q in TARGETS}
    lists = {str(L): {str(x): dict(precision=shortest(x, 0, [L]), recall=shortest(0, x, [L])) for x in (90, 95, 98)} for L in (45, 50, 55)}
    curve = []                             # for each time and list length, the best setting for that length
    for b in B:
        best = [max((w for w in ways if (*w, b) in at), key=lambda w: at[(*w, b)][L-1]) for L in range(1, 101)]
        curve.append(dict(B=int(b), H=[round(at[(*w, b)][L]*1, 3) for L, w in enumerate(best)], way={L: best[L-1] for L in (45, 50, 55)}))
    return dict(targets=TARGETS, cell=cell, lists=lists, curve=curve, trials=R[0]["trials"], maxB=int(B[-1]))
def ways():
    """The same targets for each way: knockouts with any list length, and way 3 (no previews) against way 4."""
    R = [r for f in sorted(glob.glob(str(RAW/"goal-*.jsonl"))) for r in load(f)]; KN = load(RAW/"knock-list.jsonl"); at = {(r["F"], r["M"], r["B"]): r["H"] for r in R}
    def focus(p, q, direct):
        best = None
        for F, M in sorted({(f, m) for f, m, b in at if (m == 5000) == direct}):
            Bs = sorted(b for f, m, b in at if (f, m) == (F, M))
            for L in range(35, 81):
                v = [min(at[F, M, b][L-1]/L*100-p, at[F, M, b][L-1]*2-q) for b in Bs]
                i = next((i for i, x in enumerate(v) if x >= 0), None)
                if i is None: continue
                t = Bs[0] if i == 0 else Bs[i-1]+(Bs[i]-Bs[i-1])*(-v[i-1])/(v[i]-v[i-1])
                if best is None or t < best["t"]-1e-9: best = dict(t=round(t, 1), M=M, L=L, F=F)
        return best
    def knock(p, q):
        ok = [dict(t=round(mins(r), 1), M=r["M"], D=r["D"], L=L) for r in KN for L in range(20, int(r["F"])+1) if r["H"][L-1]/L*100 >= p and 2*r["H"][L-1] >= q]
        return min(ok, key=lambda x: x["t"]) if ok else None
    full = [r for r in KN if r["F"] == 200]
    longest = max(((L, r["H"][L-1]*2) for r in full for L in range(1, 201) if r["H"][L-1]/L >= .9))          # longest list with 90% precision, its recall
    shortest = min(((L, r["H"][L-1]/L*100) for r in full for L in range(1, 201) if r["H"][L-1]*2 >= 90))      # shortest list with 90% recall, its precision
    T = [(95, 95), (90, 95), (95, 90), (90, 90), (75, 75)]
    return dict(knock={f"{p}-{q}": knock(p, q) for p, q in T}, direct={f"{p}-{q}": focus(p, q, True) for p, q in T}, two={f"{p}-{q}": focus(p, q, False) for p, q in T},
                knockP90=dict(L=longest[0], recall=round(longest[1], 1)), knockR90=dict(L=shortest[0], precision=round(shortest[1], 1)),
                knockEqual=round(max(min(r["H"][L-1]/L*100, 2*r["H"][L-1]) for r in full for L in range(20, 201)), 1))
if __name__ == "__main__":
    d = dict(scatter=scatter(), keep=keep(), goals=goals(), ways=ways(), trial=json.load(open(HERE/"results/trial.json")), speed=SPEED)
    json.dump(d, open(HERE/"results/post.json", "w"), separators=(",", ":"))
    for n, rows in d["scatter"].items():
        print("==", n)
        for r in rows: print(f"{r['kind']:9s}{r['par']:6d} M {r['M']:5d} acc {r['acc']:6.2f} [{r['p10']}-{r['p90']}] in100 {r['in100']:6.2f} fast {sum(r['sec'])/60:6.1f} all {sum(a*b for a,b in zip(r['sec'],SPEED['all']))/60:6.1f} big {sum(a*b for a,b in zip(r['sec'],SPEED['big']))/60:6.1f} q {r['q']}")
    for k, v in d["goals"]["cell"].items(): print("precision-recall", k, v)
    for L, x in d["goals"]["lists"].items(): print("list", L, x)
    print("ways", json.dumps(d["ways"], indent=1))
    for c in d["goals"]["curve"]: print(c["B"], c["way"], {L: (round(c["H"][L-1]/L*100, 1), round(c["H"][L-1]*2, 1)) for L in (45, 50, 55)})
