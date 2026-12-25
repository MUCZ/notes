const NS='http://www.w3.org/2000/svg',$=(s,r=document)=>r.querySelector(s),css=n=>`var(--${n})`;
const el=(p,t,a={},txt)=>{const e=document.createElementNS(NS,t);for(const k in a)if(a[k]!=null)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;if(p)p.append(e);return e};
const h=(t,a={},...kids)=>{const e=document.createElement(t);for(const k in a){if(k==='class')e.className=a[k];else if(k==='style')e.style.cssText=a[k];else e.setAttribute(k,a[k])}e.append(...kids);return e};
const path=p=>'M'+p.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join('L'),f1=v=>v.toFixed(1),f2=v=>v.toFixed(2),r0=v=>String(Math.round(v)),best=a=>a.indexOf(Math.max(...a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const threads=n=>n+(n===1?' thread':' threads'),rule=r=>Math.min(4,Math.floor(r+2.5));
const EXTRA='Extra rounds for each thread above four',QS=[[0,'None'],[.1,'10%'],[.2,'20%']];
const nearest=(xs,q)=>xs.reduce((m,v,i)=>Math.abs(v-q)<Math.abs(xs[m]-q)?i:m,0);

/* tooltip, controls, frame */
const tip=h('div',{id:'tip'});
function showTip(plot,x,y,head,rows=[]){
  tip.replaceChildren(h('strong',{},head),...rows.map(([v,l,c])=>{const k=h('i');k.style.background=c||'transparent';return h('div',{},k,h('b',{},v),h('span',{},l))}));
  plot.append(tip);tip.style.display='block';const w=plot.clientWidth,tw=tip.offsetWidth,th=tip.offsetHeight;
  tip.style.left=clamp(x+14+tw>w?x-tw-14:x+14,0,Math.max(0,w-tw))+'px';tip.style.top=clamp(y-th/2,-6,Math.max(0,plot.clientHeight-th+6))+'px'}
const hideTip=()=>{tip.style.display='none'};
function seg(host,label,opts,val,on){
  const g=h('div',{class:'seg',role:'group','aria-label':label}),bs=opts.map(([v,t])=>{const b=h('button',{type:'button'},t);b.onclick=()=>{val=v;upd();on(v)};b.v=v;return b});
  const upd=()=>bs.forEach(b=>b.setAttribute('aria-pressed',String(b.v===val)));upd();g.append(...bs);$(host).append(h('div',{class:'ctl'},h('span',{},label),g));return{get value(){return val}}}
function slider(host,label,min,max,step,val,fmt,on){
  const i=h('input',{type:'range',min,max,step,value:val}),o=h('output',{},fmt(val));i.oninput=()=>{o.textContent=fmt(+i.value);on()};
  $(host).append(h('label',{class:'ctl range'},h('span',{},label),o,i));return{get value(){return+i.value},set value(v){i.value=v;o.textContent=fmt(+i.value)}}}
function legend(host,items){$(host).replaceChildren(...items.map(([t,c,k='',o])=>{const i=h('i',{class:k});if(k==='dash')i.style.borderColor=c;else i.style.background=c;if(o)i.style.opacity=o;return h('span',{},i,t)}))}
function frame(id,o){
  const s=$(id),W=s.clientWidth,H=o.H||290,L=o.L??34,R=o.R??12,T=o.T??22,B=o.B??40,[x0,x1]=o.x,[y0,y1]=o.y,yf=o.yf||String,xf=o.xf||String;
  s.replaceChildren();s.style.height=H+'px';const X=v=>L+(v-x0)/(x1-x0)*(W-L-R),Y=v=>H-B-(v-y0)/(y1-y0)*(H-B-T);
  for(const v of o.yt){el(s,'line',{x1:L,x2:W-R,y1:Y(v),y2:Y(v),stroke:css('grid')});el(s,'text',{x:L-7,y:Y(v)+4,'text-anchor':'end'},yf(v))}
  for(const v of o.xt)el(s,'text',{x:X(v),y:H-B+17,'text-anchor':'middle'},xf(v));
  if(o.xl)el(s,'text',{x:(L+W-R)/2,y:H-4,'text-anchor':'middle'},o.xl);if(o.yl)el(s,'text',{x:0,y:11},o.yl);
  return{s,W,H,L,R,T,B,X,Y,plot:s.parentNode}}
function probe(F,xs,show){
  const {s}=F,hair=el(s,'line',{y1:F.T,y2:F.H-F.B,stroke:css('hair'),visibility:'hidden'});
  const go=i=>{s.at=i;hair.setAttribute('x1',xs[i]);hair.setAttribute('x2',xs[i]);hair.setAttribute('visibility','visible');show(i)};
  s.onpointermove=s.onpointerdown=e=>go(nearest(xs,e.clientX-s.getBoundingClientRect().left));
  s.onpointerleave=s.onblur=()=>{hideTip();hair.setAttribute('visibility','hidden')};
  s.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();go(clamp((s.at??(d>0?-1:xs.length))+d,0,xs.length-1))}}}
const line=(s,pts,c,w=2,o={})=>el(s,'path',{d:path(pts),fill:'none',stroke:c,'stroke-width':w,'stroke-linejoin':'round','stroke-linecap':'round',...o});
const dot=(s,x,y,c,r=4.5)=>el(s,'circle',{cx:x,cy:y,r,fill:c,stroke:'#fff','stroke-width':2});
function table(id,head,rows){const tr=(t,c)=>h('tr',{},...c.map(v=>h(t,{},String(v))));$(id).replaceChildren(h('summary',{},'Show the numbers'),h('div',{class:'scroll'},h('table',{},h('thead',{},tr('th',head)),h('tbody',{},...rows.map(r=>tr('td',r))))))}
const draws=[];

/* Fig. 1: the simple rule */
{const min=v=>v+' min',go=()=>draw(),sA=slider('#f1-controls','One agent run',1,60,1,15,min,go),sT=slider('#f1-controls','One reply from me',1,20,.5,7,min,go);
function draw(){
  const A=sA.value,T=sT.value,r=A/T,all=Math.floor(r+2.5),n=rule(r),s=$('#f1'),W=s.clientWidth,L=78,H=142,fit=Math.max(1,Math.ceil(r-1e-9)),full=Math.max(A,fit*T),X=m=>L+m/full*(W-L);
  s.replaceChildren();s.style.height=H+'px';
  const bar=(x,y,w,a)=>el(s,'rect',{x:x+.75,y,width:Math.max(.8,w-1.5),height:26,rx:Math.min(4,w/3),...a}),word=(x,y,t,c,o={})=>{const e=el(s,'text',{x,y,'text-anchor':'middle',...o},t);e.style.fill=c;return e};
  for(const [t,y] of [['Agent run',21],['My replies',55],['My threads',121]])el(s,'text',{x:0,y},t);
  bar(L,4,X(A)-L,{fill:css('agent-soft')});word((L+X(A))/2,21,A+' min','#1f6f58');
  for(let k=0;k<fit;k++){const a=X(k*T),b=X((k+1)*T),e=Math.min(b,X(A));bar(a,38,b-a,{fill:css('me-soft')});if(e-a>1)bar(a,38,e-a+(e<b?.75:0),{fill:css('me')});if(b-a>46&&(e-a)/2>18)word((a+e)/2,55,T+' min','#fff',{class:'on'})}
  el(s,'line',{x1:X(A),x2:X(A),y1:0,y2:72,stroke:css('text'),'stroke-width':1.2,'stroke-dasharray':'4 3',opacity:.55});
  const right=X(A)>W-70;el(s,'text',{x:X(A)+(right?-6:6),y:80,'text-anchor':right?'end':'start'},'the agent is back');
  const show=Math.max(n,Math.min(all,9)),gap=6,w=Math.min(112,(W-L-(show-1)*gap-(all>show?34:0))/show);
  for(let i=0;i<show;i++){const x=L+i*(w+gap),k=i===0?'me':i===n-1?'spare':i<n?'run':'no',a={me:{fill:css('me')},run:{fill:css('agent-soft')},spare:{fill:'#fff',stroke:'#a1a1aa','stroke-dasharray':'4 3'},no:{fill:'none',stroke:'#dcdce0','stroke-dasharray':'2 3'}}[k];
    el(s,'rect',{x:x+.75,y:104,width:w-1.5,height:26,rx:6,...a});if(w>=42&&k!=='no')word(x+w/2,121,{me:w<62?'me':'I answer',run:'runs',spare:'spare'}[k],{me:'#fff',run:'#1f6f58',spare:'#52525b'}[k])}
  if(all>show)el(s,'text',{x:L+show*(w+gap)+2,y:121},'+ '+(all-show));
  const v=r<9.95?f1(r).replace('.0',''):r0(r);$('#f1-answer').replaceChildren(h('b',{},`Open ${threads(n)}.`),` ${v} ${v==='1'?'reply fits':'replies fit'} into one agent run, and ${v} + 2 is ${Number.isInteger(r)?'':'about '}${all}${all>4?', but the rule stops at 4':''}.${r>5?' With runs this long, more threads may still help.':''} Compared with one thread, this gives at most ${f1(Math.min(n,1+r)).replace('.0','')} times the output.`);
  s.setAttribute('aria-label',`One agent run takes ${A} minutes and one reply takes ${T} minutes, so ${f1(r)} replies fit into one run. The rule gives ${threads(n)}.`)}
draws.push(draw)}

/* Fig. 2: two hours with my agents */
{const ways={answer:'Answer first',open:'Open first'},CAPS=[1,2,3,4,6,8];let cap=3,way='answer';
const cs='#f2-controls';seg(cs,'Limit on open threads',CAPS.map(n=>[n,String(n)]),3,v=>{cap=v;draw()});seg(cs,'Rule',Object.entries(ways),'answer',v=>{way=v;draw()});
legend('#f2-legend',[['I reply',css('me')],['I switch context',css('switch')],['I rest',css('rest')],['Agent runs',css('agent-soft')],['Result waits for me',css('wait'),'thin']]);
const FROM=600,SPAN=120;
function draw(){
  const o=simulate({A:15,T:7,c:1,lo:30,hi:50,cap,q:.1,openFirst:way==='open',rounds:1e9,seed:3935,from:FROM,to:FROM+SPAN});
  const s=$('#f2'),W=s.clientWidth,L=62,R=6,rowH=21,top=50,H=top+8*rowH+26;s.replaceChildren();s.style.height=H+'px';
  const X=t=>L+clamp(t-FROM,0,SPAN)/SPAN*(W-L-R),names={reply:'I reply in thread ',switch:'I switch context to thread ',rest:'I rest',run:'The agent runs in thread ',wait:'A result waits in thread '};
  for(const m of [0,30,60,90,120]){el(s,'line',{x1:X(FROM+m),x2:X(FROM+m),y1:4,y2:H-22,stroke:css('grid')});el(s,'text',{x:X(FROM+m),y:H-6,'text-anchor':m===0?'start':m===120?'end':'middle'},m+(m===120||m===0?' min':''))}
  el(s,'text',{x:0,y:26,class:'strong'},'Me');const used=new Set(o.lanes.map(e=>e.slot));
  for(let i=0;i<8;i++){const y=top+i*rowH;el(s,'text',{x:0,y:y+12,opacity:used.has(i)?1:.35},'Thread '+(i+1));if(!used.has(i))el(s,'line',{x1:L,x2:W-R,y1:y+8,y2:y+8,stroke:css('grid')})}
  const mark=(e,a)=>{const x=X(e.a),w=X(e.b)-x;if(w<.4)return;const q=el(s,'rect',{x:x+.5,width:Math.max(.8,w-1),rx:Math.min(3,w/3),...a});
    const min=e.b-e.a;q.tip=[names[e.kind]+(e.slot!=null?e.slot+1:''),[[f1(min)+' min','']]];return w};
  for(const e of o.lanes){const y=top+e.slot*rowH;if(e.kind==='wait')mark(e,{y:y+6.5,height:3,fill:css('wait')});else mark(e,{y:y+1,height:14,fill:e.kind==='run'?css('agent-soft'):css('me')})}
  for(const e of o.me){const w=mark(e,{y:8,height:27,fill:css(e.kind==='reply'?'me':e.kind==='switch'?'switch':'rest')});if(e.kind==='reply'&&w>13)el(s,'text',{class:'on',x:(X(e.a)+X(e.b))/2,y:25.5,'text-anchor':'middle','pointer-events':'none'},e.slot+1)}
  s.onpointermove=s.onpointerdown=e=>{const t=e.target.tip,b=s.getBoundingClientRect();t?showTip(s.parentNode,e.clientX-b.left,e.clientY-b.top,...t):hideTip()};s.onpointerleave=hideTip;
  const v=D.habit[`large|${way}|0.1`][cap-1],part=[['reply',v[2],'I reply'],['switch',v[1],'I switch'],['rest',60-v[1]-v[2],'I rest']].filter(p=>p[1]>=.5),bar=$('#f2-hour');
  bar.replaceChildren(...part.map(([k,m,t])=>{const e=h('span',{class:k,style:`flex:${m};background:${css({reply:'me',switch:'switch',rest:'rest'}[k])}`});const px=m/60*bar.clientWidth;e.textContent=px>92?`${t} ${Math.round(m)} min`:px>34?Math.round(m)+' min':'';e.title=`${t} ${Math.round(m)} min`;return e}));
  bar.setAttribute('aria-label',part.map(p=>p[2]+' '+Math.round(p[1])+' minutes').join(', '));
  $('#f2-stats').replaceChildren(...[[f1(v[6]),'useful rounds in an average hour'],[Math.round(v[4])+' min','that a result waits for me'],[Math.round(v[5]*40/v[6])+' h','of work from start to end of one large task']].map(([a,b])=>h('div',{},h('b',{},a),b)));
}
table('#f2-data',['Rule','Limit','Useful rounds/h','All rounds/h','Reply min/h','Switch min/h','Rest min/h','Result waits, min','Large task, h'],Object.keys(ways).flatMap(w=>D.habit[`large|${w}|0.1`].slice(0,10).map((v,i)=>[ways[w],i+1,f2(v[6]),f2(v[3]),f1(v[2]),f1(v[1]),f1(Math.max(0,60-v[1]-v[2])),f1(v[4]),r0(v[5]*40/v[6])])));
draws.push(draw)}

/* Fig. 3: the crossing and the map */
{const cross=(A,T,c)=>1+2*A/(T+c+Math.sqrt((T+c)**2+4*c*A)),E=n=>1+q*Math.max(0,n-4),
  /* the next thread is worth it if an agent run is longer than this */
  edge=(n,T,c)=>n===1?2*c:n*E(n+1)/E(n)*(T+c*(n+1))-T-c*n,whole=(A,T,c)=>{let n=1;while(A>edge(n,T,c)+1e-9&&n<99)n++;return n};let q=0;
const redraw=()=>{cancelAnimationFrame(redraw.id);redraw.id=requestAnimationFrame(draw)};
const sA=slider('#f3-controls','Agent run A',1,60,1,15,v=>v+' min',redraw),sT=slider('#f3-controls','My reply T',1,20,.5,7,v=>v+' min',redraw),sc=slider('#f3-controls','Switching c, per open thread',0,5,.1,1,v=>v.toFixed(1)+' min',redraw);seg('#f3-controls',EXTRA,QS,0,v=>{q=v;redraw()});
legend('#f3-legend',[['What agents supply',css('agent'),'line'],['What I can handle',css('me'),'line'],['Simulation',css('text'),'dot']]);
function draw(){
  const A=sA.value,T=sT.value,c=sc.value,star=cross(A,T,c),n=whole(A,T,c),last=star>6.5?12:8;
  const up=k=>60*k/(A+T+c*k)/E(k),down=k=>60/(T+c*k)/E(k),ymax=60/T,step=[.5,1,2,5,10,20].find(v=>ymax/v<=6)||20,yt=[];for(let v=0;v<=ymax*1.0001;v+=step)yt.push(v);
  const F=frame('#f3a',{H:310,x:[.6,last+.4],y:[0,ymax*1.04],xt:[...Array(last).keys()].map(i=>i+1),yt,xl:'Open threads N',yl:'Useful rounds per hour'}),{s,X,Y}=F;
  const curve=(f,a,b)=>{const p=[];if(b<=a)return p;for(let i=0;i<=60;i++){const k=a+(b-a)*i/60;if(f(k)<=ymax*1.04)p.push([X(k),Y(f(k))])}return p},end=Math.min(star,last),lo=[...curve(up,1,end),...curve(down,end,last)];
  el(s,'path',{d:path([[X(1),Y(0)],...lo,[X(last),Y(0)]])+'Z',fill:css('me'),opacity:.06});
  for(const [f,k,a,b,o] of [[down,'me',1,end,.28],[up,'agent',end,last,.28],[up,'agent',1,end,1],[down,'me',end,last,1]]){const p=curve(f,a,b);if(p.length)line(s,p,css(k),2.2,{opacity:o})}
  const sim=[];for(let k=1;k<=last;k++)sim.push(simulate({A,T,c,lo:30,hi:50,cap:k,q,openFirst:true,rounds:16000,seed:7}).useful);
  if(star<=last){el(s,'line',{x1:X(star),x2:X(star),y1:Y(0),y2:Y(down(star)),stroke:css('hair'),'stroke-width':1.5,'stroke-dasharray':'6 4'});el(s,'circle',{cx:X(star),cy:Y(down(star)),r:5,fill:'#fff',stroke:css('text'),'stroke-width':2});
    const right=star<last*.62;el(s,'text',{class:'strong',x:X(star)+(right?10:-10),y:Y(down(star))-9,'text-anchor':right?'start':'end'},'N* = '+f2(star)).classList.add('halo')}
  sim.forEach((v,i)=>dot(s,X(i+1),Y(v),css('text'),4));
  probe(F,sim.map((_,i)=>X(i+1)),i=>showTip(F.plot,X(i+1),70,threads(i+1),[[f2(up(i+1)),'agents supply, rounds/h',css('agent')],[f2(down(i+1)),'I can handle, rounds/h',css('me')],[f2(sim[i]),'simulation, rounds/h',css('text')]]));
  $('#f3-answer').replaceChildren(h('b',{},'Open '+threads(n)+'.'),` The lines cross at N* = ${f2(star)}. The next thread is worth it only if agents run longer than ${f1(edge(n,T,c)).replace('.0','')} minutes.`);
  const M=frame('#f3b',{H:310,x:[0,5],y:[0,60],xt:[0,1,2,3,4,5],yt:[0,15,30,45,60],xl:'Switching c, minutes per open thread',yl:'Agent run A, minutes'}),m=M.s;
  el(m,'defs').innerHTML=`<clipPath id="f3clip"><rect x="${M.L}" y="${M.T}" width="${M.W-M.L-M.R}" height="${M.H-M.T-M.B}"/></clipPath>`;const g=el(m,'g',{'clip-path':'url(#f3clip)'});
  const cs=[0,5],lowE=n===1?[0,0]:cs.map(v=>edge(n-1,T,v)),hiE=cs.map(v=>edge(n,T,v));el(g,'path',{d:path([[M.X(0),M.Y(lowE[0])],[M.X(5),M.Y(lowE[1])],[M.X(5),M.Y(hiE[1])],[M.X(0),M.Y(hiE[0])]])+'Z',fill:css('me'),opacity:.16});
  for(let k=1;k<=14;k++)el(g,'line',{x1:M.X(0),y1:M.Y(edge(k,T,0)),x2:M.X(5),y2:M.Y(edge(k,T,5)),stroke:css('me'),opacity:.45});
  let free=1e9;for(let k=1;k<=9;k++){const mid=v=>((k===1?0:edge(k-1,T,v))+edge(k,T,v))/2;let v=k===1?4.4:4.2;while(v>.35&&mid(v)>56)v-=.02;if(mid(v)>56)break;const gap=edge(k,T,v)-(k===1?0:edge(k-1,T,v));const long=k<5,x=M.X(v);if(gap<6||x+(long?30:8)>free&&k>3)continue;if(k>=3&&mid(v)>50)free=x-(long?34:14);el(m,'text',{class:k===n?'strong halo':'halo',x,y:M.Y(mid(v))+4,'text-anchor':'middle'},long?threads(k):k)}
  dot(m,M.X(c),M.Y(A),css('me'),8);
  const at=e=>{const b=m.getBoundingClientRect();return[clamp((e.clientX-b.left-M.L)/(M.W-M.L-M.R)*5,0,5),clamp((M.H-M.B-(e.clientY-b.top))/(M.H-M.T-M.B)*60,1,60)]};
  m.style.cursor='pointer';m.onpointermove=e=>{const [k,a]=at(e);showTip(M.plot,M.X(k),M.Y(a),'Best: '+threads(whole(a,T,k)),[[a.toFixed(0)+' min','agent run'],[k.toFixed(1)+' min','switching c']])};m.onpointerleave=hideTip;
  m.onclick=e=>{const [k,a]=at(e);sc.value=k;sA.value=a;redraw()};
  table('#f3-data',['Open threads','Agents supply, useful rounds/h','I can handle, useful rounds/h','Simulation, useful rounds/h'],sim.map((v,i)=>[i+1,f2(up(i+1)),f2(down(i+1)),f2(v)]));
}
draws.push(draw)}

/* Fig. 4: answer first against open first */
{let q=.1;seg('#f4-controls',EXTRA,QS,q,v=>{q=v;draw()});
legend('#f4-legend',[['Answer first: open a thread only if no result waits',css('me'),'line'],['Open first: fill all threads, then answer',css('switch'),'line']]);
const draw=()=>{const get=(size,way)=>D.habit[`${size}|${way}|${q}`],hours=(v,k)=>{const t=v[5]*k/v[6];return(k>9?r0(t):f1(t))+' h'};for(const [id,size,k] of [['#f4a','large',40],['#f4b','small',4]]){
  const a=get(size,'answer'),b=get(size,'open'),F=frame(id,{H:276,x:[.7,12.3],y:[0,7.5],xt:[1,2,3,4,5,6,7,8,9,10,11,12],yt:[0,2,4,6],xl:'Limit on open threads',yl:'Value per hour (one useful round = 1)'}),{s,X,Y}=F;
  line(s,b.map((v,i)=>[X(i+1),Y(v[6])]),css('switch'));line(s,a.map((v,i)=>[X(i+1),Y(v[6])]),css('me'));
  const i=best(a.map(v=>v[6]));dot(s,X(i+1),Y(a[i][6]),css('me'),5);el(s,'text',{class:'strong',x:X(i+1),y:Y(a[i][6])-11,'text-anchor':'middle'},`best: ${i+1}`);
  const j=9,loss=Math.round(100*(1-b[j][6]/a[i][6]));dot(s,X(j+1),Y(b[j][6]),css('switch'),4.5);el(s,'text',{class:'strong halo',x:X(j+1),y:Y(b[j][6])+22,'text-anchor':'middle'},`−${loss}%`);
  probe(F,a.map((_,n)=>X(n+1)),n=>showTip(F.plot,X(n+1),90,'Limit '+(n+1),[[f2(a[n][6]),'answer first',css('me')],[f1(a[n][5]),'threads really open'],[hours(a[n],k),'for one task'],[f2(b[n][6]),'open first',css('switch')],[f1(b[n][5]),'threads really open'],[hours(b[n],k),'for one task']]))}
  table('#f4-data',['Limit','Large, answer first','Large, open first','Small, answer first','Small, open first'],get('large','answer').map((v,i)=>[i+1,f2(v[6]),f2(get('large','open')[i][6]),f2(get('small','answer')[i][6]),f2(get('small','open')[i][6])]))};
draws.push(draw)}

/* Fig. 5: surface and map of the loss with a simple rule */
{let q=.1,pick='rule',yaw=-.62,pitch=.5;const S=D.surface,limit=r=>pick==='rule'?rule(r):3,A=S.A,cv=$('#f5a');
seg('#f5-controls','Rule',[['rule','Ratio + 2, at most 4'],['3','Always 3']],pick,v=>{pick=v;draw();map()});seg('#f5-controls',EXTRA,QS,q,v=>{q=v;draw();map()});
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),ramp=t=>{const c=[[243,247,251],[171,199,227],[63,120,181]];return`rgb(${t<.5?mix(c[0],c[1],t*2):mix(c[1],c[2],t*2-1)})`};
let pts=[],box;
function draw(){
  const z=S.rounds[q],W=cv.clientWidth,H=W<480?320:370,dpr=devicePixelRatio||1,max=Math.max(...Object.values(S.rounds).flat(2));cv.style.height=H+'px';cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,W,H);g.lineJoin='round';
  const R=Math.min((W/2-40)/1.414,200),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cx=W/2+4,reach=(Math.abs(cy)+Math.abs(sy))*R*sp,base=H-40-1.414*R*sp,hz=Math.min(170,(base-reach-14)/cp);
  const P=(x,y,v)=>{const a=x*cy-y*sy,b=x*sy+y*cy;return[cx+a*R,base+b*R*sp-v*hz*cp,b]},nx=n=>(n-1)/9*2-1,ay=a=>a/60*2-1,up=v=>v/max;
  const poly=(q,fill,stroke)=>{g.beginPath();q.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=.8;g.stroke()}};
  const fx=Math.sign(cy)||1,fy=Math.sign(sy)||1;poly([P(-1,-1,0),P(1,-1,0),P(1,1,0),P(-1,1,0)],'#f7f7f4','#e4e4e0');
  g.font='12px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif';g.fillStyle='#71717a';g.textAlign='center';g.textBaseline='middle';
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(q=>[...q,P(...q,0)]).sort((a,b)=>a[2][0]-b[2][0]),zc=corners[0];
  const t0=P(zc[0],zc[1],0),t1=P(zc[0],zc[1],up(8));g.strokeStyle='#d9d9d5';g.lineWidth=1;g.beginPath();g.moveTo(t0[0],t0[1]);g.lineTo(t1[0],t1[1]);g.stroke();g.textAlign='right';for(const v of [2,4,6,8]){const p=P(zc[0],zc[1],up(v));g.fillText(v,p[0]-7,p[1])}
  const cells=[];for(let i=0;i<A.length-1;i++)for(let n=1;n<10;n++){const q=[[i,n],[i,n+1],[i+1,n+1],[i+1,n]].map(([a,k])=>P(nx(k),ay(A[a]),up(z[a][k-1]))),m=(z[i][n-1]+z[i][n]+z[i+1][n]+z[i+1][n-1])/4;cells.push([q,m,(q[0][2]+q[1][2]+q[2][2]+q[3][2])/4])}
  cells.sort((a,b)=>a[2]-b[2]);const lo=1,hi=8;for(const [q,m] of cells)poly(q,ramp(clamp((m-lo)/(hi-lo),0,1)),'rgba(255,255,255,.75)');
  const trail=(p,c,dash)=>{for(const [w,s] of [[5,'rgba(255,255,255,.85)'],[2.4,c]]){g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.lineWidth=w;g.strokeStyle=s;g.stroke()}};
  trail(A.map((a,i)=>{const k=limit(a/7);return P(nx(k),ay(a),up(z[i][k-1]))}),'#d4723c');const ridge=A.map((a,i)=>{const k=best(z[i]);return P(nx(k+1),ay(a),up(z[i][k]))});trail(ridge,'#27272a');
  g.fillStyle='#71717a';g.textAlign='center';for(const n of [1,2,3,4,5,6,7,8,9,10]){const p=P(nx(n),fx*1.12,0);g.fillText(n,p[0],p[1])}const title=(t,q)=>{const w=g.measureText(t).width,want=q[0]>P(0,0,0)[0]?q[0]+6:q[0]-6-w,x=clamp(want,2,W-w-2);g.textAlign='left';g.fillStyle='#52525b';g.fillText(t,x,q[1]+12+(Math.abs(x-want)>8?26:0));g.textAlign='center';g.fillStyle='#71717a'};title('Limit on threads',P(.1,fx*1.3,0));
  for(const r of [0,2,4,6,8]){const p=P(fy*1.14,ay(7*r),0);g.fillText(r,p[0],p[1])}title('Agent run ÷ my reply',P(fy*1.3,.1,0));
  pts=[];for(let i=0;i<A.length;i++)for(let n=1;n<=10;n++){const p=P(nx(n),ay(A[i]),up(z[i][n-1]));pts.push([p[0],p[1],i,n,z[i][n-1],best(z[i])+1,Math.max(...z[i])])}
  legend('#f5a-legend',[['Best limit','#27272a','line'],[pick==='rule'?'Ratio + 2, at most 4':'Always 3 threads','#d4723c','line']]);
  table('#f5-data',['Agent run ÷ my reply','Limit of the rule','Best limit',...[1,2,3,4,5,6,7,8,9,10].map(threads)],A.map((a,i)=>[f1(a/7),limit(a/7),best(z[i])+1,...z[i].map(f2)]))}
let drag=null;cv.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];cv.setPointerCapture(e.pointerId);hideTip()};cv.onpointerup=cv.onpointercancel=()=>{drag=null};
cv.onpointermove=e=>{if(drag){yaw=drag[2]+(e.clientX-drag[0])*.008;pitch=clamp(drag[3]+(e.clientY-drag[1])*.006,.12,1.25);draw();return}
  const b=cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let m=null,d=26*26;for(const p of pts){const q=(p[0]-x)**2+(p[1]-y)**2;if(q<d){d=q;m=p}}
  m?showTip(cv.parentNode,m[0],m[1],`${threads(m[3])}, agent run = ${f1(A[m[2]]/7)} replies`,[[f2(m[4]),'value per hour',css('me')],[m[5]+'','best limit here, '+f2(m[6])]]):hideTip()};cv.onpointerleave=()=>{if(!drag)hideTip()};
cv.onkeydown=e=>{const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[e.key];if(d){e.preventDefault();yaw+=d[0];pitch=clamp(pitch+d[1],.12,1.25);draw()}};
const BINS=[1,5,10,20,40,101],COL=['#fdfaf7','#f8e6da','#eec7ae','#e0a07b','#cc7646','#9c4d22'],LAB=['under 1%','1 to 5%','5 to 10%','10 to 20%','20 to 40%','over 40%'];
function map(){const G=D.grid,Z=G[q],loss=Z[pick],lg=Math.log2,a=G.a,c=G.c,F=frame('#f5b',{H:340,L:38,x:[lg(a[0])-.08,lg(a[a.length-1])+.08],y:[-.0125,.3125],xt:[-2,-1,0,1,2,3],xf:v=>['¼','½','1','2','4','8'][v+2],yt:[0,.05,.1,.15,.2,.25,.3],yf:v=>v?v.toFixed(2):'0',xl:'Agent run ÷ my reply',yl:'Switching c ÷ my reply'}),{s,X,Y}=F;
  $('#f5b-title').textContent=pick==='rule'?'Value that I lose with the simple rule':'Value that I lose with 3 threads';
  const w=X(lg(a[1]))-X(lg(a[0])),hh=Y(0)-Y(c[1]);a.forEach((x,i)=>c.forEach((y,j)=>el(s,'rect',{x:X(lg(x))-w/2,y:Y(y)-hh/2,width:w+.6,height:hh+.6,fill:COL[BINS.findIndex(b=>loss[i][j]<=b)]})));
  const ex=X(lg(15/7)),ey=Y(1/7);dot(s,ex,ey,css('text'),5);el(s,'text',{class:'strong halo',x:ex+10,y:ey+4},'my example');
  const m=D.mine,r=['long','short'].map(t=>[lg(m.run/m.reply[t]),.1/m.reply[t]]),x0=X(r[0][0])-6,x1=X(r[1][0])+6,y0=Y(r[1][1])-6,y1=Y(r[0][1])+6;el(s,'rect',{x:x0,y:y0,width:x1-x0,height:y1-y0,rx:8,fill:'none',stroke:'#fff','stroke-width':4});el(s,'rect',{x:x0,y:y0,width:x1-x0,height:y1-y0,rx:8,fill:'none',stroke:css('text'),'stroke-width':1.6});el(s,'text',{class:'strong halo',x:x1+6,y:(y0+y1)/2+4},'my logs');
  s.onpointermove=s.onpointerdown=e=>{const b=s.getBoundingClientRect(),i=nearest(a.map(v=>X(lg(v))),e.clientX-b.left),j=nearest(c.map(Y),e.clientY-b.top);showTip(F.plot,X(lg(a[i])),Y(c[j]),`Agent run = ${a[i].toFixed(1)} replies, c = ${c[j].toFixed(2)} replies`,[[loss[i][j].toFixed(1)+'%','lost',css('switch')],[limit(a[i])+'','limit of the rule'],[Z.best[i][j]+'','best limit in the simulation']])};s.onpointerleave=hideTip;
  legend('#f5b-legend',LAB.map((t,i)=>[t,COL[i]]));$('#f5b-legend').querySelectorAll('i').forEach(i=>i.style.boxShadow='inset 0 0 0 1px #e4e4e0')}
draws.push(draw,map)}

/* Fig. 6: goal 2 */
{let size='large';const ws=slider('#f6-controls','Weight w on switching',0,8,.1,2,v=>v.toFixed(1),()=>draw());seg('#f6-controls','Tasks',[['large','Large'],['small','Small']],'large',v=>{size=v;draw()});
function draw(){const w=ws.value,m=D.months.sizes[size],v=m.map(q=>q.mean),t=m.map(q=>q.switch),J=v.map((q,i)=>q/(1+w*t[i]/60)),b=best(J);
  const F=frame('#f6a',{H:290,x:[-.8,25],y:[0,7.4],xt:[0,5,10,15,20,25],yt:[0,2,4,6],xl:'Context switching, minutes per hour',yl:'Value per hour'}),{s,X,Y}=F;
  const top=(7.4/J[b]-1)/(w/60||1e-9),e=Math.min(25,top);el(s,'path',{d:path([[X(0),Y(J[b])],[X(e),Y(J[b]*(1+w*e/60))],[X(e),Y(0)],[X(0),Y(0)]])+'Z',fill:css('switch'),opacity:.05});line(s,[[X(0),Y(J[b])],[X(e),Y(J[b]*(1+w*e/60))]],css('switch'),2);
  line(s,v.map((q,i)=>[X(t[i]),Y(q)]),css('me'),1.5,{opacity:.45});v.forEach((q,i)=>{if(i>5)return;dot(s,X(t[i]),Y(q),i===b?css('me'):'#8fb0d3',i===b?7:5);if(i<5)el(s,'text',{class:i===b?'strong halo':'halo',x:i===4?Math.min(X(t[i])+9,F.W-34):X(t[i])+(i===0?11:0),y:Y(q)+(i===0?4:i===4?21:-13),'text-anchor':i===0?'start':'middle'},i===4?'5 and more':i+1)});
  s.onpointermove=s.onpointerdown=ev=>{const r=s.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;let k=-1,d=900;v.slice(0,6).forEach((q,i)=>{const g=(X(t[i])-x)**2+(Y(q)-y)**2;if(g<d){d=g;k=i}});k<0?hideTip():tipFor(F,k,X(t[k]),Y(v[k]))};s.onpointerleave=hideTip;
  const tipFor=(G,k,x,y)=>showTip(G.plot,x,y,'Limit '+(k+1),[[f2(v[k]),'value per hour',css('me')],[f1(t[k])+' min','switching per hour',css('switch')],[f2(J[k]),'score']]);
  const B=frame('#f6b',{H:290,x:[.4,8.6],y:[0,7.4],xt:[1,2,3,4,5,6,7,8],yt:[0,2,4,6],xl:'Limit on open threads',yl:'Score'}),bw=Math.min(24,(B.X(2)-B.X(1))*.62);
  J.forEach((q,i)=>{const x=B.X(i+1)-bw/2,y=B.Y(q),y0=B.Y(0);el(B.s,'path',{d:`M${x} ${y0}V${y+4}q0 -4 4 -4h${bw-8}q4 0 4 4V${y0}Z`,fill:i===b?css('me'):'#b9cde3'});if(i===b||Math.abs(i-b)===1)el(B.s,'text',{class:i===b?'strong halo':'halo',x:B.X(i+1),y:y-7,'text-anchor':'middle'},f2(q))});
  probe(B,J.map((_,i)=>B.X(i+1)),i=>tipFor(B,i,B.X(i+1),60));
  const o=J.map((q,i)=>[q,i]).sort((x,y)=>y[0]-x[0])[1];$('#f6-answer').replaceChildren(h('b',{},threads(b+1)+(b?' win.':' wins.')),` The next best is ${threads(o[1]+1)}, ${(100*(1-o[0]/J[b])).toFixed(1)}% behind.`);
  table('#f6-data',['Limit','Value per hour','Switching, min/h','Score at w = '+w.toFixed(1)],v.map((q,i)=>[i+1,f2(q),f1(t[i]),f2(J[i])]))}
legend('#f6-legend',[['Limit on open threads',css('me'),'dot'],['Same score as the best limit',css('switch'),'line']]);draws.push(draw)}

/* Fig. 7: every simulated month */
{legend('#f7-legend',[['Months',css('me-soft')],['Worst 5% of months',css('switch')],['Average',css('text'),'line']]);
const draw=()=>{for(const [id,size] of [['#f7a','large'],['#f7b','small']]){const m=D.months.sizes[size].slice(0,6),B=D.months.bin,W=$(id).clientWidth,H=330,row=44,T=54,x=[1.6,size==='large'?8.2:7.4];
  const F=frame(id,{H,L:26,R:116,T:12,B:38,x,y:[0,1],xt:[2,3,4,5,6,7,8].filter(v=>v<x[1]),yt:[],xl:'Value per hour in one month'}),{s,X}=F,top=Math.max(...m.map(q=>Math.max(...q.hist))),k=size==='large'?40:44,b=best(m.map(q=>q.mean));
  for(const v of [2,3,4,5,6,7,8].filter(v=>v<x[1]))el(s,'line',{x1:X(v),x2:X(v),y1:14,y2:H-38,stroke:css('grid')});
  el(s,'text',{x:W,y:11,'text-anchor':'end'},'worst 5%');el(s,'text',{x:0,y:11},'Limit');
  m.forEach((q,i)=>{const y0=T+i*row,p=[];q.hist.forEach((v,j)=>{const at=(j+.5)*B;if(at>=x[0]&&at<=x[1])p.push([at,v])});const pt=([a,v])=>[X(a),y0-v/top*k],g=Math.max(...p.map(r=>r[1]));
    const use=p.filter(r=>r[1]>g*.0015),shape=(u,c,o)=>{if(u.length>1)el(s,'path',{d:path([[X(u[0][0]),y0],...u.map(pt),[X(u[u.length-1][0]),y0]])+'Z',fill:c,opacity:o})};
    el(s,'line',{x1:F.L,x2:W-F.R,y1:y0,y2:y0,stroke:css('grid')});shape(use,css('me'),i===b?.42:.17);shape(use.filter(r=>r[0]<=q.worst),css('switch'),.95);line(s,use.map(pt),css('me'),1.4);
    el(s,'line',{x1:X(q.mean),x2:X(q.mean),y1:y0+3,y2:pt([q.mean,g])[1],stroke:css('text'),'stroke-width':1.5});el(s,'text',{class:i===b?'strong':'',x:0,y:y0-3},i+1);el(s,'text',{class:i===b?'strong':'',x:W-F.R+8,y:y0-3},f2(q.mean));el(s,'text',{class:i===b?'strong':'',x:W,y:y0-3,'text-anchor':'end'},f2(q.worst))});
  el(s,'text',{x:W-F.R+8,y:11},'average');
  s.onpointermove=s.onpointerdown=e=>{const r=s.getBoundingClientRect(),i=clamp(Math.ceil((e.clientY-r.top-T)/row),0,5),q=m[i];showTip(F.plot,e.clientX-r.left,T+i*row-20,'Limit '+(i+1),[[f2(q.mean),'average month',css('text')],[f2(q.worst),'95% of months are better',css('switch')],[f2(q.top),'5% of months are better',css('me')]])};s.onpointerleave=hideTip}};
table('#f7-data',['Tasks','Limit','Average','Worst 5%','Best 5%','Switching, min/h','Result waits, min'],['large','small'].flatMap(z=>D.months.sizes[z].map(q=>[z,q.cap,f2(q.mean),f2(q.worst),f2(q.top),f1(q.switch),f1(q.wait)])));draws.push(draw)}

/* Fig. 8: my own times */
{const M=D.real,E=M.edges,nb=E.length-1,mid=[...Array(nb).keys()].map(i=>Math.sqrt(E[i]*E[i+1])),lg=Math.log10,time=v=>v<1?Math.round(v*60)+' s':v<60?+v.toFixed(v<10?1:0)+' min':+(v/60).toFixed(1)+' h',span=i=>time(E[i])+' to '+time(E[i+1]),TK=[.1,.5,2,10,60],ax={x:[lg(E[0]),lg(E[nb])],xt:TK.map(lg),xf:v=>['6 s','30 s','2 min','10 min','1 h'][TK.findIndex(t=>Math.abs(lg(t)-v)<1e-9)]};
let who='all';
seg('#f8a-controls','Agent',[['all','All'],['claude','Claude'],['codex','Codex'],['pi','Pi']],'all',v=>{who=v;dA()});
const dA=()=>{const d=M.A[who],F=frame('#f8a',{...ax,H:250,y:[0,30],yt:[0,10,20,30],yf:v=>v+'%',L:38,xl:'Length of one agent run'}),{s,X,Y}=F;
  d.count.forEach((v,i)=>{const x=X(lg(E[i]))+1,w=X(lg(E[i+1]))-x-1,y=Y(Math.min(30,v)),r=Math.min(3,Y(0)-y);if(Y(0)-y>.4)el(s,'path',{d:`M${x} ${Y(0)}V${y+r}q0 -${r} ${r} -${r}h${w-2*r}q${r} 0 ${r} ${r}V${Y(0)}Z`,fill:css('agent'),opacity:.42})});
  line(s,d.fit.map((v,i)=>[X(lg(mid[i])),Y(v)]),css('hair'),1.5,{'stroke-dasharray':'5 4'});line(s,d.time.map((v,i)=>[X(lg(mid[i])),Y(Math.min(30,v))]),'#1f6f58');
  $('#f8a-sub').textContent=`${d.n.toLocaleString('en-US')} runs. Half end within ${time(d.q[0])}, the average is ${d.mean.toFixed(1)} min, and the longest 10% hold ${d.top}% of the waiting time.`;
  probe(F,mid.map(v=>X(lg(v))),i=>showTip(F.plot,X(lg(mid[i])),70,span(i),[[f1(d.count[i])+'%','of runs',css('agent')],[f1(d.time[i])+'%','of waiting time','#1f6f58'],[f1(d.fit[i])+'%','of runs, lognormal fit',css('hair')]]))};
legend('#f8a-legend',[['Share of runs',css('agent'),'',.42],['Share of waiting time','#1f6f58','line'],['Lognormal fit','#a1a1aa','dash']]);
legend('#f8b-legend',[['Same thread',css('me'),'line'],['Other thread',css('switch'),'line']]);
const dT=()=>{const F=frame('#f8b',{...ax,H:250,y:[0,15],yt:[0,5,10,15],yf:v=>v+'%',L:38,xl:'From “I can start” to “I send”'}),{s,X,Y}=F,x=X(lg(15));el(s,'rect',{x,y:F.T,width:F.W-F.R-x,height:F.H-F.B-F.T,fill:css('hair'),opacity:.1});el(s,'text',{x:(x+F.W-F.R)/2,y:F.T+14,'text-anchor':'middle'},'away');
  for(const [k,q] of [['stay','me'],['move','switch']])line(s,M.T[k].map((v,i)=>[X(lg(mid[i])),Y(v)]),css(q));
  probe(F,mid.map(v=>X(lg(v))),i=>showTip(F.plot,X(lg(mid[i])),70,span(i),[[f1(M.T.stay[i])+'%','same thread',css('me')],[f1(M.T.move[i])+'%','other thread',css('switch')]]))};
const dC=()=>{const C=M.C,n=C.q.length,F=frame('#f8c',{H:250,x:[2,98],y:[-2,3],xt:[5,25,50,75,95],xf:v=>v+'%',yt:[-2,-1,0,1,2,3],L:30,xl:'Replies in order, from fastest to slowest',yl:'Extra minutes after a switch'}),{s,X,Y}=F,cl=v=>clamp(v,-2,3);
  el(s,'path',{d:path([...C.q.map((q,i)=>[X(q),Y(cl(C.hi[i]))]),...C.q.map((q,i)=>[X(q),Y(cl(C.lo[i]))]).reverse()])+'Z',fill:css('switch'),opacity:.16});el(s,'line',{x1:F.L,x2:F.W-F.R,y1:Y(0),y2:Y(0),stroke:css('hair')});line(s,C.q.map((q,i)=>[X(q),Y(C.est[i])]),css('switch'));
  const sec=v=>(v>0?'+':'')+Math.round(v*60)+' s';probe(F,C.q.map(X),i=>showTip(F.plot,X(C.q[i]),60,`Reply at position ${C.q[i]}%`,[[sec(C.est[i]),'after a switch',css('switch')],[sec(C.lo[i])+' to '+sec(C.hi[i]),'95% range']]))};
/* the same four times in minutes and divided by my reply */
legend('#f8d-legend',[['Agent run',css('agent'),'',.6],['My reply',css('me')]]);
const dR=()=>{const s=$('#f8d'),W=s.clientWidth,H=250,L=80,gap=20,w=(W-L-gap)/2,m=D.mine,run=m.run,lo=m.reply.short,hi=m.reply.long;s.replaceChildren();s.style.height=H+'px';
  const cols=[[L,'In minutes',15,[[15,15],[7,7]],[[run,run],[lo,hi]]],[L+w+gap,w>112?'Divided by my reply':'÷ my reply',run/lo,[[15/7,15/7],[1,1]],[[run/hi,run/lo],[1,1]]]],text=(a,b)=>f1(a)===f1(b)?String(+f1(a)):f1(a)+' to '+f1(b);
  [['My example',92],['My logs',188]].forEach(([t,y])=>el(s,'text',{class:'strong',x:0,y},t));el(s,'line',{x1:0,x2:W,y1:134,y2:134,stroke:css('grid')});
  for(const [x,title,max,...rows] of cols){el(s,'text',{x,y:26},title);rows.forEach((g,i)=>g.forEach(([a,b],k)=>{const y=52+i*96+k*32,scale=(w-66)/max,c=k?css('me'):css('agent'),o=k?1:.6;
    if(b>a)el(s,'rect',{x,y,width:b*scale,height:24,rx:4,fill:c,opacity:o*.35});el(s,'rect',{x,y,width:a*scale,height:24,rx:4,fill:c,opacity:o});el(s,'text',{class:k?'':'strong',x:x+b*scale+7,y:y+16.5},text(a,b))}))}};
table('#f8-data',['Length','Agent runs','Waiting time','Replies, same thread','Replies, other thread'],mid.map((_,i)=>[span(i),f1(M.A.all.count[i])+'%',f1(M.A.all.time[i])+'%',f1(M.T.stay[i])+'%',f1(M.T.move[i])+'%']));
draws.push(()=>{dA();dT();dC();dR()})}

/* Fig. 9: the best limit for my own times */
{const M=D.mine,COL={0:'#a1a1aa',.1:css('me'),.2:'#1e3a5f'},NAME={0:'No extra rounds',.1:'10% extra rounds',.2:'20% extra rounds'},Q=[0,.1,.2];let reply='short',size='large';
seg('#f9a-controls','My reply',[['short',f1(M.reply.short)+' min'],['long',f1(M.reply.long)+' min']],reply,v=>{reply=v;one()});seg('#f9a-controls','Tasks',[['large','Large'],['small','Small']],size,v=>{size=v;one()});
legend('#f9a-legend',Q.map(q=>[NAME[q],COL[q],'line']));legend('#f9b-legend',[[NAME[0],'#c9c9c4'],[NAME[.1],css('me')]]);
const one=()=>{const F=frame('#f9a',{H:300,x:[.7,10.3],y:[0,29],xt:[1,2,3,4,5,6,7,8,9,10],yt:[0,5,10,15,20,25],xl:'Limit on open threads',yl:'Useful rounds per hour'}),{s,X,Y}=F,v=Object.fromEntries(Q.map(q=>[q,M.value[`${reply}|${size}|${q}`]]));
  el(s,'line',{x1:X(4),x2:X(4),y1:Y(0),y2:F.T,stroke:css('hair'),'stroke-dasharray':'4 4',opacity:.7});
  for(const q of Q)line(s,v[q].map((y,i)=>[X(i+1),Y(y)]),COL[q],2.2);
  const b=Q.map(q=>best(v[q]));if(b[0]!==b[1])dot(s,X(b[0]+1),Y(v[0][b[0]]),'#71717a',5);dot(s,X(b[1]+1),Y(v[.1][b[1]]),css('me'),6);
  el(s,'text',{class:'strong halo',x:X(b[1]+1)-8,y:Y(v[.1][b[1]])-11,'text-anchor':'end'},'best: '+(b[1]+1));if(b[0]!==b[1])el(s,'text',{class:'halo',x:X(b[0]+1)+4,y:Y(v[0][b[0]])-11},'best without: '+(b[0]+1));
  probe(F,v[0].map((_,i)=>X(i+1)),i=>showTip(F.plot,X(i+1),150,'Limit '+(i+1),Q.map(q=>[f1(v[q][i]),NAME[q].toLowerCase(),COL[q]])))};
const two=()=>{const n=M.seconds.length,F=frame('#f9b',{H:300,x:[-.5,n-.5],y:[.4,10.6],xt:M.seconds.map((_,i)=>i),xf:i=>M.seconds[i]*3,yt:[1,2,3,4,5,6,7,8,9,10],xl:'Cost of one switch, seconds',yl:'Best limit'}),{s,X,Y}=F,w=Math.min(15,(X(1)-X(0))*.3);
  const span=(q,i)=>{const b=M.best[q][i];return[Math.min(...b),Math.max(...b)]},pill=(i,dx,q,c)=>{const [a,b]=span(q,i);el(s,'rect',{x:X(i)+dx-w/2,y:Y(b)-w/2,width:w,height:Y(a)-Y(b)+w,rx:w/2,fill:c})};
  M.seconds.forEach((_,i)=>{pill(i,-w*.62,0,'#c9c9c4');pill(i,w*.62,.1,css('me'))});
  const at=4;el(s,'text',{class:'strong halo',x:X(at),y:Y(8.6),'text-anchor':'middle'},'my estimate');el(s,'line',{x1:X(at),x2:X(at),y1:Y(8.4),y2:Y(span(0,at)[1])-w/2-5,stroke:css('text'),'stroke-width':1.2});
  const say=(q,i)=>{const [a,b]=span(q,i);return a===b?a+'':a+' to '+b};probe(F,M.seconds.map((_,i)=>X(i)),i=>showTip(F.plot,X(i),110,M.seconds[i]*3+' s for one switch',[[say(0,i),'without extra rounds','#a1a1aa'],[say(.1,i),'with 10%',css('me')],[say(.2,i),'with 20%']]))};
table('#f9-data',['Reply','Tasks','Extra rounds',...[1,2,3,4,5,6,7,8,9,10].map(threads)],['short','long'].flatMap(r=>['large','small'].flatMap(z=>Q.map(q=>[f1(M.reply[r])+' min',z,q?q*100+'%':'none',...M.value[`${r}|${z}|${q}`].map(f1)]))));
draws.push(()=>{one();two()})}

/* Fig. 10: 44 other developers */
{const P=D.others,lg=Math.log2,M=D.mine;let q=.1;seg('#f10-controls',EXTRA,QS.slice(1),q,v=>{q=v;draw()});
const lead=v=>v.indexOf(Math.max(...v))+1,me=['long','short'].map(t=>({ratio:M.run/M.reply[t],b:[0,.1,.2].map(k=>lead(M.value[`${t}|large|${k}`])),me:true})),all=[...P.ratio.map((r,i)=>({ratio:r,b:P.best.map(v=>v[i])})),...me].sort((a,b)=>a.ratio-b.ratio);
function draw(){const k=q===.1?1:2,wide=$('#f10').clientWidth>620,R=wide?178:12,F=frame('#f10',{H:380,L:26,R,T:26,x:[-1.85,4.25],y:[1.3,9.7],xt:[-1,0,1,2,3,4],xf:v=>v<0?'½':String(2**v),yt:[2,3,4,5,6,7,8,9],xl:'Average agent run ÷ average reply',yl:'Best limit'}),{s,X,Y}=F;
  /* the simple rule */
  const x0=F.L,x1=F.W-F.R,h2=Y(0)-Y(.62);for(const [a,b,n] of [[x0,X(-1),2],[X(-1),X(lg(1.5)),3],[X(lg(1.5)),x1,4]])el(s,'rect',{x:a,y:Y(n)-h2/2,width:b-a,height:h2,fill:css('me'),opacity:.1});el(s,'text',{x:x1-8,y:Y(4)+h2/2+15,'text-anchor':'end'},'simple rule: ratio + 2, at most 4');
  /* developers with almost the same ratio and the same limit move a little up or down */
  const put=(key,list)=>{const last={};for(const d of list){const n=d.b[key],x=X(lg(d.ratio)),row=(last[n]??=[-99,-99,-99]),lane=row.findIndex(v=>x-v>11.5),i=lane<0?row.indexOf(Math.min(...row)):lane;row[i]=x;d.x=x;d['y'+key]=Y(n)+[0,-8,8][i]}};put(0,all);put(k,all);
  const col=d=>css(d.me?'switch':'agent'),r=d=>d.me?6.5:5;
  for(const d of all)if(d.b[0]!==d.b[k])el(s,'line',{x1:d.x,x2:d.x,y1:d.y0+r(d),y2:d['y'+k]-r(d),stroke:col(d),'stroke-width':1.3,opacity:.5});
  for(const d of all)if(d.b[0]!==d.b[k])el(s,'circle',{cx:d.x,cy:d.y0,r:r(d)-.6,fill:'#fff',stroke:col(d),'stroke-width':1.6});
  for(const d of all)dot(s,d.x,d['y'+k],col(d),r(d));
  legend('#f10-legend',[['Best with '+100*q+'% extra rounds',css('agent'),'dot'],['Best without extra rounds, if it differs','#fff','dot ring'],['Me, with my two reply times',css('switch'),'dot']]);
  const count=(key,n)=>P.best[key].filter(v=>v===n).length;$('#f10-bars').hidden=!wide;
  if(wide){const a=x1+34,b=x1+112,w=34,top=28;el(s,'text',{x:F.W,y:11,'text-anchor':'end'},'Developers at each limit');for(const [x,key,t,c,o] of [[a,0,'without','#a1a1aa',.55],[b,k,'with '+100*q+'%',css('agent'),.6]]){el(s,'text',{x,y:28},t);for(let n=2;n<=9;n++){const v=count(key,n);if(!v)continue;el(s,'rect',{x,y:Y(n)-6,width:Math.max(2,v/top*w),height:12,rx:2.5,fill:c,opacity:o});el(s,'text',{x:x+v/top*w+6,y:Y(n)+4},v)}}}
  const ring=el(s,'circle',{fill:'none',stroke:css('text'),'stroke-width':1.6,visibility:'hidden'});
  const tell=i=>{const d=all[i];ring.setAttribute('cx',d.x);ring.setAttribute('cy',d['y'+k]);ring.setAttribute('r',r(d)+3);ring.setAttribute('visibility','visible');showTip(F.plot,d.x,d['y'+k],d.me?'Me':'One developer',[[f1(d.ratio),'replies fit into one agent run'],[threads(rule(d.ratio)),'from the simple rule',css('me')],[threads(d.b[0]),'best without extra rounds'],[threads(d.b[1]),'best with 10%'],[threads(d.b[2]),'best with 20%']])},off=()=>{hideTip();ring.setAttribute('visibility','hidden')};
  s.onpointermove=s.onpointerdown=e=>{const o=s.getBoundingClientRect(),x=e.clientX-o.left,y=e.clientY-o.top;let m=-1,z=700;all.forEach((d,i)=>{for(const v of [d['y'+k],d.y0]){const g=(d.x-x)**2+(v-y)**2;if(g<z){z=g;m=i}}});m<0?off():tell(s.at=m)};s.onpointerleave=s.onblur=off;
  s.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();tell(s.at=clamp((s.at??(d>0?-1:all.length))+d,0,all.length-1))}}}
table('#f10-data',['Best limit','Developers without extra rounds','with 10%','with 20%'],[2,3,4,5,6,7,8,9].map(n=>[n,...P.best.map(v=>v.filter(x=>x===n).length)]));draws.push(draw)}

/* Draw once now, and again when the width of the page changes. */
let width=0;const drawAll=()=>{const w=$('main').clientWidth+innerWidth;if(w===width)return;width=w;hideTip();draws.forEach(f=>f())};
drawAll();new ResizeObserver(()=>requestAnimationFrame(drawAll)).observe(document.documentElement);
