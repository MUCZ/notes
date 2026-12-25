/* The simulation of the page against engine.cpp, and a good two-hour window for the timeline of Fig. 2. Usage: node sim_test.cjs */
const fs=require('fs');eval(fs.readFileSync(__dirname+'/sim.js','utf8')+';globalThis.simulate=simulate');
const H=JSON.parse(fs.readFileSync(__dirname+'/results/habit.json'));
let worst=0,w2=0;
for(const [size,lo,hi] of [['small',3,5],['large',30,50]])for(const way of ['answer','open'])for(const q of [0,.1,.2])for(let n=1;n<=12;n++){
  const s=simulate({A:15,T:7,c:1,lo,hi,cap:n,q,openFirst:way==='open',rounds:200000,seed:n}),v=H[size+'|'+way+'|'+q][n-1],a=Math.abs(s.rate/v[3]-1),b=Math.abs(s.useful/v[6]-1);
  worst=Math.max(worst,a);w2=Math.max(w2,b);if(a>.01||b>.012)console.log(size,way,q,n,s.rate,v[3],s.useful,v[6])}
console.log('page simulation against engine.cpp: largest difference in rounds per hour',(100*worst).toFixed(2)+'%, in useful rounds per hour',(100*w2).toFixed(2)+'%');
/* a two-hour window whose shares look like the long run for every choice shown in Fig. 2 */
const Q=.1,shares=(o,a,b)=>{const m={reply:0,switch:0,rest:0};for(const e of o.me)m[e.kind]+=Math.max(0,Math.min(b,e.b)-Math.max(a,e.a));return m},P={A:15,T:7,c:1,lo:30,hi:50,q:Q,rounds:1e9,from:600,to:720};
const off=(way,n,o)=>{const v=H['large|'+way+'|'+Q][n-1],m=shares(o,600,720);return Math.abs(m.reply/2-v[2])+Math.abs(m.switch/2-v[1])};
const total=seed=>{let bad=0;for(const way of ['answer','open'])for(const n of [1,2,3,4,6,8])bad+=(n===3?3:1)*off(way,n,simulate({...P,cap:n,openFirst:way==='open',seed}));return bad};
let best=[1e9];for(let seed=1;seed<=4000;seed++){const b=total(seed);if(b<best[0])best=[b,seed]}
console.log('best seed',best,'| seed of the page 1407:',total(1407).toFixed(1));
for(const way of ['answer','open'])for(const n of [1,2,3,4,6,8]){const o=simulate({...P,cap:n,openFirst:way==='open',seed:best[1]}),m=shares(o,600,720),v=H['large|'+way+'|'+Q][n-1];console.log(way,n,'window',[m.reply/2,m.switch/2,m.rest/2].map(x=>x.toFixed(0)).join(' '),'long run',[v[2],v[1],60-v[2]-v[1]].map(x=>x.toFixed(0)).join(' '),'lanes',new Set(o.lanes.map(e=>e.slot)).size)}
