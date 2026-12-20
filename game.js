(function () {
  'use strict';
  const { W,H,PAD_X,PAD_W,BASE_H,R,GOAL_H,GOAL_TOP,TIERS,POWERS,drawCards,Game,clamp } = PongCore;
  const $ = id => document.getElementById(id);
  const palette = ['#54e8ef','#fa70b8','#ffd27b','#a48bff','#68ef9b','#ff875e','#edf5ff'];
  const defaults = { music:true, sfx:true, particles:true, reduced:false, volume:45, color:palette[0], style:'neon', trail:true, difficulty:'medium', mode:'normal', drawStyle:'random' };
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
  let banner = '', bannerTime = 0, domainTime = 0, last = 0, accumulator = 0, visualTime = 0, explosions = [], scoreWaves = [], paddleTrail = [];
  let session=null,chargeHeld=false,scanPattern=null,meteorImpact=false;
  const roomLink=new PongRoomLink.RoomLink({
    status:roomStatus,connected:roomConnected,message:roomMessage,disconnected:roomDisconnected
  });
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
  function setText(id,value){const el=$(id);if(el.textContent!==String(value))el.textContent=value;}
  function setLobby(setup=false) {
    if(session||roomLink.role){session=null;roomLink.close();}
    mode = 'lobby'; game = null; keys.clear(); pointer = null; accumulator = 0;chargeHeld=false;
    particles = []; rings = []; trail = []; domainTime = 0; explosions = []; scoreWaves = []; paddleTrail = [];
    hide($('lobby'),false); hide($('match'),true); hide($('courtOverlay'),true); hide($('skipReplay'),true);
    hide($('mainMenu'),setup); hide($('setupMenu'),!setup);
    hide($('roomMenu'),true);
    $('pauseButton').textContent='Ⅱ   Pause';
    $('opponentLabel').textContent='CPU';
    (setup ? $('backMenu') : $('playButton')).focus({ preventScroll:true });
  }
  function updateChoices() {
    hide($('drawOptions'), settings.mode !== 'power');
    document.querySelectorAll('[data-draw]').forEach(b => {
      b.classList.toggle('selected', b.dataset.draw === settings.drawStyle);
      b.setAttribute('aria-pressed', String(b.dataset.draw === settings.drawStyle));
    });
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
  document.querySelectorAll('[data-draw]').forEach(b => b.onclick = () => { changeSetting('drawStyle', b.dataset.draw); updateChoices(); sound('select'); });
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
    meteorImpact=false;
    const GameType=session?.role==='host'?PongRoomsCore.RoomGame:(!session&&settings.mode==='power'?PongRoomsCore.CpuGame:Game);
    game = new GameType({ difficulty:settings.difficulty, power, onEvent:dispatch });
    particles = []; rings = []; trail = []; banner = ''; bannerTime = 0; domainTime = 0; explosions = []; scoreWaves = []; paddleTrail = [];
    accumulator = 0; pointer = null; keys.clear();
  }
  function startMatch() {
    hide($('lobby'),true); hide($('match'),false); createGame();
    $('matchLabel').textContent = (settings.mode === 'power' ? 'Super Power' : 'Normal') + ' / ' + settings.difficulty[0].toUpperCase()+settings.difficulty.slice(1);
    if(!session&&game.guest?.power)$('matchLabel').textContent+=' · CPU: '+game.guest.power.name;
    hide($('powerStatus'), settings.mode !== 'power'); updateHud();
    if (settings.mode === 'power') { mode = 'cards'; showCards(); }
    else { mode = 'playing'; hide($('courtOverlay'),true); }
  }
  $('startButton').onclick = () => { sound('select'); startMatch(); };
  $('onlineButton').onclick=()=>{
    hide($('setupMenu'),true);hide($('roomMenu'),false);
    $('roomModeHint').textContent='Create a '+(settings.mode==='power'?'Super Power':'Normal')+' room, or join a friend’s room.';
    resetRoomForm();$('createRoom').focus({preventScroll:true});
  };
  function resetRoomForm(){
    hide($('roomStatus'),true);hide($('cancelRoom'),true);hide($('roomActions'),false);$('roomCode').value='';
  }
  function roomStatus(text,state){
    if(session)return;
    $('roomStatus').textContent=text;$('roomStatus').classList.toggle('error',state==='error');
    hide($('roomStatus'),false);hide($('roomActions'),state!=='error');
    hide($('cancelRoom'),state==='error'||state==='connected');
  }
  $('createRoom').onclick=()=>roomLink.create();
  $('joinRoomForm').onsubmit=e=>{e.preventDefault();roomLink.join($('roomCode').value.trim());};
  $('cancelRoom').onclick=()=>{roomLink.close();resetRoomForm();};
  $('backRooms').onclick=()=>setLobby(true);
  function roomConnected(role){
    if(role==='host'){
      session={role,gameMode:settings.mode,started:false,localReady:false,remoteReady:false,events:[],remoteInput:{},remoteSeq:0,lastInput:0,sendTime:0};
      roomLink.send({type:'welcome',mode:session.gameMode});
      openOnlineMatch();
    }
  }
  function cleanInput(value={}){
    value=value||{};
    const x=Number.isFinite(value.x)?clamp(value.x,-1,1):0,y=Number.isFinite(value.y)?clamp(value.y,-1,1):0;
    const t=value.target;
    return {x,y,target:t&&Number.isFinite(t.x)&&Number.isFinite(t.y)?{x:clamp(t.x,0,W),y:clamp(t.y,0,H)}:null};
  }
  function openOnlineMatch(){
    hide($('lobby'),true);hide($('match'),false);createGame();
    $('opponentLabel').textContent='P2';
    $('matchLabel').textContent='Online / '+(session.gameMode==='power'?'Super Power':'Normal');
    $('pauseButton').textContent='Leave room';
    hide($('powerStatus'),session.gameMode!=='power');
    if(session.gameMode==='power'){mode='cards';showCards();}
    else readyOnline(null);
    updateHud();
  }
  function readyOnline(power){
    if(!session)return;
    game.power=power;session.localReady=true;mode='waiting';
    overlay('<div class="eyebrow">ONLINE ROOM</div><h2>Waiting for opponent</h2><p>Your match will start when both players are ready.</p>');
    if(session.role==='guest')roomLink.send({type:'ready',power:power?.id||null});
    else startOnlineWhenReady();
  }
  function startOnlineWhenReady(){
    if(!session||session.role!=='host'||!session.localReady||!session.remoteReady||session.started)return;
    session.started=true;roomLink.send({type:'start'});mode='playing';hide($('courtOverlay'),true);updateHud();
  }
  function roomMessage(msg){
    if(msg.type==='welcome'&&!session&&roomLink.role==='guest'){
      session={role:'guest',gameMode:msg.mode==='power'?'power':'normal',started:false,sendTime:0,target:null,prediction:new PongNet.Prediction()};
      openOnlineMatch();return;
    }
    if(!session)return;
    if(session.role==='host'){
      if(msg.type==='ready'){
        const p=POWERS.find(p=>p.id===msg.power);
        if(session.gameMode==='power'&&!p)return;
        game.guest.power=p||null;session.remoteReady=true;startOnlineWhenReady();
      } else if(msg.type==='command'&&session.started&&mode==='playing'&&Number.isSafeInteger(msg.seq)&&msg.seq>0){
        const input=cleanInput(msg.input);
        if(msg.seq>session.remoteSeq){
          session.remoteSeq=msg.seq;session.remoteInput=input;session.lastInput=performance.now();
        }
        if(msg.kind==='skip')game.finishCelebration();
        else if(msg.kind)game.guestAction(msg.kind,input);
      }
    } else if(msg.type==='start'){
      session.started=true;mode='playing';hide($('courtOverlay'),true);
    } else if(msg.type==='snapshot'&&session.started){
      if(!Number.isSafeInteger(msg.snapshotSeq))return;
      if(msg.snapshotSeq<=(session.lastSnapshot||0)){
        for(const ev of (msg.events||[])){
          const e={...PongRoomsCore.flipEvent(ev.e),side:1-(ev.e.side||0)};
          handleEvent(ev.type,e);
        }
        return;
      }
      session.lastSnapshot=msg.snapshotSeq;
      const view=PongRoomsCore.viewSnapshot(PongNet.unpack(msg.state),true);
      const old={cpu:game.cpu,ball:game.ball};
      PongRoomsCore.applySnapshot(game,view);
      session.prediction.reconcile(view,msg.ack||0);
      session.target={cpu:{...game.cpu},ball:{...game.ball},at:performance.now(),
        ballStopped:!!(view.celebration||view.serve>0||view.held||view.effects.stasis||view.opponentEffects?.stasis)};
      for(const k of ['cpu','ball']){
        if(old[k]&&Math.hypot(old[k].x-game[k].x,old[k].y-game[k].y)<120){
          game[k].x=old[k].x;game[k].y=old[k].y;
        }
      }
      const pos=session.prediction.position(0);if(pos)Object.assign(game.player,pos);
      for(const ev of (msg.events||[])){
        const e={...PongRoomsCore.flipEvent(ev.e),side:1-(ev.e.side||0)};
        handleEvent(ev.type,e);
      }
      updateHud();
    }
  }
  function roomDisconnected(text){
    if(!session){roomStatus(text,'error');return;}
    session=null;mode='disconnected';keys.clear();pointer=null;hide($('skipReplay'),true);
    overlay('<div class="eyebrow">ONLINE ROOM</div><h2>Connection ended</h2><p>'+text+'</p><div class="overlay-actions"><button class="start-button" id="disconnectBack">Main menu</button></div>');
    $('disconnectBack').onclick=()=>setLobby(false);
  }
  function leaveOnline(){session=null;roomLink.close();setLobby(false);}
  function dispatch(type,e={}){
    if(session?.role==='host'&&session.started)session.events.push({type,e:{...e}});
    handleEvent(type,e);
  }
  function action(kind){
    if(mode!=='playing'||!game)return;
    if(session?.role==='guest'){
      const cmd=session.prediction.command(movement(),kind);
      roomLink.send({type:'command',...cmd});return;
    }
    if(kind==='boost')game.startBoost(movement());
    if(kind==='catch')game.catchBall();
    if(kind==='power')game.activate();
    if(kind==='skip'){game.finishCelebration();updateHud();}
    if(kind==='chargeStart')game.beginCharge();
    if(kind==='chargeEnd')game.endCharge();
    if(kind==='chargeCancel')game.cancelCharge();
  }
  function startHold(){
    if(mode!=='playing'||game?.power?.id!=='zoltraak'||chargeHeld||game.cooldown>0||
      game.serve>0||game.playerRespawn>0||game.player.stun>0||game.opponentEffects?.domain)return;
    chargeHeld=true;action('chargeStart');
  }
  function endHold(cancel=false){
    if(!chargeHeld)return;
    chargeHeld=false;action(cancel?'chargeCancel':'chargeEnd');
  }
  function overlay(content) {
    $('courtOverlay').innerHTML = content; hide($('courtOverlay'),false);
    const first = $('courtOverlay').querySelector('button'); if (first) first.focus({ preventScroll:true });
  }
  function showCards() {
    const featured = ['fireball','zoltraak','dominion','cataclysm'].includes(settings.drawStyle)?POWERS.find(p=>p.id===settings.drawStyle):null;
    const cards = featured ? [featured, ...drawCards().filter(p=>p.id!==featured.id).slice(0,2)] : drawCards();
    overlay('<div class="eyebrow">SUPER POWER / CARD DRAW</div><h2>Choose your power</h2><p>'+(featured ? featured.name+' is featured in this draw.' : 'Pick one of three randomly drawn cards for this match.')+'</p><div class="card-row"></div><button class="back" id="cancelCards">‹ &nbsp; Back to menu</button>');
    cards.forEach((p,i) => {
      const b = document.createElement('button'); b.className = 'power-card'; b.dataset.power = p.id; b.style.setProperty('--rarity',TIERS[p.tier].color);
      b.innerHTML = '<span class="card-art" aria-hidden="true">'+cardArt(p.id)+'</span><span class="rarity">'+TIERS[p.tier].label.toUpperCase()+'</span><strong>'+p.name+'</strong><small>'+p.desc+'</small><span class="card-key">KEY '+(i+1)+' / SELECT</span>';
      b.onclick = () => {
        sound('power');
        if(session){readyOnline(p);return;}
        game.power = p; mode = 'playing'; hide($('courtOverlay'),true);
        announce(p.name.toUpperCase()+' EQUIPPED'); updateHud();
      };
      $('courtOverlay').querySelector('.card-row').append(b);
    });
    $('cancelCards').onclick = () => setLobby(true);
    $('courtOverlay').querySelector('.power-card').focus({ preventScroll:true });
  }
  function pause() {
    if(session){leaveOnline();return;}
    if (mode === 'cards') { setLobby(true); return; }
    if (mode !== 'playing') return;
    mode = 'paused'; keys.clear(); pointer = null; accumulator = 0; hide($('skipReplay'),true);
    overlay('<div class="eyebrow">MATCH PAUSED</div><h2>Paused</h2><div class="overlay-actions"><button class="start-button" id="resumeMatch">Resume</button><button class="small-button" id="quitMatch">Main menu</button></div>');
    $('resumeMatch').onclick = resume;
    $('quitMatch').onclick = () => { sound('select'); setLobby(false); };
  }
  function resume() { mode = 'playing'; hide($('courtOverlay'),true); accumulator = 0; sound('select'); updateHud(); }
  $('pauseButton').onclick = pause;
  $('activatePower').onclick = () => {if(game?.power?.id!=='zoltraak')action('power');};
  function announce(text) { banner = text; bannerTime = 1.3; }
  function updateHud() {
    if (!game) return;
    if(session?.started){
      const label='Online / '+(session.gameMode==='power'?'Super Power':'Normal')+' · '+
        (roomLink.direct?'Direct':'Relay')+(roomLink.rtt?' · '+Math.round(roomLink.rtt)+' ms':'');
      setText('matchLabel',label);
    }
    hide($('skipReplay'),!game.celebration);
    $('boostButton').disabled=mode!=='playing'||!!game.celebration||!!game.cataclysm||!!game.charge||game.playerRespawn>0||game.boostCooldown>0;
    setText('boostButton',game.boostCooldown>0?'BOOST · '+Math.ceil(game.boostCooldown)+'s':'SHIFT · Boost');
    $('catchButton').disabled=mode!=='playing'||!!game.celebration||!!game.cataclysm||!!game.charge||game.playerRespawn>0||game.catchCooldown>0||game.serve>0||!game.canCatch()||game.player.stun>0||game.opponentEffects?.domain>0;
    $('catchButton').title='Catch when the ball is within 72 units of your paddle';
    setText('catchButton',game.catchCooldown>0?'CATCH · '+Math.ceil(game.catchCooldown)+'s':'E · Catch');
    setText('playerScore',game.playerScore);setText('aiScore',game.cpuScore);
    setText('roundLabel','RALLY '+String(game.rally).padStart(2,'0')+(game.opponentEffects?.mirage>0?' · MIRAGE':''));
    if (game.power) {
      const waiting = game.serve > 0 && ['fireball','pulse'].includes(game.power.id);
      const name = game.domainReady ? 'Domain Expansion · Ready' : game.power.name + (game.cooldown > 0 ? ' · '+Math.ceil(game.cooldown)+'s' : waiting ? ' · Serving' : ' · Ready');
      setText('powerText',game.power.id==='zoltraak'?(chargeHeld||game.charge?'Zoltraak · Charging':name+' · Hold to charge'):
        name+(game.power.id==='limitless'?' · Blocks '+Math.min(game.blocks,5)+'/5':''));
      setText('activatePower',game.power.id==='zoltraak'?(chargeHeld?'RELEASE':'HOLD SPACE'):'SPACE');
      $('activatePower').disabled = mode !== 'playing' || !!game.celebration || !!game.cataclysm || game.playerRespawn>0 || (game.cooldown > 0 && !game.domainReady) || (game.serve > 0 && ['fireball','pulse','zoltraak'].includes(game.power.id));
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
  function cardArt(id) {
    const glyphs = {
      fireball:'M18 32 Q8 20 22 11 Q19 20 27 19 Q28 9 35 5 Q34 16 42 23 Q49 34 36 42 Q41 33 32 26 Q31 36 23 39 Z',
      rush:'M9 17 L25 17 L19 24 L36 24 L24 36 L13 36 L21 28 L7 28 Z',
      wide:'M9 24 L39 24 M15 16 L8 24 L15 32 M33 16 L40 24 L33 32',
      shield:'M24 7 L39 13 L37 29 Q33 37 24 42 Q15 37 11 29 L9 13 Z',
      stasis:'M16 10 L16 38 M32 10 L32 38',
      limitless:'M5 24 Q15 8 24 24 Q33 40 43 24 Q33 8 24 24 Q15 40 5 24 Z',
      zoltraak:'M24 3 L40 12 L40 36 L24 45 L8 36 L8 12 Z M24 10 L35 17 L35 31 L24 38 L13 31 L13 17 Z M24 12 L19 25 L26 25 L23 36 L32 21 L25 21 Z',
      dominion:'M24 4 L29 17 L43 24 L29 30 L24 44 L18 30 L5 24 L18 17 Z M24 13 L34 24 L24 35 L14 24 Z M24 19 L29 24 L24 29 L19 24 Z',
      cataclysm:'M8 31 L16 21 L26 19 L35 27 L33 37 L24 43 L13 40 Z M18 19 L34 5 L30 16 L42 8 L35 24 M12 17 L23 7 M22 29 L19 35 L26 37 L30 30 Z'
    };
    const path=glyphs[id] || 'M24 6 L39 15 L39 32 L24 42 L9 32 L9 15 Z M24 13 L32 24 L24 35 L16 24 Z';
    return '<svg viewBox="0 0 48 48" focusable="false"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function handleEvent(type,e) {
    sound(type);
    if (type === 'hit' || type === 'wall' || type === 'block') {
      const color = type === 'wall' ? '#a5bde7' : e.player === false ? '#fa70b8' : settings.color;
      burst(e.x,e.y,color,type === 'block' ? 40 : 12); ring(e.x,e.y,color);
    }
    if (type === 'score') {
      const color = e.player ? settings.color : '#fa70b8';
      scoreWaves.push({x:e.x,y:e.y,color,age:0});
      burst(e.x,e.y,color,90); ring(e.x,e.y,color); announce(e.player ? 'PLAYER SCORES' : session?'OPPONENT SCORES':'CPU SCORES'); updateHud();
    }
    if (type === 'power') {
      const opponent=e.side===1, p=opponent?game.cpu:game.player;
      const power=POWERS.find(p=>p.id===e.id);
      announce((opponent?'OPPONENT · ':'')+(power?.name||'POWER').toUpperCase());
      burst(p.x,p.y,opponent?'#fa70b8':settings.color,36);
    }
    if (type === 'domain') { domainTime = 7; announce('DOMAIN EXPANSION'); burst(W/2,H/2,'#ffd27b',90); }
    if (type === 'dominion') { announce('CELESTIAL DOMINION'); burst(W/2,H/2,'#ffd27b',100); }
    if (type === 'cataclysm') announce('CATACLYSM');
    if (type === 'fireLaunch') { burst(e.x,e.y,'#ff9e44',34); announce('SUPER FIREBALL'); }
    if (type === 'fireImpact') {
      explosions.push({ x:e.x,y:e.y,age:0 }); burst(e.x,e.y,'#ff9e44',65); ring(e.x,e.y,'#ffbc55');
      if (e.hit) announce('DIRECT HIT');
    }
    if(type==='beam') {announce(e.side===1?'OPPONENT · ZOLTRAAK':'ZOLTRAAK');burst(e.x,e.y,'#d9b4ff',32);}
    if(type==='dissolve') {
      burst(e.x,e.y,'#dfbaff',100);ring(e.x,e.y,'#e3ccff');
      announce(e.player?'DISPERSED · 15s':'OPPONENT DISPERSED · 15s');
    }
    if(type==='respawn'){burst(e.x,e.y,'#c9a5ff',40);ring(e.x,e.y,'#c9a5ff');}
    if (type === 'block' && game.domainReady) announce('DOMAIN READY · PRESS SPACE');
    if (type === 'boost') { burst(e.x,e.y,e.side===1?'#fa70b8':settings.color,25); announce(e.side===1?'OPPONENT BOOST':'BOOST'); }
    if (type === 'stun') { burst(e.x,e.y,'#ffd27b',45); ring(e.x,e.y,'#ffd27b'); announce(e.player?'PLAYER STUNNED':session?'OPPONENT STUNNED':'CPU STUNNED'); }
    if (type === 'catch') { burst(e.x,e.y,e.side===1?'#fa70b8':settings.color,20); announce(e.side===1?'OPPONENT CAUGHT':'BALL CAUGHT'); }
    if (type === 'release') ring(e.x,e.y,settings.color);
    if (type === 'score' && settings.reduced && game.celebration) game.celebration.duration=.5;
    if (type === 'over') {
      mode = 'over'; keys.clear(); pointer = null;
      if(session){
        overlay('<div class="eyebrow">MATCH COMPLETE</div><h2>'+(e.player?'Victory':'Opponent wins')+'</h2><p>'+game.playerScore+' – '+game.cpuScore+'</p><button class="start-button" id="endMenu">Leave room</button>');
        $('endMenu').onclick=leaveOnline;return;
      }
      overlay('<div class="eyebrow">MATCH COMPLETE</div><h2>'+(e.player ? 'Victory' : 'CPU wins')+'</h2><p>'+game.playerScore+' – '+game.cpuScore+'</p><div class="overlay-actions"><button class="start-button" id="rematch">Rematch</button><button class="small-button" id="endMenu">Main menu</button></div>');
      $('rematch').onclick = startMatch; $('endMenu').onclick = () => setLobby(false);
    }
  }
  function movement() {
    const x=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
    const y=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
    return {x,y,target:pointer};
  }
  $('boostButton').onclick=()=>action('boost');
  $('catchButton').onclick=()=>action('catch');
  $('skipReplay').onclick=()=>action('skip');
  window.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    if (mode === 'cards' && ['1','2','3'].includes(e.key)) {
      e.preventDefault(); $('courtOverlay').querySelectorAll('.power-card')[Number(e.key)-1]?.click(); return;
    }
    if (e.key === 'Escape') {
      if(session){leaveOnline();return;}
      if (mode === 'playing') pause(); else if (mode === 'paused') resume(); else if (mode === 'cards' || mode === 'over') setLobby(false);
      return;
    }
    if (mode !== 'playing') return;
    const k = e.key.toLowerCase();
    if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) { e.preventDefault(); keys.add(k); pointer = null; }
    if(e.code==='ShiftLeft'||e.code==='ShiftRight'){e.preventDefault();if(!e.repeat)action('boost');}
    if(k==='e'){e.preventDefault();if(!e.repeat)action('catch');}
    if(e.key==='Enter'&&game.celebration){e.preventDefault();action('skip');}
    if (e.code === 'Space') {
      e.preventDefault();
      if(!e.repeat){if(game.power?.id==='zoltraak')startHold();else action('power');}
    }
    if(e.key==='Enter'&&e.target===$('activatePower')&&game.power?.id==='zoltraak'){
      e.preventDefault();if(!e.repeat)startHold();
    }
  });
  window.addEventListener('keyup', e => {
    keys.delete(e.key.toLowerCase());
    if(e.code==='Space'||(e.key==='Enter'&&e.target===$('activatePower')))endHold();
  });
  const powerButton=$('activatePower');
  powerButton.addEventListener('pointerdown',e=>{
    if(game?.power?.id!=='zoltraak')return;
    e.preventDefault();powerButton.setPointerCapture(e.pointerId);startHold();
  });
  powerButton.addEventListener('pointerup',()=>{if(game?.power?.id==='zoltraak')endHold();});
  powerButton.addEventListener('pointercancel',()=>endHold(true));
  window.addEventListener('blur', () => { keys.clear(); pointer = null;endHold(true); });
  document.addEventListener('visibilitychange', () => { audio.update(); if (document.hidden && mode === 'playing'&&!session) pause(); });
  function pointerMove(e) {
    if (mode !== 'playing') return;
    const r = court.getBoundingClientRect(); pointer = {x:clamp((e.clientX-r.left)/r.width*W,0,W),y:clamp((e.clientY-r.top)/r.height*H,0,H)};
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
  function drawPreview(t) { 
    fitCanvas(preview,pctx,760,490); ArenaFX.preview(pctx,t,settings.color,settings.reduced); 
  } 
  function paddle(c,x,y,h,color,style) {
    if (style === 'neon') { ArenaFX.paddle(c,x,y,h,color); return; }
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
    ArenaFX.arena(c,visualTime,settings.reduced);
    if (!game) return;
    if(game.cataclysm){
      if(game.cataclysm.t>=4.15&&!meteorImpact){meteorImpact=true;sound('meteorImpact');}
      ArenaCataclysm.draw(c,game.cataclysm,{...settings,online:!!session});return;
    }
    if (game.celebration) { ArenaCinema.goal(c,game.celebration,{...settings,online:!!session}); return; }
    const opponentDomain=game.opponentEffects?.domain||0;
    if (game.effect('domain')||opponentDomain) drawDomain(c,game.effects.domain||opponentDomain);
    if (game.effect('dominion')||game.opponentEffects?.dominion) ArenaMagic.dominion(c,W,H,visualTime,settings.reduced);
    // Only the central opening on each end scores.
    for(const x of [3,W-3]) {
      const col=x<W/2?settings.color:'#fa70b8';
      glow(c,col,12,()=>line(c,x,GOAL_TOP,x,H-GOAL_TOP,col,4));
      line(c,x,0,x,GOAL_TOP-5,'#7186a466',3);
      line(c,x,H-GOAL_TOP+5,x,H,'#7186a466',3);
      for(let y=GOAL_TOP+8;y<H-GOAL_TOP;y+=18)line(c,x,y,x+(x<W/2?8:-8),y+5,col+'99',1);
    }
    if (game.effect('barrier') || game.effect('shield')) {
      const x=game.effect('barrier') ? 9 : 14;
      glow(c,settings.color,18,() => line(c,x,GOAL_TOP,x,H-GOAL_TOP,settings.color,3));
      for (let y=GOAL_TOP;y<H-GOAL_TOP;y+=25) line(c,x,y,x+10,y+12,settings.color+'77',1);
    }
    const p=game.player,q=game.cpu;
    if (game.effect('echo')&&!game.playerRespawn) paddle(c,p.x-PAD_W/2,H-p.y,BASE_H,settings.color+'99','classic');
    if (settings.particles && !settings.reduced&&!game.playerRespawn) {
      c.save();
      paddleTrail.forEach((pos,i)=>{
        c.globalAlpha=(i+1)/paddleTrail.length*.13;
        rounded(c,pos.x-PAD_W/2-2,pos.y-game.paddleHeight/2,PAD_W+4,game.paddleHeight,6,settings.color);
      });
      c.restore();
    }
    if(game.boostLeft>0&&!game.playerRespawn) {
      c.save();c.globalCompositeOperation='lighter';
      for(let i=1;i<=7;i++){
        c.globalAlpha=(1-i/8)*.45;
        rounded(c,p.x-PAD_W/2-game.boostVector.x*i*11,p.y-game.paddleHeight/2-game.boostVector.y*i*11,PAD_W,game.paddleHeight,6,settings.color);
      }
      c.restore();
    }
    if(!game.playerRespawn)paddle(c,p.x-PAD_W/2,p.y,game.paddleHeight,settings.color,settings.style);
    else ArenaMagic.absent(c,PAD_X+PAD_W/2,H/2,game.playerRespawn,settings.color,visualTime,settings.reduced);
    if(!game.cpuRespawn)paddle(c,q.x-PAD_W/2,q.y,game.opponentHeight||BASE_H,'#fa70b8','neon');
    else ArenaMagic.absent(c,W-PAD_X-PAD_W/2,H/2,game.cpuRespawn,'#fa70b8',visualTime,settings.reduced);
    if(game.effect('domain')&&!game.cpuRespawn) ArenaCinema.domain(c,q,game.opponentHeight||BASE_H,game.effects.domain,settings.reduced);
    if(opponentDomain&&!game.playerRespawn) ArenaCinema.domain(c,p,game.paddleHeight,opponentDomain,settings.reduced);
    if(q.stun>0&&!game.cpuRespawn) {
      c.save();c.fillStyle='#ffd27b';c.font='bold 17px Consolas, monospace';c.textAlign='center';
      for(let i=0;i<3;i++) {
        const a=visualTime*5+i*Math.PI*2/3;
        c.fillText('✦',q.x+Math.cos(a)*20,q.y-BASE_H/2-8+Math.sin(a)*5);
      }
      c.restore();
    }
    if (game.effect('scorch')) {
      c.save(); c.globalAlpha=.7; c.strokeStyle='#ffab53'; c.lineWidth=2;
      c.strokeRect(q.x-PAD_W/2-4,q.y-BASE_H/2-4,PAD_W+8,BASE_H+8); c.restore();
    }
    const b=game.ball;
    if(!game.playerRespawn)ArenaMagic.charge(c,p,game.charge,visualTime,settings.reduced);
    if(!game.cpuRespawn)ArenaMagic.charge(c,q,game.opponentCharge,visualTime,settings.reduced);
    ArenaMagic.beam(c,game.beam,visualTime,settings.reduced,W);
    ArenaMagic.beam(c,game.opponentBeam,visualTime,settings.reduced,W);
    if (settings.trail && !settings.reduced && game.serve <= 0) {
      trail.forEach((p,i) => {
        const a=(i+1)/trail.length; circle(c,p.x,p.y,R*a*.8,'rgba(158,244,255,'+(a*.33)+')');
      });
    }
    ArenaFX.orb(c,b.x,b.y,visualTime,settings.reduced);
    if(game.held>0) {
      c.save();c.strokeStyle='#b9ffff';c.lineWidth=2;c.beginPath();
      c.arc(b.x,b.y,13+game.held*10,0,Math.PI*2);c.stroke();c.restore();
    }
    scoreWaves.forEach(s=>ArenaFX.score(c,s.x,s.y,s.color,s.age,settings.reduced));
    game.fireballs.forEach(f=>{
      c.save();c.translate(f.x,f.y);c.rotate(Math.atan2(f.vy,f.vx));ArenaFX.fireball(c,0,0,f.age,settings.reduced);c.restore();
    });
    explosions.forEach(e=>ArenaFX.explosion(c,e.x,e.y,e.age,settings.reduced || !settings.particles));
    rings.forEach(r => {
      const a=r.life/r.max; c.globalAlpha=a; c.strokeStyle=r.color; c.lineWidth=2;
      c.beginPath(); c.arc(r.x,r.y,8+(1-a)*46,0,Math.PI*2); c.stroke(); c.globalAlpha=1;
    });
    c.save();c.globalCompositeOperation='lighter';
    particles.forEach(p => {
      c.globalAlpha=p.life/p.max; c.fillStyle=p.color;
      c.fillRect(p.x,p.y,p.size,p.size);
      line(c,p.x,p.y,p.x-p.vx*.025,p.y-p.vy*.025,p.color,1);
    });
    c.restore();
    if ((bannerTime > 0 || game.serve > 0) && mode === 'playing') {
      const text = bannerTime > 0 ? banner : 'READY';
      c.font='bold 20px Consolas, monospace'; c.textAlign='center'; c.textBaseline='middle';
      const width=c.measureText(text).width+32;
      rounded(c,(W-width)/2,30,width,36,8,'#101a2cdd'); c.fillStyle='#dbf7ff'; c.fillText(text,W/2,48);
      c.textBaseline='alphabetic';
    }
    if(!scanPattern){
      const tile=document.createElement('canvas');tile.width=1;tile.height=4;
      const t=tile.getContext('2d');t.fillStyle='#00000012';t.fillRect(0,0,1,1);
      scanPattern=c.createPattern(tile,'repeat');
    }
    c.fillStyle=scanPattern;c.fillRect(0,0,W,H);
  }
  function updateEffects(dt) {
    particles.forEach(p => { p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=Math.pow(.12,dt); p.vy*=Math.pow(.12,dt); p.life-=dt; });
    particles=particles.filter(p=>p.life>0); rings.forEach(r=>r.life-=dt); rings=rings.filter(r=>r.life>0);
    explosions.forEach(e=>e.age+=dt); explosions=explosions.filter(e=>e.age<1.25);
    scoreWaves.forEach(s=>s.age+=dt); scoreWaves=scoreWaves.filter(s=>s.age<.85);
    bannerTime=Math.max(0,bannerTime-dt); domainTime=Math.max(0,domainTime-dt);
  }
  function frame(now) {
    const dt=last ? Math.min(.05,(now-last)/1000) : 0; last=now;
    if (!settings.reduced) visualTime+=dt;
    if (mode === 'lobby') drawPreview(visualTime);
    else if (game) {
      if (mode === 'playing') {
        if(session?.role==='guest'){
          const input=movement();
          session.prediction.record(dt,input);
          const pos=session.prediction.position(dt);
          if(pos)Object.assign(game.player,pos);
          if(session.prediction.game)game.charge=session.prediction.game.charge;
          if(session.target){
            const t=session.target,age=Math.min(.14,Math.max(0,(now-t.at)/1000)+Math.min(.1,roomLink.rtt/2000));
            for(const k of ['cpu','ball']){
              const p=t[k],h=k==='ball'&&t.ballStopped?0:age;
              let x=p.x+(p.vx||0)*h,y=p.y+(p.vy||0)*h;
              if(k==='ball'){
                const span=H-2*R,raw=((y-R)%(2*span)+2*span)%(2*span);
                y=R+(raw>span?2*span-raw:raw);x=clamp(x,R,W-R);
              }else{x=clamp(x,PAD_W/2+2,W-PAD_W/2-2);y=clamp(y,BASE_H/2+2,H-BASE_H/2-2);}
              const a=1-Math.exp(-(k==='ball'?80:55)*dt);
              game[k].x+=(x-game[k].x)*a;game[k].y+=(y-game[k].y)*a;
            }
          }
          updateEffects(dt);session.sendTime+=dt;
          if(session.sendTime>=1/60-1e-6){
            session.sendTime=Math.min(1/60,Math.max(0,session.sendTime-1/60));
            roomLink.send({type:'command',...session.prediction.command(input)},{volatile:true});
          }
        } else {
          accumulator+=dt;
          const tick=1/120;
          while (accumulator >= tick && mode === 'playing') {
            const input=movement();
            if(session?.role==='host')input.remote=performance.now()-session.lastInput<300?session.remoteInput:{};
            game.step(tick,input);
            updateEffects(tick); accumulator-=tick;
          }
        }
        if (game.serve <= 0 && settings.trail) {
          trail.push({ x:game.ball.x,y:game.ball.y }); if (trail.length>13) trail.shift();
        } else trail=[];
        paddleTrail.push({x:game.player.x,y:game.player.y}); if (paddleTrail.length>7) paddleTrail.shift();
        updateHud();
      }
      if(session?.role==='host'&&session.started&&(mode==='playing'||session.events.length)){
        session.sendTime+=dt;
        if(session.sendTime>=1/60-1e-6||session.events.length||mode==='over'){
          const events=session.events.slice();
          session.snapshotSeq=(session.snapshotSeq||0)+1;
          if(roomLink.send({type:'snapshot',snapshotSeq:session.snapshotSeq,state:PongNet.pack(game.snapshot()),ack:session.remoteSeq,events},{volatile:!events.length&&mode!=='over'})){
            session.events.splice(0);session.sendTime=Math.min(1/60,Math.max(0,session.sendTime-1/60));
          }
        }
      }
      drawCourt();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
