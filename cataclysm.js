(function(root){
  'use strict';
  const W=960,H=520,TAU=Math.PI*2,IMPACT=4.15;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  const frac=x=>x-Math.floor(x);
  let sky;
  function path(c,pts,fill,stroke,width=1){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function ellipse(c,x,y,rx,ry,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fill();
  }
  function glow(c,x,y,r,stops){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    stops.forEach(([p,col])=>g.addColorStop(p,col));
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function background(){
    if(sky)return sky;
    sky=document.createElement('canvas');sky.width=W;sky.height=H;
    const c=sky.getContext('2d'),g=c.createLinearGradient(0,0,0,H);
    [[0,'#080d28'],[.35,'#222044'],[.64,'#57334f'],[.78,'#c16c60'],[1,'#1d213d']].forEach(([p,col])=>g.addColorStop(p,col));
    c.fillStyle=g;c.fillRect(0,0,W,H);
    glow(c,480,335,320,[[0,'#f4a37888'],[.45,'#b7656666'],[1,'#51356e00']]);
    // Layered diffuse clouds and a fixed star field keep the sky stable.
    c.save();c.globalCompositeOperation='screen';
    for(let i=0;i<52;i++){
      const x=rand(i+40)*W,y=45+rand(i+270)*270,r=45+rand(i+550)*125;
      c.save();c.translate(x,y);c.scale(1,.12+rand(i+190)*.13);
      glow(c,0,0,r,[[0,i%2?'#ac6c8730':'#7275bb29'],[1,'#53467900']]);c.restore();
    }
    for(let i=0;i<1000;i++){
      const x=rand(i+900)*W,y=rand(i+1800)*330,r=i%31===0?1.7:.35+rand(i+3100)*.7;
      ellipse(c,x,y,r,r,i%3?'#d6dfff88':'#ffd5ad99');
      if(i%71===0)path(c,[[x-4,y],[x+4,y]],null,'#dce9ff99',.8);
    }
    c.restore();return sky;
  }
  function ground(c,horizon,impact){
    const g=c.createLinearGradient(0,horizon,0,H);
    g.addColorStop(0,'#31263f');g.addColorStop(.45,'#18243d');g.addColorStop(1,'#0a1529');
    c.fillStyle=g;c.fillRect(0,horizon,W,H-horizon);
    const depth=H-horizon;
    for(let i=-18;i<=18;i++){
      path(c,[[480+i*8,horizon],[480+i*72,H+12]],null,'#7895ba39',1);
    }
    for(let i=1;i<=10;i++){
      const y=horizon+depth*Math.pow(i/10,1.7);
      path(c,[[0,y],[W,y]],null,'#9eb5d33a',1);
    }
    path(c,[[0,horizon],[W,horizon]],null,'#ffc79c99',2);
    if(impact>0){
      c.save();c.beginPath();c.rect(0,horizon,W,depth);c.clip();
      for(let i=0;i<28;i++){
        const a=i*TAU/28,reach=(80+rand(i+77)*390)*smooth(impact);
        const pts=[];
        for(let j=0;j<7;j++){
          const r=reach*j/6,wig=(rand(i*9+j+130)-.5)*16*j/6;
          pts.push([480+Math.cos(a)*r+wig,horizon+Math.abs(Math.sin(a))*r*.35+j*2]);
        }
        path(c,pts,null,'#ffac6188',1.4);
      }
      c.restore();
    }
  }
  function fighter(c,x,y,col,dir,look,brace){
    c.save();c.translate(x,y);c.scale(dir,1);c.lineCap='round';c.lineJoin='round';
    ellipse(c,0,75,43,7,'#050a18aa');
    const limb=(pts,w,color)=>{c.lineWidth=w;c.strokeStyle=color;c.beginPath();
      pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.stroke();};
    limb([[-9,32],[-15-brace*7,59],[-23-brace*7,72]],10,'#23324e');
    limb([[9,32],[14+brace*8,58],[22+brace*8,72]],10,col);
    limb([[-25-brace*7,73],[-15-brace*7,73]],7,'#b9d6e9');
    limb([[19+brace*8,73],[30+brace*8,73]],7,'#e5efff');
    limb([[-12,-21],[-27-brace*7,3],[-28-brace*9,20]],8,col);
    limb([[12,-21],[26+brace*6,-2],[28+brace*9,15]],8,col);
    ellipse(c,-28-brace*9,22,7,8,'#c6ddf5');ellipse(c,28+brace*9,17,7,8,'#e2eeff');
    const body=c.createLinearGradient(-20,0,20,0);
    body.addColorStop(0,'#273149');body.addColorStop(.32,col);body.addColorStop(.75,col);body.addColorStop(1,'#35465e');
    c.fillStyle=body;c.beginPath();c.roundRect(-19,-37,38,78,11);c.fill();
    path(c,[[-12,-23],[-12,24]],null,'#ffffff77',2);
    path(c,[[-8,-9],[8,-9],[8,4],[-8,4]],'#14283e','#c4e6ff77',1);
    c.save();c.translate(0,-45);c.rotate(-look*.55+brace*.15);
    ellipse(c,0,-7,17,16,'#253550');
    const helmet=c.createLinearGradient(-16,-19,17,0);
    helmet.addColorStop(0,'#779bb6');helmet.addColorStop(.45,col);helmet.addColorStop(1,'#29394f');
    c.fillStyle=helmet;c.beginPath();c.roundRect(-16,-22,32,28,11);c.fill();
    ellipse(c,5,-10,11,7,'#10243d');
    path(c,[[0,-12],[11,-15]],null,'#e5fbff',2.5);
    c.restore();c.restore();
  }
  function meteor(c,x,y,p,time,reduced){
    c.save();c.translate(x,y);c.rotate(-.66);
    const length=170+p*390,spread=28+p*40;
    c.save();c.globalCompositeOperation='lighter';
    const tail=c.createLinearGradient(0,0,length,0);
    tail.addColorStop(0,'#fff2beee');tail.addColorStop(.13,'#ffb369cc');
    tail.addColorStop(.43,'#f66c4a77');tail.addColorStop(1,'#b64a7a00');
    c.fillStyle=tail;c.beginPath();c.moveTo(-24,0);
    c.bezierCurveTo(10,-spread,80,-spread*.8,length,0);
    c.bezierCurveTo(90,spread*.6,10,spread,-24,0);c.fill();
    for(let i=0;i<30;i++){
      const off=(rand(i+10)-.5)*spread*1.7,end=length*(.35+rand(i+200)*.65);
      c.strokeStyle=i%3?'#ffb87977':'#fff2c3aa';c.lineWidth=.6+rand(i+70)*2.2;
      c.beginPath();c.moveTo(8,off*.38);
      c.quadraticCurveTo(end*.45,off*1.4+Math.sin(time*3+i)*4,end,off*.2);c.stroke();
    }
    for(let i=0;i<(reduced?18:90);i++){
      const u=frac(rand(i+400)+time*(.2+rand(i+800)*.24)),sx=15+u*length;
      const sy=(rand(i+1200)-.5)*spread*(.5+u*2);
      ellipse(c,sx,sy,(1-u)*3+.3,(1-u)*1.5+.2,'#ffd59caa');
    }
    glow(c,0,0,65+p*18,[[0,'#fff7ccee'],[.28,'#ffd080aa'],[.62,'#ff6c3d55'],[1,'#ff572400']]);
    c.restore();
    const pts=[];
    for(let i=0;i<13;i++){
      const a=i*TAU/13,r=(23+p*8)*(.8+rand(i+55)*.35);
      pts.push([Math.cos(a)*r,Math.sin(a)*r]);
    }
    const rock=c.createLinearGradient(-25,-25,25,25);
    rock.addColorStop(0,'#ffc27a');rock.addColorStop(.4,'#74423a');rock.addColorStop(1,'#2c2539');
    path(c,pts,rock,'#ffcb83',2);
    for(let i=0;i<pts.length;i++){
      path(c,[[0,-3],pts[i],pts[(i+1)%pts.length]],i%3===0?'#f99c5966':'#41263966','#ed8a5555',.8);
    }
    for(let i=0;i<5;i++){
      const a=i*TAU/5,r=16+rand(i+90)*8;
      path(c,[[0,-3],[Math.cos(a)*r*.55,Math.sin(a)*r*.55],[Math.cos(a+.18)*r,Math.sin(a+.18)*r]],null,'#ffe3a2',1.5);
    }
    c.restore();
  }
  function shock(c,t,reduced){
    const p=clamp(t/2.85),r=40+640*(1-Math.pow(1-p,2.2));
    c.save();c.globalCompositeOperation='lighter';
    glow(c,480,330,80+260*smooth(t/.5),[[0,'#fff5cddd'],[.2,'#ffbe7c99'],[.6,'#f66b4144'],[1,'#ef573100']]);
    for(let i=0;i<3;i++){
      const rr=Math.max(1,r-i*28);
      c.strokeStyle=i?'#ff9d5d66':'#ffe5a8bb';c.lineWidth=i?2:5*(1-p)+1;
      c.beginPath();c.ellipse(480,330,rr,Math.max(1,rr*.23),0,0,TAU);c.stroke();
    }
    for(let i=0;i<(reduced?20:130);i++){
      const a=rand(i+100)*Math.PI,vel=80+rand(i+400)*280;
      const x=480+Math.cos(a)*vel*t,y=330-Math.sin(a)*vel*t*.7+46*t*t;
      if(y>H+15)continue;
      const tail=Math.max(1,9*(1-p));
      path(c,[[x,y],[x-Math.cos(a)*tail,y+tail*Math.sin(a)]],null,i%2?'#ffb76aaa':'#ffe0a5aa',1.5);
    }
    c.restore();
  }
  function draw(c,s,settings={}){
    const t=clamp(s.t,0,s.duration||7),reduced=!!settings.reduced;
    const look=smooth((t-.15)/.9)*(1-smooth((t-IMPACT)/.65));
    const impact=Math.max(0,t-IMPACT),bracing=smooth(impact/.45);
    const horizon=326+look*32,shake=reduced?0:Math.sin(impact*43)*Math.exp(-impact*5)*2;
    const zoom=1.015+(reduced?0:look*.025+Math.exp(-impact*5)*(impact>0 ? .025 : 0));
    c.save();c.translate(W/2+shake,H/2);c.scale(zoom,zoom);c.translate(-W/2,-H/2);
    c.drawImage(background(),0,0);ground(c,horizon,bracing);
    if(t>1.05&&t<IMPACT){
      const p=clamp((t-1.05)/(IMPACT-1.05)),travel=Math.pow(p,1.55);
      meteor(c,mix(1080,480,travel),mix(-125,330,travel),p,t,reduced);
    }
    if(impact>0)shock(c,impact,reduced);
    fighter(c,210,416,settings.color||'#54e8ef',1,look,bracing);
    fighter(c,750,416,'#fa70b8',-1,look,bracing);
    if(impact>0){
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha=Math.max(0,.23-impact*.07);
      glow(c,480,330,420,[[0,'#ffd499bb'],[1,'#ff804000']]);c.restore();
    }
    c.restore();
    // Letterboxing, scene labels and a slow title reveal.
    c.fillStyle='#080d1de8';c.fillRect(0,0,W,30);c.fillRect(0,H-28,W,28);
    c.textBaseline='middle';c.font='bold 11px Consolas, monospace';c.fillStyle='#c9d9ed';
    c.textAlign='left';c.fillText('CELESTIAL EVENT / 01',22,15);
    c.textAlign='right';c.fillText('TRANSCENDENT',W-22,15);
    c.textAlign='center';c.fillText('SUPER PONG  /  CINEMATIC',W/2,H-14);
    const title=smooth((t-5.35)/.8);
    if(title>0){
      c.save();c.globalAlpha=title;
      const g=c.createLinearGradient(0,190,0,270);g.addColorStop(0,'#fff6d7');g.addColorStop(.55,'#ffd18c');g.addColorStop(1,'#ff8a55');
      c.shadowColor='#ff864b';c.shadowBlur=22;c.fillStyle=g;c.font='bold 62px Consolas, monospace';
      c.fillText('CATACLYSM',W/2,226);
      c.shadowBlur=0;c.font='bold 14px Consolas, monospace';c.fillStyle='#ffe1b2';
      c.fillText(s.player?'PLAYER VICTORY':settings.online?'OPPONENT VICTORY':'CPU VICTORY',W/2,278);
      c.restore();
    }
    c.textBaseline='alphabetic';
  }
  root.ArenaCataclysm={draw,IMPACT};
})(globalThis);
