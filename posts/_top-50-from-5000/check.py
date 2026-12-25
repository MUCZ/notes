"""Compare every number in the text with the data, and look for words that must not appear."""
import json, re, math
from pathlib import Path
from theory import overlap, wrong
HERE = Path(__file__).resolve().parent
D = json.loads((HERE/"results/post.json").read_text()); body = (HERE/"body.html").read_text(); page = (HERE.parent/"top-50-from-5000.html").read_text()
text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", re.sub(r"<svg.*?</svg>|<math.*?</math>", "", body, flags=re.S))).replace("&nbsp;", " ")
bad = []
def ok(c, m):
    if not c: bad.append(m)
def says(s): ok(s in text, "text does not contain: "+s)
S = D["scatter"]; pt = lambda n, k, p: next(r for r in S[n] if r["kind"] == k and r["par"] == p)
acc = lambda n, k, p: round(pt(n, k, p)["acc"]); mins = lambda r: sum(r["sec"])/60
# the model and the theory
for n, s1, s2 in (("Low", .425, .125), ("Medium", .85, .25), ("High", 1.7, .5)):
    says(f"{n}{s1:g}{s2:g}{wrong(100, s2)*100:.0f}%{wrong(500, s1)*100:.0f}%".replace("Low", "Low")) if False else ok(re.search(rf"{n}\s*{s1:g}\s*{s2:g}\s*{wrong(100, s2)*100:.0f}%\s*{wrong(500, s1)*100:.0f}%", text), f"noise table {n}")
looks = [f"{100*overlap(.25/math.sqrt(k)):.0f}%" for k in (1, 4, 16, 64)]
ok(re.search(r"true top 50 that you find\s*"+r"\s*".join(looks), text), f"looks table {looks}")
for s in (.03, .0625, .1): ok(abs((1-overlap(s))-1.063*s) < .004, "linear law")
lb = lambda n, k: (math.lgamma(n+1)-math.lgamma(k+1)-math.lgamma(n-k+1))/math.log(2)
ok(round(lb(5000, 50)) == 400 and round(math.lgamma(51)/math.log(2)) == 214, "bits")
# previews-only simulation against the formula
for n, s in (("low", .425), ("medium", .85), ("high", 1.7)): ok(abs(pt(n, "preview", 0)["acc"]-100*overlap(s)) < 1.2, f"preview theory {n}")
# table of the noise levels, and the findings
for lab, k, p in (("1. Previews only", "preview", 0), ("2. Knockout, 1 of 4", "knock", 4), ("3. Focus without previews", "direct8", 120), ("4. Previews, then focus", "two8", 120)):
    v = [f"{acc(n, k, p)}%" for n in ("low", "medium", "high")]; t = round(mins(pt("medium", k, p)))
    ok(re.search(re.escape(lab)+rf"\s*{t} min\s*"+r"\s*".join(v), text), f"noise result {lab} {t} {v}")
says(f"It finds {acc('medium','two8',60)}% in 60 minutes, {acc('medium','two8',90)}% in 90 minutes and {acc('medium','two8',120)}% in 120 minutes")
kn = [pt("medium", "knock", d) for d in (2, 4, 8, 16)]
says(f"stay between {round(min(r['acc'] for r in kn))}% and {round(max(r['acc'] for r in kn))}%, and they take {round(min(map(mins, kn)))} to {round(max(map(mins, kn)))} minutes")
for b in (150, 180, 240): ok(abs(pt("medium", "two8", b)["acc"]-pt("medium", "direct8", b)["acc"]) < 1, f"ways 3 and 4 equal at {b}")
says(f"60 minutes more to go from {acc('medium','two8',120)}% to {acc('medium','two8',180)}%, and another 60 minutes to reach {acc('medium','two8',240)}%")
says(f"at 150 minutes the way without previews finds {acc('high','direct8',150)}% against {acc('high','two8',150)}%")
says(f"way 4 finds {acc('medium','two4',120)}% instead of {acc('medium','two8',120)}% in 120 minutes")
says(f"about {acc('medium','two8',90)}% of the true top 50 in 90 minutes and about {acc('medium','two8',120)}% in two hours")
ok(round(pt("medium", "knock", 8)["q"]) == 961 and round(pt("medium", "knock", 16)["q"]) == 532, "knockout questions")
ok(round(mins(kn[2])) in (94, 95) and round(mins(kn[3])) == 91, "knockout minutes")
kp = lambda M: next(round(r["acc"]) for r in D["keep"]["medium"] if r["B"] == 90 and r["M"] == M)
says(f"600 photos give {kp(600)}%, 1,000 give {kp(1000)}%, and 2,000 give only {kp(2000)}%")
# three other combinations and the first step of the real run
at = lambda k, p: (acc("medium", k, p), round(mins(pt("medium", k, p))))
says("(A) finds {}% in {} minutes".format(*at("single", 0))); says("(B) finds {}%, but it takes {} minutes".format(*at("twice", 8)))
says("(C) finds {}% in {} minutes, and way 4 finds {}% in the same time".format(*at("second", 105), acc("medium", "two8", 105)))
for n, s in (("low", .125), ("medium", .25), ("high", .5)): ok(abs(pt(n, "single", 0)["acc"]-100*overlap(s)) < 1.5, f"single look theory {n}")
lost = [round(50*(1-overlap(s, 497, 3943))) for s in (.85, 1.7)]
says(f"loses about {lost[0]} of the true top 50 with medium noise, and about {lost[1]} with high noise")
ok(round(497/3943*100) == 13 and round(5000*4999/2*2.3/86400) == 333 and round(5000*4999/2/1e6, 1) == 12.5, "13% kept, pairs, days")
ok(4*2*3*3*3 == 216 and [r.split("</div>")[0].count("<span") for r in body.split('<div class="opts">')[1:6]] == [4, 2, 3, 3, 3], "number of combinations")
# real run
T = {r["noise"]: r for r in D["trial"]["rows"] if r["flags"] == "best"}
ok(round(100*T["high"]["ge18"]) == 8 and 0 < T["medium"]["ge18"] < .01 and T["low"]["ge18"] == 0, "18 or more")
# precision and recall
G = D["goals"]; g = lambda p, q: G["cell"][f"{p}-{q}"]
if "@" not in body:
    exec((HERE/"check_goals.py").read_text())
LOCAL = HERE/"words.local.txt"                     # optional extra words, not in the repository
for w in (*(LOCAL.read_text().split() if LOCAL.exists() else ()), "fatigue", "tired", "exhaust", "@a90", "@KEEP", "@GOALS", "@CONCL", "—"):
    ok(w not in page.lower() if w[0] != "@" else w not in page, "found: "+w)
ok(not re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", page), "CJK characters")
for w in ("should", "would", "crucial", "robust", "simply", ";"):
    for m in re.finditer(rf"\b{w}\b" if w != ";" else ";", re.sub(r"&\w+;", "", text)): print("style:", w, "…"+text[max(0, m.start()-50):m.end()+30])
print("FAILED:\n  "+"\n  ".join(bad) if bad else "All numbers in the text match the data.")
