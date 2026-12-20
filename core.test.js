'use strict';
const assert=require('node:assert/strict');
const {Game,POWERS,drawCards,W,H,R,PAD_W,GOAL_TOP}=require('./core.js');
const power=id=>POWERS.find(p=>p.id===id);
const tick=1/120;
function live(options={}){const g=new Game(options);g.serve=0;g.ball={x:W/2,y:H/2,vx:0,vy:0};return g;}
assert.equal(POWERS.length,18);
for(let i=0;i<1000;i++)assert.equal(new Set(drawCards().map(c=>c.id)).size,3);
{
  const g=live(),x=g.player.x,y=g.player.y;
  for(let i=0;i<120;i++)g.step(tick,{x:1,y:-1});
  assert.ok(g.player.x>x+200&&g.player.y<y-200,'diagonal movement');
  for(let i=0;i<240;i++)g.step(tick,{x:1,y:0});
  assert.ok(g.player.x>W*.8,'crosses the entire court');
}
{
  const g=live();g.ball={x:R+1,y:GOAL_TOP-25,vx:-400,vy:0};g.step(tick);
  assert.ok(g.ball.vx>0);assert.equal(g.cpuScore,0,'closed wall rebounds');
  g.ball={x:W-R-1,y:H/2,vx:400,vy:0};g.cpu.x=W/2;g.step(tick);
  assert.equal(g.playerScore,1);assert.ok(g.celebration,'goal starts replay');
  const t=g.time;g.step(.2,{x:1});assert.equal(g.time,t,'replay pauses play');
  g.finishCelebration();assert.equal(g.celebration,null);assert.ok(g.serve>0);
}
{
  const g=live({power:power('limitless')});g.activate();
  for(let i=0;i<5;i++){g.ball={x:R+1,y:H/2,vx:-400,vy:0};g.step(tick);}
  assert.equal(g.domainReady,true);assert.equal(g.activate(),true);
  const x=g.cpu.x,y=g.cpu.y;
  for(let i=0;i<240;i++)g.step(tick,{x:1});
  assert.equal(g.cpu.x,x);assert.equal(g.cpu.y,y,'domain freezes CPU');
}
{
  const events=[],g=live({onEvent:(t,e)=>events.push(t)});
  g.player.x=W/2-PAD_W/2-2;g.cpu.x=W/2+PAD_W/2+2;g.cpu.y=g.player.y;
  assert.equal(g.startBoost({x:1,y:0}),true);
  for(let i=0;i<10&&!g.cpu.stun;i++)g.step(tick,{x:1});
  assert.ok(g.cpu.stun>0&&g.cpu.vx>0);assert.ok(events.includes('stun'));
  assert.equal(g.startBoost(),false,'boost cooldown');
}
{
  const g=live();g.ball={x:700,y:120,vx:-500,vy:80};
  assert.equal(g.catchBall(),false,'cannot catch across the court');
  g.ball={x:g.player.x+PAD_W/2+73,y:g.player.y,vx:-500,vy:80};
  assert.equal(g.catchBall(),false,'outside catch radius');
  g.ball.x=g.player.x+PAD_W/2+72;
  assert.equal(g.catchBall(),true);assert.equal(g.ball.vx,0);assert.equal(g.ball.vy,0);
  for(let i=0;i<30;i++)g.step(tick,{x:1});
  assert.equal(g.ball.y,g.player.y);assert.ok(g.held>0);
  for(let i=0;i<32;i++)g.step(tick,{x:1});
  assert.equal(g.held,0);assert.ok(g.ball.vx>0);assert.equal(g.catchBall(),false);
}
{
  const events=[],g=live({power:power('fireball'),onEvent:(t,e)=>events.push({t,e})});
  g.cpu.x=800;g.cpu.y=g.player.y;assert.equal(g.activate(),true);
  for(let i=0;i<180&&g.fireballs.length;i++){g.cpu.y=g.player.y;g.step(tick);}
  assert.ok(events.some(e=>e.t==='fireImpact'));
}
{
  const g=live();for(let i=0;i<7;i++){g.score(true);g.finishCelebration();}
  assert.equal(g.over,true);
}
{
  const g=live({power:power('zoltraak')});g.effects.stasis=100;
  const x=g.player.x,y=g.player.y;
  assert.equal(g.beginCharge(),true);
  for(let i=0;i<120;i++)g.step(tick,{x:1,y:1});
  assert.equal(g.player.x,x);assert.equal(g.player.y,y);
  g.cpu.x=700;g.cpu.y=y;
  assert.equal(g.endCharge(),true);assert.equal(g.cpuRespawn,15);
  assert.ok(g.beam.width>18);assert.equal(g.beginCharge(),false);
  const qx=g.cpu.x;for(let i=0;i<120;i++)g.step(tick);
  assert.equal(g.cpu.x,qx);assert.ok(g.cpuRespawn>13.9&&g.cpuRespawn<14.1);
  for(let i=0;i<1700;i++)g.step(tick);
  assert.equal(g.cpuRespawn,0,'opponent returns after 15 seconds');
}
{
  const g=live({power:power('zoltraak')});
  g.beginCharge();g.step(.1);assert.equal(g.endCharge(),false,'short taps cancel');
  g.beginCharge();g.step(.3);g.cpu.x=g.player.x-20;g.cpu.y=g.player.y;
  g.endCharge();assert.equal(g.cpuRespawn,0,'only opponents in front are affected');
}
{
  const short=live({power:power('zoltraak')}),long=live({power:power('zoltraak')});
  short.beginCharge();short.tickCharge(.25);short.endCharge();
  long.beginCharge();long.tickCharge(2.5);long.endCharge();
  assert.ok(long.beam.width>short.beam.width*3,'beam grows with charge');
  assert.equal(long.beam.width,240);
}
{
  const events=[],g=live({power:power('dominion'),onEvent:t=>events.push(t)});
  assert.equal(g.activate(),true);
  assert.equal(g.effects.domain,6);assert.equal(g.effects.barrier,10);
  assert.equal(g.effects.wide,10);assert.equal(g.effects.slow,10);
  assert.equal(g.cooldown,40);assert.ok(events.includes('dominion'));
  const x=g.cpu.x,y=g.cpu.y;
  for(let i=0;i<60;i++)g.step(tick,{x:1});
  assert.equal(g.cpu.x,x);assert.equal(g.cpu.y,y);
}
{
  const events=[],g=live({power:power('cataclysm'),onEvent:(t,e)=>events.push({t,e})});
  const x=g.player.x,ball={...g.ball};
  assert.equal(g.activate(),true);assert.equal(g.playerScore,7);
  assert.equal(g.activate(),false);assert.equal(g.startBoost(),false);assert.equal(g.catchBall(),false);
  g.step(3,{x:1,y:1});assert.equal(g.player.x,x);assert.deepEqual(g.ball,ball);
  assert.equal(g.over,false);g.step(4);
  assert.equal(g.over,true);assert.equal(g.cataclysm,null);
  assert.equal(events.filter(e=>e.t==='over').length,1);
  assert.equal(events.find(e=>e.t==='over').e.player,true);
}
console.log('Pong arena tests passed');
