(function(root) {
  'use strict';
  const {W,H,PAD_W,BASE_H,R,GOAL_TOP,CATCH_RADIUS,POWERS,Game,clamp}=root.PongCore || (typeof require==='function'?require('./core.js'):{});
  const flipP=p=>({...p,x:W-p.x,vx:-(p.vx||0)});
  const flipPoint=p=>p&&({...p,...('x'in p?{x:W-p.x}:{}),...('vx'in p?{vx:-p.vx}:{}),...('dir'in p?{dir:-p.dir}:{})});
  function flipEvent(e={}) {
    const f=flipPoint(e);
    if(typeof f.player==='boolean')f.player=!f.player;
    return f;
  }
  class RoomGame extends Game {
    constructor(options={}) {
      super(options);
      this.remoteInput={};
      this.guest=new Game({onEvent:(type,e)=>this.emit(type,{...flipEvent(e),side:1})});
    }
    get opponentEffects(){return this.guest.effects;}
    get opponentHeight(){return this.guest.paddleHeight;}
    get opponentCharge(){return this.guest.charge&&{...this.guest.charge,dir:-this.guest.charge.dir};}
    get opponentBeam(){return flipPoint(this.guest.beam);}
    syncGuest() {
      const g=this.guest;
      g.player=flipP(this.cpu);g.cpu=flipP(this.player);g.ball=flipP(this.ball);
      g.serve=this.serve;g.over=this.over;g.celebration=this.celebration;
      g.playerRespawn=this.cpuRespawn;g.cpuRespawn=this.playerRespawn;
      g.opponentHeight=this.paddleHeight;
      g.fireballs=[];
    }
    guestAction(action,input={}) {
      if(this.over||this.celebration||this.effect('domain')||this.cpuRespawn>0)return false;
      const g=this.guest;
      this.syncGuest();
      let ok=false;
      if(action==='boost')ok=g.startBoost(input);
      if(action==='catch'&&!this.held)ok=g.catchBall();
      if(action==='power'&&!(g.power?.id==='pulse'&&(this.held||g.held)))ok=g.activate();
      if(action==='chargeStart')ok=g.beginCharge();
      if(action==='chargeEnd')ok=g.endCharge();
      if(action==='chargeCancel'){g.cancelCharge();return true;}
      if(!ok)return false;
      if(action==='chargeEnd'&&g.cpuRespawn>0)this.playerRespawn=g.cpuRespawn;
      if(action==='catch'||(action==='power'&&g.power?.id==='pulse'))this.ball=flipP(g.ball);
      if(action==='power')for(const f of g.fireballs)this.fireballs.push({...flipP(f),vy:f.vy,owner:1});
      return true;
    }
    activate(){if(this.guest?.effect('domain')||this.held||this.guest?.held)return false;return super.activate();}
    startBoost(input={}){if(this.guest?.effect('domain'))return false;return super.startBoost(input);}
    catchBall(){if(this.guest?.effect('domain')||this.guest?.held)return false;return super.catchBall();}
    beginCharge(){if(this.guest?.effect('domain'))return false;return super.beginCharge();}
    movePlayer(dt,input) {
      if(this.guest.effect('domain')){this.player.vx=this.player.vy=0;return;}
      super.movePlayer(dt*(this.guest.effect('scorch') ? .25 : 1),input);
    }
    moveCpu(dt) {
      if(this.effect('domain')||this.cpuRespawn>0||this.guest.charge){this.cpu.vx=this.cpu.vy=0;return;}
      const g=this.guest;
      g.player=flipP(this.cpu);
      const oldRush=g.effects.rush,oldOver=g.effects.overdrive;
      if(this.effect('scorch')){g.effects.rush=0;g.effects.overdrive=0;}
      g.movePlayer(dt*(this.effect('scorch') ? .25 : 1),this.remoteInput);
      if(this.effect('scorch')){g.effects.rush=oldRush;g.effects.overdrive=oldOver;}
      this.cpu=flipP(g.player);
    }
    paddleCollision() {
      if(this.playerRespawn>0||this.cpuRespawn>0)return;
      const p=this.player,q=this.cpu,g=this.guest,dx=q.x-p.x,dy=q.y-p.y;
      const ox=PAD_W-Math.abs(dx),oy=(this.paddleHeight+g.paddleHeight)/2-Math.abs(dy);
      if(ox<=0||oy<=0)return;
      if(g.boostLeft>0&&!g.boostHit&&!this.guest.effect('domain')&&!this.effect('domain')&&p.stun<=0) {
        g.boostHit=true;p.stun=1.35;p.vx=-g.boostVector.x*710;p.vy=g.boostVector.y*710;
        p.x+=p.vx/710*(ox+3);p.y+=p.vy/710*(oy+3);this.bound(p,this.paddleHeight);
        this.emit('stun',{x:p.x,y:p.y,player:true,side:1});return;
      }
      if(this.boostLeft>0&&!this.boostHit&&!this.effect('domain')&&!g.effect('domain')&&q.stun<=0) {
        this.boostHit=true;const v=this.boostVector;q.stun=1.35;q.vx=v.x*710;q.vy=v.y*710;
        q.x+=v.x*(ox+3);q.y+=v.y*(oy+3);this.bound(q,g.paddleHeight);
        this.emit('stun',{x:q.x,y:q.y,player:false});return;
      }
      const freezeP=g.effect('domain'),freezeQ=this.effect('domain');
      if(ox<oy){const s=dx>=0?1:-1;if(!freezeP)p.x-=s*ox/(freezeQ?1:2);if(!freezeQ&&q.stun<=0)q.x+=s*ox/(freezeP?1:2);}
      else {const s=dy>=0?1:-1;if(!freezeP)p.y-=s*oy/(freezeQ?1:2);if(!freezeQ&&q.stun<=0)q.y+=s*oy/(freezeP?1:2);}
      this.bound(p,this.paddleHeight);this.bound(q,g.paddleHeight);
    }
    bounce(p,player,height) {
      if(player)return super.bounce(p,true,height);
      const g=this.guest,b=this.ball,oldV=Math.hypot(b.vx,b.vy);
      super.bounce(p,false,g.paddleHeight);
      const speed=Math.hypot(b.vx,b.vy);
      if(speed===oldV||!speed)return;
      if(g.effect('rebound')||g.effect('overdrive')) {
        const factor=Math.min(760/speed,(g.effect('rebound')?1.23:1)*(g.effect('overdrive')?1.2:1));
        b.vx*=factor;b.vy*=factor;
      }
      if(g.effect('precision'))b.vy=clamp(b.vy*1.25,-700,700);
    }
    score(player) {
      const g=this.guest,b=this.ball;
      if(player&&!this.celebration&&!this.over&&(g.effect('barrier')||g.effect('shield'))&&b.vx>0) {
        const kind=g.effect('barrier')?'barrier':'shield';
        if(kind==='shield')g.effects.shield=0;
        b.x=W-R-1;b.vx=-Math.abs(b.vx);this.syncGuest();g.block(kind);return;
      }
      g.charge=null;g.boostLeft=0;super.score(player);
    }
    step(dt,input={}) {
      if(this.over)return;
      if(this.celebration){super.step(dt,input);return;}
      const g=this.guest;this.remoteInput=input.remote||{};
      g.tickCharge(dt);
      if(this.effect('domain')||this.cpuRespawn>0)g.cancelCharge();
      if(g.effect('domain'))this.cancelCharge();
      g.cooldown=Math.max(0,g.cooldown-dt);g.boostLeft=Math.max(0,g.boostLeft-dt);
      g.boostCooldown=Math.max(0,g.boostCooldown-dt);g.catchCooldown=Math.max(0,g.catchCooldown-dt);
      for(const k of Object.keys(g.effects))g.effects[k]=Math.max(0,g.effects[k]-dt);
      const remoteShots=this.fireballs.filter(f=>f.owner===1);
      this.fireballs=this.fireballs.filter(f=>f.owner!==1);
      const remainingShots=[];
      for(const f of remoteShots) {
        f.x+=f.vx*dt;f.y+=f.vy*dt;f.age+=dt;
        const hit=this.playerRespawn<=0&&Math.abs(f.x-this.player.x)<PAD_W/2+15&&Math.abs(f.y-this.player.y)<this.paddleHeight/2+15;
        if(hit||f.x<12||f.x>W-12||f.y<12||f.y>H-12) {
          if(hit)g.effects.scorch=1.6;
          this.emit('fireImpact',{x:clamp(f.x,0,W),y:clamp(f.y,0,H),hit,side:1});
        } else remainingShots.push(f);
      }
      const held=g.held>0,oldStasis=this.effects.stasis||0,oldSlow=this.effects.slow||0;
      if(held||g.effect('stasis'))this.effects.stasis=Math.max(oldStasis,dt*2);
      if(g.effect('slow')||g.effect('singularity')||(g.effect('gravity')&&this.ball.x>W*.52))this.effects.slow=Math.max(oldSlow,dt*2);
      super.step(dt,input);
      this.fireballs.push(...remainingShots);
      this.effects.stasis=Math.max(0,oldStasis-dt);this.effects.slow=Math.max(0,oldSlow-dt);
      if(held&&!this.celebration) {
        this.syncGuest();g.attachBall();this.ball=flipP(g.ball);g.held=Math.max(0,g.held-dt);
        if(!g.held){this.ball.vx=-g.holdDir*370;this.ball.vy=0;this.emit('release',{x:this.ball.x,y:this.ball.y,side:1});}
      }
      if(g.effect('echo')&&!this.celebration&&!held) {
        const p={...this.cpu,y:H-this.cpu.y};this.bounce(p,false,BASE_H);
      }
    }
    snapshot() {
      const g=this.guest, fields=['power','effects','cooldown','blocks','domainReady','boostLeft','boostCooldown','boostVector','boostHit','held','catchCooldown','holdDir','charge','beam'];
      const side=o=>Object.fromEntries(fields.map(k=>[k,o[k]]));
      return {player:this.player,cpu:this.cpu,ball:this.ball,local:side(this),guest:side(g),
        playerScore:this.playerScore,cpuScore:this.cpuScore,rally:this.rally,time:this.time,serve:this.serve,
        fireballs:this.fireballs,celebration:this.celebration,over:this.over,opponentHeight:g.paddleHeight,
        playerRespawn:this.playerRespawn,cpuRespawn:this.cpuRespawn};
    }
  }
  function viewSnapshot(s,mirror=true) {
    const local=mirror?s.guest:s.local,other=mirror?s.local:s.guest;
    const out={...s,...local,player:mirror?flipP(s.cpu):s.player,cpu:mirror?flipP(s.player):s.cpu,
      ball:mirror?flipP(s.ball):s.ball,playerScore:mirror?s.cpuScore:s.playerScore,cpuScore:mirror?s.playerScore:s.cpuScore,
      opponentEffects:other.effects,opponentHeight:mirror?((other.effects?.wide>0||other.effects?.singularity>0)?155:BASE_H):s.opponentHeight,
      opponentCharge:mirror?(other.charge&&{...other.charge,dir:-other.charge.dir}):other.charge,
      opponentBeam:mirror?flipPoint(other.beam):other.beam,
      playerRespawn:mirror?s.cpuRespawn:s.playerRespawn,cpuRespawn:mirror?s.playerRespawn:s.cpuRespawn,
      fireballs:(s.fireballs||[]).map(f=>mirror?{...flipP(f),owner:1-(f.owner||0)}:f)};
    if(s.celebration&&mirror)out.celebration={...s.celebration,player:!s.celebration.player,scorer:flipP(s.celebration.scorer),loser:flipP(s.celebration.loser)};
    return out;
  }
  function applySnapshot(game,s) {
    const fields=['player','cpu','ball','power','effects','cooldown','blocks','domainReady','boostLeft','boostCooldown','boostVector','boostHit','held','catchCooldown','holdDir','charge','beam','playerRespawn','cpuRespawn','playerScore','cpuScore','rally','time','serve','fireballs','celebration','over','opponentEffects','opponentHeight','opponentCharge','opponentBeam'];
    fields.forEach(k=>{if(s[k]!==undefined)game[k]=s[k];});
  }
  const api={RoomGame,viewSnapshot,applySnapshot,flipEvent};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PongRoomsCore=api;
})(globalThis);
