(function(root){
  'use strict';
  const TAU=Math.PI*2;
  const glyphs=[
    [[-3,4],[0,-4],[3,4]], [[-3,-4],[3,-4],[-2,4],[3,4]],
    [[-3,4],[-3,-4],[3,0],[-3,1]], [[-3,-4],[0,0],[-3,4],[3,0],[-3,-4]],
    [[-3,-4],[3,0],[-3,4]], [[-3,4],[0,0],[3,4],[0,-4],[-3,0]],
    [[-3,-4],[-3,4],[3,4],[3,-4]], [[-3,0],[0,-4],[3,0],[0,4],[-3,0]]
  ];
  function path(c,pts,close=false){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(close)c.closePath();c.stroke();
  }
  function circle(c,r){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();}
  function polygon(c,r,count,angle,skip=1){
    const pts=[];
    for(let i=0;i<=count;i++){
      const a=angle+(i*skip%count)*TAU/count;
      pts.push([Math.cos(a)*r,Math.sin(a)*r]);
    }
    path(c,pts);
  }
  function charge(c,p,state,time,reduced){
    if(!state)return;
    const level=Math.min(1,state.time/2.5),r=17+85*Math.sqrt(level),dir=state.dir||1;
    const x=p.x+dir*(20+r*.72),y=p.y,spin=reduced?0:time*.42;
    c.save();c.translate(x,y);
    const halo=c.createRadialGradient(0,0,1,0,0,r*1.22);
    halo.addColorStop(0,'#cba6ff55');halo.addColorStop(.6,'#9558ff25');halo.addColorStop(1,'#8d4cff00');
    c.fillStyle=halo;c.fillRect(-r*1.22,-r*1.22,r*2.44,r*2.44);
    c.globalCompositeOperation='lighter';c.strokeStyle='#e9d7ff';c.shadowColor='#a77aff';c.shadowBlur=10;
    c.lineWidth=1.5;
    for(const f of [1,.965,.81,.78,.54,.51,.19])circle(c,r*f);
    c.save();c.rotate(spin);c.lineWidth=1.1;
    polygon(c,r*.75,6,Math.PI/6);polygon(c,r*.75,6,Math.PI/6,2);
    polygon(c,r*.47,3,Math.PI/2);polygon(c,r*.47,3,-Math.PI/2);
    for(let i=0;i<32;i++){
      const a=i*TAU/32;
      c.save();c.rotate(a);path(c,[[r*.82,0],[r*.85,0]]);
      if(r>28){
        c.translate(r*.89,0);c.rotate(Math.PI/2);const z=Math.min(1.3,r/65);
        c.scale(z,z);path(c,glyphs[(i*5+3)%glyphs.length]);
      }
      c.restore();
    }
    c.restore();
    c.save();c.rotate(-spin*1.4);c.lineWidth=1;polygon(c,r*.48,8,0,3);
    for(let i=0;i<4;i++){
      const a=i*TAU/4+Math.PI/4;
      c.save();c.translate(Math.cos(a)*r*.61,Math.sin(a)*r*.61);
      circle(c,r*.085);circle(c,r*.055);c.restore();
    }
    c.restore();c.restore();
  }
  function beam(c,b,time,reduced,w){
    if(!b)return;
    const age=Math.min(1,b.age/b.duration),fade=Math.max(.05,1-age),dir=b.dir||1;
    const bloom=1-Math.pow(1-Math.min(1,b.age/.22),3);
    const end=dir>0?w:0,len=Math.abs(end-b.x),width=b.width*.5*(.15+.85*bloom)*(1-.18*age);
    c.save();c.translate(b.x,b.y);c.scale(dir,1);c.globalCompositeOperation='lighter';
    const g=c.createLinearGradient(0,-width,0,width);
    g.addColorStop(0,'#783aff00');g.addColorStop(.18,'#854aff55');g.addColorStop(.38,'#bd83ffbb');
    g.addColorStop(.5,'#fff5ff');g.addColorStop(.62,'#bd83ffbb');g.addColorStop(.82,'#854aff55');g.addColorStop(1,'#783aff00');
    c.globalAlpha=fade;c.fillStyle=g;c.fillRect(0,-width,len,width*2);
    c.shadowColor='#be83ff';c.shadowBlur=20;c.fillStyle='#fff3ff';c.fillRect(0,-width*.1,len,width*.2);
    c.shadowBlur=6;c.strokeStyle='#e4bfff';c.lineWidth=1.5;
    for(let i=0;i<(reduced?3:14);i++){
      const y=((i*37%101)/50-1)*width*.75;
      const start=reduced?0:(i*73+time*430)%Math.max(1,len);
      path(c,[[start,y],[Math.min(len,start+20+i*8),y*.8]]);
    }
    c.restore();
  }
  function absent(c,x,y,seconds,color,time,reduced){
    c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.globalAlpha=.8;
    c.save();if(!reduced)c.rotate(time*.7);
    c.lineWidth=1.5;c.setLineDash([5,6]);circle(c,22);c.restore();
    c.font='bold 12px Consolas, monospace';c.textAlign='center';c.fillText(Math.ceil(seconds)+'s',0,4);
    c.restore();
  }
  function dominion(c,w,h,time,reduced){
    const spin=reduced?0:time*.25;
    c.save();c.translate(w/2,h/2);
    const halo=c.createRadialGradient(0,0,30,0,0,w*.55);
    halo.addColorStop(0,'#ffcf7b00');halo.addColorStop(.6,'#ff80c81c');halo.addColorStop(1,'#ffcf7b30');
    c.fillStyle=halo;c.fillRect(-w/2,-h/2,w,h);
    c.globalCompositeOperation='lighter';c.strokeStyle='#ffdc9b';c.shadowColor='#ff80c8';c.shadowBlur=12;
    c.save();c.scale(1.65,.8);c.rotate(spin);c.lineWidth=1.4;
    for(const r of [142,149,193,198])circle(c,r);
    polygon(c,185,8,0,3);polygon(c,138,6,Math.PI/6,2);
    for(let i=0;i<40;i++){
      c.save();c.rotate(i*TAU/40);path(c,[[200,0],[208+(i%5===0?9:0),0]]);c.restore();
    }
    c.restore();
    c.save();c.rotate(-spin*.8);c.strokeStyle='#ff9dd7';c.lineWidth=1;
    for(let i=0;i<8;i++){
      c.save();c.rotate(i*TAU/8);c.translate(226,0);polygon(c,12,4,Math.PI/4);c.restore();
    }
    c.restore();c.restore();
  }
  root.ArenaMagic={charge,beam,absent,dominion};
})(globalThis);
