/* One person, many agent threads. Same rules as engine.cpp, written again for the page. */
function makeRandom(seed){
  let s=seed>>>0,spare=null;
  const u=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
  const gauss=()=>{if(spare!==null){const z=spare;spare=null;return z}const r=Math.sqrt(-2*Math.log(1-u())),a=2*Math.PI*u();spare=r*Math.sin(a);return r*Math.cos(a)};
  return{u,noise(){let x;do x=1+.5*gauss();while(x<0||x>2);return x},
    rounds(lo,hi){const m=(lo+hi)/2;let x;do x=m+gauss()*(hi-lo)/4;while(x<lo||x>hi);return Math.max(1,Math.round(x))}};
}
/* cap: limit on open threads. openFirst: fill up to the limit before answering. q: share of extra rounds for each open thread above four. from/to: minutes to record for the timeline. */
function simulate({A,T,c,lo,hi,cap,q=0,openFirst=false,rounds=20000,seed=1,from=Infinity,to=Infinity}){
  const r=makeRandom(seed),open=[],me=[],lanes=[];let t=0,last=null,id=0,done=0,useful=0,sw=0;
  const keep=(list,o)=>{if(o.b>from&&o.a<to)list.push(o)};
  while(done<rounds&&t<to){
    let b=null;for(const th of open)if(th.ready<=t&&(!b||th.ready<b.ready))b=th;
    let cost=0;const room=open.length<cap;
    if(room&&(openFirst||!b)){let slot=0;while(open.some(o=>o.slot===slot))slot++;b={id:id++,slot,left:r.rounds(lo,hi),ready:t};open.push(b)}
    else if(!b){const next=Math.min(...open.map(o=>o.ready));keep(me,{kind:'rest',a:t,b:next});t=next;continue}
    else{if(b.id!==last)cost=c*open.length*r.noise();keep(lanes,{kind:'wait',slot:b.slot,a:b.ready,b:t+cost})}
    if(cost)keep(me,{kind:'switch',slot:b.slot,a:t,b:t+cost});
    t+=cost;sw+=cost;const reply=T*r.noise(),n=open.length;
    keep(me,{kind:'reply',slot:b.slot,a:t,b:t+reply});keep(lanes,{kind:'reply',slot:b.slot,a:t,b:t+reply});
    t+=reply;done++;last=b.id;
    /* with n open threads above four, a task needs 1+q(n-4) times as many rounds, so only this share of the rounds moves it forward */
    if(!q||n<=4||r.u()*(1+q*(n-4))<1){useful++;b.left--}
    if(b.left===0)open.splice(open.indexOf(b),1);
    else{const run=A*r.noise();keep(lanes,{kind:'run',slot:b.slot,a:t,b:t+run});b.ready=t+run}
  }
  for(const th of open)if(th.ready<t)keep(lanes,{kind:'wait',slot:th.slot,a:th.ready,b:t});
  return{rate:60*done/t,useful:60*useful/t,switching:60*sw/t,me,lanes};
}
