// The glass stays fixed. All lighting uses coordinates in the original painting.
function makeLakeSky(panel,scene,reduced){
  const painting=panel.querySelector('.glass > .painting');
  const layer=document.createElement('canvas');
  layer.className='lake-sky';
  layer.width=layer.height=836;
  layer.setAttribute('aria-hidden','true');
  painting.querySelector('img').after(layer);
  const c=layer.getContext('2d');
  c.scale(2/3,2/3);
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  const wave=a=>.5+.5*sin(a);
  const clamp=x=>Math.max(0,Math.min(1,x));
  // No polygon fills: adjacent lights overlap and fall to zero with a flat tangent.
  const brushes=new Map();
  function brush(color){
    if(brushes.has(color))return brushes.get(color);
    const stamp=document.createElement('canvas');
    stamp.width=stamp.height=128;
    const g=stamp.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,62);
    for(let i=0;i<=24;i++){
      const u=i/24,a=Math.round(255*(1-u*u*(3-2*u)));
      r.addColorStop(u,color+a.toString(16).padStart(2,'0'));
    }
    g.fillStyle=r;g.fillRect(0,0,128,128);
    brushes.set(color,stamp);
    return stamp;
  }
  function wash(x,y,rx,ry,color,opacity){
    if(opacity<.003)return;
    c.globalAlpha=clamp(opacity);
    c.drawImage(brush(color),x-rx,y-ry,2*rx,2*ry);
  }
  const panes={};
  for(const [kind,rows] of Object.entries(glassLights)){
    panes[kind]=rows.map(([x,y,rx,ry],i)=>({x,y,rx,ry,delay:i*2.39996+x*.009+y*.014}));
  }
  // Match the direction and pitch of the five painted curls.
  const eddies=[[204,339,1,1],[564,332,-1,.76],[812,103,1,.62],[1106,275,-1,.72],[328,504,1,.87]];
  for(const pane of panes.sky){
    const {x,y}=pane;
    let nearest=Infinity;
    eddies.forEach(([a,b,spin,aspect],index)=>{
      const u=x-a,v=(y-b)/aspect,r=Math.hypot(u,v);
      if(r>=nearest)return;
      nearest=r;
      pane.phase=spin*Math.atan2(v,u)+r*.016+index*1.1;
      pane.speed=.41+.042*index;
    });
  }

  // A seamless, translucent layer of striations and pinpricks of light.
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const tc=tile.getContext('2d'),texture=tc.createImageData(256,256);
  let seed=139;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const u=x*tau/256,v=y*tau/256,at=4*(y*256+x);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=seed/4294967296;
    const ribbon=wave(v*7+u*2+2*sin(2*u+v)+sin(v*3-u));
    const lace=wave(u*3+v*13+1.6*sin(u*2+v*3));
    texture.data.set([117,234,255,4+35*ribbon**3*lace*grain+124*grain**70],at);
  }
  tc.putImageData(texture,0,0);
  // Only the moving sky texture is masked. Feather the mask once at startup.
  const skyMask=document.createElement('canvas'),silk=document.createElement('canvas');
  skyMask.width=silk.width=418;
  skyMask.height=silk.height=218;
  const m=skyMask.getContext('2d'),s=silk.getContext('2d');
  m.scale(1/3,1/3);
  for(const {x,y,rx,ry} of panes.sky){
    m.drawImage(brush('#ffffff'),x-rx,y-ry,2*rx,2*ry);
  }
  const shimmer=s.createPattern(tile,'repeat');
  const stars=[[425,82,18],[448,329,15],[801,252,13],[931,283,20],[115,478,16]];
  function glow(x,y,r,color,v){
    c.globalAlpha=clamp(v);
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function sky(t){
    for(const p of panes.sky){
      const curl=(.5+.5*cos(p.phase-t*p.speed))**5;
      const tint=.054*sin(p.delay+t*.56)+.4*curl-.017;
      wash(p.x,p.y,p.rx,p.ry,tint>0?'#62f9ed':'#113577',Math.abs(tint));
    }
    s.clearRect(0,0,silk.width,silk.height);
    s.save();
    s.scale(1/3,1/3);
    s.translate(600+18*sin(.26*t),285+8*cos(.32*t));
    s.rotate(-.43+.036*sin(.24*t));
    s.translate(t*3.1%256,t*1.3%256);
    s.fillStyle=shimmer;s.fillRect(-1270,-1270,2540,2540);
    s.restore();
    s.globalCompositeOperation='destination-in';
    s.drawImage(skyMask,0,0);
    s.globalCompositeOperation='source-over';
    c.globalAlpha=.91;c.drawImage(silk,0,0,1254,654);
    const breath=wave(.69*t);
    glow(204,339,142+40*breath,'#b3fffb',.16+.2*breath);
    glow(204,339,86+9*breath,'#fff3c9',.09+.13*breath);
    stars.forEach(([x,y,r],i)=>{
      const phase=t*(.96+i*.089)+i*4.68;
      const v=wave(phase);
      glow(x,y,r*(1.4+v),'#ffe7a4',.21+.53*v);
      const flash=wave(.51*phase+i*1.4)**18;
      if(flash<.01)return;
      c.save();c.translate(x,y);
      const length=r*(1.1+flash*.84);
      c.globalAlpha=.87*flash;c.fillStyle='#fffee6';
      for(let j=0;j<4;j++){
        c.beginPath();c.moveTo(-2,0);c.lineTo(0,-length);c.lineTo(2,0);c.fill();
        c.rotate(Math.PI/2);
      }
      c.restore();
    });
  }

  // Keep the horizon crisp. Feather the light beside the hull and lantern.
  const lakeMask=new Path2D('M0 868H1254V1254H0Z');
  let drops=[];
  function lake(t){
    c.save();c.clip(lakeMask);
    const crest=(t%10.8)*164-266;
    // A continuous front passes through the glass. Narrower highlights track
    // individual reflections without inheriting straight vertical edges.
    for(let y=868;y<1280;y+=12){
      const x=crest-44*sin(y*.052)-.3*(y-976);
      wash(x,y,184,22,'#76edff',.17*clamp(1.05-x/1480));
    }
    for(const p of panes.water){
      const {x,y,rx,ry,delay}=p;
      const light=.118*sin(1.16*t+delay)+.088*sin(x*.02+y*.15-t*1.8);
      wash(x+rx*.1*sin(delay+t*.67),y,rx,ry,light>0?'#72eeff':'#082365',Math.abs(light));
      for(const drop of drops){
        const age=t-drop.start;
        const d=Math.hypot(x-drop.x,(y-drop.y)*1.45)-age*304;
        const pulse=Math.exp(-(d*d)/1750)+.41*Math.exp(-((d+83)**2)/1030);
        wash(x,y,rx,ry,'#c1faff',pulse*.4*(1-age/2.5)**1.4);
      }
    }
    for(const {x,y,rx,ry,delay} of panes.gold){
      const v=.72*sin(t*2.28-y*.103+x*.018)+.28*sin(delay+t*1.37);
      wash(x+sin(t*.96+delay)*rx*.13,y,Math.max(28,rx),ry,
        v>0?'#fff19b':'#723913',Math.abs(v)*.55);
    }
    for(const {x,y,rx,ry,delay} of panes.moon){
      const axis=223+37*sin(.83*t+y*.034)+17*cos(t*.59-y*.061);
      const flash=wave(1.47*t+y*.14+delay*.19);
      wash(x,y,Math.max(29,rx),ry,'#c4f6ff',.08+Math.exp(-(((x-axis)/66)**2))*(.16+.54*flash));
    }
    for(let i=0;i<11;i++){
      const y=882+i*24+3*sin(.68*t+i);
      const x=226+39*sin(t*.71+y*.031)+16*cos(.77*t+i);
      wash(x,y,44+24*wave(i+t),4,'#efffff',.21+.57*wave(t*1.41+i*2.2));
    }
    for(const drop of drops){
      const age=t-drop.start;
      c.save();c.translate(drop.x,drop.y);c.scale(1,1/1.45);
      const radius=age*304;
      for(let j=0;j<3;j++){
        const r=radius-48*j;
        if(r<1)continue;
        c.globalAlpha=(1-age/2.5)**2*(.73-.2*j);
        const outer=r+15;
        const band=c.createRadialGradient(0,0,Math.max(0,r-15),0,0,outer);
        band.addColorStop(0,'#348cdd00');band.addColorStop(.4,'#67dfff6e');
        band.addColorStop(.54,'#ecffff');band.addColorStop(.69,'#91eaff65');
        band.addColorStop(1,'#58d4ff00');
        c.fillStyle=band;c.fillRect(-outer,-outer,2*outer,2*outer);
      }
      c.restore();
    }
    c.globalCompositeOperation='destination-out';
    wash(160,973,130,39,'#ffffff',1);
    wash(217,958,64,35,'#ffffff',1);
    wash(249,931,36,44,'#ffffff',1);
    c.restore();
  }

  let playing=false,ready=false,hover=false,clock=0,frame=0,last=null;
  function active(){
    return !document.hidden && !reduced.matches && (playing || (ready && hover) || drops.length>0);
  }
  function update(){
    const on=active();
    layer.classList.toggle('active',on);
    if(on && !frame)frame=requestAnimationFrame(draw);
    if(!on){cancelAnimationFrame(frame);frame=0;last=null}
  }
  function draw(now){
    frame=0;
    if(panel.closest('.frozen')){last=null;return}
    if(last===null || now-last>=39){
      if(last!==null)clock+=Math.min(.15,(now-last)/1000);
      last=now;
      drops=drops.filter(d=>clock-d.start<2.5);
      c.clearRect(0,0,1254,1254);
      sky(clock);
      lake(clock);
      c.globalAlpha=1;
    }
    if(active())frame=requestAnimationFrame(draw);
    else update();
  }
  panel.closest('main').addEventListener('thawed',update);
  panel.addEventListener('pointerenter',e=>{hover=e.pointerType!=='touch';update()});
  panel.addEventListener('pointerleave',e=>{
    hover=false;
    if(!playing && e.pointerType!=='touch')drops=[];
    update();
  });
  panel.addEventListener('pointercancel',()=>{hover=false;update()});
  scene.addEventListener('click',e=>{
    if(!e.detail || reduced.matches)return;
    const rect=painting.getBoundingClientRect();
    const x=(e.clientX-rect.left)*1254/rect.width,y=(e.clientY-rect.top)*1254/rect.height;
    if(y<868 || (x<246 && y>947 && y<995))return;
    drops=drops.slice(-2);
    drops.push({x,y,start:clock});
    update();
  });
  return {setState(isPlaying,isReady){
    playing=isPlaying;
    ready=isReady;
    if(!panel.closest('main').classList.contains('awakened') || reduced.matches)drops=[];
    update();
  }};
}
