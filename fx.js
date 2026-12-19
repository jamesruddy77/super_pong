(function(root) {
  'use strict';
  const TAU=Math.PI*2, caches={};
  const rand=(n)=>{ const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v); };
  function line(c,x,y,X,Y,col,w=1) {
    c.strokeStyle=col; c.lineWidth=w; c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); c.stroke();
  }
  function shape(c,pts,fill,stroke,w=1) {
    c.beginPath(); pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.closePath();
    if(fill){c.fillStyle=fill;c.fill();} if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
  }
  function dot(c,x,y,r,col) {
    c.fillStyle=col; c.beginPath(); c.arc(x,y,Math.max(.1,r),0,TAU); c.fill();
  }
  function light(c,x,y,r,stops) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    stops.forEach(([p,col])=>g.addColorStop(p,col)); c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  }
  function cached(key,w,h,paint) {
    if(!caches[key]) {
      const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
      paint(canvas.getContext('2d')); caches[key]=canvas;
    }
    return caches[key];
  }
  function grain(c,w,h,seed) {
    for(let i=0;i<10500;i++) {
      const x=rand(i+seed)*w,y=rand(i*3.17+seed+5)*h;
      c.fillStyle=i%2?'#d8edff0c':'#00051312'; c.fillRect(x,y,1,1);
    }
  }
  function arenaBase(c) {
    const w=960,h=520, bg=c.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,'#102a41'); bg.addColorStop(.43,'#111a35'); bg.addColorStop(.72,'#211b38'); bg.addColorStop(1,'#351d3c');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    light(c,90,260,370,[[0,'#20d8ee39'],[.45,'#147dbe20'],[1,'#0e395000']]);
    light(c,870,255,365,[[0,'#ff4caa38'],[.45,'#a143c421'],[1,'#30194400']]);
    light(c,480,260,220,[[0,'#658de81c'],[1,'#435ca000']]);
    // Layered floor lines fade toward the centre of the play surface.
    c.save(); c.globalAlpha=.6;
    for(let x=-800;x<=1760;x+=48) {
      line(c,480+(x-480)*.26,260,x,520,'#83b5e322');
      line(c,480+(x-480)*.26,260,x,0,'#83b5e31c');
    }
    for(let i=1;i<=9;i++) {
      const d=260*Math.pow(i/9,1.7);
      line(c,0,260+d,w,260+d,'#a1c1ef22'); line(c,0,260-d,w,260-d,'#a1c1ef1b');
    }
    c.restore();
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#070c1a55');shade.addColorStop(.28,'#0a102100');shade.addColorStop(.72,'#0a102100');shade.addColorStop(1,'#070c1a55');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    // Recessed centre ring and technical court markings.
    c.strokeStyle='#82b3e538';c.lineWidth=1;
    [55,66,78].forEach(r=>{c.beginPath();c.ellipse(480,260,r,r*.72,0,0,TAU);c.stroke();});
    for(let i=0;i<48;i++) {
      const a=i*TAU/48, r=i%4?78:74;
      line(c,480+Math.cos(a)*r,260+Math.sin(a)*r*.72,480+Math.cos(a)*83,260+Math.sin(a)*83*.72,'#9dc9f354',i%4?1:2);
    }
    c.setLineDash([6,11]);line(c,480,10,480,510,'#a6c4ef50',2);c.setLineDash([]);
    for(const side of [0,1]) {
      const x=side?936:24, col=side?'#ff6fb9':'#54e8ef', s=side?-1:1;
      c.save();c.shadowColor=col;c.shadowBlur=12;
      line(c,x,24,x,496,col+'99',2);c.restore();
      for(let y=28;y<495;y+=26) {
        line(c,x,y,x+s*(y%4?5:9),y+6,col+'66',1);
        if(y%4===0) dot(c,x+s*11,y,1.5,col+'88');
      }
    }
    for(const y of [5,515]) {
      const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#54e8ef');g.addColorStop(.5,'#6b8ab9');g.addColorStop(1,'#fa70b8');
      line(c,0,y,w,y,g,2);
    }
    for(const x of [48,912]) for(const y of [16,504]) {
      const sx=x<480?1:-1,sy=y<260?1:-1;
      line(c,x,y,x+36*sx,y,'#afc6ef77',2);line(c,x,y,x-9*sx,y+9*sy,'#afc6ef77',2);
    }
    c.font='bold 9px Consolas, monospace';c.fillStyle='#a7bee670';c.textAlign='left';
    c.fillText('P1 / FIELD 01',48,23);c.textAlign='right';c.fillText('CPU / FIELD 02',912,23);
    grain(c,w,h,72);
  }
  function arena(c,t,reduced) {
    c.drawImage(cached('arena',960,520,arenaBase),0,0);
    const time=reduced?0:t;
    c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<36;i++) {
      const x=45+rand(i+140)*870, y=35+((rand(i+220)*450+time*(3+rand(i+310)*7))%450);
      const a=.12+.16*(.5+.5*Math.sin(time*1.4+i));
      dot(c,x,y,i%6===0?1.7:.8,'rgba(150,205,255,'+a+')');
    }
    c.restore();
  }
  function heroBase(c) {
    const w=760,h=490,sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#10132c');sky.addColorStop(.48,'#23345c');sky.addColorStop(.72,'#352447');sky.addColorStop(1,'#0a1329');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    light(c,380,163,265,[[0,'#f7b2ac68'],[.3,'#a877e843'],[.68,'#4a63ad22'],[1,'#1a244700']]);
    for(let i=0;i<180;i++) {
      const x=rand(i+12)*w,y=rand(i+384)*265;
      dot(c,x,y,i%11===0?1.7:.75,i%4===0?'#c7aeffad':'#b8d8ff8c');
    }
    // Banded sun and orbital rings.
    c.save();c.beginPath();c.arc(380,158,85,0,TAU);c.clip();
    const sun=c.createLinearGradient(0,70,0,245);
    sun.addColorStop(0,'#ffe4a8');sun.addColorStop(.35,'#fa9db1');sun.addColorStop(1,'#bf64ed');
    c.fillStyle=sun;c.fillRect(290,68,180,180);
    for(let y=164;y<250;y+=8) {c.fillStyle='#322747';c.fillRect(290,y,180,2+(y-164)*.045);}
    c.restore();
    c.save();c.strokeStyle='#c1a8f278';c.lineWidth=1;
    [102,113,127].forEach(r=>{c.beginPath();c.ellipse(380,158,r,r*.42,-.19,0,TAU);c.stroke();});
    c.restore();
    // Distant faceted skyline.
    for(let layer=0;layer<2;layer++) {
      const base=layer?247:229, pts=[[0,base]];
      for(let i=0;i<=38;i++) pts.push([i*20,base-12-rand(i+layer*80+900)*(layer?35:52)]);
      pts.push([760,base+22],[0,base+22]);shape(c,pts,layer?'#172541':'#25304c',layer?'#6382af44':'#9e83c54d');
    }
    const floor=c.createLinearGradient(0,218,0,490);floor.addColorStop(0,'#192a47');floor.addColorStop(1,'#0a1429');
    shape(c,[[0,235],[760,235],[760,490],[0,490]],floor);
    for(let i=-16;i<=16;i++) line(c,380+i*9,235,380+i*57,490,'#6aa4d132');
    for(let i=0;i<=14;i++) {
      const y=235+255*Math.pow(i/14,2);line(c,0,y,760,y,'#72a6d139');
    }
    const court=c.createLinearGradient(0,244,0,421);court.addColorStop(0,'#253e6077');court.addColorStop(1,'#10233cbb');
    shape(c,[[126,244],[634,244],[725,417],[35,417]],court,'#91b6e15a');
    for(let i=0;i<=14;i++) {const a=i/14;line(c,126+508*a,244,35+690*a,417,'#89c4ed33');}
    for(let i=0;i<=8;i++) {const a=i/8, y=244+173*a*a, dx=91*a*a;line(c,126-dx,y,634+dx,y,'#89c4ed3d');}
    c.save();c.shadowBlur=15;c.shadowColor='#54e8ef';line(c,126,244,35,417,'#54e8ef',3);line(c,35,417,380,417,'#54e8ef',2);c.restore();
    c.save();c.shadowBlur=15;c.shadowColor='#fa70b8';line(c,634,244,725,417,'#fa70b8',3);line(c,380,417,725,417,'#fa70b8',2);c.restore();
    c.setLineDash([5,9]);line(c,380,244,380,417,'#bdd4f1aa',2);c.setLineDash([]);
    grain(c,w,h,380);
  }
  function heroPaddle(c,x,y,col,flip) {
    const d=flip;
    c.save();c.shadowColor=col;c.shadowBlur=25;
    shape(c,[[x,y],[x+18*d,y-7],[x+18*d,y+70],[x,y+80]],col);
    c.restore();
    shape(c,[[x+18*d,y-7],[x+25*d,y-3],[x+25*d,y+67],[x+18*d,y+70]],'#356278',col+'aa');
    line(c,x+5*d,y+8,x+5*d,y+65,'#ffffffaa',2);
  }
  function preview(c,t,col,reduced) {
    c.drawImage(cached('hero',760,490,heroBase),0,0);
    const time=reduced?0:t, sway=Math.sin(time*.8)*13;
    heroPaddle(c,111,283+sway,col,1);heroPaddle(c,653,262-sway,'#fa70b8',-1);
    const x=380+Math.sin(time*1.25)*90,y=293+Math.cos(time*1.25)*18;
    c.save();c.globalCompositeOperation='lighter';
    for(let i=12;i>=1;i--) {
      const a=i/12;dot(c,x-64*a,y+14*a,1+5*(1-a),'rgba(85,223,255,'+(.35*(1-a))+')');
    }
    light(c,x,y,27,[[0,'#eaffff'],[.15,'#a3ffff'],[.4,'#50e7ff55'],[1,'#4acbff00']]);
    dot(c,x,y,6,'#eaffff');c.restore();
    c.fillStyle='#9cb7d7';c.font='bold 10px Consolas, monospace';c.textAlign='left';c.fillText('P1',43,446);
    c.textAlign='right';c.fillText('CPU',717,446);c.textAlign='center';c.fillText('NEON ARENA  /  01',380,466);
  }
  function paddle(c,x,y,h,col) {
    const top=y-h/2,w=14;
    c.save();
    light(c,x+w/2,y,h*.72,[[0,col+'42'],[.45,col+'1b'],[1,col+'00']]);
    c.shadowColor=col;c.shadowBlur=17;
    const face=c.createLinearGradient(x,top,x+w,top);
    face.addColorStop(0,'#e8ffff');face.addColorStop(.18,col);face.addColorStop(.58,col);face.addColorStop(1,'#244762');
    c.fillStyle=face;c.beginPath();c.roundRect(x,top,w,h,5);c.fill();
    c.shadowBlur=0;
    shape(c,[[x+w,top+4],[x+w+4,top+8],[x+w+4,top+h-4],[x+w,top+h]],'#263c59',col+'77');
    line(c,x+4,top+8,x+4,top+h-8,'#ffffffb0',2);
    for(let yy=top+12;yy<top+h-8;yy+=10) line(c,x+8,yy,x+11,yy-3,'#12354f99',1);
    c.restore();
  }
  function orb(c,x,y,t,reduced) {
    c.save();c.globalCompositeOperation='lighter';
    light(c,x,y,28,[[0,'#e7ffff'],[.2,'#95faff'],[.45,'#52d8ff55'],[1,'#47a7ff00']]);
    const g=c.createRadialGradient(x-2,y-3,1,x,y,8);
    g.addColorStop(0,'#ffffff');g.addColorStop(.45,'#caffff');g.addColorStop(1,'#54caff');
    dot(c,x,y,7,g);
    c.strokeStyle='#baffffbb';c.lineWidth=1;
    for(let i=0;i<2;i++) {
      c.beginPath();c.ellipse(x,y,11,4,(reduced?0:t*3)+i*1.57,0,Math.PI*1.1);c.stroke();
    }
    c.restore();
  }
  function score(c,x,y,col,age,reduced) {
    const p=Math.min(1,age/.85), r=15+150*p;
    c.save();c.globalAlpha=(1-p)*.75;c.globalCompositeOperation='lighter';
    for(let i=0;i<3;i++) {
      c.strokeStyle=col;c.lineWidth=(1-p)*3+.5;
      c.beginPath();c.arc(x,y,r*(.6+i*.23),0,TAU);c.stroke();
    }
    for(let i=0;i<(reduced?8:28);i++) {
      const a=rand(i+740)*TAU,d=r*(.6+rand(i+770)*.6);
      line(c,x+Math.cos(a)*d,y+Math.sin(a)*d,x+Math.cos(a)*(d+6),y+Math.sin(a)*(d+6),col,1.5);
    }
    c.restore();
  }
  function fireball(c,x,y,t,reduced) {
    const time=reduced?0:t;
    c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
    light(c,-7,0,55,[[0,'#fff3bbcc'],[.22,'#ffab5066'],[.55,'#f354242b'],[1,'#f7431200']]);
    // Curved flame tongues stream behind the orb.
    for(let i=0;i<17;i++) {
      const a=i*TAU/17, wave=Math.sin(time*17+i*2.7), yy=Math.sin(a)*13;
      const len=27+rand(i+41)*46+wave*9;
      const g=c.createLinearGradient(-len,yy,6,0);
      g.addColorStop(0,'#ff421000');g.addColorStop(.38,'#ff532b75');g.addColorStop(.8,'#ffad42b0');g.addColorStop(1,'#fff3a8d0');
      c.fillStyle=g;c.beginPath();c.moveTo(5,yy*.7);
      c.bezierCurveTo(-12,yy*1.6,-len*.65,yy*1.4+wave*8,-len,yy*1.7-wave*5);
      c.bezierCurveTo(-len*.53,yy*.65,-9,yy*.3,5,yy*.7);c.fill();
    }
    for(let i=0;i<36;i++) {
      const phase=(rand(i+60)+time*(.5+rand(i+83)))%1;
      const xx=-10-phase*90, yy=(rand(i+99)-.5)*(12+phase*45);
      line(c,xx,yy,xx-3-phase*8,yy+(rand(i+125)-.5)*4,'rgba(255,150,55,'+((1-phase)*.8)+')',1+rand(i+88)*2);
    }
    const orb=c.createRadialGradient(3,-4,1,0,0,19);
    orb.addColorStop(0,'#ffffff');orb.addColorStop(.23,'#fff6c1');orb.addColorStop(.52,'#ffc24b');orb.addColorStop(.82,'#ff5e19');orb.addColorStop(1,'#ed311b66');
    dot(c,0,0,19,orb);
    c.strokeStyle='#fff4bfbb';c.lineWidth=1.4;
    for(let i=0;i<3;i++) {
      c.beginPath();c.ellipse(0,0,13+i*2,5+i*3,time*4+i*1.05,0,Math.PI*1.2);c.stroke();
    }
    c.restore();
  }
  function explosion(c,x,y,age,reduced) {
    const p=Math.min(1,age/1.25), radius=12+110*Math.pow(p,.55);
    c.save();c.translate(x,y);
    if(!reduced) {
      // Soft smoke volumes sit beneath the additive fire and sparks.
      for(let i=0;i<18;i++) {
        const a=rand(i+17)*TAU, d=radius*(.23+rand(i+88)*.6);
        const xx=Math.cos(a)*d,yy=Math.sin(a)*d-p*16,rr=10+p*(14+rand(i+123)*22);
        light(c,xx,yy,rr,[[0,'rgba(69,43,51,'+(.5*p*(1-p))+')'],[.65,'rgba(91,48,43,'+(.25*p*(1-p))+')'],[1,'#54333000']]);
      }
    }
    c.globalCompositeOperation='lighter';
    light(c,0,0,radius,[[0,'rgba(255,250,205,'+(1-p)+')'],[.25,'rgba(255,174,64,'+(.9*(1-p))+')'],[.65,'rgba(255,70,22,'+(.45*(1-p))+')'],[1,'#ff3a1000']]);
    for(let i=0;i<(reduced?12:72);i++) {
      const a=rand(i+344)*TAU, d=radius*(.25+rand(i+424)*.9);
      const xx=Math.cos(a)*d,yy=Math.sin(a)*d+p*p*21;
      line(c,xx,yy,xx-Math.cos(a)*(3+12*(1-p)),yy-Math.sin(a)*(3+12*(1-p)),
        'rgba(255,174,75,'+((1-p)*.9)+')',1+rand(i+550)*2);
    }
    for(let i=0;i<2;i++) {
      c.strokeStyle='rgba(255,'+(i?146:225)+',88,'+((1-p)*.8)+')';c.lineWidth=3*(1-p)+.5;
      c.beginPath();c.ellipse(0,0,radius*(.7+i*.35),radius*(.7+i*.35),0,0,TAU);c.stroke();
    }
    c.restore();
  }
  root.ArenaFX={arena,preview,paddle,orb,score,fireball,explosion};
})(globalThis);
