(function (root) {
  'use strict';
  const W = 960, H = 520, PAD_X = 30, PAD_W = 14, BASE_H = 94, R = 7;
  const TIERS = {
    normal: { label: 'Normal', color: '#65dce9', weight: 60 },
    rare: { label: 'Rare', color: '#709dff', weight: 25 },
    epic: { label: 'Epic', color: '#d087ff', weight: 12 },
    legendary: { label: 'Legendary', color: '#ffd27b', weight: 3 }
  };
  const POWERS = [
    { id:'rush', name:'Quickstep', tier:'normal', desc:'Move your paddle faster for 8 seconds.', cooldown:14 },
    { id:'wide', name:'Wide Angle', tier:'normal', desc:'Grow your paddle for 8 seconds.', cooldown:16 },
    { id:'slow', name:'Slow Field', tier:'normal', desc:'Slow the ball for 6 seconds.', cooldown:15 },
    { id:'rebound', name:'Rebound', tier:'normal', desc:'Return the ball faster for 8 seconds.', cooldown:14 },
    { id:'shield', name:'Second Chance', tier:'normal', desc:'Block one missed ball at your goal.', cooldown:20 },
    { id:'precision', name:'Precision', tier:'normal', desc:'Aim returns sharply with paddle position for 8 seconds.', cooldown:16 },
    { id:'stasis', name:'Stasis', tier:'rare', desc:'Freeze the ball for one second.', cooldown:16 },
    { id:'gravity', name:'Gravity Well', tier:'rare', desc:'Slow the ball near your side for 10 seconds.', cooldown:18 },
    { id:'overdrive', name:'Overdrive', tier:'rare', desc:'Supercharge returns and movement for 8 seconds.', cooldown:18 },
    { id:'echo', name:'Echo Paddle', tier:'epic', desc:'A mirrored second paddle guards your side for 10 seconds.', cooldown:22 },
    { id:'pulse', name:'Pulse', tier:'epic', desc:'Send the ball toward the CPU at high speed.', cooldown:18 },
    { id:'mirage', name:'Mirage', tier:'epic', desc:'Disrupt the CPU’s tracking for 9 seconds.', cooldown:20 },
    { id:'fireball', name:'Super Fireball', tier:'epic', desc:'Launch a blazing orb from your paddle. A direct hit briefly slows the CPU.', cooldown:14 },
    { id:'limitless', name:'Limitless', tier:'legendary', desc:'Guard your whole side for 10 seconds. Block 5 times to unlock Domain Expansion.', cooldown:16 },
    { id:'singularity', name:'Singularity', tier:'legendary', desc:'Slow the ball and expand your paddle for 10 seconds.', cooldown:22 }
  ];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function drawCards(random = Math.random) {
    const pool = POWERS.slice(), cards = [];
    while (cards.length < 3) {
      const tiers = Object.keys(TIERS).filter(t => pool.some(p => p.tier === t));
      let roll = random() * tiers.reduce((n,t) => n + TIERS[t].weight, 0);
      let tier = tiers[tiers.length - 1];
      for (const t of tiers) { roll -= TIERS[t].weight; if (roll < 0) { tier = t; break; } }
      const candidates = pool.filter(p => p.tier === tier);
      const card = candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
      cards.push(card); pool.splice(pool.indexOf(card), 1);
    }
    return cards;
  }
  class Game {
    constructor({ difficulty='medium', power=null, random=Math.random, onEvent=()=>{} } = {}) {
      this.difficulty = difficulty; this.power = power; this.random = random; this.emit = onEvent;
      this.playerY = H/2; this.cpuY = H/2; this.playerScore = 0; this.cpuScore = 0;
      this.rally = 1; this.time = 0; this.effects = {}; this.cooldown = 0;
      this.blocks = 0; this.domainReady = false; this.over = false; this.targetY = null; this.fireballs = [];
      this.ball = { x:W/2, y:H/2, vx:0, vy:0 }; this.serve = 1; this.serveDir = 1;
    }
    effect(name) { return (this.effects[name] || 0) > 0; }
    get paddleHeight() {
      return (this.effect('wide') || this.effect('singularity')) ? 155 : BASE_H;
    }
    activate() {
      if (!this.power || this.over) return false;
      if (this.power.id === 'limitless' && this.domainReady) {
        this.domainReady = false; this.blocks = 0; this.effects.domain = 7; this.effects.barrier = 7;
        this.cooldown = this.power.cooldown; this.emit('domain', {}); return true;
      }
      if (this.cooldown > 0) return false;
      const id = this.power.id;
      if (id === 'pulse') {
        if (this.serve > 0) return false;
        this.ball.vx = 650; this.ball.vy = (this.random() - .5) * 270;
      } else if (id === 'fireball') {
        if (this.serve > 0) return false;
        this.fireballs.push({ x:PAD_X+PAD_W+16, y:this.playerY, vx:820, age:0 });
        this.emit('fireLaunch', { x:PAD_X+PAD_W+16, y:this.playerY });
      } else if (id === 'limitless') this.effects.barrier = 10;
      else if (id === 'shield') this.effects.shield = 60;
      else {
        const durations = { rush:8, wide:8, slow:6, rebound:8, precision:8, stasis:1, gravity:10, overdrive:8, echo:10, mirage:9, singularity:10 };
        this.effects[id] = durations[id];
      }
      this.cooldown = this.power.cooldown; this.emit('power', { id }); return true;
    }
    serveBall() {
      const angle = (this.random() * .9 + .2) * (this.random() < .5 ? -1 : 1);
      this.ball.x = W/2; this.ball.y = H/2;
      this.ball.vx = Math.cos(angle) * 335 * this.serveDir;
      this.ball.vy = Math.sin(angle) * 335;
      this.emit('serve', {});
    }
    score(player) {
      if (player) this.playerScore++; else this.cpuScore++;
      this.emit('score', { player, x:this.ball.x, y:this.ball.y });
      if (this.playerScore >= 7 || this.cpuScore >= 7) {
        this.over = true; this.emit('over', { player }); return;
      }
      this.rally++; this.serve = 1.05; this.serveDir = player ? -1 : 1; this.fireballs = [];
      this.ball.x = W/2; this.ball.y = H/2; this.ball.vx = this.ball.vy = 0;
    }
    block(kind) {
      this.blocks++;
      if (this.power && this.power.id === 'limitless' && this.effect('barrier') && this.blocks >= 5) this.domainReady = true;
      this.emit('block', { kind, x:this.ball.x, y:this.ball.y, blocks:this.blocks });
    }
    bounce(player, center, height) {
      const b = this.ball, offset = clamp((b.y - center)/(height/2), -1, 1);
      const speed = clamp(Math.hypot(b.vx, b.vy) * 1.055 * (player && this.effect('rebound') ? 1.23 : 1) * (player && this.effect('overdrive') ? 1.2 : 1), 330, 760);
      const angle = offset * (player && this.effect('precision') ? 1.13 : .88);
      b.vx = Math.cos(angle) * speed * (player ? 1 : -1); b.vy = Math.sin(angle) * speed;
      b.x = player ? PAD_X + PAD_W + R + .5 : W - PAD_X - PAD_W - R - .5;
      this.emit('hit', { player, x:b.x, y:b.y });
    }
    step(dt, input={}) {
      if (this.over) return;
      this.time += dt; this.cooldown = Math.max(0, this.cooldown - dt);
      for (const k of Object.keys(this.effects)) this.effects[k] = Math.max(0, this.effects[k] - dt);
      const ph = this.paddleHeight;
      const moveSpeed = 420 * (this.effect('rush') || this.effect('overdrive') ? 1.65 : 1);
      if (input.target != null) this.playerY += clamp(input.target - this.playerY, -moveSpeed*dt, moveSpeed*dt);
      else this.playerY += (input.direction || 0) * moveSpeed * dt;
      this.playerY = clamp(this.playerY, ph/2, H-ph/2);
      const ai = { easy:[230, .42, 48], medium:[315, .25, 24], hard:[405, .12, 10] }[this.difficulty] || [315,.25,24];
      const b = this.ball;
      let target = H/2;
      if (b.vx > 0) {
        const travel = Math.max(0, (W-PAD_X-PAD_W-R-b.x)/b.vx);
        const span = H-2*R, raw = b.y-R + b.vy*travel;
        const folded = ((raw % (2*span)) + 2*span) % (2*span);
        target = R + (folded > span ? 2*span-folded : folded);
      }
      target += Math.sin(this.time / ai[1]) * ai[2];
      if (this.effect('mirage')) target = H-target;
      const cpuSpeed = ai[0] * (this.effect('scorch') ? .25 : 1);
      this.cpuY = clamp(this.cpuY + clamp(target-this.cpuY, -cpuSpeed*dt, cpuSpeed*dt), BASE_H/2, H-BASE_H/2);
      this.fireballs = this.fireballs.filter(f => {
        const oldX = f.x; f.x += f.vx*dt; f.age += dt;
        const face = W-PAD_X-PAD_W, hit = oldX+15 < face && f.x+15 >= face && Math.abs(f.y-this.cpuY) <= BASE_H/2+15;
        if (hit || f.x >= W-12) {
          if (hit) this.effects.scorch = 1.6;
          this.emit('fireImpact', { x:hit ? face : W-12, y:f.y, hit });
          return false;
        }
        return true;
      });
      if (this.serve > 0) {
        this.serve -= dt;
        if (this.serve <= 0) this.serveBall();
        return;
      }
      if (this.effect('stasis')) return;
      const factor = (this.effect('slow') || this.effect('singularity') || (this.effect('gravity') && b.x < W*.48)) ? .63 : 1;
      const oldX = b.x;
      b.x += b.vx * dt * factor; b.y += b.vy * dt * factor;
      if (b.y < R || b.y > H-R) {
        b.y = clamp(b.y, R, H-R); b.vy *= -1; this.emit('wall', { x:b.x, y:b.y });
      }
      if (b.vx < 0 && oldX-R >= PAD_X+PAD_W && b.x-R <= PAD_X+PAD_W) {
        if (Math.abs(b.y-this.playerY) <= ph/2+R) this.bounce(true, this.playerY, ph);
        else if (this.effect('echo') && Math.abs(b.y-(H-this.playerY)) <= BASE_H/2+R) this.bounce(true, H-this.playerY, BASE_H);
      }
      if (b.vx > 0 && oldX+R <= W-PAD_X-PAD_W && b.x+R >= W-PAD_X-PAD_W && Math.abs(b.y-this.cpuY) <= BASE_H/2+R) this.bounce(false, this.cpuY, BASE_H);
      if (b.vx < 0 && b.x < R+4 && (this.effect('barrier') || this.effect('shield'))) {
        const barrier = this.effect('barrier');
        if (!barrier) this.effects.shield = 0;
        b.x = R+5; b.vx = Math.abs(b.vx); this.block(barrier ? 'barrier' : 'shield');
      }
      if (b.x < -R) this.score(false);
      else if (b.x > W+R) this.score(true);
    }
  }
  const api = { W,H,PAD_X,PAD_W,BASE_H,R,TIERS,POWERS,clamp,drawCards,Game };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PongCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
