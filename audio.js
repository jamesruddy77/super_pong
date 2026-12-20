(function (root) {
  'use strict';
  class ArcadeAudio {
    constructor(settings) {
      this.settings = settings; this.ctx = null; this.timer = null; this.next = 0; this.step = 0;
    }
    unlock() {
      const Audio = root.AudioContext || root.webkitAudioContext;
      if (!Audio) return;
      if (!this.ctx) {
        this.ctx = new Audio();
        this.musicGain = this.ctx.createGain(); this.musicGain.connect(this.ctx.destination);
        this.fxGain = this.ctx.createGain(); this.fxGain.gain.value = .19; this.fxGain.connect(this.ctx.destination);
        this.update(); this.next = this.ctx.currentTime + .06;
        this.timer = setInterval(() => this.schedule(), 90);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    update() {
      if (!this.ctx) return;
      this.musicGain.gain.setTargetAtTime(this.settings.music && !document.hidden ? this.settings.volume / 100 * .16 : 0, this.ctx.currentTime, .05);
    }
    tone(freq, time, duration, type, volume, destination, endFreq) {
      const c = this.ctx, oscillator = c.createOscillator(), gain = c.createGain();
      oscillator.type = type; oscillator.frequency.setValueAtTime(freq, time);
      if (endFreq) oscillator.frequency.exponentialRampToValueAtTime(endFreq, time + duration);
      gain.gain.setValueAtTime(.0001, time); gain.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), time + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
      oscillator.connect(gain); gain.connect(destination); oscillator.start(time); oscillator.stop(time + duration + .02);
    }
    flameNoise(time, duration, frequency, volume) {
      const c=this.ctx;
      if (!this.noiseBuffer) {
        this.noiseBuffer=c.createBuffer(1,c.sampleRate,c.sampleRate);
        const data=this.noiseBuffer.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      }
      const source=c.createBufferSource(), filter=c.createBiquadFilter(), gain=c.createGain();
      source.buffer=this.noiseBuffer; filter.type='lowpass'; filter.frequency.setValueAtTime(frequency,time);
      filter.frequency.exponentialRampToValueAtTime(180,time+duration);
      gain.gain.setValueAtTime(volume,time);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
      source.connect(filter);filter.connect(gain);gain.connect(this.fxGain);source.start(time);source.stop(time+duration);
    }
    schedule() {
      const c = this.ctx;
      if (!c || c.state !== 'running') return;
      if (this.next < c.currentTime) this.next = c.currentTime + .04;
      const melody = [72,0,76,79,0,76,74,0,71,0,74,77,0,74,69,0,72,0,76,81,0,79,76,0,74,0,71,74,0,69,67,0];
      const bass = [48,48,55,55,47,47,54,54,45,45,52,52,43,43,50,50];
      const hz = n => 440 * Math.pow(2, (n-69)/12);
      while (this.next < c.currentTime + .18) {
        if (this.settings.music && !document.hidden) {
          const note = melody[this.step % melody.length];
          if (note) this.tone(hz(note), this.next, .17, 'square', .23, this.musicGain);
          if (this.step % 2 === 0) this.tone(hz(bass[(this.step/2) % bass.length]), this.next, .24, 'triangle', .7, this.musicGain);
        }
        this.next += .185; this.step++;
      }
    }
    effect(name) {
      if (!this.ctx || !this.settings.sfx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + .01, d = this.fxGain;
      if(name==='cataclysm'){
        this.tone(55,t,2.8,'sine',.7,d,145);
        this.tone(164,t+.2,1.8,'triangle',.25,d,440);return;
      }
      if(name==='meteorImpact'){
        this.flameNoise(t,1.1,2400,.65);
        this.tone(95,t,.95,'sine',.75,d,35);
        this.tone(330,t+.05,.6,'triangle',.25,d,75);return;
      }
      if (name === 'fireLaunch' || name === 'fireImpact') {
        const impact=name==='fireImpact';
        this.flameNoise(t,impact ? .7 : .34,impact ? 3600 : 2400,impact ? .8 : .45);
        this.tone(impact ? 125 : 260,t,impact ? .5 : .28,'triangle',.65,d,impact ? 48 : 650);
        return;
      }
      if(name==='beam'){
        this.tone(220,t,.48,'sawtooth',.4,d,880);
        this.tone(660,t+.04,.34,'triangle',.45,d,110);return;
      }
      if(name==='dissolve'||name==='respawn'){
        this.tone(name==='dissolve'?840:330,t,.3,'sine',.4,d,name==='dissolve'?180:780);return;
      }
      if(name==='chargeStart'){this.tone(260,t,.2,'triangle',.4,d,620);return;}
      const sounds = { hit:[420,620,.09], wall:[230,190,.07], score:[220,660,.35], block:[550,880,.18], power:[330,740,.23], domain:[110,880,.75], select:[400,600,.08], serve:[300,390,.1], over:[440,220,.4], boost:[210,720,.22], stun:[480,160,.2], catch:[600,340,.13], release:[360,620,.12], comicHit:[330,160,.08], comicKick:[170,70,.22] };
      const [a,b,len] = sounds[name] || sounds.select;
      this.tone(a,t,len,'square',.35,d,b);
      if (name === 'score' || name === 'domain') this.tone(a*1.5,t+.08,len,'triangle',.6,d,b*1.2);
    }
  }
  root.ArcadeAudio = ArcadeAudio;
})(typeof globalThis !== 'undefined' ? globalThis : this);
