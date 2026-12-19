'use strict';
const assert = require('node:assert/strict');
const { Game, POWERS, drawCards, W, H, R, PAD_X, PAD_W } = require('./core.js');
const power = id => POWERS.find(p => p.id === id);
assert.equal(POWERS.length,15);
assert.equal(POWERS.filter(p => p.tier === 'normal').length,6);
for (let i=0;i<1000;i++) {
  const cards=drawCards();
  assert.equal(cards.length,3);
  assert.equal(new Set(cards.map(c=>c.id)).size,3);
}
for (const p of POWERS) {
  const g=new Game({power:p});
  if (['pulse','fireball'].includes(p.id)) g.serve=0;
  assert.equal(g.activate(),true,p.id);
  assert.equal(g.activate(),false,p.id+' cooldown');
}
{
  const events=[];
  const g=new Game({power:power('fireball'),onEvent:(type,e)=>events.push({type,e})});
  assert.equal(g.activate(),false,'cannot launch during a serve');
  g.serve=0;g.cpuY=g.playerY;
  assert.equal(g.activate(),true);
  assert.equal(g.fireballs.length,1);
  // Hold the CPU in the shot path for a deterministic direct hit.
  for(let i=0;i<180 && g.fireballs.length;i++) { g.cpuY=g.playerY;g.step(1/120); }
  assert.equal(g.fireballs.length,0);
  assert.ok(events.some(e=>e.type==='fireImpact' && e.e.hit));
  assert.ok(g.effect('scorch'));
}
{
  const g=new Game({power:power('limitless')});
  let domains=0;
  g.emit = type => { if (type === 'domain') domains++; };
  g.activate(); g.serve=0;
  for (let i=0;i<5;i++) {
    g.ball={x:R+3,y:10,vx:-400,vy:0}; g.step(1/120);
  }
  assert.equal(g.blocks,5);
  assert.equal(g.domainReady,true);
  assert.equal(g.activate(),true);
  assert.equal(domains,1);
  assert.equal(g.domainReady,false);
  assert.equal(g.blocks,0);
}
{
  const g=new Game({random:()=>.5});
  g.serve=0;
  g.ball={x:PAD_X+PAD_W+R+1,y:H/2,vx:-400,vy:0};
  g.step(1/120);
  assert.ok(g.ball.vx>0,'player paddle returns ball');
  g.ball={x:W+R-1,y:H/2,vx:400,vy:0}; g.step(1/120);
  assert.equal(g.playerScore,1);
  for (let i=0;i<6;i++) g.score(true);
  assert.equal(g.over,true);
}
console.log('Pong core tests passed');
