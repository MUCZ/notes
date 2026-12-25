(function(){
"use strict";

const NS = "http://www.w3.org/2000/svg";
const C = {
  text: "#18181b", muted: "#52525b", subtle: "#71717a", border: "#e4e4e7", grid: "#eeede9",
  blue: "#3f78b5", blueSoft: "#dfe9f4", teal: "#2f9b7d", tealSoft: "#cfe8df",
  orange: "#d4723c", orangeSoft: "#f8e6db", neutral: "#ecebe5", slate: "#8a8980", ref: "#52525b"
};

const $ = id => document.getElementById(id);
const el = (tag, attrs, text) => {
  const n = document.createElementNS(NS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
};
const htmlEl = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
const fmt1 = x => x.toFixed(1);
const num = x => x.toLocaleString("en-US");
const names = { low: "low", medium: "medium", high: "high" };
const noiseOptions = [{ label: "Low", value: "low" }, { label: "Medium", value: "medium" }, { label: "High", value: "high" }];

function makeSeg(label, options, value, onChange) {
  const wrap = htmlEl("div", "ctl");
  wrap.appendChild(htmlEl("span", "", label));
  const seg = htmlEl("div", "seg");
  const btns = [];
  options.forEach(opt => {
    const b = htmlEl("button", "", opt.label);
    b.type = "button";
    b.setAttribute("aria-pressed", String(opt.value === value));
    b.addEventListener("click", () => {
      btns.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      onChange(opt.value);
    });
    btns.push(b);
    seg.appendChild(b);
  });
  wrap.appendChild(seg);
  return { el: wrap, set: v => btns.forEach((b, i) => b.setAttribute("aria-pressed", String(options[i].value === v))) };
}

function makeLegend(target, items) {
  const host = $(target);
  host.innerHTML = "";
  items.forEach(it => {
    const sp = htmlEl("span");
    const sw = htmlEl("i", it.kind || "");
    if (it.tag) sw.textContent = it.tag;
    if (it.kind === "dash") sw.style.borderTopColor = it.color;
    else sw.style.background = it.color;
    sp.appendChild(sw);
    sp.appendChild(document.createTextNode(it.label));
    host.appendChild(sp);
  });
}

function makeDataTable(target, summaryText, headers, rows) {
  const d = $(target);
  d.innerHTML = "";
  d.appendChild(htmlEl("summary", "", summaryText));
  const sc = htmlEl("div", "scroll");
  const t = htmlEl("table");
  const thead = htmlEl("thead");
  const hr = htmlEl("tr");
  headers.forEach(h => hr.appendChild(htmlEl("th", "", h)));
  thead.appendChild(hr);
  t.appendChild(thead);
  const tb = htmlEl("tbody");
  rows.forEach(r => {
    const tr = htmlEl("tr");
    r.forEach(cell => tr.appendChild(htmlEl("td", "", cell)));
    tb.appendChild(tr);
  });
  t.appendChild(tb);
  sc.appendChild(t);
  d.appendChild(sc);
}

// Shared tooltip
const tip = htmlEl("div");
tip.id = "tip";
document.body.appendChild(tip);
function showTip(ev, title, lines) {
  tip.innerHTML = "";
  tip.appendChild(htmlEl("strong", "", title));
  lines.forEach(ln => {
    const row = htmlEl("div");
    if (ln.color) {
      const i = htmlEl("i");
      i.style.background = ln.color;
      row.appendChild(i);
    }
    row.appendChild(htmlEl("span", "", ln.label + " "));
    row.appendChild(htmlEl("b", "", ln.value));
    tip.appendChild(row);
  });
  tip.style.display = "block";
  const pad = 14;
  let x = ev.clientX + pad, y = ev.clientY - 12;
  const r = tip.getBoundingClientRect();
  if (x + r.width > window.innerWidth - 10) x = ev.clientX - r.width - pad;
  if (y + r.height > window.innerHeight - 10) y = window.innerHeight - r.height - 10;
  if (y < 8) y = 8;
  tip.style.left = x + "px";
  tip.style.top = y + "px";
}
function hideTip() { tip.style.display = "none"; }


// Plot frame: grid, ticks and titles. Returns the two scales.
function frame(svg, o) {
  svg.setAttribute("viewBox", `0 0 ${o.W} ${o.H}`);
  svg.innerHTML = "";
  const { l, r, t, b } = o.m, pw = o.W - l - r, ph = o.H - t - b;
  const f = o.log ? Math.log : v => v;
  const x = v => l + (f(v) - f(o.x[0])) / (f(o.x[1]) - f(o.x[0])) * pw;
  const y = v => t + ph - (v - o.y[0]) / (o.y[1] - o.y[0]) * ph;
  o.yt.forEach(v => {
    svg.appendChild(el("line", { x1: l, x2: o.W - r, y1: y(v), y2: y(v), stroke: C.grid }));
    svg.appendChild(el("text", { x: l - 7, y: y(v) + 4, "text-anchor": "end" }, v + (o.unit === undefined ? "%" : o.unit)));
  });
  o.xt.forEach(v => svg.appendChild(el("text", { x: x(v), y: o.H - b + 18, "text-anchor": "middle" }, num(v))));
  svg.appendChild(el("text", { x: l + pw / 2, y: o.H - 5, "text-anchor": "middle" }, o.xl));
  if (o.yl) svg.appendChild(el("text", { x: 2, y: 12 }, o.yl));
  return { x, y, l, t, pw, ph, bottom: t + ph, right: o.W - r };
}
const path = pts => pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
const line = (svg, pts, color, extra) => svg.appendChild(el("path", Object.assign({ d: path(pts), fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, extra)));
const dot = (svg, x, y, color, extra) => svg.appendChild(el("circle", Object.assign({ cx: x, cy: y, r: 4.5, fill: color, stroke: "#fff", "stroke-width": 2 }, extra)));
const label = (svg, x, y, text, anchor, cls) => svg.appendChild(el("text", { x, y, "text-anchor": anchor || "start", class: "halo " + (cls || "c-text") }, text));
const hover = (node, title, lines) => {
  node.addEventListener("mousemove", ev => showTip(ev, title, lines));
  node.addEventListener("mouseleave", hideTip);
};

// Normal distribution, for the chance of a wrong answer.
function Phi(x) {                                   // Abramowitz and Stegun 26.2.17, error below 1e-7
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
}
function inv(p) { let a = -9, b = 9; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m; } return (a + b) / 2; }
const score = rank => inv(1 - (rank - 0.5) / 5000);
const wrong = (rank, sigma) => Phi(-(score(50) - score(rank)) / (sigma * Math.SQRT2));
const SIGMA = { look: { low: 0.125, medium: 0.25, high: 0.5 }, preview: { low: 0.425, medium: 0.85, high: 1.7 } };
const LEVEL = { low: "#9dbcdc", medium: "#3f78b5", high: "#1f4570" };
const pct = v => v < 0.0005 ? "less than 0.1%" : (v * 100).toFixed(v < 0.01 ? 1 : 0) + "%";

// ---------- Fig. 1: the chance of a wrong answer ----------
function fig1() {
  let kind = "look";
  $("f1-controls").appendChild(makeSeg("Answer based on", [{ label: "A full look", value: "look" }, { label: "A quick preview", value: "preview" }], kind, v => { kind = v; draw(); }).el);
  makeLegend("f1-legend", ["low", "medium", "high"].map(k => ({ label: "Noise: " + k, color: LEVEL[k], kind: "line" })));
  const ranks = []; for (let i = 0; i <= 90; i++) ranks.push(51 * Math.pow(2500 / 51, i / 90));
  function draw() {
    const s = SIGMA[kind], svg = $("f1"), p = frame(svg, { W: 700, H: 270, m: { l: 44, r: 18, t: 24, b: 42 }, x: [51, 2500], y: [0, 50], log: true, yt: [0, 10, 20, 30, 40, 50], xt: [51, 100, 200, 500, 1000, 2500], xl: "True rank of the other photo (rank 50 is always in the pair)", yl: "Chance of a wrong answer" });
    ["low", "medium", "high"].forEach(k => line(svg, ranks.map(r => [p.x(r), p.y(100 * wrong(r, s[k]))]), LEVEL[k]));
    const guide = svg.appendChild(el("line", { y1: p.t, y2: p.bottom, stroke: C.subtle, "stroke-width": 1, visibility: "hidden" }));
    const hit = svg.appendChild(el("rect", { x: p.l, y: p.t, width: p.pw, height: p.ph, fill: "transparent", style: "cursor:crosshair" }));
    hit.addEventListener("mousemove", ev => {
      const b = svg.getBoundingClientRect(), q = ((ev.clientX - b.left) / b.width * 700 - p.l) / p.pw;
      const r = Math.max(51, Math.min(2500, Math.round(51 * Math.pow(2500 / 51, q))));
      guide.setAttribute("x1", p.x(r)); guide.setAttribute("x2", p.x(r)); guide.setAttribute("visibility", "visible");
      showTip(ev, "Rank 50 against rank " + num(r), ["low", "medium", "high"].map(k => ({ label: "Noise " + k + ":", value: pct(wrong(r, s[k])), color: LEVEL[k] })));
    });
    hit.addEventListener("mouseleave", () => { guide.setAttribute("visibility", "hidden"); hideTip(); });
    $("f1-answer").innerHTML = "With medium noise, the lower-ranked photo wins in <b>" + pct(wrong(100, s.medium)) + "</b> of the pairs of rank 50 and rank 100, and in <b>" + pct(wrong(500, s.medium)) + "</b> of the pairs of rank 50 and rank 500.";
    makeDataTable("f1-data", "Show the numbers", ["Rank 50 against", "Low noise", "Medium noise", "High noise"], [51, 75, 100, 200, 500, 1000, 2500].map(r => ["rank " + num(r)].concat(["low", "medium", "high"].map(k => pct(wrong(r, s[k]))))));
  }
  draw();
}

// ---------- Fig. 2: time against accuracy ----------
const SPEED = DATA.speed;
const minutes = (r, s) => r.sec.reduce((a, v, i) => a + v * SPEED[s][i], 0) / 60;
const KIND = {
  two8: { label: "Previews, then focus", color: C.teal, kind: "line" },
  direct8: { label: "Focus without previews", color: C.blue, kind: "line" },
  knock: { label: "Knockout of all photos", color: C.orange, kind: "dia" },
  preknock: { label: "Previews, then knockout", color: C.orange, kind: "diah" },
  preview: { label: "Previews only", color: C.ref, kind: "sq" },
  single: { label: "One full look at each photo", color: C.slate, kind: "tag", tag: "A" },
  twice: { label: "Knockout, two wins needed", color: C.slate, kind: "tag", tag: "B" },
  second: { label: "Second preview, then focus", color: C.slate, kind: "tag", tag: "C" }
};
const methodName = r => ({
  two8: "Previews, then focus", direct8: "Focus without previews",
  knock: "Knockout, 1 of " + r.par, preknock: "Previews, then knockout, 1 of 4", preview: "Previews only",
  single: "One full look at each photo, yes or no", twice: "Knockout, 1 of 8, two wins needed", second: "Second preview for dropped photos, then focus"
})[r.kind];
function fig2() {
  let noise = "medium", speed = "fast";
  const c = $("f2-controls");
  c.appendChild(makeSeg("Noise", noiseOptions, noise, v => { noise = v; draw(); }).el);
  c.appendChild(makeSeg("Speed", [{ label: "Fast stretches", value: "fast" }, { label: "All stretches", value: "all" }, { label: "Groups of 8 slower", value: "big" }], speed, v => { speed = v; draw(); }).el);
  makeLegend("f2-legend", Object.values(KIND));
  function draw() {
    const rows = DATA.scatter[noise].filter(r => KIND[r.kind] && r.par <= (r.kind === "preknock" ? 1000 : 240));
    const svg = $("f2"), p = frame(svg, { W: 940, H: 470, m: { l: 46, r: 20, t: 26, b: 44 }, x: [30, 400], y: [0, 100], yt: [0, 20, 40, 60, 80, 100], xt: [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360, 390], xl: "Your time in minutes", yl: "Share of the true top 50 that you find" });
    rows.forEach(r => {
      const t = ["fast", "all", "big"].map(s => minutes(r, s)), y = p.y(r.acc);
      svg.appendChild(el("line", { x1: p.x(Math.min(...t)), x2: p.x(Math.max(...t)), y1: y, y2: y, stroke: KIND[r.kind].color, "stroke-width": 1.5, opacity: 0.28 }));
    });
    ["direct8", "two8"].forEach(k => {
      const rs = rows.filter(r => r.kind === k).sort((a, b) => a.par - b.par);
      line(svg, rs.map(r => [p.x(minutes(r, speed)), p.y(r.acc)]), KIND[k].color);
    });
    rows.forEach(r => {
      const x = p.x(minutes(r, speed)), y = p.y(r.acc), k = KIND[r.kind]; let n;
      if (k.kind === "dia" || k.kind === "diah") n = svg.appendChild(el("path", { d: `M${x},${y - 6.5}L${x + 6.5},${y}L${x},${y + 6.5}L${x - 6.5},${y}Z`, fill: k.kind === "dia" ? k.color : "#fff", stroke: k.kind === "dia" ? "#fff" : k.color, "stroke-width": k.kind === "dia" ? 1.5 : 2 }));
      else if (k.kind === "sq") n = svg.appendChild(el("rect", { x: x - 5, y: y - 5, width: 10, height: 10, rx: 1.5, fill: k.color, stroke: "#fff", "stroke-width": 1.5 }));
      else if (k.kind === "tag") { svg.appendChild(el("circle", { cx: x, cy: y, r: 8, fill: "#6f6e66", stroke: "#fff", "stroke-width": 1.5 })); svg.appendChild(el("text", { x, y: y + 3.8, "text-anchor": "middle", class: "on" }, k.tag)); }
      else n = dot(svg, x, y, k.color);
      const t = svg.appendChild(el("circle", { cx: x, cy: y, r: 11, fill: "transparent", style: "cursor:pointer" }));
      hover(t, methodName(r), [
        { label: "Finds:", value: fmt1(r.acc) + "%", color: k.color }, { label: "8 of 10 runs:", value: r.p10 + "% to " + r.p90 + "%" },
        { label: "Time:", value: Math.round(minutes(r, speed)) + " min" }, { label: "Time range:", value: Math.round(Math.min(...["fast", "all", "big"].map(s => minutes(r, s)))) + " to " + Math.round(Math.max(...["fast", "all", "big"].map(s => minutes(r, s)))) + " min" },
        { label: "Kept after previews:", value: r.M < 5000 ? num(r.M) : "no previews" }
      ].filter(q => r.kind !== "preview" || q.label !== "Kept after previews:"));
    });
    rows.filter(r => r.kind === "knock").forEach(r => label(svg, p.x(minutes(r, speed)) + (r.par === 8 ? 4 : 0), p.y(r.acc) + (r.par === 16 ? -12 : 21), "1 of " + r.par, "middle"));
    const pv = rows.find(r => r.kind === "preview"); label(svg, p.x(minutes(pv, speed)) + 11, p.y(pv.acc) + 4, "previews only");
    const at = (k, b) => rows.find(r => r.kind === k && r.par === b), a = at("two8", 120), d = at("direct8", 120), q = rows.find(r => r.kind === "knock" && r.par === 4);
    $("f2-answer").innerHTML = "With " + noise + " noise, previews and then focus find <b>" + Math.round(a.acc) + "%</b> in " + Math.round(minutes(a, speed)) + " minutes. Focus without previews finds <b>" + Math.round(d.acc) + "%</b> in " + Math.round(minutes(d, speed)) + " minutes, and a knockout with groups of 4 finds <b>" + Math.round(q.acc) + "%</b> in " + Math.round(minutes(q, speed)) + " minutes.";
    makeDataTable("f2-data", "Show all points", ["Method", "Finds", "8 of 10 runs", "Fast stretches", "All stretches", "Groups of 8 slower", "Kept", "Questions"], rows.slice().sort((x, y) => minutes(x, "fast") - minutes(y, "fast")).map(r => [methodName(r), fmt1(r.acc) + "%", r.p10 + "% to " + r.p90 + "%", Math.round(minutes(r, "fast")) + " min", Math.round(minutes(r, "all")) + " min", Math.round(minutes(r, "big")) + " min", r.kind === "preview" ? "50" : r.M < 5000 ? num(r.M) : "all", num(r.q)]));
  }
  draw();
}

// ---------- Fig. 3: how many items to keep after the previews ----------
function fig3() {
  let noise = "medium";
  const B = [60, 75, 90, 120, 180], col = ["#b5dccf", "#84c6b1", "#4fae92", "#25846a", "#125240"];
  $("f3-controls").appendChild(makeSeg("Noise", noiseOptions, noise, v => { noise = v; draw(); }).el);
  makeLegend("f3-legend", B.map((b, i) => ({ label: b + " minutes", color: col[i], kind: "line" })));
  function draw() {
    const R = DATA.keep[noise], Ms = [...new Set(R.map(r => r.M))].sort((a, b) => a - b), svg = $("f3");
    const p = frame(svg, { W: 700, H: 310, m: { l: 44, r: 20, t: 24, b: 42 }, x: [250, 3200], y: [0, 100], log: true, yt: [0, 20, 40, 60, 80, 100], xt: [250, 400, 600, 1000, 1600, 2500, 3200], xl: "Photos that you keep after the previews", yl: "Share of the true top 50 that you find" });
    const at = (b, m) => R.find(r => r.B === b && r.M === m).acc, best = {};
    B.forEach((b, i) => {
      line(svg, Ms.map(m => [p.x(m), p.y(at(b, m))]), col[i]);
      best[b] = Ms.reduce((a, m) => at(b, m) > at(b, a) ? m : a, Ms[0]);
    });
    B.forEach((b, i) => dot(svg, p.x(best[b]), p.y(at(b, best[b])), col[i], { r: 5 }));
    const guide = svg.appendChild(el("line", { y1: p.t, y2: p.bottom, stroke: C.subtle, "stroke-width": 1, visibility: "hidden" }));
    Ms.forEach((m, i) => {
      const a = i ? (p.x(Ms[i - 1]) + p.x(m)) / 2 : p.l, z = i < Ms.length - 1 ? (p.x(Ms[i + 1]) + p.x(m)) / 2 : p.right;
      const h = svg.appendChild(el("rect", { x: a, y: p.t, width: z - a, height: p.ph, fill: "transparent", style: "cursor:crosshair" }));
      h.addEventListener("mousemove", ev => { guide.setAttribute("x1", p.x(m)); guide.setAttribute("x2", p.x(m)); guide.setAttribute("visibility", "visible"); showTip(ev, "Keep " + num(m) + " photos", B.map((b, j) => ({ label: b + " min:", value: Math.round(at(b, m)) + "%", color: col[j] }))); });
      h.addEventListener("mouseleave", () => { guide.setAttribute("visibility", "hidden"); hideTip(); });
    });
    $("f3-answer").innerHTML = "With " + noise + " noise, the best number to keep is about <b>" + num(best[75]) + "</b> for 75 minutes, <b>" + num(best[120]) + "</b> for 120 minutes, and <b>" + num(best[180]) + "</b> for 180 minutes.";
    makeDataTable("f3-data", "Show the numbers", ["Photos kept"].concat(B.map(b => b + " min")), Ms.map(m => [num(m)].concat(B.map(b => fmt1(at(b, m)) + "%"))));
  }
  draw();
}

// ---------- Fig. 4: precision and recall ----------
function fig4() {
  const G = DATA.goals, cv = G.curve; let i0 = cv.findIndex(c => c.B === 120), L0 = 50;
  const wrap = htmlEl("label", "ctl range"), out = htmlEl("output"), inp = htmlEl("input");
  wrap.appendChild(htmlEl("span", "", "Your time")); wrap.appendChild(out); wrap.appendChild(inp);
  Object.assign(inp, { type: "range", min: 0, max: cv.length - 1, step: 1, value: i0 });
  inp.addEventListener("input", () => { i0 = +inp.value; draw(); });
  $("f4-controls").appendChild(wrap);
  makeLegend("f4-legend", [{ label: "Precision", color: C.blue, kind: "line" }, { label: "Recall", color: C.orange, kind: "line" }]);
  const pr = (c, L) => [c.H[L - 1] / L * 100, c.H[L - 1] * 2];
  function draw() {
    const c = cv[i0]; out.textContent = c.B + " minutes"; inp.setAttribute("aria-valuetext", c.B + " minutes");
    const svg = $("f4a"), p = frame(svg, { W: 450, H: 290, m: { l: 42, r: 16, t: 24, b: 42 }, x: [30, 80], y: [50, 100], yt: [50, 60, 70, 80, 90, 100], xt: [30, 40, 45, 50, 55, 60, 70, 80], xl: "Length of the list that you return" });
    const Ls = []; for (let L = 30; L <= 80; L++) Ls.push(L);
    svg.appendChild(el("line", { x1: p.x(50), x2: p.x(50), y1: p.t, y2: p.bottom, stroke: C.subtle, "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
    [[0, C.blue], [1, C.orange]].forEach(([k, col]) => {
      const pts = Ls.filter(L => pr(c, L)[k] >= 50).map(L => [p.x(L), p.y(pr(c, L)[k])]);
      line(svg, pts, col);
      [45, 50, 55].forEach(L => { if (pr(c, L)[k] >= 50) dot(svg, p.x(L), p.y(pr(c, L)[k]), col); });
    });
    const guide = svg.appendChild(el("line", { y1: p.t, y2: p.bottom, stroke: C.subtle, "stroke-width": 1, visibility: "hidden" }));
    const hit = svg.appendChild(el("rect", { x: p.l, y: p.t, width: p.pw, height: p.ph, fill: "transparent", style: "cursor:crosshair" }));
    hit.addEventListener("mousemove", ev => {
      const b = svg.getBoundingClientRect(), L = Math.max(30, Math.min(80, Math.round(30 + 50 * ((ev.clientX - b.left) / b.width * 450 - p.l) / p.pw))), v = pr(c, L);
      guide.setAttribute("x1", p.x(L)); guide.setAttribute("x2", p.x(L)); guide.setAttribute("visibility", "visible");
      showTip(ev, "Return " + L + " photos", [{ label: "Precision:", value: fmt1(v[0]) + "%", color: C.blue }, { label: "Recall:", value: fmt1(v[1]) + "%", color: C.orange }]);
    });
    hit.addEventListener("mouseleave", () => { guide.setAttribute("visibility", "hidden"); hideTip(); });
    $("f4-stats").innerHTML = [45, 50, 55].map(L => { const v = pr(c, L); return "<div><b>" + L + " photos</b>precision " + fmt1(v[0]) + "%, recall " + fmt1(v[1]) + "%</div>"; }).join("");
  }
  draw();
  // Map of targets
  const T = G.targets, map = $("f4b"); map.style.gridTemplateColumns = "minmax(min(88px,12vw),1.1fr) repeat(" + T.length + ",1fr)";
  map.appendChild(htmlEl("div", "hd", "Recall"));
  T.forEach(t => map.appendChild(htmlEl("div", "hd", "Prec. " + t + "%")));
  const times = Object.values(G.cell).filter(Boolean).map(c => c.t), lo = Math.min(...times), hi = Math.max(...times);
  T.forEach(q => {
    map.appendChild(htmlEl("div", "rl", q + "%"));
    T.forEach(t => {
      const c = G.cell[t + "-" + q], d = htmlEl("div", "cell" + (c ? "" : " none"));
      if (c) {
        const s = Math.log(c.t / lo) / Math.log(hi / lo);
        d.style.background = `color-mix(in srgb, ${C.teal} ${Math.round(8 + 42 * s)}%, #fff)`;
        d.appendChild(htmlEl("b", "", Math.round(c.t) + " min")); d.appendChild(htmlEl("small", "", "list of " + c.L));
        hover(d, "Precision " + t + "%, recall " + q + "%", [{ label: "Time:", value: Math.round(c.t) + " min" }, { label: "List length:", value: String(c.L) }, { label: "Kept after previews:", value: c.M < 5000 ? num(c.M) : "no previews" }]);
      } else { d.appendChild(htmlEl("b", "", G.maxB / 60 + " hours")); d.appendChild(htmlEl("small", "", "or more")); }
      map.appendChild(d);
    });
  });
  makeDataTable("f4-data", "Show the numbers", ["Time", "Precision, 45 photos", "Recall, 45 photos", "Both, 50 photos", "Precision, 55 photos", "Recall, 55 photos", "Kept, for 50 photos"], cv.map(c => [c.B + " min", fmt1(pr(c, 45)[0]) + "%", fmt1(pr(c, 45)[1]) + "%", fmt1(pr(c, 50)[0]) + "%", fmt1(pr(c, 55)[0]) + "%", fmt1(pr(c, 55)[1]) + "%", c.way["50"][1] < 5000 ? num(c.way["50"][1]) : "all"]));
}

// ---------- Fig. 5: the real run against the model ----------
function fig5() {
  const rows = DATA.trial.rows.filter(r => r.flags === "best"), svg = $("f5"), top = 20;
  const p = frame(svg, { W: 700, H: 250, m: { l: 44, r: 18, t: 24, b: 42 }, x: [0, 26], y: [0, top], yt: [0, 5, 10, 15, 20], xt: [0, 5, 10, 15, 20, 25], xl: "Challengers that stay in the final 50 (of 54)", yl: "Share of simulated runs" });
  makeLegend("f5-legend", rows.map(r => ({ label: "Noise: " + r.noise + " (mean " + fmt1(r.mean) + ")", color: LEVEL[r.noise], kind: "line" })).concat([{ label: "My run: 18", color: C.ref, kind: "dash" }]));
  rows.forEach(r => {
    const pts = []; for (let i = 0; i <= 26; i++) pts.push([p.x(i), p.y(100 * r.hist[i] / r.runs)]);
    svg.appendChild(el("path", { d: path(pts) + `L${p.x(26)},${p.bottom}L${p.x(0)},${p.bottom}Z`, fill: LEVEL[r.noise], opacity: 0.1 }));
    line(svg, pts, LEVEL[r.noise]);
  });
  svg.appendChild(el("line", { x1: p.x(18), x2: p.x(18), y1: p.t, y2: p.bottom, stroke: C.ref, "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
  label(svg, p.x(18) + 7, p.t + 12, "my run: 18");
  for (let i = 0; i <= 26; i++) {
    const h = svg.appendChild(el("rect", { x: p.x(i) - p.pw / 52, y: p.t, width: p.pw / 26, height: p.ph, fill: "transparent" }));
    hover(h, i + " challengers stay", rows.map(r => ({ label: "Noise " + r.noise + ":", value: (100 * r.hist[i] / r.runs).toFixed(1) + "% of runs", color: LEVEL[r.noise] })));
  }
  makeDataTable("f5-data", "Show the numbers", ["Noise", "Mean", "18 or more", "Finds of the true top 50"], rows.map(r => [r.noise, fmt1(r.mean), (100 * r.ge18).toFixed(1) + "%", fmt1(r.hits)]));
}

fig1(); fig2(); fig3(); fig4(); fig5();
})();
