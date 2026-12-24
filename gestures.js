// Pointer spells. Coordinates are fractions of a 1000-unit square, independent of DPR.
(() => {
  const tau=Math.PI*2, {sin,cos,hypot,abs,min,max}=Math;
  const clamp=x=>max(0,min(1,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  function bounds(points){
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const w=max(...xs)-min(...xs),h=max(...ys)-min(...ys);
    return {w,h,x:min(...xs)+w/2,y:min(...ys)+h/2,size:max(w,h)};
  }
  function deviation(p,a,b){
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1));
    return hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
  }
  // Suppress hand jitter and recover the corners of a single pen stroke.
  function corners(path,tolerance){
    const a=path[0],b=path.at(-1);
    let far=tolerance,cut=0;
    for(let i=1;i<path.length-1;i++){
      const d=deviation(path[i],a,b);
      if(d>far){far=d;cut=i}
    }
    if(!cut)return [a,b];
    return corners(path.slice(0,cut+1),tolerance).slice(0,-1).concat(corners(path.slice(cut),tolerance));
  }
  function sample(path,length){
    let j=0,travel=0;
    const points=[path[0]];
    for(let i=1;i<64;i++){
      const target=i*length/64;
      while(j+2<path.length && travel+dist(path[j],path[j+1])<target){
        travel+=dist(path[j],path[j+1]);
        j++;
      }
      const a=path[j],b=path[j+1],f=(target-travel)/(dist(a,b)||1);
      points.push({x:mix(a.x,b.x,f),y:mix(a.y,b.y,f)});
    }
    points.push(path.at(-1));
    return points;
  }
  // Opposite signed areas distinguish an eight from a circle or a coil.
  // Search for a waist even if the pointer only nearly crossed itself.
  function eight(p,size){
    const area=[0];
    for(let i=1;i<p.length;i++)area.push(area[i-1]+cross(p[0],p[i-1],p[i]));
    for(let i=0;i<43;i++)for(let j=i+21;j<=min(64,i+43);j++){
      if(dist(p[i],p[j])>.14*size)continue;
      const a=area[j]-area[i]-cross(p[0],p[i],p[j]),b=area[64]-a;
      if(a*b<0 && min(abs(a),abs(b))>.105*size*size && min(abs(a),abs(b))>.24*max(abs(a),abs(b)))return true;
    }
    return false;
  }
  function coil(points,box){
    // A loop with a straight lead-in can wind around a point, but only
    // a spiral keeps turning smoothly for more than a complete revolution.
    let bend=0;
    for(let i=2;i<=62;i+=2){
      const a=points[i-2],b=points[i],c=points[i+2];
      const d=Math.atan2(cross(a,b,c),(b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y));
      if(abs(d)<1.17)bend+=d;
    }
    if(abs(bend)<tau*1.25)return 0;
    // Use the centre of the outer bounding box and the inner end as two
    // estimates of the centre, allowing spirals drawn in either direction.
    for(const reverse of [false,true]){
      const p=reverse ? points.slice().reverse() : points;
      for(const f of [.65,0,1]){
        const x=mix(box.x,p[0].x,f),y=mix(box.y,p[0].y,f);
        let turn=0,total=0,previous=null,inner=0,outer=0;
        for(let i=0;i<p.length;i++){
          const dx=p[i].x-x,dy=p[i].y-y,r=hypot(dx,dy);
          if(i<14)inner+=r;
          if(i>50)outer+=r;
          if(r<box.size*.055)continue;
          const a=Math.atan2(dy,dx);
          if(previous!==null){
            const d=Math.atan2(sin(a-previous),cos(a-previous));
            turn+=d;total+=abs(d);
          }
          previous=a;
        }
        if(abs(turn)>tau*1.14 && abs(turn)>.84*total && outer>inner*1.42)return reverse ? -Math.sign(turn) : Math.sign(turn);
      }
    }
    return 0;
  }
  function recognize(path){
    if(path.length<2)return;
    const box=bounds(path),{w,h,size}=box;
    if(size<105)return;
    const start=path[0],end=path.at(-1),gap=dist(start,end),ms=end.t-start.t;
    const length=path.slice(1).reduce((sum,p,i)=>sum+dist(p,path[i]),0);
    if(length>size*10)return;
    if(start.y-end.y>190 && w<h*.29 && gap>length*.91 && ms<1000 && h>ms*.37)return 'rise';
    if(w>135 && h<w*.46 && ms<1250 && length>ms*.55){
      const ext=[start.x];
      for(const {x} of path.slice(1)){
        if(ext.length>1 && (x-ext.at(-1))*(ext.at(-1)-ext.at(-2))>0)ext[ext.length-1]=x;
        else if(abs(x-ext.at(-1))>max(55,w*.32))ext.push(x);
      }
      if(ext.length>=4 && length>2*w)return 'wind';
    }
    if(min(w,h)<size*.23 || length<1.38*size)return;
    const p=sample(path,length);
    if(gap<size*.32 && length>2.12*size && length<size*5.2){
      if(eight(p,size) && corners(p,size*.053).length>=7)return 'ice';
      // Split the closed stroke at a vertex, even when drawn from mid-edge.
      const loop=p.slice(0,64);
      const far=loop.reduce((a,b)=>dist(a,box)>dist(b,box)?a:b);
      const j=loop.indexOf(far);
      const v=corners([...loop.slice(j),...loop.slice(0,j),far],size*.095);
      if(v.length===4 && abs(cross(...v))>.36*size*size && length<3.95*size)return 'reveal';
    }
    if(length>2.65*size && min(w,h)>.46*size){
      const spin=coil(p,box);
      if(spin)return spin>0?'cw':'ccw';
    }
    if(gap<.68*size || length>3.9*size || h<w*.45)return;
    const v=corners(path,.084*size);
    if(v.length!==4)return;
    const [a,b,c,d]=v;
    const alignment=((b.x-a.x)*(d.x-c.x)+(b.y-a.y)*(d.y-c.y))/(dist(a,b)*dist(c,d));
    if(alignment>.46 && cross(a,b,c)*cross(b,c,d)<0 &&
       min(dist(a,b),dist(c,d))>.32*size && dist(b,c)>.23*size)return 'bolt';
  }
  const main=document.querySelector('main');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=document.createElement('canvas'), c=canvas.getContext('2d');
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:3,display:'none'});
  main.append(canvas);
  function resize(){
    const resolution=min(1650,Math.round(main.clientWidth*devicePixelRatio));
    if(canvas.width!==resolution){
      canvas.width=canvas.height=resolution;
      c.scale(resolution/1000,resolution/1000);
      c.lineCap=c.lineJoin='round';
    }
  }
  const ice='#8bdcff',snow='#ecffff',gold='#ffd772',red='#ff203b';
  function glow(x,y,r,color,alpha){
    if(alpha<.002 || r<=0)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(.37,color+'83');g.addColorStop(1,color+'00');
    c.globalAlpha=clamp(alpha);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function line(points,color,width,a){
    c.globalAlpha=clamp(a);c.lineWidth=width;c.strokeStyle=color;
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.stroke();
  }
  function ring(x,y,r,width,color,a){
    c.globalAlpha=clamp(a);c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
  }
  function star(x,y,r,color,a){
    glow(x,y,2.1*r,color,a*.58);
    c.globalAlpha=clamp(a);c.fillStyle='#fffeed';
    c.beginPath();
    for(let i=0;i<8;i++){
      const d=(i%2 ? .2 : 1)*r;
      c.lineTo(x+sin(i*tau/8)*d*.78,y+cos(i*tau/8)*d);
    }
    c.fill();
  }
  function flash(path,t){
    const v=ease(t/.08)*(1-ease((t-.085)/.81)),b=bounds(path);
    glow(b.x,b.y,425,red,v*.9);
    ring(500,420,317,31,red,v*.24);
    glow(500,415,515,'#ff0c23',v*.42);
    c.save();c.translate(500,948);c.scale(1,.17);glow(0,0,391,red,v*.62);c.restore();
    const points=path.map(({x,y})=>[x,y]);
    for(const [w,col,a] of [[38,red,.14],[17,red,.45],[7,'#ff7755',.86],[2.8,'#fffada',1]])
      line(points,col,w,v*a);
    for(let i=0;i<38;i++){
      const p=path[i%path.length],r=(35+i%8*16)*t;
      star(p.x+r*cos(i*24),p.y+r*sin(i*24)+62*t*t,2+i%4,'#ff694b',v);
    }
  }

  // A fixed seed keeps the branching ice crystal structure stable as it grows.
  let frost;
  function makeFrost(){
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=1308;
    const g=sheet.getContext('2d');
    g.scale(2,2);g.translate(327,327);
    let seed=327;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const blue=g.createRadialGradient(0,0,0,0,0,327);
    for(const [t,col] of [[0,'#acf1ff31'],[.56,'#83deff5e'],[.86,'#abedffad'],[1,'#e1faffef']])blue.addColorStop(t,col);
    g.fillStyle=blue;g.beginPath();g.arc(0,0,327,0,tau);g.fill();g.clip();
    function branch(len,depth){
      g.beginPath();g.moveTo(0,0);g.lineTo(len,0);
      g.strokeStyle=rand()<.8?snow:ice;g.lineWidth=.48+depth*.49;g.globalAlpha=.44+.53*rand();g.stroke();
      if(depth===0)return;
      for(let j=1;j<=6;j++){
        const d=(.07+j*.124)*len;
        for(const sign of [-1,1]){
          g.save();g.translate(d,0);g.rotate(sign*(.79+.24*rand()));
          branch((len-d)*(.32+.27*rand()),depth-1);
          g.restore();
        }
      }
    }
    for(let i=0;i<156;i++){
      g.save();g.rotate(i*tau/156);g.translate(-329,0);
      g.rotate((rand()-.5)*.8);
      const len=34+rand()**2*157;
      g.beginPath();g.moveTo(0,-25);g.lineTo(len,0);g.lineTo(0,9);
      g.globalAlpha=.12+.34*rand();g.fillStyle=rand()>.5?ice:snow;g.fill();
      if(i%2===0)branch(len,2);
      g.restore();
    }
    for(let i=0;i<6600;i++){
      const a=rand()*tau,r=327*rand()**.34;
      g.globalAlpha=rand()*.78;g.fillStyle=snow;
      g.fillRect(cos(a)*r,sin(a)*r,rand()*2,rand()*2);
    }
    return sheet;
  }
  const panel=main.querySelector('.panel');
  const thawButton=document.createElement('button');
  thawButton.type='button';
  thawButton.className='thaw';
  thawButton.setAttribute('aria-label','Растопить иней на витраже');
  const meltTime=2200;
  main.style.setProperty('--melt-time',meltTime+'ms');
  let melt=null;
  function finishThaw(){
    if(active!=='ice')return;
    clear();
    main.dispatchEvent(new Event('thawed'));
  }
  thawButton.addEventListener('click',e=>{
    if(active!=='ice' || melt)return;
    if(reduced.matches){finishThaw();return}
    const box=main.getBoundingClientRect();
    const x=e.detail ? (e.clientX-box.left)*1000/box.width : 500;
    const y=e.detail ? (e.clientY-box.top)*1000/box.height : 420;
    const start=performance.now(),reach=hypot(x-500,y-420)+327;
    melt={x,y,reach,start};
    main.classList.add('thawing');
    cancelAnimationFrame(frame);
    function thaw(now){
      const progress=ease((now-start)/meltTime);
      if(progress>=1){finishThaw();return}
      c.clearRect(0,0,1000,1000);
      freeze((now-iceStart)/1000,progress);
      frame=requestAnimationFrame(thaw);
    }
    frame=requestAnimationFrame(thaw);
    timer=setTimeout(finishThaw,meltTime);
  });
  let iceStart=0;
  function freeze(t,progress=0){
    if(!frost)frost=makeFrost();
    const v=ease(t/.52)*(1-progress*.68);
    c.save();c.translate(500,420);
    c.globalAlpha=v*.92;
    c.drawImage(frost,-327,-327,654,654);
    ring(0,0,323,3,snow,v);
    for(let i=0;i<60;i++){
      const a=i*2.4,r=167+155*(i*17%61)/61;
      star(cos(a)*r,sin(a)*r,3+i%7,snow,v*(.55+.45*cos(i+4*t))**5);
    }
    c.restore();
    // Melt outward from the exact contact point, leaving a soft, luminous edge.
    if(melt){
      const {x,y,reach}=melt;
      const front=progress*(reach+240);
      const grad=c.createRadialGradient(x,y,max(0,front-240),x,y,max(.01,front));
      grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000');
      c.save();
      c.globalCompositeOperation='destination-out';
      c.globalAlpha=ease(front/150);
      c.fillStyle=grad;c.fillRect(0,0,1000,1000);
      c.restore();
      glow(x,y,110,ice,.46*sin(Math.PI*progress));
    }
    c.save();c.translate(500,951);c.scale(1,.18);glow(0,0,377,ice,v*(1-progress)*.51);c.restore();
  }

  // Gold glyphs are traced as paths so the ornament works without rune fonts.
  const glyphs=['M-6 10V-10L6-3L-6 4','M0 10V-10M-7-7L0 1L7-7','M0 10V-10L6 0H-6Z',
    'M-6-10V10M6-10V10M-6-4L6 4','M-6 10L0-10L6 10M-4 4H4','M6-10L-6 0L6 10',
    'M0-10L6 0L0 10L-6 0ZM0-10V10','M-6-10L6 10M-6 10L6-10','M-5 10V-10L5-4L-5 2L5 10',
    'M-6 7V-7L6 7V-7','M-6-3L0-10L6-3M0-10V10','M-5-9L5-2L-5 3L5 9'].map(d=>new Path2D(d));
  function reveal(t){
    const a=1-ease((t-3.1)/1.1),v=ease(t/.75)*a;
    const r=420*ease(t/1.05);
    glow(500,420,480,gold,v*.16);
    ring(500,420,r,4,gold,.76*(1-ease(t/1.05)));
    for(const radius of [341,346,381,384])ring(500,420,radius,radius===346?1.8:1,gold,v*.82);
    for(let i=0;i<36;i++){
      const lit=ease((t-.19-i*.021)/.36)*a;
      c.save();c.translate(500,420);c.rotate(i*tau/36+.032*t);c.translate(0,-363);
      glow(0,0,28,gold,lit*(.3+.23*sin(4*t-i)));
      c.strokeStyle='#fff0ad';c.lineWidth=2.3;c.globalAlpha=lit;c.stroke(glyphs[i%12]);
      star(31.5,1.4,3.8,gold,lit);
      c.restore();
    }
    for(const chain of [[[163,333],[119,282],[110,204],[71,169],[55,95],[123,72],[153,144],[71,169]],
      [[833,249],[905,167],[860,116],[911,59],[960,151],[905,167],[946,293]],
      [[119,555],[74,605],[156,662],[227,748],[274,713]],[[792,702],[870,752],[882,650],[951,622],[900,543]]]){
      const alpha=ease((t-.68)/.65)*a;
      line(chain,gold,1.25,alpha*.67);
      chain.forEach(([x,y],j)=>star(x,y,6+3*sin(j*6.8+t*4),gold,alpha));
    }
  }
  // Each particle starts in the existing dust field. Additional sparks make
  // fast strokes legible even when the pointer crosses an empty patch.
  const particles=Array.from({length:140},(_,i)=>({
    seed:i*2.39996,u:Math.random(),v:Math.random(),d:.51+Math.random()*.49
  }));
  function drift(type,b,dir,p,t){
    const {seed,u,v,d}=p;
    const x=p.x,y=p.y,phase=seed+t*3;
    if(type==='gather'){
      const f=ease(t/(.8+1.4*u)),angle=seed+t*d*1.7,r=15+45*v+6*sin(phase);
      return [mix(x,b.x,f)+cos(angle)*r*f,mix(y,b.y,f)+sin(angle)*r*f];
    }
    const force=1-Math.exp(-1.78*t);
    if(type==='rise')return [x+sin(phase)*46*force,y-force*510*d+t*t*16];
    if(type==='wind')return [x+dir*force*494*d,y+force*(76*sin(seed+x*.009+t*3)-41)];
    // Three loose arms spin faster at the core and unwind as they disperse.
    const f=ease(t/.79),angle=p.arm+dir*(4.7*v+(5.6*t-1.08*t*t)*(1.18-.25*v));
    const radius=(b.size*.43+46)*(.1+v)*(.75+.4*cos(2*t)) + 125*ease((t-1.78)/1);
    return [mix(x,b.x,f)+f*radius*cos(angle),mix(y,b.y,f)+f*radius*sin(angle)];
  }
  let gusts=[];
  function prepareDust(type,b,dir,duration){
    const rect=main.getBoundingClientRect(),k=rect.width/1000;
    const grains=[...main.querySelectorAll('.dust i')];
    const rects=grains.map(g=>g.getBoundingClientRect());
    for(const [i,p] of particles.entries()){
      p.arm=i%3*tau/3+(p.u-.5)*(.64+1.4*p.v);
      const r=rects[i];
      p.x=r?(r.left-rect.left)/k:p.u*1000;
      p.y=r?(r.top-rect.top)/k:p.v*1000;
      if(type==='gather'){
        p.x=b.x+cos(p.seed)*(90+165*p.u);
        p.y=b.y+sin(p.seed)*(90+165*p.u);
      }else if(!r && type==='rise')p.y=520+p.v*560;
      else if(!r && type==='wind')p.x=dir>0?p.x-210:p.x+210;
      if(!r || type==='gather')continue;
      // Composite with the slow CSS fall rather than restarting that animation.
      const frames=Array.from({length:41},(_,j)=>{
        const t=duration*j/40,[x,y]=drift(type,b,dir,p,t);
        const falloff=1-ease((j-26)/14);
        return {transform:'translate('+((x-p.x)*k*falloff)+'px,'+((y-p.y)*k*falloff)+'px)'};
      });
      gusts.push(grains[i].animate(frames,{duration:duration*1000,composite:'add'}));
    }
  }
  function dust(type,b,dir,t,duration){
    const idle=type==='gather';
    const a=ease(t/.32)*(idle?1:1-ease((t-duration*.58)/(duration*.42)));
    const count=idle?40:particles.length;
    for(let i=0;i<count;i++){
      const p=particles[i], [x,y]=drift(type,b,dir,p,t);
      if(x<0||y<0||x>1000||y>1000)continue;
      const light=a*(.4+.6*p.d)*(.8+.2*sin(p.seed+t*4));
      const color=i%4?ice:gold;
      if(!idle)line([drift(type,b,dir,p,max(0,t-.05)),[x,y]],color,1.65,light*.68);
      const size=idle ? 3+4*p.u : 2.2+3.1*p.u;
      if(idle || i%6===0)glow(x,y,size*2.7,color,light*.6);
      star(x,y,size,color,light);
    }
    if(idle)glow(b.x,b.y,82,ice,a*(.19+.09*cos(2*t)));
  }
  let frame=0,active='',timer=0;
  function clear(){
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    if(active==='ice'){
      const focused=document.activeElement===thawButton;
      melt=null;
      main.classList.remove('frozen','thawing');
      panel.inert=false;
      thawButton.remove();
      if(focused)panel.querySelector('.scene-play').focus({preventScroll:true});
    }
    active='';
    canvas.style.display='none';
    delete canvas.dataset.spell;
    gusts.forEach(animation=>animation.cancel());
    gusts=[];
  }
  const durations={ice:Infinity,reveal:4.2,bolt:.9,cw:2.85,ccw:2.85,rise:2.6,wind:2.12,gather:Infinity};
  function cast(type,path){
    if(active==='ice')return;
    clear();
    const b=bounds(path),duration=durations[type];
    const dir=type==='ccw' || (type==='wind' && path.at(-1).x<b.x)?-1:1;
    active=type;
    canvas.dataset.spell=type;
    resize();
    canvas.style.display='block';
    if(type==='ice'){
      clearTimeout(idle);
      panel.inert=true;
      main.append(thawButton);
      main.classList.add('frozen');
      main.dispatchEvent(new Event('glacius'));
      iceStart=performance.now();
    }else if(type!=='bolt' && type!=='reveal')prepareDust(type,b,dir,duration);
    const start=performance.now();
    let previous=-Infinity;
    function draw(now){
      const t=max(0,(now-start)/1000);
      if(t>=duration){clear();return}
      if(type==='gather' && now-previous<32){frame=requestAnimationFrame(draw);return}
      previous=now;
      c.clearRect(0,0,1000,1000);
      if(type==='ice'){
        freeze(t);
        if(t>=.65)return; // Keep a still frame until the glass is touched.
      }
      else if(type==='bolt')flash(path,t);
      else if(type==='reveal')reveal(t);
      else dust(type,b,dir,t,duration);
      frame=requestAnimationFrame(draw);
    }
    draw(start);
    if(Number.isFinite(duration))timer=setTimeout(clear,duration*1000);
  }
  // Keep the entire stroke visible during recognition. A separate layer lets
  // it fade over a new spell without erasing the effect underneath it.
  let ink=null,inkFrame=0;
  function drawInk(){
    inkFrame=0;
    if(trail.length<2)return;
    if(!ink){
      ink=document.createElement('canvas');
      ink.width=ink.height=min(1800,Math.round(main.clientWidth*devicePixelRatio));
      ink.className='spell-trail';
      ink.setAttribute('aria-hidden','true');
      main.append(ink);
    }
    const ctx=ink.getContext('2d'),scale=ink.width/1000;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,1000,1000);
    ctx.lineJoin=ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(trail[0].x,trail[0].y);
    for(let i=1;i<trail.length-1;i++){
      const a=trail[i],b=trail[i+1];
      ctx.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
    }
    ctx.lineTo(trail.at(-1).x,trail.at(-1).y);
    const width=max(1.65,1.05/scale);
    for(const [factor,color] of [[8,'#419bff20'],[4,'#47bbff48'],[2,'#83deff94'],[1,'#edfffff2']]){
      ctx.lineWidth=width*factor;
      ctx.strokeStyle=color;
      ctx.stroke();
    }
  }
  function fadeInk(duration=950){
    cancelAnimationFrame(inkFrame);
    inkFrame=0;
    if(!ink)return;
    const stroke=ink;
    ink=null;
    const fade=stroke.animate([{opacity:1},{opacity:0}],{duration,easing:'ease-in-out',fill:'forwards'});
    fade.onfinish=()=>stroke.remove();
  }
  let trail=[],last=null,idle=0,press=null,suppressClick=false;
  const ready=()=>main.classList.contains('awakened') && active!=='ice' && !document.hidden && !reduced.matches;
  function reset(){
    clearTimeout(idle);
    fadeInk(360);
    press=null;
    trail=[];last=null;
    if(active==='gather')clear();
  }
  function hover(p){
    clearTimeout(idle);
    function gather(){
      if(press || !ready() || !main.classList.contains('tracking'))return;
      if(active && active!=='gather'){idle=setTimeout(gather,200);return}
      cast('gather',[p]);
    }
    idle=setTimeout(gather,3000);
  }
  function point(e){
    const rect=main.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*1000/rect.width,y:(e.clientY-rect.top)*1000/rect.height,t:e.timeStamp};
  }
  function watch(e){
    if(!e.isPrimary || press)return;
    if(e.pointerType==='touch' || e.buttons || e.target.closest('.volume')){reset();return}
    const p=point(e);
    if(last && dist(p,last)<3)return;
    if(active==='gather')clear();
    last=p;
    if(ready())hover(p);
  }
  function begin(e){
    if(!e.isPrimary || e.button!==0)return;
    reset();
    suppressClick=false;
    // The moving lens, slider and thaw button retain their own controls.
    if(!ready() || e.target.closest('.orb,.volume,.thaw'))return;
    press={id:e.pointerId,x:e.clientX,y:e.clientY,drawing:false};
    trail=[point(e)];
  }
  function appendPoint(e){
    const p=point(e);
    if(dist(p,trail.at(-1))<2)return;
    // Preserve the beginning of a long shape even on high-rate pointers.
    if(trail.length>=800)trail=trail.filter((_,i)=>i%2===0);
    trail.push(p);
  }
  function move(e){
    if(!press){watch(e);return}
    if(e.pointerId!==press.id)return;
    if(!(e.buttons&1)){reset();return}
    if(!press.drawing){
      if(hypot(e.clientX-press.x,e.clientY-press.y)<6)return;
      press.drawing=true;
      suppressClick=true;
      if(e.isTrusted)main.setPointerCapture(e.pointerId);
    }
    appendPoint(e);
    if(!inkFrame)inkFrame=requestAnimationFrame(drawInk);
  }
  function release(e){
    if(press && press.id!==e.pointerId)return;
    if(press?.drawing){
      appendPoint(e);
      if(inkFrame){cancelAnimationFrame(inkFrame);drawInk()}
      fadeInk();
      const gesture=ready() && recognize(trail);
      if(gesture)cast(gesture,trail);
    }
    press=null;
    trail=[];
    watch(e);
  }
  main.addEventListener('pointerenter',watch);
  main.addEventListener('pointermove',move,true);
  main.addEventListener('pointerdown',begin,true);
  main.addEventListener('pointerup',release,true);
  main.addEventListener('click',e=>{
    if(!suppressClick || !e.detail)return;
    suppressClick=false;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
  main.addEventListener('pointerleave',reset);
  main.addEventListener('pointercancel',reset);
  main.addEventListener('lostpointercapture',e=>{
    if(e.target===main && press?.id===e.pointerId)reset();
  });
  main.addEventListener('awakened',()=>{if(last)hover(last)});
  main.addEventListener('nox',()=>{reset();clear()});
  window.addEventListener('blur',reset);
  window.addEventListener('resize',()=>{
    reset();resize();
    if(active==='ice' && !melt){
      c.clearRect(0,0,1000,1000);
      freeze(.65);
    }
  });
  document.addEventListener('visibilitychange',reset);
  reduced.addEventListener('change',()=>{reset();if(active!=='ice')clear()});
})();
