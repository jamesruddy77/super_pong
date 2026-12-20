(function(root){
  'use strict';
  const {Game,POWERS}=root.PongCore||(typeof require==='function'?require('./core.js'):{});
  const n=v=>Math.round((v||0)*100)/100;
  const point=p=>[n(p.x),n(p.y),n(p.vx),n(p.vy),n(p.stun)];
  const unpoint=p=>({x:p[0],y:p[1],vx:p[2],vy:p[3],stun:p[4]});
  const charge=c=>c?[n(c.time),c.dir]:null;
  const beam=b=>b?[n(b.x),n(b.y),b.dir,n(b.width),n(b.age),n(b.duration)]:null;
  const uncharge=c=>c?{time:c[0],dir:c[1]}:null;
  const unbeam=b=>b?{x:b[0],y:b[1],dir:b[2],width:b[3],age:b[4],duration:b[5]}:null;
  function side(s){
    const e={};for(const [k,v] of Object.entries(s.effects))if(v>.005)e[k]=n(v);
    return [s.power?.id||'',e,n(s.cooldown),s.blocks,+s.domainReady,n(s.boostLeft),n(s.boostCooldown),
      [n(s.boostVector.x),n(s.boostVector.y)],+s.boostHit,n(s.held),n(s.catchCooldown),s.holdDir,charge(s.charge),beam(s.beam)];
  }
  function unside(s){
    return {power:POWERS.find(p=>p.id===s[0])||null,effects:s[1],cooldown:s[2],blocks:s[3],domainReady:!!s[4],
      boostLeft:s[5],boostCooldown:s[6],boostVector:{x:s[7][0],y:s[7][1]},boostHit:!!s[8],held:s[9],
      catchCooldown:s[10],holdDir:s[11],charge:uncharge(s[12]),beam:unbeam(s[13])};
  }
  function pack(s){
    const c=s.celebration;
    return [point(s.player),point(s.cpu),point(s.ball),side(s.local),side(s.guest),s.playerScore,s.cpuScore,
      s.rally,n(s.time),n(s.serve),s.fireballs.map(f=>[n(f.x),n(f.y),n(f.vx),n(f.vy),n(f.age),f.owner||0]),
      c?[+c.player,n(c.t),n(c.duration),point(c.scorer),point(c.loser)]:null,+s.over,s.opponentHeight,
      n(s.playerRespawn),n(s.cpuRespawn),s.cataclysm?[n(s.cataclysm.t),n(s.cataclysm.duration),+s.cataclysm.player]:null];
  }
  function unpack(s){
    const c=s[11];
    return {player:unpoint(s[0]),cpu:unpoint(s[1]),ball:unpoint(s[2]),local:unside(s[3]),guest:unside(s[4]),
      playerScore:s[5],cpuScore:s[6],rally:s[7],time:s[8],serve:s[9],
      fireballs:s[10].map(f=>({x:f[0],y:f[1],vx:f[2],vy:f[3],age:f[4],owner:f[5]})),
      celebration:c?{player:!!c[0],t:c[1],duration:c[2],scorer:unpoint(c[3]),loser:unpoint(c[4])}:null,
      over:!!s[12],opponentHeight:s[13],playerRespawn:s[14],cpuRespawn:s[15],
      cataclysm:s[16]?{t:s[16][0],duration:s[16][1],player:!!s[16][2]}:null};
  }
  class Prediction {
    constructor(){this.seq=1;this.history=[];this.game=null;this.offset={x:0,y:0};}
    advance(dt,input){
      const g=this.game;if(!g)return;
      g.boostLeft=Math.max(0,g.boostLeft-dt);g.boostCooldown=Math.max(0,g.boostCooldown-dt);
      g.cooldown=Math.max(0,g.cooldown-dt);g.player.stun=Math.max(0,g.player.stun-dt);
      for(const k of Object.keys(g.effects))g.effects[k]=Math.max(0,g.effects[k]-dt);
      g.tickCharge(dt);
      if(!g.opponentEffects?.domain&&!g.celebration&&!g.cataclysm&&!g.over){
        const controls=g.opponentEffects?.mirage?{...input,y:-(input.y||0),
          target:input.target?{x:input.target.x,y:Math.max(0,Math.min(520,2*g.player.y-input.target.y))}:null}:input;
        g.movePlayer(dt*(g.opponentEffects?.scorch ? .25 : 1),controls);
      }
    }
    perform(kind,input){
      const g=this.game;if(!g)return;
      if(kind==='boost'&&!g.opponentEffects?.domain)g.startBoost(input);
      if(kind==='chargeStart'&&!g.opponentEffects?.domain)g.beginCharge();
      if(kind==='chargeEnd'||kind==='chargeCancel')g.cancelCharge();
    }
    record(dt,input){
      if(!this.game||dt<=0)return;
      const copy={...input,target:input.target?{...input.target}:null};
      this.history.push({seq:this.seq,dt,input:copy});this.advance(dt,copy);
      if(this.history.length>360)this.history.shift();
    }
    command(input,kind=null){
      const seq=this.seq++;
      if(kind){this.history.push({seq,kind,input});this.perform(kind,input);}
      return {seq,input,kind};
    }
    reconcile(view,ack=0){
      const old=this.game?this.position(0):null;
      this.history=this.history.filter(e=>e.seq>ack);
      const g=this.game||new Game();this.game=g;
      for(const k of ['power','cooldown','boostLeft','boostCooldown','boostHit','held','catchCooldown','holdDir','playerRespawn','serve','over'])
        g[k]=view[k];
      g.player={...view.player};g.cpu={...view.cpu};g.ball={...view.ball};
      g.effects={...view.effects};g.opponentEffects={...view.opponentEffects};
      g.boostVector={...view.boostVector};g.charge=view.charge?{...view.charge}:null;
      g.beam=null;g.celebration=view.celebration;g.cataclysm=view.cataclysm;
      for(const e of this.history){if(e.kind)this.perform(e.kind,e.input);else this.advance(e.dt,e.input);}
      this.offset={x:0,y:0};
      if(old&&Math.hypot(old.x-g.player.x,old.y-g.player.y)<90){
        this.offset={x:old.x-g.player.x,y:old.y-g.player.y};
      }
    }
    position(dt){
      if(!this.game)return null;
      const p=this.game.player,a=Math.exp(-22*dt);
      this.offset.x*=a;this.offset.y*=a;
      return {x:p.x+this.offset.x,y:p.y+this.offset.y};
    }
  }
  const api={pack,unpack,Prediction};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PongNet=api;
})(globalThis);
