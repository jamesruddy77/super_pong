'use strict';
const assert=require('node:assert/strict');
const {Game,POWERS,W,H}=require('./core.js');
const {RoomGame,viewSnapshot}=require('./room-core.js');
const {pack,unpack,Prediction}=require('./netcode.js');
const power=id=>POWERS.find(p=>p.id===id);
{
  const g=new RoomGame();g.serve=0;g.power=power('zoltraak');g.guest.power=power('wide');
  g.beginCharge();g.step(1/120);g.playerRespawn=2.5;g.guest.effects.wide=4;
  const packed=pack(g.snapshot()),s=unpack(JSON.parse(JSON.stringify(packed)));
  assert.equal(s.local.power.id,'zoltraak');assert.ok(s.local.charge.time>0);
  assert.equal(s.playerRespawn,2.5);assert.equal(s.guest.effects.wide,4);
  const v=viewSnapshot(s);assert.equal(v.cpuRespawn,2.5);assert.equal(v.power.id,'wide');
  assert.equal(v.opponentCharge.dir,-1);
  assert.ok(JSON.stringify(packed).length<JSON.stringify(g.snapshot()).length/2);
}
{
  const g=new Game();g.serve=0;
  const p=new Prediction();p.reconcile({...g,opponentEffects:{}},0);
  const x=p.position(0).x;
  for(let i=0;i<4;i++)p.record(1/60,{x:1,y:0});
  assert.ok(p.position(1).x>x+20,'local paddle moves before a network response');
  const cmd=p.command({x:1,y:0});
  assert.equal(cmd.seq,1);
  p.reconcile({...g,player:{...g.player,x:x+28},opponentEffects:{}},1);
  assert.equal(p.history.length,0);assert.ok(Math.abs(p.position(1).x-(x+28))<.01);
  p.command({x:1,y:0},'boost');assert.ok(p.game.boostLeft>0);
}
{
  const g=new RoomGame();g.serve=0;g.guest.power=power('zoltraak');
  g.cpu={x:700,y:H/2,vx:0,vy:0,stun:0};g.player={x:200,y:H/2,vx:0,vy:0,stun:0};
  assert.equal(g.guestAction('chargeStart'),true);
  const x=g.cpu.x;
  for(let i=0;i<60;i++)g.step(1/120,{remote:{x:1}});
  assert.equal(g.cpu.x,x,'remote charging paddle is immobile');
  g.player.y=g.cpu.y;
  assert.equal(g.guestAction('chargeEnd'),true);
  assert.equal(g.playerRespawn,15,'remote beam disperses the host');
  const s=viewSnapshot(unpack(pack(g.snapshot())));
  assert.equal(s.cpuRespawn,15);assert.ok(s.beam);
}
{
  const g=new RoomGame();g.guest.power=power('cataclysm');g.guestAction('power');
  const s=viewSnapshot(unpack(JSON.parse(JSON.stringify(pack(g.snapshot())))));
  assert.equal(s.cataclysm.player,true);assert.equal(s.cataclysm.duration,7);
  const v=new Game();const p=new Prediction();p.reconcile(s,0);
  const x=p.game.player.x;p.record(1/60,{x:1,y:0});assert.equal(p.game.player.x,x);
}
console.log('Prediction, compression and power tests passed');
