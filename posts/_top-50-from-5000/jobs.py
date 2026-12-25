"""Write job lists for engine.cpp."""
import json, sys
NOISE = {"low": (.425, .125), "medium": (.85, .25), "high": (1.7, .5)}
BUD = [60, 75, 90, 105, 120, 150, 180, 240, 300]
KEEP = [250, 400, 600, 800, 1000, 1300, 1600, 2000, 2500, 3200]
def line(i, m, n, M, D, B=0, F=50): print(i, m, *NOISE[n], M, D, B, F)
kind = sys.argv[1]
if kind == "keep":                      # how many items to keep after the previews
    n, D = sys.argv[2], int(sys.argv[3])
    for B in BUD:
        for M in KEEP: line(f"{n}-{D}-{B}-{M}", "focus", n, M, D, B)
if kind == "final":                     # the best M from "keep", rerun with new random numbers
    n = sys.argv[2]
    line(f"{n}/preview/0", "preview", n, 50, 0)
    for D in (2, 4, 8, 16): line(f"{n}/knock/{D}", "knockout", n, 5000, D)
    for M in (400, 600, 1000, 1600, 2500): line(f"{n}/preknock/{M}", "preview+knockout", n, M, 4)
    for D in (4, 8):
        R = [json.loads(l) for l in open(f"results/raw/keep-{n}-{D}.jsonl")]
        for B in BUD:
            M = max((r for r in R if r["B"] == B), key=lambda r: r["hits"])["M"]
            line(f"{n}/two{D}/{B}", "focus", n, M, D, B)
            if B >= 90: line(f"{n}/direct{D}/{B}", "focus", n, 5000, D, B)
if kind == "goal":                      # precision and recall for many list lengths, medium noise
    F, part, D = map(int, sys.argv[2:5])
    for i, B in enumerate([60, 75, 90, 105, 120, 135, 150, 180, 210, 240, 300, 420]):
        for M in [400, 600, 800, 1000, 1300, 1600, 2000, 2500, 5000]:
            if i % 3 == part: line(f"goal-{F}-{B}-{M}", "focus", "medium", M, D, B, F)
if kind == "extra":                     # more list lengths near the targets of Section 6
    for F in (47, 48, 52, 53):
        for B, Ms in ((75, (800, 1000, 1300)), (90, (800, 1000, 1300)), (105, (800, 1000, 1300, 1600, 2000)), (120, (800, 1000, 1300, 1600, 2000)), (135, (1300, 1600, 2000)), (150, (1300, 1600, 2000)), (180, (1300, 1600, 2000))):
            for M in Ms: line(f"goal-{F}-{B}-{M}", "focus", "medium", M, 8, B, F)
    for F in (48, 52, 57):
        for B in (240, 300, 420):
            for M in (2500, 5000): line(f"goal-{F}-{B}-{M}", "focus", "medium", M, 8, B, F)
if kind == "knock":                     # knockouts that return more or fewer than 50 items (here focus = places to fill)
    for F in (30, 35, 40, 45, 50, 55, 60, 70, 85, 100, 150, 200):
        for D in (4, 8, 16):
            line(f"knock-{F}-{D}-5000", "knockout", "medium", 5000, D, 0, F)
            for M in (400, 600, 1000, 1600, 2500): line(f"knock-{F}-{D}-{M}", "preview+knockout", "medium", M, D, 0, F)
if kind == "second":                    # best number to keep when dropped photos get a second preview, 105 minutes
    for n in NOISE:
        for M in (400, 600, 800, 1000, 1300, 1600, 2000): line(f"{n}/second-{M}/105", "second+focus", n, M, 8, 105)
if kind == "other":                     # three other combinations in the time chart
    R = [json.loads(l) for l in open("results/raw/second-search.jsonl")]
    for n in NOISE:
        M = max((r for r in R if r["id"].startswith(n+"/")), key=lambda r: r["hits"])["M"]
        line(f"{n}/single/0", "single", n, 5000, 0); line(f"{n}/twice/8", "repeat-knockout", n, 5000, 8); line(f"{n}/second/105", "second+focus", n, M, 8, 105)
