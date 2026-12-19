(function(root) {
  'use strict';
  const W=960,H=520,TAU=Math.PI*2;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  function line(c,x,y,X,Y,col,w=2) {
    c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function circle(c,x,y,r,col) {c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
  function box(c,x,y,w,h,r,col) {c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
  function star(c,x,y,r,col,rot=0) {
    c.fillStyle=col;c.beginPath();
    for(let i=0;i<16;i++){
      const a=rot+i*Math.PI/8,d=i%2?r*.38:r*(i%4===0?1:.75);
      i?c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d):c.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
    }
    c.closePath();c.fill();
  }
  const formulas=['∇ · E = ρ / ε₀','∮ B · dℓ = μ₀ I','eⁱπ + 1 = 0','∂²ψ/∂t² = c²∇²ψ','Σ aₙxⁿ → ∞','∫₀∞ e⁻ˣ² dx = √π/2','∇ × E = −∂B/∂t','Δx · Δp ≥ ℏ/2'];
  function domain(c,p,height,t,reduced) {
    const side=p.x>W/2?-1:1,px=clamp(p.x+side*22-(side<0?158:0),8,W-166);
    const py=clamp(p.y-63,12,H-130);
    c.save();c.globalAlpha=.94;
    line(c,p.x,p.y,side<0?px+158:px,py+56,'#c4e8ff88',1);
    box(c,px,py,158,118,8,'#101931ee');
    c.strokeStyle='#a4cfffaa';c.lineWidth=1;c.strokeRect(px+3,py+3,152,112);
    c.fillStyle='#d5eeff';c.font='bold 9px Consolas, monospace';c.textAlign='left';c.fillText('DOMAIN / EQUATIONS',px+9,py+14);
    c.beginPath();c.rect(px+8,py+21,142,90);c.clip();
    c.font='11px Consolas, monospace';c.fillStyle='#c3e6ff';
    const offset=reduced?0:(t*14)%15;
    for(let i=0;i<8;i++)c.fillText(formulas[i],px+9,py+32+i*15-offset);
    c.restore();
    c.save();c.beginPath();c.rect(p.x-10,p.y-height/2+3,20,height-6);c.clip();
    c.fillStyle='#e9faff';c.font='bold 8px Consolas, monospace';c.textAlign='center';
    for(let y=p.y-height/2+12,i=0;y<p.y+height/2;y+=10,i++)c.fillText(['∇','Σ','π','∫','Δ','∂'][i%6],p.x,y);
    c.restore();
  }
  function character(c,x,y,col,dir,pose,angle=0) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(dir,1);
    c.lineCap='round';c.lineJoin='round';
    const kick=pose.kick||0, jab=pose.jab||0, grip=pose.grip||0;
    // Springy arcade limbs and oversized gloves.
    line(c,-8,42,-13,65,'#202a45',9);line(c,-13,65,-20,73,col,7);
    line(c,8,42,12+kick*32,64-kick*25,col,9);
    line(c,12+kick*32,64-kick*25,23+kick*38,69-kick*43,'#e6f7ff',8);
    line(c,-13,-12,-28,12,col,7);circle(c,-29,13,8,'#d8f5ff');
    const handX=24+grip*22+jab*30,handY=-8-jab*8;
    line(c,13,-12,handX,handY,col,7);circle(c,handX,handY,9,'#f0faff');
    c.save();c.shadowColor=col;c.shadowBlur=15;
    const g=c.createLinearGradient(-18,0,18,0);g.addColorStop(0,'#273b58');g.addColorStop(.28,col);g.addColorStop(.74,col);g.addColorStop(1,'#39536b');
    box(c,-18,-51,36,102,11,g);c.restore();
    box(c,-12,-34,25,21,7,'#13243b');
    circle(c,-4,-24,3,'#ebffff');circle(c,6,-24,3,'#ebffff');
    line(c,-10,4,-10,32,'#ffffff88',2);c.restore();
  }
  function goal(c,s,settings) {
    const t=settings.reduced?1.5:s.t, mirror=!s.player, winner=s.player?settings.color:'#fa70b8',loser=s.player?'#fa70b8':settings.color;
    const sx=mirror?W-s.scorer.x:s.scorer.x,sy=s.scorer.y;
    const lx=mirror?W-s.loser.x:s.loser.x,ly=s.loser.y;
    const approach=smooth(t/.5),grip=smooth((t-.32)/.25),wind=smooth((t-1.38)/.4);
    const launch=smooth((t-1.78)/.57);
    const wx=mix(sx,407,approach),wy=mix(sy,H/2,approach);
    let vx=mix(lx,510,approach),vy=mix(ly,H/2,approach);
    vx=mix(vx,W-65,launch);vy-=Math.sin(launch*Math.PI)*100;
    c.save();c.fillStyle='#080b1fe8';c.fillRect(0,0,W,H);
    if(mirror){c.translate(W,0);c.scale(-1,1);}
    const glow=c.createRadialGradient(470,255,20,470,255,400);
    glow.addColorStop(0,'#64429366');glow.addColorStop(1,'#17163500');c.fillStyle=glow;c.fillRect(0,0,W,H);
    for(let i=0;i<18;i++)line(c,0,35+i*28,W,35+i*28,'#8eaff014',1);
    if(launch>0&&!settings.reduced) {
      for(let i=0;i<12;i++)line(c,vx-35-i*10,vy-35+i*6,vx-70-i*17,vy-35+i*6,'#ffb9e57a',2);
    }
    const jab=t>.58&&t<1.42?Math.max(0,Math.sin((t-.58)*Math.PI*7.2)):0;
    if(grip>.05&&launch<.15) {
      line(c,wx+20,wy-8,vx-20,vy-4,winner,7);circle(c,vx-20,vy-4,9,'#e3f7ff');
    }
    character(c,wx,wy,winner,1,{jab,grip:grip*(1-launch),kick:wind*(1-launch)});
    character(c,vx,vy,loser,-1,{},settings.reduced?0:launch*TAU*1.5);
    if(jab>.72&&grip>.9)star(c,vx-20,vy-10,13+jab*10,'#ffd579',t*3);
    if(t>1.76&&t<2.02)star(c,vx-12,vy-3,32,'#fff0aa',.2);
    c.restore();
    c.fillStyle='#080d1cbb';c.fillRect(0,0,W,38);c.fillRect(0,H-33,W,33);
    c.textAlign='center';c.fillStyle='#ffe6a6';c.font='bold 19px Consolas, monospace';
    c.fillText(s.player?'PLAYER GOAL':settings.online?'OPPONENT GOAL':'CPU GOAL',W/2,26);
    c.fillStyle='#d3e5ff';c.font='bold 10px Consolas, monospace';c.fillText('GOAL REPLAY',W/2,H-12);
  }
  root.ArenaCinema={domain,goal};
})(globalThis);
