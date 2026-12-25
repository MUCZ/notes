# run inside check.py: numbers of Section 6
up = lambda x: int(x+.5)                      # same rounding as the chart
base = up(g(95, 95)["t"])
for lab, p, q in (("Few errors of both kinds", 95, 95), ("More wrong photos", 90, 95), ("More missing favorites", 95, 90), ("More of both", 90, 90)):
    t = up(g(p, q)["t"]); saved = "" if (p, q) == (95, 95) else rf"\s*{base-t} min"
    ok(re.search(rf"{lab}\s*{p}%\s*{q}%\s*{g(p, q)['L']}\s*{t} min{saved}", text), f"goal row {lab}")
ok(g(95, 95)["L"] == 50 and g(90, 90)["L"] == 50, "list length for equal targets")
ok(g(98, 98) is None and G["maxB"] == 420, "98% for both is not reached in 7 hours")
says("within 7 hours")
best = lambda B: max((r for r in D["keep"]["medium"] if r["B"] == B), key=lambda r: r["acc"])["M"]
ok((best(75), best(90), best(120)) == (800, 1000, 1300), "best number to keep")
ok(pt("medium", "two8", 90)["in100"] > 99.5, "near misses")
raw = {}
import glob
for f in glob.glob(str(HERE/"results/raw/goal-*.jsonl")):
    for l in open(f): r = json.loads(l); raw[r["F"], r["M"], r["B"]] = r["H"]
gain45 = [100/45*(raw[45, M, B][44]-raw[50, M, B][44]) for M, B in ((1000, 90), (1300, 120), (1600, 180))]
gain55 = [2*(raw[55, M, B][54]-raw[50, M, B][54]) for M, B in ((1000, 90), (1300, 120), (1600, 180))]
print("aim at the list length: precision gain, 45 items", [round(x, 1) for x in gain45], "recall gain, 55 items", [round(x, 1) for x in gain55])
ok(all(.5 < x < 2 for x in gain45), "about one point more precision")

W = D["ways"]; four = ("95-95", "90-95", "95-90", "90-90")
ok(all(W["knock"][k] is None for k in four), "knockout reaches a target")
for lab, k in (("3. Focus without previews", "direct"), ("4. Previews, then focus", "two")):
    ok(re.search(re.escape(lab)+r"\s*"+r"\s*".join(f"{up(W[k][x]['t'])} min" for x in four), text), f"ways table {k}")
ok(all(abs(W["two"][k]["t"]-g(*map(int, k.split("-")))["t"]) < .01 for k in four), "ways table and target map differ")
says(f"can return only about {W['knockP90']['L']} photos, and they contain two thirds"); ok(abs(W["knockP90"]["recall"]-66.7) < 1.5, "two thirds")
ok(all(2*r["acc"] < 180 for r in S["medium"] if r["kind"] == "preview"), "previews only")
says(f"it needs about {W['knockR90']['L']} photos, and only {W['knockR90']['precision']:.0f}% of them are correct")
ok(up(W["knock"]["75-75"]["t"]) == 70 and W["two"]["75-75"]["t"] <= 60, "75% for both")
# the rule for the number to keep: time of the first full look (2 of 8) as a share of the time after the previews
share = []
for b in (60, 75, 90, 105, 120):
    r = pt("medium", "two8", b); share.append(r["M"]/8*6.55/(b*60-r["sec"][0]))
print("first look as a share of the remaining time", [round(x, 2) for x in share]); ok(all(.23 < x < .36 for x in share), "a quarter to a third")
