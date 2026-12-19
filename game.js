(function () {
  'use strict';
  const { W,H,PAD_X,PAD_W,BASE_H,R,TIERS,drawCards,Game,clamp } = PongCore;
  const $ = id => document.getElementById(id);
  const palette = ['#54e8ef','#fa70b8','#ffd27b','#a48bff','#68ef9b','#ff875e','#edf5ff'];
  const defaults = { music:true, sfx:true, particles:true, reduced:false, volume:45, color:palette[0], style:'neon', trail:true, difficulty:'medium', mode:'normal' };
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem('super-pong-settings') || '{}') }; } catch (_) {}
  if (!palette.includes(settings.color)) settings.color = palette[0];
  if (!['classic','pixel','neon'].includes(settings.style)) settings.style = 'neon';
  if (!['easy','medium','hard'].includes(settings.difficulty)) settings.difficulty = 'medium';
  if (!['normal','power'].includes(settings.mode)) settings.mode = 'normal';
  settings.volume = clamp(Number(settings.volume) || 0, 0, 100);
  const save = () => { try { localStorage.setItem('super-pong-settings', JSON.stringify(settings)); } catch (_) {} };
  const audio = new ArcadeAudio(settings);
  document.addEventListener('pointerdown', () => audio.unlock(), { capture:true, once:true });
  document.addEventListener('keydown', () => audio.unlock(), { capture:true, once:true });
  let mode = 'lobby', game = null, keys = new Set(), pointer = null, particles = [], rings = [], trail = [];
  let banner = '', bannerTime = 0, domainTime = 0, last = 0, accumulator = 0, visualTime = 0;
  const court = $('court'), ctx = court.getContext('2d'), preview = $('preview'), pctx = preview.getContext('2d');
  function fitCanvas(canvas, c, w, h) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w*ratio) || canvas.height !== Math.round(h*ratio)) {
      canvas.width = Math.round(w*ratio); canvas.height = Math.round(h*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);
  }
  function sound(name) { audio.effect(name); }
  function hide(el, value) { el.classList.toggle('hidden', value); }
  function setLobby(setup=false) {
    mode = 'lobby'; game = null; keys.clear(); pointer = null; accumulator = 0;
    particles = []; rings = []; trail = []; domainTime = 0;
    hide($('lobby'),false); hide($('match'),true); hide($('courtOverlay'),true);
    hide($('mainMenu'),setup); hide($('setupMenu'),!setup);
    (setup ? $('backMenu') : $('playButton')).focus({ preventScroll:true });
  }
  function updateChoices() {
    document.querySelectorAll('[data-mode]').forEach(b => {
      b.classList.toggle('selected', b.dataset.mode === settings.mode);
      b.setAttribute('aria-pressed', String(b.dataset.mode === settings.mode));
    });
    document.querySelectorAll('[data-difficulty]').forEach(b => {
      b.classList.toggle('selected', b.dataset.difficulty === settings.difficulty);
      b.setAttribute('aria-pressed', String(b.dataset.difficulty === settings.difficulty));
    });
    $('modeHint').textContent = settings.mode === 'power' ? 'Draw three random cards and choose one power for the match.' : 'Classic Pong with your customised paddle.';
  }
  function updateSettings() {
    $('musicSetting').checked = settings.music; $('sfxSetting').checked = settings.sfx;
    $('particleSetting').checked = settings.particles; $('motionSetting').checked = settings.reduced;
    $('volumeSetting').value = settings.volume; $('styleSetting').value = settings.style; $('trailSetting').checked = settings.trail;
    $('soundToggle').querySelector('span').textContent = settings.music ? 'Music on' : 'Music off';
    $('soundToggle').setAttribute('aria-pressed', String(settings.music));
    $('playerSwatch').style.background = settings.color;
    document.querySelectorAll('.swatch').forEach(b => {
      b.classList.toggle('selected', b.dataset.color === settings.color);
      b.setAttribute('aria-pressed', String(b.dataset.color === settings.color));
    });
    audio.update();
  }
  function changeSetting(key, value) { settings[key] = value; save(); updateSettings(); }
  $('playButton').onclick = () => { sound('select'); setLobby(true); };
  $('backMenu').onclick = () => { sound('select'); setLobby(false); };
  $('homeBrand').onclick = () => {
    if (mode !== 'lobby') pause();
    else setLobby(false);
  };
  $('settingsButton').onclick = () => { sound('select'); $('settingsDialog').showModal(); };
  $('customButton').onclick = () => { sound('select'); $('customDialog').showModal(); };
  $('soundToggle').onclick = () => { changeSetting('music', !settings.music); sound('select'); };
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => $(b.dataset.close).close());
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { changeSetting('mode', b.dataset.mode); updateChoices(); sound('select'); });
  document.querySelectorAll('[data-difficulty]').forEach(b => b.onclick = () => { changeSetting('difficulty', b.dataset.difficulty); updateChoices(); sound('select'); });
  for (const [id,key] of [['musicSetting','music'],['sfxSetting','sfx'],['particleSetting','particles'],['motionSetting','reduced'],['trailSetting','trail']]) {
    $(id).onchange = e => changeSetting(key, e.target.checked);
  }
  $('volumeSetting').oninput = e => changeSetting('volume', Number(e.target.value));
  $('styleSetting').onchange = e => changeSetting('style', e.target.value);
  palette.forEach(color => {
    const b = document.createElement('button'); b.className = 'swatch'; b.dataset.color = color;
    b.style.setProperty('--swatch',color); b.setAttribute('aria-label', 'Paddle colour '+color);
    b.onclick = () => { changeSetting('color',color); sound('select'); }; $('swatches').append(b);
  });
  updateSettings(); updateChoices();

  function createGame(power=null) {
    game = new Game({ difficulty:settings.difficulty, power, onEvent:handleEvent });
    particles = []; rings = []; trail = []; banner = ''; bannerTime = 0; domainTime = 0;
    accumulator = 0; pointer = null; keys.clear();
  }
  function startMatch() {
    hide($('lobby'),true); hide($('match'),false); createGame();
    $('matchLabel').textContent = (settings.mode === 'power' ? 'Super Power' : 'Normal') + ' / ' + settings.difficulty[0].toUpperCase()+settings.difficulty.slice(1);
    hide($('powerStatus'), settings.mode !== 'power'); updateHud();
    if (settings.mode === 'power') { mode = 'cards'; showCards(); }
    else { mode = 'playing'; hide($('courtOverlay'),true); }
  }
  $('startButton').onclick = () => { sound('select'); startMatch(); };
  function overlay(content) {
    $('courtOverlay').innerHTML = content; hide($('courtOverlay'),false);
    const first = $('courtOverlay').querySelector('button'); if (first) first.focus({ preventScroll:true });
  }
  function showCards() {
    const cards = drawCards();
    overlay('<div class="eyebrow">SUPER POWER / CARD DRAW</div><h2>Choose your power</h2><p>Pick one of three randomly drawn cards for this match.</p><div class="card-row"></div><button class="back" id="cancelCards">‹ &nbsp; Back to menu</button>');
    cards.forEach((p,i) => {
      const b = document.createElement('button'); b.className = 'power-card'; b.style.setProperty('--rarity',TIERS[p.tier].color);
      b.innerHTML = '<span class="rarity">'+TIERS[p.tier].label.toUpperCase()+'</span><strong>'+p.name+'</strong><small>'+p.desc+'</small><span class="card-key">KEY '+(i+1)+' / SELECT</span>';
      b.onclick = () => {
        sound('power'); game.power = p; mode = 'playing'; hide($('courtOverlay'),true);
        announce(p.name.toUpperCase()+' EQUIPPED'); updateHud();
      };
      $('courtOverlay').querySelector('.card-row').append(b);
    });
    $('cancelCards').onclick = () => setLobby(true);
    $('courtOverlay').querySelector('.power-card').focus({ preventScroll:true });
  }
  function pause() {
    if (mode === 'cards') { setLobby(true); return; }
    if (mode !== 'playing') return;
    mode = 'paused'; keys.clear(); pointer = null; accumulator = 0;
    overlay('<div class="eyebrow">MATCH PAUSED</div><h2>Paused</h2><div class="overlay-actions"><button class="start-button" id="resumeMatch">Resume</button><button class="small-button" id="quitMatch">Main menu</button></div>');
    $('resumeMatch').onclick = resume;
    $('quitMatch').onclick = () => { sound('select'); setLobby(false); };
  }
  function resume() { mode = 'playing'; hide($('courtOverlay'),true); accumulator = 0; sound('select'); }
  $('pauseButton').onclick = pause;
  $('activatePower').onclick = () => { if (mode === 'playing' && game) game.activate(); };
  function announce(text) { banner = text; bannerTime = 1.3; }
  function updateHud() {
    if (!game) return;
    $('playerScore').textContent = game.playerScore; $('aiScore').textContent = game.cpuScore;
    $('roundLabel').textContent = 'RALLY '+String(game.rally).padStart(2,'0');
    if (game.power) {
      const name = game.domainReady ? 'Domain Expansion · Ready' : game.power.name + (game.cooldown > 0 ? ' · '+Math.ceil(game.cooldown)+'s' : ' · Ready');
      $('powerText').textContent = name + (game.power.id === 'limitless' ? ' · Blocks '+Math.min(game.blocks,5)+'/5' : '');
      $('activatePower').disabled = mode !== 'playing' || (game.cooldown > 0 && !game.domainReady);
    }
  }
  function burst(x,y,color,count=24) {
    if (!settings.particles) return;
    for (let i=0;i<count;i++) {
      const a = Math.random()*Math.PI*2, speed = 45+Math.random()*230, life = .3+Math.random()*.65;
      particles.push({ x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life,max:life,color,size:2+Math.random()*4 });
    }
    if (particles.length > 650) particles.splice(0,particles.length-650);
  }
  function ring(x,y,color) { if (settings.particles) rings.push({ x,y,color,life:.48,max:.48 }); }
  function handleEvent(type,e) {
    sound(type);
    if (type === 'hit' || type === 'wall' || type === 'block') {
      const color = type === 'wall' ? '#a5bde7' : e.player === false ? '#fa70b8' : settings.color;
      burst(e.x,e.y,color,type === 'block' ? 40 : 12); ring(e.x,e.y,color);
    }
    if (type === 'score') {
      const color = e.player ? settings.color : '#fa70b8';
      burst(e.x,e.y,color,90); ring(e.x,e.y,color); announce(e.player ? 'PLAYER SCORES' : 'CPU SCORES'); updateHud();
    }
    if (type === 'power') { announce(game.power.name.toUpperCase()); burst(PAD_X,game.playerY,settings.color,36); }
    if (type === 'domain') { domainTime = 7; announce('DOMAIN EXPANSION'); burst(W/2,H/2,'#ffd27b',90); }
    if (type === 'block' && game.domainReady) announce('DOMAIN READY · PRESS SPACE');
    if (type === 'over') {
      mode = 'over'; keys.clear(); pointer = null;
      overlay('<div class="eyebrow">MATCH COMPLETE</div><h2>'+(e.player ? 'Victory' : 'CPU wins')+'</h2><p>'+game.playerScore+' – '+game.cpuScore+'</p><div class="overlay-actions"><button class="start-button" id="rematch">Rematch</button><button class="small-button" id="endMenu">Main menu</button></div>');
      $('rematch').onclick = startMatch; $('endMenu').onclick = () => setLobby(false);
    }
  }
  window.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    if (mode === 'cards' && ['1','2','3'].includes(e.key)) {
      e.preventDefault(); $('courtOverlay').querySelectorAll('.power-card')[Number(e.key)-1]?.click(); return;
    }
    if (e.key === 'Escape') {
      if (mode === 'playing') pause(); else if (mode === 'paused') resume(); else if (mode === 'cards' || mode === 'over') setLobby(false);
      return;
    }
    if (mode !== 'playing') return;
    const k = e.key.toLowerCase();
    if (['w','s','arrowup','arrowdown'].includes(k)) { e.preventDefault(); keys.add(k); pointer = null; }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) game.activate(); }
  });
  window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => { keys.clear(); pointer = null; });
  document.addEventListener('visibilitychange', () => { audio.update(); if (document.hidden && mode === 'playing') pause(); });
  function pointerMove(e) {
    if (mode !== 'playing') return;
    const r = court.getBoundingClientRect(); pointer = clamp((e.clientY-r.top)/r.height*H,0,H);
    if (e.pointerType === 'touch') e.preventDefault();
  }
  court.addEventListener('pointermove', pointerMove);
  court.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') court.setPointerCapture(e.pointerId); pointerMove(e); });
  court.addEventListener('pointerup', e => { if (e.pointerType === 'touch') pointer = null; });
  court.addEventListener('pointercancel', () => { pointer = null; });

  function line(c,x1,y1,x2,y2,color,width=1) {
    c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
  }
  function circle(c,x,y,r,color) { c.fillStyle=color; c.beginPath(); c.arc(x,y,Math.max(.01,r),0,Math.PI*2); c.fill(); }
  function poly(c,points,color) {
    c.fillStyle=color; c.beginPath(); points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath(); c.fill();
  }
  function rounded(c,x,y,w,h,r,color) {
    c.fillStyle=color; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  }
  function glow(c,color,blur,fn) { c.save(); c.shadowColor=color; c.shadowBlur=blur; fn(); c.restore(); }
  const stars = Array.from({length:95},(_,i) => ({ x:((i*137.51)%761), y:((i*i*19.37+37)%490), r:i%7===0 ? 1.8 : .8 }));
  function drawPreview(t) {
    fitCanvas(preview,pctx,760,490); const c=pctx;
    const bg=c.createLinearGradient(0,0,0,490); bg.addColorStop(0,'#10192e'); bg.addColorStop(.55,'#132744'); bg.addColorStop(1,'#0b1325');
    c.fillStyle=bg; c.fillRect(0,0,760,490);
    stars.forEach((s,i) => circle(c,s.x,s.y,s.r,'rgba(165,217,255,'+(.2+.35*(.5+.5*Math.sin(t*.8+i)))+')'));
    const horizon=c.createRadialGradient(380,202,0,380,202,320); horizon.addColorStop(0,'#31b7da28'); horizon.addColorStop(1,'#31b7da00');
    c.fillStyle=horizon; c.fillRect(0,0,760,490);
    // Perspective court and its grid.
    poly(c,[[112,112],[648,112],[728,394],[32,394]],'#11263b');
    for (let i=0;i<=12;i++) {
      const a=i/12; line(c,112+536*a,112,32+696*a,394,'#5db6ce28');
    }
    for (let i=0;i<=9;i++) {
      const a=i/9, y=112+282*a*a, inset=80*a*a;
      line(c,112-inset,y,648+inset,y,'#5db6ce35');
    }
    glow(c,'#54e8ef',10,() => { line(c,112,112,32,394,'#54e8ef',2); line(c,32,394,728,394,'#54e8ef',2); });
    glow(c,'#fa70b8',10,() => { line(c,648,112,728,394,'#fa70b8',2); line(c,112,112,648,112,'#779bbc',1); });
    c.setLineDash([8,12]); line(c,380,112,380,394,'#92c6df99',2); c.setLineDash([]);
    const sway=Math.sin(t*.8)*20;
    glow(c,settings.color,24,() => {
      poly(c,[[90,228+sway],[108,221+sway],[108,305+sway],[90,314+sway]],settings.color);
      poly(c,[[108,221+sway],[116,224+sway],[116,301+sway],[108,305+sway]],'#278f9d');
    });
    glow(c,'#fa70b8',24,() => {
      poly(c,[[650,177-sway],[668,183-sway],[668,255-sway],[650,250-sway]],'#fa70b8');
      poly(c,[[642,180-sway],[650,177-sway],[650,250-sway],[642,247-sway]],'#a63e81');
    });
    const bx=385+Math.sin(t*1.35)*100, by=224+Math.cos(t*1.35)*32;
    for (let i=12;i>=1;i--) {
      const a=i/12; circle(c,bx-a*75,by+a*26,7*(1-a)+1,'rgba(84,232,239,'+(1-a)*.5+')');
    }
    glow(c,'#aefaff',24,() => circle(c,bx,by,8,'#e6ffff'));
    c.fillStyle='#8da8c5'; c.font='bold 11px Consolas, monospace'; c.textAlign='left';
    c.fillText('P1',48,425); c.textAlign='right'; c.fillText('CPU',711,425);
    c.textAlign='center'; c.fillStyle='#a9c8db'; c.font='bold 12px Consolas, monospace'; c.fillText('◈  SUPER PONG  ◈',380,457);
    for (let y=0;y<490;y+=4) line(c,0,y,760,y,'#00000012');
  }
  function paddle(c,x,y,h,color,style) {
    const top=y-h/2;
    glow(c,color,style === 'neon' ? 20 : 7,() => {
      if (style === 'pixel') {
        c.fillStyle=color; c.fillRect(x,top+4,PAD_W,h-8); c.fillRect(x+3,top,PAD_W-6,h);
      } else rounded(c,x,top,PAD_W,h,style === 'classic' ? 3 : 7,color);
    });
    if (style === 'neon') rounded(c,x+4,top+8,3,h-16,2,'#ffffffa0');
  }
  function drawDomain(c,t) {
    const elapsed=7-t, alpha=Math.min(1,elapsed*2,t*1.5);
    c.save(); c.globalAlpha=alpha*.86;
    const x=W*.52,y=H/2, g=c.createRadialGradient(x,y,15,x,y,540);
    g.addColorStop(0,'#02040c'); g.addColorStop(.19,'#030716'); g.addColorStop(.26,'#a6dfff');
    g.addColorStop(.32,'#33476c'); g.addColorStop(.53,'#10172e'); g.addColorStop(1,'#10122a');
    c.fillStyle=g; c.fillRect(0,0,W,H);
    for (let i=0;i<45;i++) {
      const radius=92+(i*19%290), a=i*2.4+(settings.reduced ? 0 : elapsed)*(i%2 ? .35 : -.25);
      c.strokeStyle=i%5===0 ? '#e6d69a99' : '#a7d9ff66'; c.lineWidth=1+i%4;
      c.beginPath(); c.ellipse(x,y,radius*1.45,radius*.62,-.2,a,a+.22+(i%4)*.12); c.stroke();
    }
    for (let i=0;i<140;i++) {
      const a=i*2.399+(settings.reduced ? 0 : elapsed)*.25, r=90+(i*53%440);
      circle(c,x+Math.cos(a)*r*1.4,y+Math.sin(a)*r*.7,1+i%3,'#c5e6ff88');
    }
    circle(c,x,y,57,'#02040a'); c.restore();
  }
  function drawCourt() {
    fitCanvas(court,ctx,W,H); const c=ctx;
    const bg=c.createLinearGradient(0,0,W,H); bg.addColorStop(0,'#10263a'); bg.addColorStop(.5,'#0c1527'); bg.addColorStop(1,'#281a33');
    c.fillStyle=bg; c.fillRect(0,0,W,H);
    for (let x=0;x<=W;x+=40) line(c,x,0,x,H,'#a1c6e00b');
    for (let y=0;y<=H;y+=40) line(c,0,y,W,y,'#a1c6e00b');
    c.setLineDash([10,15]); line(c,W/2,0,W/2,H,'#94b8d34d',2); c.setLineDash([]);
    line(c,0,1,W,1,'#54e8ef55',2); line(c,0,H-1,W,H-1,'#fa70b855',2);
    c.strokeStyle='#7595bc30'; c.lineWidth=2; c.beginPath(); c.arc(W/2,H/2,65,0,Math.PI*2); c.stroke();
    if (!game) return;
    if (domainTime > 0) drawDomain(c,domainTime);
    if (game.effect('barrier') || game.effect('shield')) {
      const x=game.effect('barrier') ? 9 : 14;
      glow(c,settings.color,18,() => line(c,x,0,x,H,settings.color,3));
      for (let y=0;y<H;y+=25) line(c,x,y,x+10,y+12,settings.color+'77',1);
    }
    if (game.effect('echo')) paddle(c,PAD_X,H-game.playerY,BASE_H,settings.color+'99','classic');
    paddle(c,PAD_X,game.playerY,game.paddleHeight,settings.color,settings.style);
    paddle(c,W-PAD_X-PAD_W,game.cpuY,BASE_H,'#fa70b8','neon');
    const b=game.ball;
    if (settings.trail && !settings.reduced && game.serve <= 0) {
      trail.forEach((p,i) => {
        const a=(i+1)/trail.length; circle(c,p.x,p.y,R*a*.8,'rgba(158,244,255,'+(a*.33)+')');
      });
    }
    glow(c,'#9dfaff',18,() => circle(c,b.x,b.y,R,'#e7ffff'));
    rings.forEach(r => {
      const a=r.life/r.max; c.globalAlpha=a; c.strokeStyle=r.color; c.lineWidth=2;
      c.beginPath(); c.arc(r.x,r.y,8+(1-a)*46,0,Math.PI*2); c.stroke(); c.globalAlpha=1;
    });
    particles.forEach(p => {
      c.globalAlpha=p.life/p.max; c.fillStyle=p.color; c.fillRect(p.x,p.y,p.size,p.size); c.globalAlpha=1;
    });
    if ((bannerTime > 0 || game.serve > 0) && mode === 'playing') {
      const text = bannerTime > 0 ? banner : 'READY';
      c.font='bold 20px Consolas, monospace'; c.textAlign='center'; c.textBaseline='middle';
      const width=c.measureText(text).width+32;
      rounded(c,(W-width)/2,30,width,36,8,'#101a2cdd'); c.fillStyle='#dbf7ff'; c.fillText(text,W/2,48);
      c.textBaseline='alphabetic';
    }
    for (let y=0;y<H;y+=4) line(c,0,y,W,y,'#00000012');
  }
  function updateEffects(dt) {
    particles.forEach(p => { p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=Math.pow(.12,dt); p.vy*=Math.pow(.12,dt); p.life-=dt; });
    particles=particles.filter(p=>p.life>0); rings.forEach(r=>r.life-=dt); rings=rings.filter(r=>r.life>0);
    bannerTime=Math.max(0,bannerTime-dt); domainTime=Math.max(0,domainTime-dt);
  }
  function frame(now) {
    const dt=last ? Math.min(.05,(now-last)/1000) : 0; last=now;
    if (!settings.reduced) visualTime+=dt;
    if (mode === 'lobby') drawPreview(visualTime);
    else if (game) {
      if (mode === 'playing') {
        accumulator+=dt;
        const tick=1/120;
        while (accumulator >= tick && mode === 'playing') {
          const up=keys.has('w') || keys.has('arrowup'), down=keys.has('s') || keys.has('arrowdown');
          game.step(tick,{ direction:Number(down)-Number(up), target:pointer });
          updateEffects(tick); accumulator-=tick;
        }
        if (game.serve <= 0 && settings.trail) {
          trail.push({ x:game.ball.x,y:game.ball.y }); if (trail.length>13) trail.shift();
        } else trail=[];
        updateHud();
      }
      drawCourt();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
