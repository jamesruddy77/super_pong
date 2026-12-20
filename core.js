(function(root) {
  'use strict';
  const W=960,H=520,PAD_X=30,PAD_W=22,BASE_H=94,R=7,GOAL_H=170,GOAL_TOP=(H-GOAL_H)/2,CATCH_RADIUS=72;
  const TIERS={
    normal:{label:'Normal',color:'#65dce9',weight:57.75}, rare:{label:'Rare',color:'#709dff',weight:25},
    epic:{label:'Epic',color:'#d087ff',weight:12}, legendary:{label:'Legendary',color:'#ffd27b',weight:4},
    mythic:{label:'Mythic',color:'#ff80c8',weight:1}, transcendent:{label:'Transcendent',color:'#ffad55',weight:.25}
  };
  const POWERS=[
    {id:'rush',name:'Quickstep',tier:'normal',desc:'Move your paddle faster for 8 seconds.',cooldown:14},
    {id:'wide',name:'Wide Angle',tier:'normal',desc:'Grow your paddle for 8 seconds.',cooldown:16},
    {id:'slow',name:'Slow Field',tier:'normal',desc:'Slow the ball for 6 seconds.',cooldown:15},
    {id:'rebound',name:'Rebound',tier:'normal',desc:'Return the ball faster for 8 seconds.',cooldown:14},
    {id:'shield',name:'Second Chance',tier:'normal',desc:'Block one missed ball at your goal.',cooldown:20},
    {id:'precision',name:'Precision',tier:'normal',desc:'Aim returns sharply with paddle position for 8 seconds.',cooldown:16},
    {id:'stasis',name:'Stasis',tier:'rare',desc:'Freeze the ball for one second.',cooldown:16},
    {id:'gravity',name:'Gravity Well',tier:'rare',desc:'Slow the ball near your side for 10 seconds.',cooldown:18},
    {id:'overdrive',name:'Overdrive',tier:'rare',desc:'Supercharge returns and movement for 8 seconds.',cooldown:18},
    {id:'echo',name:'Echo Paddle',tier:'epic',desc:'A mirrored second paddle guards your side for 10 seconds.',cooldown:22},
    {id:'pulse',name:'Pulse',tier:'epic',desc:'Send the ball toward the CPU at high speed.',cooldown:18},
    {id:'mirage',name:'Mirage',tier:'epic',desc:'Invert the opponent’s vertical controls for 4 seconds.',cooldown:20},
    {id:'fireball',name:'Super Fireball',tier:'epic',desc:'Launch a blazing orb at the CPU. A hit briefly slows it.',cooldown:14},
    {id:'limitless',name:'Limitless',tier:'legendary',desc:'Guard your goal for 10 seconds. Block 5 times to unlock Domain Expansion.',cooldown:16},
    {id:'singularity',name:'Singularity',tier:'legendary',desc:'Slow the ball and expand your paddle for 10 seconds.',cooldown:22},
    {id:'zoltraak',name:'Zoltraak',tier:'legendary',desc:'Hold Space to grow the circle and beam. Release to disperse the opponent for 15 seconds.',cooldown:25},
    {id:'dominion',name:'Celestial Dominion',tier:'mythic',desc:'Freeze your opponent for 6 seconds, widen your paddle, slow the ball and guard your goal for 10 seconds.',cooldown:40},
    {id:'cataclysm',name:'Cataclysm',tier:'transcendent',desc:'Summon a falling meteor. The cinematic ends with an instant match victory.',cooldown:0}
  ];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function unit(x,y,fx=1,fy=0) { const n=Math.hypot(x,y);return n>1e-8?{x:x/n,y:y/n}:{x:fx,y:fy}; }
  function drawCards(random=Math.random) {
    const pool=POWERS.slice(),cards=[];
    while(cards.length<3) {
      const tiers=Object.keys(TIERS).filter(t=>pool.some(p=>p.tier===t));
      let roll=random()*tiers.reduce((n,t)=>n+TIERS[t].weight,0), tier=tiers[tiers.length-1];
      for(const t of tiers){roll-=TIERS[t].weight;if(roll<0){tier=t;break;}}
      const choices=pool.filter(p=>p.tier===tier), card=choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
      cards.push(card);pool.splice(pool.indexOf(card),1);
    }
    return cards;
  }
  function paddle(x,y) { return {x,y,vx:0,vy:0,stun:0}; }
  function ballContact(b,p,height) {
    const hw=PAD_W/2,hh=height/2, nx=clamp(b.x,p.x-hw,p.x+hw),ny=clamp(b.y,p.y-hh,p.y+hh);
    const dx=b.x-nx,dy=b.y-ny,d=Math.hypot(dx,dy);
    if(d>=R) return null;
    if(d>1e-7) return {x:dx/d,y:dy/d,depth:R-d};
    const ax=hw-Math.abs(b.x-p.x),ay=hh-Math.abs(b.y-p.y);
    return ax<ay?{x:b.x>=p.x?1:-1,y:0,depth:R+ax}:{x:0,y:b.y>=p.y?1:-1,depth:R+ay};
  }
  class Game {
    constructor({difficulty='medium',power=null,random=Math.random,onEvent=()=>{}}={}) {
      this.difficulty=difficulty;this.power=power;this.random=random;this.emit=onEvent;
      this.player=paddle(PAD_X+PAD_W/2,H/2);this.cpu=paddle(W-PAD_X-PAD_W/2,H/2);
      this.playerScore=0;this.cpuScore=0;this.rally=1;this.time=0;this.effects={};this.cooldown=0;
      this.blocks=0;this.domainReady=false;this.over=false;this.fireballs=[];this.celebration=null;
      this.boostLeft=0;this.boostCooldown=0;this.boostVector={x:1,y:0};this.boostHit=false;
      this.held=0;this.catchCooldown=0;this.holdDir=1;
      this.charge=null;this.beam=null;this.cataclysm=null;this.playerRespawn=0;this.cpuRespawn=0;
      this.ball={x:W/2,y:H/2,vx:0,vy:0};this.serve=1;this.serveDir=1;
    }
    effect(n){return (this.effects[n]||0)>0;}
    get paddleHeight(){return this.effect('wide')||this.effect('singularity')?155:BASE_H;}
    bound(p,height) {
      const x=clamp(p.x,PAD_W/2+2,W-PAD_W/2-2),y=clamp(p.y,height/2+2,H-height/2-2);
      if(x!==p.x){p.x=x;if(p.stun>0)p.vx*=-.6;}
      if(y!==p.y){p.y=y;if(p.stun>0)p.vy*=-.6;}
    }
    startBoost(input={}) {
      if(this.over||this.celebration||this.cataclysm||this.charge||this.playerRespawn>0||this.player.stun>0||this.boostCooldown>0)return false;
      const v=input.target?unit(input.target.x-this.player.x,input.target.y-this.player.y):unit(input.x||0,input.y||0);
      this.boostVector=v;this.boostLeft=.52;this.boostCooldown=4;this.boostHit=false;
      this.emit('boost',{x:this.player.x,y:this.player.y});return true;
    }
    catchBall() {
      if(this.over||this.celebration||this.cataclysm||this.charge||this.playerRespawn>0||this.serve>0||this.held>0||this.catchCooldown>0||this.player.stun>0)return false;
      if(!this.canCatch(this.player,this.paddleHeight))return false;
      this.held=.5;this.catchCooldown=4;this.holdDir=this.player.x<W-55?1:-1;
      this.ball.vx=0;this.ball.vy=0;this.attachBall();
      this.emit('catch',{x:this.ball.x,y:this.ball.y});return true;
    }
    canCatch(p=this.player,height=this.paddleHeight) {
      const dx=Math.max(0,Math.abs(this.ball.x-p.x)-PAD_W/2);
      const dy=Math.max(0,Math.abs(this.ball.y-p.y)-height/2);
      return Math.hypot(dx,dy)<=CATCH_RADIUS;
    }
    attachBall() {
      this.ball.x=clamp(this.player.x+this.holdDir*(PAD_W/2+R+2),R,W-R);
      this.ball.y=this.player.y;
    }
    activate() {
      if(!this.power||this.power.id==='zoltraak'||this.charge||this.playerRespawn>0||this.over||this.celebration||this.cataclysm)return false;
      if(this.power.id==='limitless'&&this.domainReady) {
        this.domainReady=false;this.blocks=0;this.effects.domain=7;this.effects.barrier=7;
        this.cooldown=this.power.cooldown;this.emit('domain',{});return true;
      }
      if(this.cooldown>0)return false;
      const id=this.power.id;
      if(id==='cataclysm'){
        this.cataclysm={t:0,duration:7,player:true};this.playerScore=7;
        this.emit('cataclysm',{player:true});return true;
      }
      if(id==='dominion'){
        Object.assign(this.effects,{dominion:10,domain:6,barrier:10,wide:10,slow:10});
        this.cooldown=this.power.cooldown;this.emit('dominion',{x:this.player.x,y:this.player.y});return true;
      }
      if(id==='pulse') {
        if(this.serve>0||this.held>0)return false;
        const v=unit(this.cpu.x-this.ball.x,this.cpu.y-this.ball.y);
        this.ball.vx=v.x*650;this.ball.vy=v.y*650;
      } else if(id==='fireball') {
        if(this.serve>0)return false;
        const v=unit(this.cpu.x-this.player.x,this.cpu.y-this.player.y);
        this.fireballs.push({x:this.player.x+v.x*32,y:this.player.y+v.y*32,vx:v.x*820,vy:v.y*820,age:0});
        this.emit('fireLaunch',{x:this.player.x,y:this.player.y});
      } else if(id==='limitless')this.effects.barrier=10;
      else if(id==='shield')this.effects.shield=60;
      else {
        const d={rush:8,wide:8,slow:6,rebound:8,precision:8,stasis:1,gravity:10,overdrive:8,echo:10,mirage:4,singularity:10};
        this.effects[id]=d[id];
      }
      this.cooldown=this.power.cooldown;this.emit('power',{id});return true;
    }
    beginCharge() {
      if(this.power?.id!=='zoltraak'||this.over||this.celebration||this.cataclysm||this.charge||
        this.cooldown>0||this.playerRespawn>0||this.player.stun>0||this.serve>0)return false;
      this.charge={time:0,dir:1};this.emit('chargeStart',{x:this.player.x,y:this.player.y});return true;
    }
    cancelCharge(){this.charge=null;}
    endCharge() {
      if(!this.charge)return false;
      const time=this.charge.time,dir=this.charge.dir;this.charge=null;
      if(time<.18||this.over||this.celebration||this.playerRespawn>0)return false;
      const width=22+218*Math.pow(clamp(time/2.5,0,1),.8),p=this.player,q=this.cpu;
      const hit=this.cpuRespawn<=0&&(q.x-p.x)*dir>0&&Math.abs(q.y-p.y)<=(this.opponentHeight||BASE_H)/2+width/2;
      this.beam={x:p.x,y:p.y,dir,width,age:0,duration:.65};
      this.cooldown=this.power.cooldown;
      this.emit('beam',{...this.beam,hit});
      if(hit){
        this.cpuRespawn=15;q.vx=q.vy=q.stun=0;
        this.emit('dissolve',{x:q.x,y:q.y,player:false});
      }
      return true;
    }
    tickCharge(dt){
      if(this.charge&&(this.player.stun>0||this.playerRespawn>0))this.cancelCharge();
      if(this.charge)this.charge.time=Math.min(2.5,this.charge.time+dt);
      if(this.beam){this.beam.age+=dt;if(this.beam.age>=this.beam.duration)this.beam=null;}
    }
    tickRespawns(dt){
      for(const [key,side,x] of [['playerRespawn','player',PAD_X+PAD_W/2],['cpuRespawn','cpu',W-PAD_X-PAD_W/2]]){
        if(this[key]<=0)continue;
        this[key]=Math.max(0,this[key]-dt);
        if(this[key]===0){this[side]=paddle(x,H/2);this.emit('respawn',{x,y:H/2,player:side==='player'});}
      }
    }
    serveBall() {
      const a=(this.random()*.9+.2)*(this.random()<.5?-1:1);
      Object.assign(this.ball,{x:W/2,y:H/2,vx:Math.cos(a)*335*this.serveDir,vy:Math.sin(a)*335});
      this.emit('serve',{});
    }
    score(player) {
      if(this.celebration||this.over)return;
      if(player)this.playerScore++;else this.cpuScore++;
      this.celebration={player,t:0,duration:2.35,scorer:{...(player?this.player:this.cpu)},loser:{...(player?this.cpu:this.player)}};
      this.fireballs=[];this.boostLeft=0;this.held=0;
      this.charge=null;
      this.emit('score',{player,x:this.ball.x,y:this.ball.y});
    }
    finishCelebration() {
      if(!this.celebration)return;
      const player=this.celebration.player;this.celebration=null;
      if(this.playerScore>=7||this.cpuScore>=7){this.over=true;this.emit('over',{player});return;}
      this.rally++;this.serve=1.05;this.serveDir=player?-1:1;
      this.player=paddle(PAD_X+PAD_W/2,H/2);this.cpu=paddle(W-PAD_X-PAD_W/2,H/2);
      Object.assign(this.ball,{x:W/2,y:H/2,vx:0,vy:0});
    }
    block(kind) {
      this.blocks++;
      if(this.power?.id==='limitless'&&this.effect('barrier')&&this.blocks>=5)this.domainReady=true;
      this.emit('block',{kind,x:this.ball.x,y:this.ball.y,blocks:this.blocks});
    }
    movePlayer(dt,input) {
      const p=this.player;
      if(this.charge||this.playerRespawn>0){p.vx=p.vy=0;return;}
      if(p.stun>0){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.13,dt);p.vy*=Math.pow(.13,dt);this.bound(p,this.paddleHeight);return;}
      let v;
      if(this.boostLeft>0)v=this.boostVector;
      else if(input.target){const dx=input.target.x-p.x,dy=input.target.y-p.y,n=Math.hypot(dx,dy);v=n>0?{x:dx/Math.max(n,1),y:dy/Math.max(n,1)}:{x:0,y:0};}
      else {const x=input.x||0,y=input.y||0;v=(x||y)?unit(x,y):{x:0,y:0};}
      const speed=this.boostLeft>0?930:420*(this.effect('rush')||this.effect('overdrive')?1.65:1);
      let dx=v.x*speed*dt,dy=v.y*speed*dt;
      if(input.target&&this.boostLeft<=0){const dist=Math.hypot(input.target.x-p.x,input.target.y-p.y);const len=Math.hypot(dx,dy);if(len>dist&&len>0){dx*=dist/len;dy*=dist/len;}}
      p.x+=dx;p.y+=dy;p.vx=dx/dt;p.vy=dy/dt;this.bound(p,this.paddleHeight);
    }
    moveCpu(dt) {
      const p=this.cpu,b=this.ball;
      if(this.cpuRespawn>0){p.vx=p.vy=0;return;}
      if(this.effect('domain')){p.vx=p.vy=0;return;}
      if(p.stun>0){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.13,dt);p.vy*=Math.pow(.13,dt);this.bound(p,BASE_H);return;}
      const ai={easy:[230,.42,48],medium:[315,.25,24],hard:[405,.12,10]}[this.difficulty]||[315,.25,24];
      let tx=W-70,ty=H/2;
      if(b.vx>0&&b.x>W*.32&&this.serve<=0) {
        tx=clamp(b.x+65,W*.35,W-45);
        const travel=Math.max(0,(tx-b.x)/b.vx),span=H-2*R,raw=b.y-R+b.vy*travel;
        const folded=((raw%(2*span))+2*span)%(2*span);
        ty=R+(folded>span?2*span-folded:folded);
      }
      ty+=Math.sin(this.time/ai[1])*ai[2];if(this.effect('mirage'))ty=H-ty;
      const v=unit(tx-p.x,ty-p.y),dist=Math.hypot(tx-p.x,ty-p.y);
      const speed=ai[0]*(this.effect('scorch') ? .25 : 1),step=Math.min(dist,speed*dt);
      p.vx=v.x*step/dt;p.vy=v.y*step/dt;p.x+=v.x*step;p.y+=v.y*step;this.bound(p,BASE_H);
    }
    paddleCollision() {
      if(this.playerRespawn>0||this.cpuRespawn>0)return;
      const p=this.player,q=this.cpu,dx=q.x-p.x,dy=q.y-p.y;
      const ox=PAD_W-Math.abs(dx),oy=(this.paddleHeight+BASE_H)/2-Math.abs(dy);
      if(ox<=0||oy<=0)return;
      if(this.boostLeft>0&&!this.boostHit&&!this.effect('domain')&&q.stun<=0) {
        this.boostHit=true;const v=unit(this.boostVector.x,this.boostVector.y);
        q.stun=1.35;q.vx=v.x*710;q.vy=v.y*710;
        q.x+=v.x*(ox+3);q.y+=v.y*(oy+3);this.bound(q,BASE_H);
        this.emit('stun',{x:q.x,y:q.y,player:false});return;
      }
      if(ox<oy){const s=dx>=0?1:-1;p.x-=s*ox/2;if(!this.effect('domain')&&q.stun<=0)q.x+=s*ox/2;}
      else {const s=dy>=0?1:-1;p.y-=s*oy/2;if(!this.effect('domain')&&q.stun<=0)q.y+=s*oy/2;}
      this.bound(p,this.paddleHeight);this.bound(q,BASE_H);
    }
    bounce(p,isPlayer,height) {
      if((isPlayer?this.playerRespawn:this.cpuRespawn)>0)return;
      const b=this.ball,n=ballContact(b,p,height);if(!n)return;
      b.x+=n.x*(n.depth+.15);b.y+=n.y*(n.depth+.15);
      const dot=(b.vx-p.vx*.25)*n.x+(b.vy-p.vy*.25)*n.y;
      if(dot>=0)return;
      let vx=b.vx-2*dot*n.x,vy=b.vy-2*dot*n.y;
      if(Math.abs(n.x)>.8) {
        const off=clamp((b.y-p.y)/(height/2),-1,1);
        const speed=clamp(Math.hypot(vx,vy)*1.045*(isPlayer&&this.effect('rebound')?1.23:1)*(isPlayer&&this.effect('overdrive')?1.2:1),330,760);
        const a=off*(isPlayer&&this.effect('precision')?1.13:.88);
        vx=Math.abs(Math.cos(a)*speed)*Math.sign(n.x);vy=Math.sin(a)*speed;
      } else {
        const speed=clamp(Math.hypot(vx,vy),330,760),v=unit(vx,vy);vx=v.x*speed;vy=v.y*speed;
      }
      b.vx=vx;b.vy=vy;this.emit('hit',{player:isPlayer,x:b.x,y:b.y});
    }
    step(dt,input={}) {
      if(this.over)return;
      if(this.cataclysm){
        const s=this.cataclysm;s.t=Math.min(s.duration,s.t+dt);
        if(s.t>=s.duration){this.cataclysm=null;this.over=true;this.emit('over',{player:s.player});}
        return;
      }
      if(this.celebration){
        const s=this.celebration,old=s.t;s.t+=dt;
        for(const cue of [.72,.98,1.24,1.82])if(old<cue&&s.t>=cue)this.emit(cue===1.82?'comicKick':'comicHit',{});
        if(s.t>=s.duration)this.finishCelebration();return;
      }
      this.time+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
      this.tickCharge(dt);this.tickRespawns(dt);
      this.boostLeft=Math.max(0,this.boostLeft-dt);this.boostCooldown=Math.max(0,this.boostCooldown-dt);
      this.catchCooldown=Math.max(0,this.catchCooldown-dt);
      for(const k of Object.keys(this.effects))this.effects[k]=Math.max(0,this.effects[k]-dt);
      const wasPlayerStunned=this.player.stun>0,wasCpuStunned=this.cpu.stun>0;
      this.player.stun=Math.max(0,this.player.stun-dt);this.cpu.stun=Math.max(0,this.cpu.stun-dt);
      if(wasPlayerStunned&&!this.player.stun)this.player.vx=this.player.vy=0;
      if(wasCpuStunned&&!this.cpu.stun)this.cpu.vx=this.cpu.vy=0;
      this.movePlayer(dt,input);this.moveCpu(dt);this.paddleCollision();
      this.fireballs=this.fireballs.filter(f=>{
        f.x+=f.vx*dt;f.y+=f.vy*dt;f.age+=dt;
        const hit=this.cpuRespawn<=0&&Math.abs(f.x-this.cpu.x)<PAD_W/2+15&&Math.abs(f.y-this.cpu.y)<BASE_H/2+15;
        if(hit||f.x<12||f.x>W-12||f.y<12||f.y>H-12){
          if(hit)this.effects.scorch=1.6;this.emit('fireImpact',{x:clamp(f.x,0,W),y:clamp(f.y,0,H),hit});return false;
        }
        return true;
      });
      if(this.serve>0){this.serve-=dt;if(this.serve<=0)this.serveBall();return;}
      if(this.held>0) {
        this.attachBall();this.held=Math.max(0,this.held-dt);
        if(this.held===0){this.ball.vx=this.holdDir*370;this.ball.vy=0;this.emit('release',{x:this.ball.x,y:this.ball.y});}
        return;
      }
      if(this.effect('stasis'))return;
      const b=this.ball,factor=(this.effect('slow')||this.effect('singularity')||(this.effect('gravity')&&b.x<W*.48)) ? .63 : 1;
      b.x+=b.vx*dt*factor;b.y+=b.vy*dt*factor;
      if(b.y<R||b.y>H-R){b.y=clamp(b.y,R,H-R);b.vy*=-1;this.emit('wall',{x:b.x,y:b.y});}
      this.bounce(this.player,true,this.paddleHeight);this.bounce(this.cpu,false,BASE_H);
      if(this.effect('echo'))this.bounce({...this.player,y:H-this.player.y},true,BASE_H);
      const inGoal=b.y>=GOAL_TOP&&b.y<=H-GOAL_TOP;
      if(b.x<R||b.x>W-R) {
        const left=b.x<R,shield=left&&(this.effect('barrier')||this.effect('shield'));
        if(inGoal&&shield&&b.vx<0) {
          if(!this.effect('barrier'))this.effects.shield=0;
          b.x=R+1;b.vx=Math.abs(b.vx);this.block(this.effect('barrier')?'barrier':'shield');
        } else if(inGoal) {this.score(!left);}
        else {b.x=left?R:W-R;b.vx=left?Math.abs(b.vx):-Math.abs(b.vx);this.emit('wall',{x:b.x,y:b.y});}
      }
    }
  }
  const api={W,H,PAD_X,PAD_W,BASE_H,R,GOAL_H,GOAL_TOP,CATCH_RADIUS,TIERS,POWERS,clamp,drawCards,Game};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PongCore=api;
})(globalThis);
