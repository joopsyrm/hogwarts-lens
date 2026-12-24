// All landmarks are in the 1254 px source painting, before the circular crop.
function makeAtmospheres(panel,ctx) {
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const wave=a=>.5+.5*sin(a);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const fade=(u,width)=>smooth(u/width)*smooth((1-u)/width);
  const palette=[[255,191,51],[157,178,255],[255,200,94],[199,255,124],[255,142,40],
    [53,188,255],[255,35,74],[209,240,255],[10,238,156]];
  const floor=panel.parentElement, pools=[];
  for(let i=0;i<2;i++){
    const layer=document.createElement('span');
    layer.className='reflection';
    layer.setAttribute('aria-hidden','true');
    floor.append(layer);
    pools.push(layer);
  }
  function reflect(angle) {
    for(const pool of pools){
      pool.style.setProperty('--pool',(50+23*sin(angle)).toFixed(2)+'%');
      pool.style.setProperty('--depth',(48+24*cos(angle)).toFixed(2)+'%');
    }
  }
  function hue(weights) {
    const base=[84,160,255];
    const rgb=base.map((v,k)=>Math.round(weights.reduce((a,w,i)=>a+(palette[i][k]-v)*w,v)));
    for(const pool of pools)pool.style.setProperty('--tint',rgb.join(' '));
  }
  // Specular highlights follow selected curved edges, leaving the lead lines dark.
  const facets=document.createElement('canvas');
  facets.width=facets.height=1254;
  facets.className='facets';
  facets.setAttribute('aria-hidden','true');
  panel.append(facets);
  const f=facets.getContext('2d');
  const ridges=[
    [218,321,'M89 323C109 179 289 158 346 289'],
    [379,234,'M329 339Q454 177 627 179'],
    [550,269,'M457 308Q549 174 680 230'],
    [740,142,'M599 142C730 75 807 195 924 94'],
    [943,239,'M791 172C898 236 957 139 1071 190'],
    [982,363,'M856 359C939 394 1035 281 1145 314'],
    [690,339,'M671 423L729 235L732 402'],
    [720,456,'M670 429Q718 409 797 425'],
    [438,483,'M412 488L578 518'],
    [235,557,'M79 570Q227 547 354 406'],
    [380,724,'M299 809L377 692L425 684'],
    [556,721,'M461 792L558 691L687 640'],
    [817,736,'M717 691L825 709L938 812'],
    [963,667,'M897 629L1016 604'],
    [544,918,'M341 910Q492 942 698 898'],
    [776,983,'M611 987Q772 1006 957 971'],
    [458,1078,'M268 1054Q433 1101 630 1063']
  ].map(([x,y,d])=>[x,y,new Path2D(d)]);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let pointerFrame=0, clientX=0, clientY=0;
  function polish(){
    pointerFrame=0;
    const rect=panel.getBoundingClientRect();
    const x=(clientX-rect.left)*1254/rect.width,y=(clientY-rect.top)*1254/rect.height;
    f.clearRect(0,0,1254,1254);
    f.save();
    f.beginPath();f.arc(627,627,457,0,tau);f.clip();
    f.translate(195.8,151.6);f.scale(.7334,.7334);
    const u=(x-195.8)/.7334,v=(y-151.6)/.7334;
    for(const [a,b,path] of ridges){
      const gain=clamp(1-Math.hypot(u-a,v-b)/430);
      if(!gain)continue;
      const X=a+.42*(u-a),Y=b+.4*(v-b);
      const g=f.createRadialGradient(X,Y,0,X,Y,137);
      g.addColorStop(0,'#e1fcff');g.addColorStop(1,'#93dfff00');
      f.strokeStyle=g;f.lineCap='round';
      f.globalAlpha=.16*gain;f.lineWidth=13;f.stroke(path);
      f.globalAlpha=.78*gain;f.lineWidth=3.5;f.stroke(path);
    }
    f.restore();
    for(let i=0;i<32;i++){
      const a=i*tau/32,X=627+510*sin(a),Y=627-510*cos(a);
      const light=clamp(1-Math.hypot(X-x,Y-y)/240);
      if(!light)continue;
      const angle=Math.atan2(y-Y,x-X);
      f.beginPath();f.arc(X,Y,40,angle-.73,angle+.73);
      f.lineWidth=4;f.strokeStyle='rgba(204,244,255,'+.57*light+')';f.stroke();
    }
  }
  panel.closest('main').addEventListener('pointermove',ev=>{
    if(ev.pointerType==='touch'||reduced.matches)return;
    clientX=ev.clientX;clientY=ev.clientY;
    if(!pointerFrame)pointerFrame=requestAnimationFrame(polish);
  });

  function glow(x,y,r,color,strength,aspect=1) {
    if(strength<.002 || r<.1)return;
    ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);
    ctx.globalAlpha*=clamp(strength);
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
  }
  function stroke(path,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);
  }
  // Each room has a distinct period. A passing shadow is clipped by the mullions.
  const rooms=[[430,578,14,632],[454,580,14,634],[478,583,13,637],[501,586,13,638],
    [525,590,12,639],[547,594,11,638],[568,596,10,634],[588,599,10,630],
    [1007,468,16,557],[1029,598,9,626],[1018,602,8,628],[748,498,6,513],[720,501,6,514]];
  const panes=rooms.map(([x,y,b,h])=>{
    const p=new Path2D(),w=b/2;
    p.moveTo(x-w,h);p.lineTo(x-w,y+12);p.quadraticCurveTo(x-w,y+7,x,y);
    p.quadraticCurveTo(x+w,y+7,x+w,y+12);p.lineTo(x+w,h);p.closePath();return p;
  });
  const corridor=new Path2D();
  panes.slice(0,8).forEach(p=>corridor.addPath(p));
  function livingCastle(t,power){
    glow(253,935,45,'#ffb331',.48+.18*wave(6*t));
    rooms.forEach(([x,y,w,h],j)=>{
      const cycle=(t/(13+j*.87)+j*.372)%1;
      const dark=smooth((cycle-.4)/.06)*smooth((.68-cycle)/.055);
      if(dark){
        ctx.fillStyle='rgba(19,19,45,'+dark*.82+')';ctx.fill(panes[j]);
      }else glow(x,(y+h)/2,w*3.4,'#ffae39',.13+.2*wave(t*.75+j)+.08*power,1.3);
    });
    const pass=(t+22)%37;
    if(pass<6.4){
      ctx.save();ctx.clip(corridor);
      ctx.translate(412+pass*30,612+pass*1.1+sin(pass*11));
      ctx.fillStyle='#16122aa6';
      ctx.beginPath();ctx.arc(0,-6,5.6,0,tau);ctx.fill();
      ctx.fill(new Path2D('M-3 -2Q-10 1 -11 17L-16 32H11L8 9Q8 -1 3 -2Z'));
      ctx.restore();
    }
  }

  // A single, quiet event each minute. This clock survives track switches.
  let stormCycle=-1,stormLeft=false;
  function night(t,theta){
    const cycle=Math.floor((t+34)/60), age=(t+34)%60;
    if(age>6)return;
    ctx.save();
    if(cycle%3===0) {
      // The owl glides across the moon, raising and lowering both feathered wings.
      const u=age/6;
      ctx.globalAlpha=fade(u,.12);
      ctx.translate(65+1090*u,389-177*u-90*sin(u*Math.PI)+7*sin(age*4));
      ctx.rotate(-.21+.29*u);
      ctx.scale(.77,.77);
      const flap=sin(age*6.4+.55*sin(age*2))*.48+.1;
      ctx.fillStyle='#061631';ctx.strokeStyle='#a1dcff94';ctx.lineWidth=1.5;
      for(const sign of [-1,1]){
        ctx.save();ctx.scale(sign,1);ctx.translate(0,-2);ctx.rotate(flap);
        const wing=new Path2D('M0 0Q20 -25 36 -20Q54 -18 66 -32Q64 -20 49 -11L61 -16Q54 -6 43 -5L52 -6Q47 0 34 1Q22 -2 6 11Z');
        ctx.fill(wing);ctx.stroke(wing);ctx.restore();
      }
      ctx.fill(new Path2D('M-8 9Q-19 -13 0 -15Q18 -13 9 10L11 21L-10 21Z'));
      ctx.fillStyle='#cadaec';ctx.beginPath();ctx.ellipse(1,-6,8,7,0,0,tau);ctx.fill();
      ctx.fillStyle='#182038';for(const x of [-2,5]){ctx.beginPath();ctx.arc(x,-7,1.8,0,tau);ctx.fill()}
    }else if(cycle%3===1 && age<1.6){
      const u=age/1.6;
      ctx.globalAlpha=fade(u,.23);
      ctx.translate(960-660*u,95+255*u);ctx.rotate(-.37);
      const tail=ctx.createLinearGradient(0,0,214,0);
      tail.addColorStop(0,'#fffedd');tail.addColorStop(1,'#bdfaff00');
      ctx.fillStyle=tail;ctx.fill(new Path2D('M0 -3L214 0L0 3Z'));
      glow(0,0,28,'#95dfff',.8);
    }else if(cycle%3===2 && age<1.8){
      // Pick the open side once, even if the user then drags the lens.
      if(stormCycle!==cycle){stormCycle=cycle;stormLeft=sin(theta)>.12}
      if(stormLeft){ctx.translate(1290,0);ctx.scale(-1,1)}
      ctx.globalAlpha=fade(age/1.8,.46);
      glow(912,324,326,'#bddfff',.47);
      glow(924,944,144,'#aecfff',.49,.18);
      stroke(new Path2D('M887 195L936 266L919 269L955 322L940 322L973 411M943 308L910 330L913 349L890 370'),'#c8ebffa3',3);
    }
    ctx.restore();
  }

  function snitch(t,p){
    const u=t*.73+.44*sin(t*.87);
    const pos=a=>[604+402*sin(a),446+160*sin(a*2.15)-48*cos(3*a)];
    for(let i=1;i<17;i++){
      const [x,y]=pos(u-i*.019);
      glow(x,y,15-i*.6,'#ffb11a',.67*(1-i/17));
    }
    const [x,y]=pos(u);
    glow(x,y,73,'#ffaf1d',.5+p*.4);
    ctx.save();ctx.translate(x,y);
    for(const j of [-1,1]){
      ctx.save();ctx.scale(j,1);ctx.rotate(-.45+.32*sin(22*t));
      ctx.fillStyle='#fff5bcdd';ctx.fill(new Path2D('M6 0Q11 -12 34 -10Q23 1 6 0'));ctx.restore();
    }
    ctx.fillStyle='#fffbd1';ctx.beginPath();ctx.arc(0,0,8,0,tau);ctx.fill();ctx.restore();
  }
  function timeTurner(t,p){
    glow(599,226,425,'#8267e6',.3,.52);
    for(let i=0;i<8;i++){
      const a=i*2.4+t*.071,r=105+i*47;
      const trail=new Path2D();trail.ellipse(590,170,r,r*.23,0,a-.18,a);
      stroke(trail,'#b9dfff68',1.8+p);
    }
  }
  function wand(t,p){
    glow(731,222,83,'#ffd469',.19+.38*p);
  }
  function key(t,p){
    for(let i=0;i<17;i++){
      const a=t*(.51+i%3*.15)+i*4.3;
      const x=245+(i*233)%790+83*cos(a)+17*sin(a*3);
      const y=775+125*sin(a*.86+i*9)+37*cos(i*5+a*2);
      const v=.22+.78*wave(t*2.7+i*13)**2;
      glow(x,y,38+p*19,'#bfff63',v*.71);
      glow(x,y,10,'#fbff92',v);
    }
  }
  function hat(t,p){
    for(const [x,y,r] of [[387,604,199],[571,592,169],[738,497,192],[996,576,142]]){
      glow(x,y,r,'#ff841f',.33+.14*wave(t+x)+.14*p,1.17);
      glow(x,947+38*sin(x),117,'#ffae43',.49,.32);
    }
    glow(604,431,518,'#f99339',.15,.66);
  }
  const flake=new Path2D('M0 0V-1M-.27 -.77L0 -.54L.27 -.77');
  function goblet(t,p){
    glow(703,940,443,'#068aff',.42+.26*p,.38);
    for(let i=0;i<56;i++){
      const x=(i*173)%1190+31*sin(i+t*.95),y=(i*229+t*(27+i%6*5))%1160;
      const r=4+i%5*2;
      ctx.save();ctx.translate(x,y);ctx.rotate(i+t*.47);ctx.scale(r,r);
      ctx.globalAlpha*=fade(y/1160,.16)*(.59+.32*wave(t+i));
      if(i%4===0){
        for(let j=0;j<6;j++){ctx.rotate(tau/6);stroke(flake,'#d7faff',.17)}
      }else{ctx.fillStyle='#efffff';ctx.beginPath();ctx.arc(0,0,.38,0,tau);ctx.fill()}
      ctx.restore();
    }
    // Cold wisps curl upwards from the water below the cliff.
    for(let j=-2;j<=2;j++){
      ctx.save();ctx.translate(655+35*j,956+11*cos(t*2.7+j*3));
      const d=25*sin(t*3+j*2.8),h=80+42*wave(t*4+j*4)+27*p-Math.abs(j)*24;
      glow(0,-20,58,'#169fff',.47,1.22);
      const g=ctx.createLinearGradient(0,-h,0,14);
      g.addColorStop(0,'#709bff77');g.addColorStop(.44,'#1fdfff94');
      g.addColorStop(.7,'#bdffffee');g.addColorStop(1,'#11bfff00');
      ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(-6,14);
      ctx.bezierCurveTo(-43,-32,d+18,-h*.48,d,-h);
      ctx.bezierCurveTo(d+10,-h*.56,45,-29,6,14);ctx.fill();
      glow(0,0,59,'#edffff',.82,.09);
      for(let k=1;k<=4;k++)glow(12*sin(k+t*3),k*10,33,'#58eeff',.52/k,.11);
      ctx.restore();
    }
    glow(650,956,173,'#98f8ff',.85,.074);
  }
  function stone(t,p){
    for(const [i,[x,y]] of [[427,685],[630,766],[941,804],[766,485],[1006,548],[374,580]].entries()){
      const a=.27+.22*wave(t*1.18+i*2.3)+p*.21;
      glow(x,y,160,'#e70d3e',a*.7,.86);
      glow(x,921+50*sin(i),96,'#ff2347',a+.11,.23);
    }
    for(let i=0;i<13;i++){
      const s=(t*.13+i*.38)%1;
      glow(360+(i*135)%612+20*sin(i+t),930-281*s,17,'#ff2943',fade(s,.36));
    }
  }
  function mirror(t,p){
    glow(614,991,482,'#bddaff',.37,.35);
    for(let i=0;i<61;i++){
      const a=i*17+t*1.6, y=878+(i*43)%275;
      const x=207+(i*109)%801+33*sin(a);
      const v=wave(a)**2;
      glow(x,y,49+42*v,'#e6faff',v*.99,.044+.022*p);
    }
  }
  function locket(t,p){
    glow(655,422,650,'#008663',.36);
    for(let i=0;i<6;i++){
      const x=556+356*sin(i*2.7+t*.29),y=392+207*sin(i*1.8+t*.41);
      glow(x,y,201,'#04e799',.23+.14*wave(t+i)+p*.12,1.38);
      glow(x,960+62*cos(i),118,'#20ffbc',.48,.21);
    }
  }
  const moods=[snitch,timeTurner,wand,key,hat,goblet,stone,mirror,locket];
  function paint(t,theta,weights,power){
    ctx.clearRect(0,0,1254,1254);
    livingCastle(t,power);
    weights.forEach((v,i)=>{
      if(v<.002)return;
      ctx.save();ctx.globalAlpha=v;moods[i](t,power);ctx.restore();
    });
    night(t,theta);
    reflect(theta);hue(weights);
  }
  return {paint,reflect};
}
