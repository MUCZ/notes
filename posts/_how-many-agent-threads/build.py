"""Put text, styles, charts and results into one HTML file. Usage: build.py <output.html>"""
import html,json,os,re,sys
from papers import GROUPS
HERE=os.path.dirname(os.path.abspath(__file__));read=lambda p:open(os.path.join(HERE,p),encoding="utf-8").read();res=lambda p:json.loads(read(f"results/{p}.json"))
TITLE="How many agent threads should I run?";DESC="When I work with AI agents, I tend to open too many threads until I feel overwhelmed. In this note, I look for the best strategy."
def var(m): return '<span class="var">'+re.sub(r"[0-9()+×−*/=<>·.]+",lambda q:f"<i>{html.escape(q.group())}</i>",m.group(1))+"</span>"
mark=lambda s:re.sub(r"\{([^{}<>]+(?:>[^{}<>]+)?)\}",var,s)
mi=lambda x:f"<mi>{x}</mi>";mo=lambda x:f"<mo>{x}</mo>";mn=lambda x:f"<mn>{x}</mn>";row=lambda *a:"<mrow>"+"".join(a)+"</mrow>";frac=lambda a,b:f"<mfrac>{row(a)}{row(b)}</mfrac>";txt=lambda x:f"<mtext>{x}</mtext>"
A,T,c,N,n,w,X=map(mi,"ATcNnwX");plus,minus,eq,gt=mo("+"),mo("−"),mo("="),mo("&gt;");star="<msup><mi>N</mi><mo>*</mo></msup>";sq=lambda x:f"<msup>{row(x)}<mn>2</mn></msup>"
par=lambda x:mo("(")+x+mo(")");thin='<mspace width="0.15em"/>'
EQ=dict(
 score=txt("score")+eq+frac(txt("value per hour"),mn(1)+plus+w+mo("×")+txt("switching share")),
 supply=frac(N,A+plus+T+plus+c+thin+N),
 handle=frac(mn(1),T+plus+c+thin+N),
 cross=star+eq+mn(1)+plus+frac(A,T+plus+c+thin+star),
 solved=star+eq+mn(1)+plus+frac(mn(2)+A,T+plus+c+plus+"<msqrt>"+row(sq(par(T+plus+c)),plus,mn(4),c,thin,A)+"</msqrt>"),
 next=A+gt+par(n+minus+mn(1))+T+plus+c+thin+f"<msup>{n}<mn>2</mn></msup>",
 goal2=txt("score")+mo("∝")+frac(X,mn(1)+plus+w+mo("·")+X+mo("·")+c+thin+N)+eq+frac(mn(1),frac(mn(1),X)+plus+w+thin+c+thin+N))
def papers():
    L=["","How the setting differs","How the question differs","What they find","What I take from it"];o=['<div class="papers"><table><colgroup><col class="t"><col><col><col><col></colgroup><thead><tr>'+"".join(f"<th>{x or 'Paper'}</th>" for x in L)+"</tr></thead><tbody>"]
    for g,rows in GROUPS:
        o.append(f'<tr class="group"><td colspan="5">{g}</td></tr>')
        for title,url,by,*cells in rows:
            o.append(f'<tr><td><span class="name"><a href="{url}">{html.escape(title)}</a></span><span class="by">{by}</span></td>'+"".join(f'<td data-l="{l}">{mark(x)}</td>' for l,x in zip(L[1:],cells))+"</tr>")
    return "".join(o)+"</tbody></table></div>"
def data():
    H=res("habit");M=res("months")["sizes"];G=res("grid");S=res("surface");R=res("real");O=res("mine");P=res("others")["main"]
    keep=lambda d:{**{k:round(d[k],3) for k in ("mean","worst","top","switch","wait")},"cap":int(d["cap"]),"hist":[round(v) for v in d["hist"]]}
    low=[j for j,c in enumerate(G["c"]) if c<=.301]   # the map stops at a switching cost of 30% of a reply per open thread
    cut=lambda t:[[r[j] for j in low] for r in t]
    return dict(habit={k:[[round(x,3) for x in r] for r in H[k]] for k in H},months=dict(bin=.04,sizes={s:[keep(d) for d in M[s]] for s in M}),
        grid=dict(a=G["a"],c=[G["c"][j] for j in low],**{q:{k:cut(G["large|"+q][k]) for k in ("rule","3","best")} for q in ("0","0.1","0.2")}),
        surface=S,real={k:R[k] for k in ("edges","A","T","C")},mine=O,others=P)
body=mark(re.sub(r"\} = (?=\d)","}&nbsp;=&nbsp;",read("body.html")));body=re.sub(r"\[\[(\w+)\]\]",lambda m:papers() if m.group(1)=="papers" else f'<math display="block">{row(EQ[m.group(1)])}</math>',body)
page=f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{TITLE}</title>
<meta name="description" content="{DESC}">
<meta name="date" content="2026-12-24">
<meta name="tags" content="agents, modeling, simulation">
<style>
{read("post.css")}</style>
</head>
<body>
{body}
<script>
const D={json.dumps(data(),separators=(",",":"))};
{read("sim.js")}{read("post.js")}</script>
</body>
</html>
"""
open(sys.argv[1],"w",encoding="utf-8").write(page);print(sys.argv[1],len(page.encode())//1024,"KB")
