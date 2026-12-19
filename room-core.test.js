'use strict';
const assert=require('node:assert/strict');
const {W,H,PAD_W,R,POWERS}=require('./core.js');
const {RoomGame,viewSnapshot,applySnapshot,flipEvent}=require('./room-core.js');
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
console.log('Online room tests passed');
