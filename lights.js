function makeLights(panel,wheel,points){
  const ctx=panel.querySelector('.painting canvas:not(.lake-sky)').getContext('2d');
  const c=wheel.querySelector('canvas').getContext('2d');
  const gold=panel.querySelector('.seal canvas').getContext('2d');
  gold.scale(.5,.5);
  gold.lineJoin=gold.lineCap='round';
  const picture=wheel.querySelector('img');
  const tau=Math.PI*2;
  const marks=[[805,126],[1088,362],[1144,729],[958,1028],[620,1156],[290,1028],[108,729],[166,364],[449,126]];
  const wave = v => .5 + .5*Math.sin(v);
  const clamp = v=>Math.max(0,Math.min(v,1));
  const scene=makeAtmospheres(panel,ctx);
  const glint=new Path2D('M0 -1Q.07 -.06 .78 0Q.07 .06 0 1Q-.07 .06 -.78 0Q-.07 -.06 0 -1');
  const clear=()=>{for(const layer of [ctx,c,gold])layer.clearRect(0,0,1254,1254)};
  function flash(x,y,r,alpha,color='#ffbd45'){
    c.save();c.globalAlpha*=clamp(alpha);
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ffffe4');g.addColorStop(.34,color);g.addColorStop(1,color+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  function star(x,y,r,a=1){
    flash(x,y,r*1.6,.72*a);
    c.save();c.translate(x,y);c.scale(r,r);c.globalAlpha*=clamp(a);c.fillStyle='#fffee4';c.fill(glint);c.restore();
  }
  function line(path,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(typeof path==='string'?new Path2D(path):path);
  }
  function arc(x,y,r){
    const path=new Path2D();path.arc(x,y,r,-Math.PI/2,1.5*Math.PI);return path;
  }
  function halo(t,power){
    gold.clearRect(0,0,1254,1254);
    const burst=clamp((power-.74)*4);
    const trace=(path,length,offset)=>{
      const p=(t*1.05)%8-offset;
      gold.save();
      gold.shadowColor='#ffad21';gold.shadowBlur=11;
      gold.globalAlpha=.3+burst*.65;
      gold.strokeStyle='#ffdc70';gold.lineWidth=13;gold.stroke(path);
      if(p>=0 && p<3.6){
        gold.globalAlpha=clamp(3.6-p);
        gold.setLineDash([length,length]);
        gold.lineDashOffset=length*(1-clamp(p));
        gold.strokeStyle='#ffec8b';gold.stroke(path);
        gold.strokeStyle='#fffbe0';gold.lineWidth=5;gold.stroke(path);
      }
      gold.restore();
    };
    trace(new Path2D('M625 406L831 756H418Z'),1240,0);
    trace(arc(625,642,109),686,1);
    trace(new Path2D('M625 739V449'),292,2);
  }
  function cut(path,move){
    if(!picture.naturalWidth)return;
    const mask=new Path2D(path);
    c.save();c.clip(mask);
    // Sample an empty piece of the pale blue glass behind the articulated part.
    c.shadowBlur=0;
    c.drawImage(picture,944,480,65,58,0,0,1254,1254);
    c.restore();
    c.save();move();c.clip(mask);c.drawImage(picture,0,0,1254,1254);c.restore();
  }
  function pivot(x,y,a){c.translate(x,y);c.rotate(a);c.translate(-x,-y)}
  function effect(i,t,v){
    const [x,y]=points[i];
    c.save();c.clip(arc(x,y,145));c.globalAlpha=v;
    c.shadowColor='#fff1ab';c.shadowBlur=9;
    if(i===0){
      const flap=v*.28*wave(23*t);
      cut('M591 242Q511 244 497 111L523 80Q535 128 567 143Q599 165 599 214Z',()=>pivot(593,223,-flap));
      cut('M659 242Q742 244 753 111L728 80Q718 128 684 143Q653 165 653 214Z',()=>pivot(661,223,flap));
      star(603+46*wave(6*t),228,29);
    }else if(i===1){
      for(const r of [91,109]){
        const a=t*(r===91?1.9:-1.9);
        c.save();c.translate(915,295);c.rotate(a);
        for(let j=0;j<4;j++){
          c.rotate(Math.PI/2);const p=new Path2D();p.arc(0,0,r,-.66,.25);
          line(p,'#ffdf84',6);star(r,0,15);
        } c.restore();
      }
      line('M915 273V339','#fff4ae',5);
      for(let j=0;j<6;j++)flash(915,280+((t*105+j*9)%54),7,1);
    }else if(i===2){
      star(1127,484,48+17*wave(9*t));
      for(let j=0;j<11;j++){
        const d=(t*1.45+j*.28)%1,a=j*2.4;
        star(1127+Math.sin(a)*110*d,484+Math.cos(a)*110*d,16*(1-d),1-d);
      }
    }else if(i===3){
      const dy=-12*v*wave(7*t);
      cut('M991 989V873L948 900L873 847L881 775L962 818L948 730H1056L1040 819L1124 775L1131 853L1068 895L1017 875L1054 911V988Z',()=>c.translate(0,dy));
      const a=v*.25*Math.sin(t*9);
      for(const sign of [-1,1]){
        c.save();c.translate(1004,864+dy);c.scale(sign,1);c.rotate(a);
        for(let j=0;j<3;j++){
          c.translate(0,11);c.scale(.88,.93);
          line('M20 -4C50 -5 77 -23 120 -59','#ffe499',5);
        }
        c.restore();
      }
      star(1004,759+dy,24);
    }else if(i===4){
      cut('M735 1008L747 965L784 933L849 934L866 997L821 990L804 1004Z',()=>pivot(779,1000,.19*v*Math.sin(t*5)));
      for(const [j,s] of ['M744 1011Q788 997 795 993','M721 1058Q771 1045 800 1033','M699 1108Q752 1099 820 1076'].entries()){
        c.save();c.globalAlpha*=wave(t*5-j);line(s,'#fff6b8',8);c.restore();
      }
    }else if(i===5){
      for(const j of [-1,0,1]){
        c.save();c.translate(472+29*j,1012);
        const dx=16*Math.sin(t*6+j),h=98-Math.abs(j)*26+12*wave(t*9+j);
        const f=new Path2D('M0 0 Q-34 -31 '+dx+' '+(-h)+' Q40 -35 0 0');
        c.shadowColor='#006cff';c.shadowBlur=21;c.fillStyle='#1dafff';c.fill(f);line(f,'#9bffff',5);
        c.restore();
      }
      flash(472,990,56,.85,'#5ff5ff');
    }else if(i===6){
      const facets=['M193 838L217 796L269 762L209 871Z','M246 826L270 765L295 837L290 854Z','M213 875L246 829L285 856L280 888L229 929Z','M231 934L279 895L286 919L231 950Z'];
      facets.forEach((f,j)=>{c.save();c.globalAlpha*=wave(5*t-j*1.57);c.fillStyle='#ffef9f';c.fill(new Path2D(f));c.restore()});
      star(246,829,31);
    }else if(i===7){
      c.save();c.clip(new Path2D('M146 640V537Q196 446 243 537V640Z'));
      flash(150+90*wave(t*3),570,87,.9,'#f8faff');
      c.globalAlpha*=wave(3*t);c.fillStyle='#0a244f';
      c.fill(new Path2D('M139 649L144 599L163 575L170 602V565H163L179 517L192 565H187V592H198V565L211 531L222 565V606L240 571L252 650Z'));
      c.restore();
    }else{
      cut('M300 287L343 246Q406 251 383 301L347 321Q398 325 379 367L335 389L325 366L341 359Q278 370 292 306Z',()=>pivot(339,312,.115*v*Math.sin(t*4)));
      flash(342-5*Math.sin(4*t),266,20,.96,'#10ff90');
      flash(339,307,98,.24,'#11ff89');
    }
    c.restore();
  }
  function paint(t,theta,current,power,clock,weights){
    scene.paint(clock,theta,weights,power);
    c.clearRect(0,0,1254,1254);
    c.lineJoin=c.lineCap='round';
    marks.forEach(([x,y],j)=>{
      const a=clamp(1-Math.abs((t%12)-.17*j-.16)*2.8);
      if(a)star(x,y,25+23*a,a);
    });
    halo(t,power);
    // Contact with the frame does not change the playing track.
    const turns=theta*9/tau;
    const top=((Math.round(turns)%9)+9)%9;
    const atTop=clamp((.36-Math.abs(turns-Math.round(turns)))*6);
    const start=clamp(3.2-t)*Math.sqrt(weights[current]);
    if(start>0)effect(current,t,start);
    else if(atTop>0)effect(top,t,atTop);
  }
  return {paint,clear,reflect:scene.reflect};
}


