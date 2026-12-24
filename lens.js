(() => {
  const panel = document.querySelector('.panel');
  const glass = panel.querySelector('.glass');
  const orb = document.createElement('span');
  orb.className = 'orb';

  orb.innerHTML = '<span class="optics"><span class="image-plane"><span class="painting emerald"></span><span class="painting amethyst"></span></span></span><span class="wheel"><img src="assets/artifacts.png" draggable="false" alt=""><canvas aria-hidden="true" width="1254" height="1254"></canvas></span>';
  glass.appendChild(orb);
  const plane = orb.querySelector('.image-plane');
  const violet = orb.querySelector('.amethyst');
  const wheel = orb.querySelector('.wheel');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Keep the pivot vertical regardless of where the wheel stops on its orbit.
  const emblem=document.createElement('span');
  emblem.className='hallows';
  emblem.setAttribute('aria-hidden','true');
  emblem.innerHTML='<span class="seal"><canvas width="627" height="627"></canvas></span><span class="edge"><span></span></span><span class="ripple"></span>';
  emblem.querySelector('.seal').prepend(wheel.querySelector('img').cloneNode());
  orb.append(emblem);
  const turnSeal=makeSeal(emblem,reduced);
  const tau = 2*Math.PI;
  const period = 48000;
  const fraction = .5; // radius of the lens relative to the inner glass
  const zoom = 1.14;
  let theta = 0, drag = null, consumed = false, previous = 0, raf = 0;
  function show() {
    const sx = Math.sin(theta), sy = -Math.cos(theta);
    const x = .5 + sx*(1-fraction)/2, y = .5 + sy*(1-fraction)/2;
    orb.style.left = (x-fraction/2)*100+'%';
    orb.style.top = (y-fraction/2)*100+'%';
    // The projected point under the lens centre remains fixed while the wheel turns.
    plane.style.transform = 'translate('+(fraction/2-zoom*x)*100+'%,'+(fraction/2-zoom*y)*100+'%) scale('+zoom+')';
    wheel.style.transform = 'rotate('+(-theta*(1-fraction)/fraction)+'rad)';
    violet.style.opacity = (.5-.5*Math.cos(2*theta)).toFixed(4);
    if(drag || !playing)lights.reflect(theta);
  }
  let audio = document.getElementById('music');
  const main = document.querySelector('main');
  const status = main.querySelector('[role=status]');
  const scene = glass.querySelector('.scene-play');
  const volume = main.querySelector('#volume');
  const spell = main.querySelector('#lumos');
  const wand = 2;
  const names = ['Золотой снитч','Маховик времени','Волшебная палочка','Крылатый ключ','Распределяющая шляпа','Кубок огня','Философский камень','Зеркало Еиналеж','Медальон Слизерина'];
  const points = [[625,182],[916,293],[1058,555],[1009,852],[773,1050],[471,1050],[242,854],[187,555],[336,292],[625,625]];
  const lights = makeLights(panel,wheel,points);
  const scenery = makeLakeSky(panel,scene,reduced);
  let current = -1, playing = false, fault = false, elapsed = 0, lastDraw = -1, request = 0;
  let orbitTime = 0, sceneTime = 0;
  const buttons = points.map(([x,y],i) => {
    const button=document.createElement('button');
    button.className='pick';
    button.type='button';
    const radius=i===9?279:147;
    Object.assign(button.style,{left:x/12.54+'%',top:y/12.54+'%',width:radius/6.27+'%',height:radius/6.27+'%'});
    button.setAttribute('aria-keyshortcuts',i===9?'Space':String(i+1));
    button.addEventListener('click',e=>press('artifact'+i,i,e.detail));
    wheel.append(button);
    return button;
  });
  function refresh(){
    const ready=main.classList.contains('awakened');
    turnSeal(current>=0 && !playing,ready && !document.hidden);
    main.classList.toggle('playing',playing && ready);
    panel.classList.toggle('playing',playing && ready);
    buttons.forEach((b,i)=>{
      const label=i===9?'Дары Смерти — '+(playing?'пауза':'воспроизвести'):names[i]+' — '+levels[i].title;
      b.setAttribute('aria-label',label);
      if(i!==9)b.setAttribute('aria-pressed',String(ready && i===current));
    });
    status.textContent=fault?'Звук недоступен':current<0?'':names[current]+(playing?' — играет':' — пауза');
    scene.setAttribute('aria-label',playing?'Замок и озеро — пауза':'Замок и озеро — воспроизвести');
    sync();
  }
  // A separate media element for each artifact preserves its playhead between visits.
  const songs=levels.map(({file},i)=>{
    const media=i===wand ? audio : document.createElement('audio');
    media.preload='none';
    media.src='tracks/'+file;
    media.volume=0;
    if(i!==wand) main.append(media);
    return {media, gain:0, bookmark:null, finishing:false};
  });
  const fadeSeconds=1.6;
  let transition=0, pending=-1;
  // Background tabs suspend animation frames. Use a separate audio clock.
  function scheduleFade(callback){
    transition=setTimeout(()=>callback(performance.now()),document.hidden?40:16);
  }
  function setVolume() {
    const value=volume.valueAsNumber;
    for(const song of songs) song.media.volume=value/100*song.gain;
    spell.volume=value/100;
    volume.style.setProperty('--level',value+'%');
    volume.setAttribute('aria-valuetext',value+'%');
  }
  volume.addEventListener('input',setVolume);
  function gain(song,value){
    song.gain=value;
    song.media.volume=value*volume.valueAsNumber/100;
  }
  function park(song) {
    song.media.pause();
    gain(song,0);
    // Keep the manual switch point, excluding the audible tail of the fade.
    if(song.bookmark!==null) song.media.currentTime=song.bookmark;
    song.bookmark=null;
    song.finishing=false;
  }
  function pauseAll() {
    ++request;
    pending=-1;
    clearTimeout(transition);
    songs.forEach(park);
    playing=false;
    refresh();
  }
  function blend(i,duration){
    const start=performance.now();
    const initial=songs.map(s=>s.gain);
    function ramp(now){
      const t=Math.min(1,Math.max(0,(now-start)/(duration*1000)));
      const phase=t*Math.PI/2;
      songs.forEach((s,j)=>{
        if(j===i) gain(s,Math.min(1,Math.hypot(initial[j]*Math.cos(phase),Math.sin(phase))));
        else if(initial[j]>0 || s.bookmark!==null){
          if(t<1) gain(s,initial[j]*Math.cos(phase));
          else if(s.finishing) gain(s,0);
          else park(s);
        }
      });
      if(t<1)scheduleFade(ramp);
    }
    scheduleFade(ramp);
  }
  async function pick(i,restart=false,automatic=false,thaw=false){
    if(!main.classList.contains('awakened') || (document.hidden && !automatic && !thaw))return;
    const target=songs[i];
    if(!restart && (pending===i || (current===i && playing && pending<0)))return;
    const token=++request;
    if(pending>=0 && pending!==current && pending!==i)park(songs[pending]);
    pending=i;
    clearTimeout(transition);
    const outgoing=songs[current];
    if(outgoing && current!==i && !outgoing.media.paused && outgoing.bookmark===null){
      outgoing.finishing=automatic;
      outgoing.bookmark=automatic ? null : outgoing.media.currentTime;
    }
    target.finishing=false;
    target.bookmark=null;
    if(restart || target.media.ended) {
      gain(target,0);
      target.media.currentTime=0;
    }
    try {
      await target.media.play();
    } catch (error) {
      if(token!==request)return;
      fault=true;
      pauseAll();
      return;
    }
    if(token!==request)return;
    pending=-1;
    if(current!==i || restart){elapsed=0;lastDraw=-1;}
    current=i;
    playing=true;
    fault=false;
    if(audio!==target.media){
      audio.removeAttribute('id');
      audio=target.media;
      audio.id='music';
    }
    const duration=automatic && outgoing && !outgoing.media.ended
      ? Math.min(fadeSeconds,Math.max(.15,outgoing.media.duration-outgoing.media.currentTime))
      : fadeSeconds;
    blend(i,thaw ? 1.15 : duration);
    refresh();
  }
  function toggle(){
    if(playing || pending>=0)pauseAll();
    else pick(current<0?wand:current);
  }
  let lastPress=null;
  function press(key,index,detail=0) {
    const now=performance.now();
    const twice=lastPress?.key===key && (detail===2 || now-lastPress.time<360);
    lastPress=twice ? null : {key,time:now};
    if(twice)pick(index===9 ? (current<0?wand:current) : index,true);
    else if(index===9)toggle();
    else pick(index);
  }
  scene.addEventListener('click',e=>press('scene',9,e.detail));
  main.addEventListener('awakened',refresh);
  let frozenSong=null;
  main.addEventListener('glacius',()=>{
    const index=pending>=0 ? pending : playing ? current : -1;
    lastPress=null;
    pauseAll();
    frozenSong={index,token:request};
    status.textContent='Витраж заморожен. Нажмите на стекло, чтобы растопить иней.';
  });
  main.addEventListener('thawed',()=>{
    const song=frozenSong;
    frozenSong=null;
    if(song && song.index>=0 && song.token===request)pick(song.index,false,false,true);
    else refresh();
  });
  main.addEventListener('nox',()=>{
    frozenSong=null;
    // Let the music die away during the quiet lead-in of the spoken word.
    ++request;
    pending=-1;
    lastPress=null;
    clearTimeout(transition);
    playing=false;
    refresh();
    const initial=songs.map(s=>s.gain),start=performance.now();
    function fadeOut(now){
      const t=Math.max(0,(now-start)/170);
      if(t>=1){songs.forEach(park);return;}
      songs.forEach((s,i)=>gain(s,initial[i]*(1-t)**2));
      scheduleFade(fadeOut);
    }
    scheduleFade(fadeOut);
    lights.clear();
  });
  songs.forEach(({media},i)=>{
    const next=(i+1)%songs.length;
    media.addEventListener('timeupdate',()=>{
      if(i!==current || !playing || pending>=0 || media.paused || media.seeking)return;
      const left=media.duration-media.currentTime;
      const upcoming=songs[next].media;
      if(left<9 && upcoming.readyState===0 && upcoming.preload==='none')upcoming.preload='auto';
      if(left<=fadeSeconds && left>0)pick(next,false,true);
    });
    media.addEventListener('ended',()=>{
      if(i===current && playing && pending<0)pick(next,false,true);
    });
    media.addEventListener('error',()=>{
      if(i===current && playing && pending<0){fault=true;pauseAll();}
    });
  });
  window.addEventListener('pagehide',pauseAll);

  function tick(time){
    const dt=previous?Math.min(100,time-previous):0;
    previous=time;
    elapsed+=dt/1000;
    sceneTime+=dt/1000;
    if(!drag){
      const step=Math.min(1,orbitTime/1.35);
      theta+=tau*dt/period*step*step;
      orbitTime+=dt/1000;
      show();
    }
    if(time-lastDraw>32 || lastDraw===-1){
      lastDraw=time;
      // The sound mix uses equal-power fades. Squared gains sum to 1,
      // including when a second switch interrupts a transition.
      const weights=songs.map(song=>song.gain**2);
      let level=0;
      weights.forEach((weight,i)=>{
        if(!weight)return;
        const p=levels[i].power, position=songs[i].media.currentTime*10;
        const j=Math.floor(position)%p.length;
        level+=weight*(p[j]+(p[(j+1)%p.length]-p[j])*(position%1))/100;
      });
      lights.paint(elapsed,theta,current,level,sceneTime,weights);
    }
    raf=requestAnimationFrame(tick);
  }
  function sync(){
    scenery.setState(playing,current>=0 && main.classList.contains('awakened'));
    cancelAnimationFrame(raf);
    previous=0;
    if(reduced.matches)lights.clear();
    if(playing && main.classList.contains('awakened') && !document.hidden && !reduced.matches)raf=requestAnimationFrame(tick);
  }
  function angle(e) {
    const box = glass.getBoundingClientRect();
    const x = e.clientX-box.left-box.width/2, y=e.clientY-box.top-box.height/2;
    return Math.hypot(x,y) < box.width*.055 ? null : Math.atan2(x,-y);
  }
  orb.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,last:angle(e),moved:false};
    e.target.setPointerCapture(e.pointerId);
    sync();
  });
  orb.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4) return;
    drag.moved = true;
    panel.classList.add('dragging');
    const next = angle(e);
    if (next === null) return;
    if (drag.last !== null) {
      const delta = next-drag.last;
      theta += Math.atan2(Math.sin(delta),Math.cos(delta));
    }
    drag.last=next;
    show();
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    consumed = drag.moved;
    drag = null;
    panel.classList.remove('dragging');
    sync();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) orb.addEventListener(name, release);
  panel.addEventListener('pointerdown',()=>{consumed=false;},true);
  panel.addEventListener('click',e=>{
    if(consumed && e.detail) e.stopImmediatePropagation();
    consumed=false;
  },true);
  document.addEventListener('keydown',e=>{
    if(main.classList.contains('frozen'))return;
    if(!main.classList.contains('awakened') || e.ctrlKey||e.altKey||e.metaKey||drag)return;
    if(e.target===volume && e.key!==' ' && e.key!=='Escape' && !/^[1-9]$/.test(e.key))return;
    if(e.key===' '){e.preventDefault();if(!e.repeat)toggle()}
    if(e.key==='Escape')pauseAll();
    if(!e.repeat && /^[1-9]$/.test(e.key))press('key'+e.key,+e.key-1);
    if(['ArrowRight','ArrowLeft','Home'].includes(e.key)){
      e.preventDefault();
      theta=e.key==='Home'?0:theta+(e.key==='ArrowRight'?1:-1)*tau/32;
      show();
    }
  });
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',refresh);
  show();refresh();
})();

function makeSeal(emblem,reduced){
  const seal=emblem.querySelector('.seal'), edge=emblem.querySelector('.edge');
  const glint=edge.firstElementChild, ripple=emblem.querySelector('.ripple');
  const clamp=x=>Math.min(1,Math.max(0,x));
  const duration=700;
  let position=0, target=0, frame=0, previous=0, wave=null;

  function draw(){
    // Hold the thin edge for 112 ms so the sweep is visible at small sizes.
    const t=position<.5 ? Math.min(.5,position/.84) : Math.max(.5,1-(1-position)/.84);
    const angle=90*(1-Math.cos(Math.PI*t));
    const side=clamp(1.65-Math.abs(position-.5)*12);
    seal.style.transform='perspective(65cqw) rotateY('+angle+'deg)';
    seal.style.opacity=1-clamp((side-.5)*2);
    seal.classList.toggle('silver',position>=.5);
    edge.style.opacity=side;
    glint.style.top=100*clamp((position-.38)/.24)+'%';
  }
  function radiate(){
    if(wave)wave.cancel();
    ripple.style.color=target?'#d4f4ff':'#ffe6a1';
    wave=ripple.animate([
      {inset:'42%',opacity:0},
      {inset:'31%',opacity:.92,offset:.21},
      {inset:'7%',opacity:.54,offset:.76},
      {inset:'0%',opacity:0}
    ],{duration:420,easing:'ease-out'});
  }
  function step(now){
    const dt=Math.max(0,now-previous)/duration;
    previous=now;
    const before=position;
    position=clamp(position+(target?dt:-dt));
    if(target ? before<.435 && position>=.435 : before>.565 && position<=.565)radiate();
    draw();
    frame=position===target ? 0 : requestAnimationFrame(step);
  }
  return (paused,animate)=>{
    const next=Number(paused);
    if(!animate || reduced.matches){
      cancelAnimationFrame(frame);
      if(wave)wave.cancel();
      frame=0;
      position=target=next;
      draw();
    }else if(target!==next){
      target=next;
      previous=performance.now();
      if(!frame)frame=requestAnimationFrame(step);
    }
  };
}
