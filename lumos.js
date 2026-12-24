(() => {
  const tile = document.querySelector('main');
  const gate = tile.querySelector('.cast');
  const hall = tile.querySelector('.hall');
  const spell = document.getElementById('lumos');
  const nox = document.getElementById('nox');
  const volume = document.getElementById('volume');
  const classes = tile.classList;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lastPointer = '', prev = null;
  let fallbackStart = null, frame = 0;
  const finishAt = 2.45;
  let reach=0;
  function setOrigin(e) {
    const box=tile.getBoundingClientRect();
    const u=e.detail ? (e.clientX-box.left)/box.width : .5;
    const v=e.detail ? (e.clientY-box.top)/box.height : .42;
    reach=Math.hypot(Math.max(u,1-u),Math.max(v,1-v));
    tile.style.setProperty('--origin',u*100+'% '+v*100+'%');
  }

  // Sample by distance, keeping the trail short even on high-rate pointers.
  function trace(x,y) {
    if (!prev || reduced.matches) {prev={x,y};return;}
    const dx=x-prev.x, dy=y-prev.y, length=Math.hypot(dx,dy);
    const spacing=Math.max(9,Math.min(18,tile.clientWidth*.019));
    const steps=Math.floor(length/spacing);
    if (!steps) return;
    if (length<tile.clientWidth*.32) {
      for (let i=Math.max(0,steps-5);i<steps;i++) {
        const dot=document.createElement('span');
        dot.className='mote';
        dot.setAttribute('aria-hidden','true');
        dot.style.left=prev.x+dx*i/steps+'px';
        dot.style.top=prev.y+dy*i/steps+'px';
        tile.append(dot);
        setTimeout(()=>dot.remove(),400);
      }
    }
    prev={x,y};
  }
  function position(e) {
    const rect=tile.getBoundingClientRect();
    const x=e.clientX-rect.left-tile.clientLeft, y=e.clientY-rect.top-tile.clientTop;
    if(x<0 || y<0 || x>=tile.clientWidth || y>=tile.clientHeight) return false;
    tile.style.setProperty('--x',x+'px');
    tile.style.setProperty('--y',y+'px');
    if(e.target===volume || volume.matches(':active,:hover')) prev=null;
    else if(classes.contains('awakened') && e.type==='pointermove') trace(x,y);
    else prev={x,y};
    return true;
  }
  function resetPointer() {
    prev=null;
    // Let the spark fade where the pointer left, without moving it to the centre.
    classes.remove('tracking');
  }
  function keyboardLight() {
    resetPointer();
    classes.remove('touch');
    classes.add('keyboard');
  }
  function light(e) {
    if(e.pointerType==='touch' || !(classes.contains('casting') || classes.contains('awakened'))) return;
    if(!position(e)) {resetPointer();return;}
    classes.remove('touch','keyboard');
    classes.add('tracking');
  }

  function smooth(a,b,t) {
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  }
  // Wind adds a short impulse to the continuous CSS fall and sway.
  function addBreeze(dust) {
    const grains=Array.from(dust.children,node=>({node,x:0,y:0,vx:0,vy:0}));
    let from=null, to=null, last=0, pending=0;
    function advance(now) {
      pending=0;
      const dt=Math.min(.05,Math.max(.001,(now-last)/1000));
      last=now;
      const size=tile.clientWidth;
      const radius=size*.145;
      if(from && to) {
        const dx=to.x-from.x,dy=to.y-from.y;
        const length=Math.hypot(dx,dy);
        if(length>0) {
          // Use the nearest point of the stroke, including fast swipes between frames.
          for(const g of grains) {
            const box=g.node.getBoundingClientRect();
            const px=box.left+box.width/2-from.x,py=box.top+box.height/2-from.y;
            const t=Math.max(0,Math.min(1,(px*dx+py*dy)/(length*length)));
            const rx=px-t*dx,ry=py-t*dy,d=Math.hypot(rx,ry);
            if(d>=radius)continue;
            const kick=Math.min(length,radius)*.95*(1-smooth(0,radius,d));
            const inv=1/Math.max(3,d);
            g.vx+=kick*(rx*inv+.28*dx/length);
            g.vy+=kick*(.58*ry*inv-.23+.12*dy/length);
          }
        }
        from=to;
        to=null;
      }
      let moving=false;
      for(const g of grains) {
        if(!g.vx && !g.vy)continue;
        const loss=Math.exp(-3.65*dt);
        const speed=Math.hypot(g.vx,g.vy);
        const factor=loss*Math.min(1,size*.18/speed);
        g.vx*=factor;
        g.vy*=factor;
        g.x=Math.max(-size*.08,Math.min(size*.08,g.x+g.vx*dt));
        g.y=Math.max(-size*.018,Math.min(size*.018,g.y+g.vy*dt));
        g.node.style.marginLeft=g.x.toFixed(2)+'px';
        g.node.style.marginTop=g.y.toFixed(2)+'px';
        if(Math.hypot(g.vx,g.vy)<.4)g.vx=g.vy=0;
        else moving=true;
      }
      if(moving)pending=requestAnimationFrame(advance);
    }
    function move(e) {
      if(reduced.matches || !e.isPrimary)return;
      const point={x:e.clientX,y:e.clientY};
      if(!from){from=point;return;}
      to=point;
      if(!pending){
        last=performance.now()-16;
        pending=requestAnimationFrame(advance);
      }
    }
    function stop(){from=to=null;}
    tile.addEventListener('pointerenter',move);
    tile.addEventListener('pointermove',move);
    tile.addEventListener('pointerleave',stop);
    tile.addEventListener('pointercancel',stop);
    window.addEventListener('blur',stop);
  }
  function startDust() {
    const dust=document.createElement('div');
    dust.className='dust';
    dust.setAttribute('aria-hidden','true');
    for(let i=0;i<54;i++) {
      const speck=document.createElement('i');
      const depth=Math.random();
      const duration=118-48*depth+Math.random()*12;
      const style=speck.style;
      style.left=(1+Math.random()*98)+'%';
      style.color=Math.random()<.32?'#ffe4b1':'#c3e3ff';
      style.setProperty('--size',.18+.21*depth);
      style.setProperty('--glint',.17+.24*depth);
      style.setProperty('--travel',(Math.random()-.5)*6+'cqw');
      style.setProperty('--sway',8+Math.random()*11+'s');
      style.setProperty('--fall',duration+'s');
      // Fill the whole scene before the first click and keep the same particles.
      style.setProperty('--offset',-duration*(i+Math.random())/54+'s');
      dust.append(speck);
    }
    tile.append(dust);
    addBreeze(dust);
  }
  startDust();

  function finish() {
    cancelAnimationFrame(frame);
    classes.remove('casting');
    tile.style.removeProperty('--light');
    tile.style.removeProperty('--crest');
    tile.style.removeProperty('--radius');
    tile.style.removeProperty('--origin');
    classes.add('awakened','lit');
    hall.inert=false;
    gate.hidden=true;
    tile.dispatchEvent(new Event('awakened'));
  }
  function illuminate() {
    // The spoken first second stays dark. The shimmer peaks at 1.85 s.
    const t=fallbackStart===null ? spell.currentTime : (performance.now()-fallbackStart)/1000;
    if(t>=finishAt || spell.ended) {finish();return;}
    if(t>1) {
      const power=.22*smooth(1,1.58,t)+.78*smooth(1.34,2.14,t);
      const crest=smooth(1.42,1.85,t)*(1-smooth(1.85,finishAt,t));
      tile.style.setProperty('--light',power.toFixed(5));
      tile.style.setProperty('--crest',crest.toFixed(5));
      const front=1-(1-Math.min(1,(t-1)/1.44))**1.65;
      tile.style.setProperty('--radius',((reach+.35)*front*100-12).toFixed(2)+'cqw');
    }
    frame=requestAnimationFrame(illuminate);
  }
  function silentFallback() {
    if(fallbackStart===null && classes.contains('casting'))
      fallbackStart=performance.now()-spell.currentTime*1000;
  }

  let hold=null, consumeRelease=false;
  function cancelHold(){
    if(hold)clearTimeout(hold.timer);
    hold=null;
  }
  function extinguish(){
    if(!hold || !classes.contains('awakened') || document.hidden)return;
    cancelHold();
    consumeRelease=true;
    spell.pause();
    classes.add('nox');
    classes.remove('awakened','lit','keyboard','touch');
    resetPointer();
    hall.inert=true;
    gate.hidden=false;
    tile.dispatchEvent(new Event('nox'));
    nox.volume=volume.valueAsNumber/100;
    nox.muted=volume.valueAsNumber===0;
    nox.currentTime=0;
    nox.play().catch(()=>{}); // The window can still go dark if sound is blocked.
    setTimeout(()=>{
      classes.remove('nox');
      gate.removeAttribute('aria-disabled');
    },810);
  }
  tile.addEventListener('pointerdown',e=>{
    cancelHold();
    if(!e.isPrimary || e.button!==0)return;
    consumeRelease=false;
    if(!classes.contains('awakened') || classes.contains('frozen') || e.target.closest('.volume'))return;
    hold={id:e.pointerId,x:e.clientX,y:e.clientY,limit:e.target.closest('.orb')?4:6,
          timer:setTimeout(extinguish,3020)};
  },true);
  window.addEventListener('pointermove',e=>{
    if(!hold || e.pointerId!==hold.id)return;
    if(!(e.buttons&1) || Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>=hold.limit)cancelHold();
  },true);
  for(const name of ['pointerup','pointercancel'])
    window.addEventListener(name,cancelHold,true);
  window.addEventListener('blur',cancelHold);
  tile.addEventListener('pointerleave',cancelHold);
  tile.addEventListener('contextmenu',e=>{
    if((hold || consumeRelease) && e.pointerType==='touch')e.preventDefault();
  });
  // The press may end over the newly revealed Lumos button.
  tile.addEventListener('click',e=>{
    if(consumeRelease && e.detail){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  gate.addEventListener('pointerdown', e=>{lastPointer=e.pointerType;});
  gate.addEventListener('click', e=>{
    if(classes.contains('casting') || classes.contains('nox') || classes.contains('awakened'))return;
    fallbackStart=null;
    spell.currentTime=0;
    spell.volume=volume.valueAsNumber/100;
    setOrigin(e);
    classes.add('casting');
    gate.setAttribute('aria-disabled','true');
    if(!e.detail) keyboardLight();
    else if((e.pointerType || lastPointer)==='touch') classes.add('touch');
    else light(e);
    spell.play().catch(silentFallback);
    frame=requestAnimationFrame(illuminate);
  });
  spell.addEventListener('error',silentFallback);

  function bindControls(){
    tile.addEventListener('pointerenter',light);
    tile.addEventListener('pointermove',light);
    tile.addEventListener('pointerleave',resetPointer);
    window.addEventListener('blur',resetPointer);
    tile.addEventListener('pointerdown',ev=>{
      if(!ev.isPrimary || ev.button!==0) return;
      if(ev.pointerType!=='touch') {light(ev);return;}
      classes.remove('keyboard');
      classes.add('touch');
      if(classes.contains('awakened')) {
        position(ev);
        classes.add('tracking');
      }
    },true);
    function lift(ev) {
      if(ev.pointerType==='touch') resetPointer();
    }
    tile.addEventListener('pointerup',lift,true);
    tile.addEventListener('pointercancel',resetPointer,true);
    tile.addEventListener('focusin',ev=>{
      if(ev.target.matches(':focus-visible') && !classes.contains('tracking')) keyboardLight();
    });
    document.addEventListener('keydown',ev=>{
      if(!classes.contains('awakened') || ev.altKey || ev.ctrlKey || ev.metaKey || ev.repeat) return;
      if(['ArrowRight','ArrowLeft','Home',' ','Enter'].includes(ev.key) || /^[1-9]$/.test(ev.key)){
        if(!classes.contains('tracking')) keyboardLight();
      }
    });
    function hide() {
      cancelHold();
      nox.pause();
      spell.pause();
      resetPointer();
    }
    window.addEventListener('pagehide',hide);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) hide();
      else if(classes.contains('casting') && fallbackStart===null && spell.paused && !spell.ended)
        spell.play().catch(silentFallback);
    });
  }
  bindControls();
})();
