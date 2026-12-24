const fs=require('fs');eval(fs.readFileSync(__dirname+'/sim.js','utf8')+';globalThis.simulate=simulate');
const H=JSON.parse(fs.readFileSync(__dirname+'/results/habit.json'));
let worst=0;
for(const [size,lo,hi] of [['small',3,5],['large',30,50]])for(const way of ['answer','open'])for(let n=1;n<=12;n++){
  const s=simulate({A:15,T:7,c:1,lo,hi,cap:n,openFirst:way==='open',rounds:400000,seed:n}),q=H[size+'|'+way][n-1];
  worst=Math.max(worst,Math.abs(s.rate/q[3]-1));if(Math.abs(s.rate/q[3]-1)>.01)console.log(size,way,n,s.rate,q[3])}
console.log('page simulator against engine.cpp: largest difference in rounds per hour',(100*worst).toFixed(2)+'%');
// a two-hour window whose shares look like the long run for every choice shown in Fig. 1
const shares=(o,a,b)=>{const m={reply:0,switch:0,rest:0};for(const e of o.me)m[e.kind]+=Math.max(0,Math.min(b,e.b)-Math.max(a,e.a));return m};
let best=[1e9];
for(let seed=1;seed<=4000;seed++){let bad=0;
  for(const way of ['answer','open'])for(const n of [1,2,3,4,6,8]){const q=H['large|'+way][n-1],o=simulate({A:15,T:7,c:1,lo:30,hi:50,cap:n,openFirst:way==='open',rounds:1e9,seed,from:600,to:720}),m=shares(o,600,720);
    bad+=Math.abs(m.reply/2-q[2])+Math.abs(m.switch/2-q[1])+(n===3?2:0)*(Math.abs(m.reply/2-q[2])+Math.abs(m.switch/2-q[1]))}
  if(bad<best[0]){best=[bad,seed]}}
console.log('best seed',best);
for(const way of ['answer','open'])for(const n of [1,2,3,4,6,8]){const o=simulate({A:15,T:7,c:1,lo:30,hi:50,cap:n,openFirst:way==='open',rounds:1e9,seed:best[1],from:600,to:720}),m=shares(o,600,720),q=H['large|'+way][n-1];console.log(way,n,'window',[m.reply/2,m.switch/2,m.rest/2].map(v=>v.toFixed(0)).join(' '),'long run',[q[2],q[1],60-q[2]-q[1]].map(v=>v.toFixed(0)).join(' '),'lanes',new Set(o.lanes.map(e=>e.slot)).size)}
