'use strict';
const assert=require('node:assert/strict');
const {W,H,PAD_W,R,POWERS}=require('./core.js');
const {RoomGame,CpuGame,viewSnapshot,applySnapshot,flipEvent}=require('./room-core.js');
const {Game}=require('./core.js');
const power=id=>POWERS.find(p=>p.id===id);
function live(){const g=new RoomGame();g.serve=0;g.ball={x:W/2,y:H/2,vx:0,vy:0};return g;}
{
  const g=live(),v=new Game();
  g.playerScore=2;g.cpuScore=3;g.guest.power=power('wide');g.guest.effects.wide=5;
  applySnapshot(v,viewSnapshot(g.snapshot()));
  assert.equal(v.player.x,W-g.cpu.x);assert.equal(v.cpu.x,W-g.player.x);
  assert.equal(v.playerScore,3);assert.equal(v.cpuScore,2);assert.equal(v.paddleHeight,155);
  assert.deepEqual(flipEvent({x:100,y:20,player:true}),{x:W-100,y:20,player:false});
}
{
  const g=live(),start=g.cpu.x;
  for(let i=0;i<30;i++)g.step(1/120,{remote:{x:1,y:0}});
  assert.ok(g.cpu.x<start,'guest moves in their own coordinate system');
  g.ball={x:W/2,y:H/2,vx:100,vy:20};
  assert.equal(g.guestAction('catch'),false);
  g.ball={x:g.cpu.x-PAD_W/2-20,y:g.cpu.y,vx:100,vy:20};
  assert.equal(g.guestAction('catch'),true);
  assert.equal(Math.abs(g.ball.vx),0);assert.ok(g.guest.held>0);
  for(let i=0;i<65;i++)g.step(1/120);
  assert.equal(g.guest.held,0);assert.ok(g.ball.vx<0);
}
{
  const g=live();g.guest.power=power('limitless');g.guest.blocks=5;g.guest.domainReady=true;
  assert.equal(g.guestAction('power'),true);
  const x=g.player.x,y=g.player.y;
  for(let i=0;i<40;i++)g.step(1/120,{x:1,y:1});
  assert.equal(g.player.x,x);assert.equal(g.player.y,y);
  assert.equal(g.startBoost({x:1}),false);
}
{
  const g=live();g.guest.power=power('limitless');g.guest.effects.barrier=10;
  g.ball={x:W-R,y:H/2,vx:400,vy:0};g.score(true);
  assert.equal(g.playerScore,0);assert.equal(g.guest.blocks,1);assert.ok(g.ball.vx<0);
}
{
  const g=live();g.guest.power=power('fireball');
  assert.equal(g.guestAction('power'),true);
  assert.equal(g.fireballs[0].owner,1);
  for(let i=0;i<160;i++)g.step(1/120);
  assert.equal(g.fireballs.length,0);
}
{
  const g=new CpuGame({cpuPower:power('wide')});
  g.serve=0;g.aiAction=0;g.ball={x:700,y:H/2,vx:200,vy:0};
  g.step(1/120);
  assert.ok(g.guest.effects.wide>0,'CPU activates its own power');
  assert.equal(g.opponentHeight,155);
}
{
  const g=new CpuGame({cpuPower:power('dominion')});
  g.serve=0;g.aiAction=0;g.ball={x:480,y:260,vx:0,vy:0};
  const x=g.player.x,y=g.player.y;
  g.step(1/120,{x:1,y:1});
  for(let i=0;i<60;i++)g.step(1/120,{x:1,y:1});
  assert.equal(g.player.x,x);assert.equal(g.player.y,y);
  assert.ok(g.opponentEffects.dominion>0);
}
{
  const g=new CpuGame({cpuPower:power('zoltraak')});
  g.serve=0;g.aiAction=0;g.cpu.x=700;g.player.x=200;
  g.ball={x:480,y:H/2,vx:0,vy:0};g.effects.stasis=100;
  for(let i=0;i<210;i++)g.step(1/120);
  assert.ok(g.playerRespawn>14,'CPU can charge and release Zoltraak');
}
{
  const g=live(),y=g.player.y;
  g.guest.effects.mirage=4;g.step(1/120,{x:0,y:1});
  assert.ok(g.player.y<y,'Mirage reverses vertical controls');
}
{
  const g=live();g.guest.power=power('cataclysm');
  assert.equal(g.guestAction('power'),true);assert.equal(g.cpuScore,7);
  assert.equal(g.cataclysm.player,false);assert.equal(g.guestAction('power'),false);
  const view=viewSnapshot(g.snapshot());assert.equal(view.cataclysm.player,true);
  g.step(7);assert.equal(g.over,true);assert.equal(g.cpuScore,7);
}
{
  const g=new CpuGame({cpuPower:power('cataclysm')});g.serve=0;g.aiAction=0;
  g.step(1/120);assert.equal(g.cataclysm.player,false);assert.equal(g.cpuScore,7);
  g.step(7);assert.equal(g.over,true,'CPU can win with Cataclysm');
}
console.log('Online room and CPU power tests passed');
