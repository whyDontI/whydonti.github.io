/* BlobDrive's generated chords and plucks, with a warmer echo, over a soft low hum. No recordings and no noise layers. */
window.BO = window.BO || {};
(function () {
  var CHORDS = [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 57, 60], [43, 50, 55, 59, 62]];
  var PLUCKS = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
  function mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  /* A short, warm echo. Raw noise here sounds like radio hiss, so it is filtered, and gets darker as it fades. */
  function makeImpulse(ctx, sec) {
    var rate = ctx.sampleRate, len = Math.floor(rate * sec), buf = ctx.createBuffer(2, len, rate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c), a = 0, b = 0;
      for (var i = 0; i < len; i++) {
        var t = i / len, k = 1 - Math.exp(-2 * Math.PI * (1500 - 1000 * t) / rate);
        a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k;
        d[i] = b * Math.min(1, i / (rate * 0.03)) * Math.pow(1 - t, 2.4);
      }
    }
    return buf;
  }

  BO.music = {
    ctx: null, volume: 0.7, muted: false, pluckIdx: 5,
    level: function () { return this.muted ? 0 : this.volume * this.volume * 1.5; },
    /* Must be called from a click: browsers block sound before one */
    start: function () {
      if (this.ctx) { this.ctx.resume(); return; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      /* 'playback' asks for a bigger sound buffer, so a busy computer does not make the music crackle */
      var ctx = this.ctx = new AC({ latencyHint: 'playback' }), self = this;
      var master = this.master = ctx.createGain();
      master.gain.value = 0; master.connect(ctx.destination);
      master.gain.setTargetAtTime(this.level(), ctx.currentTime, 1.4);
      var comp = ctx.createDynamicsCompressor(); comp.connect(master);
      var dry = ctx.createGain(); dry.gain.value = 0.5; dry.connect(comp);
      var conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, 3.6);
      var wet = ctx.createGain(); wet.gain.value = 0.32; conv.connect(wet); wet.connect(comp);
      this.out = ctx.createGain(); this.out.gain.value = 0.9; this.out.connect(dry); this.out.connect(conv);

      this.delay = ctx.createDelay(2); this.delay.delayTime.value = 0.86;
      var fb = ctx.createGain(); fb.gain.value = 0.52;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
      this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(this.out);

      this.hum(dry);
      this.nextChord = ctx.currentTime + 0.3; this.chordIdx = 0; this.nextPluck = ctx.currentTime + 5;
      setInterval(function () { self.tick(); }, 250);
      this.tick();
    },
    /* A quiet station hum that breathes slowly */
    hum: function (dest) {
      var ctx = this.ctx, g = ctx.createGain(); g.gain.value = 0.05; g.connect(dest);
      [[65.4, 0.55], [98, 0.28], [130.9, 0.12]].forEach(function (h, i) {
        var o = ctx.createOscillator(), v = ctx.createGain();
        o.type = 'sine'; o.frequency.value = h[0]; o.detune.value = i * 3; v.gain.value = h[1];
        o.connect(v); v.connect(g); o.start();
      });
      var lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 0.07; depth.gain.value = 0.018; lfo.connect(depth); depth.connect(g.gain); lfo.start();
    },
    tick: function () {
      var ctx = this.ctx;
      if (ctx.state !== 'running') return;
      /* If the page was too busy to be on time, start late rather than halfway through a note, which would click */
      this.nextChord = Math.max(this.nextChord, ctx.currentTime + 0.05); this.nextPluck = Math.max(this.nextPluck, ctx.currentTime + 0.05);
      while (this.nextChord < ctx.currentTime + 1.5) {
        this.playChord(CHORDS[this.chordIdx++ % CHORDS.length], this.nextChord, 14);
        this.nextChord += 15;
      }
      while (this.nextPluck < ctx.currentTime + 1.5) {
        this.pluck(this.nextPluck);
        this.nextPluck += 1.8 + Math.random() * 4.2 + (Math.random() < 0.25 ? 4 : 0);
      }
    },
    playChord: function (notes, t, len) {
      var ctx = this.ctx, f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4;
      f.frequency.setValueAtTime(420, t);
      f.frequency.linearRampToValueAtTime(1150, t + len / 2);
      f.frequency.linearRampToValueAtTime(600, t + len + 5);
      f.connect(this.out);
      notes.concat([notes[0] - 12]).forEach(function (n, i, all) {
        var bass = i === all.length - 1, vol = bass ? 0.05 : 0.028, g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 5);
        g.gain.setValueAtTime(vol, t + len - 0.5);
        g.gain.linearRampToValueAtTime(0, t + len + 5);
        g.connect(f);
        (bass ? ['sine'] : ['triangle', 'sine']).forEach(function (type, k) {
          var o = ctx.createOscillator();
          o.type = type; o.frequency.value = mtof(n); o.detune.value = k === 0 ? -6 : 6;
          o.connect(g); o.start(t); o.stop(t + len + 5.2);
        });
      });
    },
    pluck: function (t) {
      var ctx = this.ctx, step = Math.random() < 0.5 ? 1 : 2;
      this.pluckIdx = Math.max(0, Math.min(PLUCKS.length - 1, this.pluckIdx + (Math.random() < 0.5 ? -step : step)));
      var fr = mtof(PLUCKS[this.pluckIdx]), g = ctx.createGain(), tail = g;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.4);
      if (ctx.createStereoPanner) { tail = ctx.createStereoPanner(); tail.pan.value = Math.random() * 1.4 - 0.7; g.connect(tail); }
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700;
      tail.connect(lp); lp.connect(this.out); lp.connect(this.delay);
      var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = fr;
      var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = fr * 2;
      var g2 = ctx.createGain(); g2.gain.value = 0.14;
      o1.connect(g); o2.connect(g2); g2.connect(g);
      o1.start(t); o2.start(t); o1.stop(t + 4.6); o2.stop(t + 4.6);
    },
    apply: function () { if (this.ctx && !this.held) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.15); },
    /* Fade before stopping and after starting again, so hiding the tab does not click */
    pause: function (on) {
      var self = this, ctx = this.ctx;
      if (!ctx) return;
      clearTimeout(this.holdTimer); this.held = on;
      if (on) {
        this.master.gain.cancelScheduledValues(ctx.currentTime);
        this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        this.holdTimer = setTimeout(function () { if (self.held) ctx.suspend(); }, 400);
      } else { ctx.resume(); this.apply(); }
    }
  };
})();
