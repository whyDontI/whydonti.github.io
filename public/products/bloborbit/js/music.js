/* BlobDrive's generated chords and plucks, with more air and echo, over a soft low hum. No recordings. */
window.BO = window.BO || {};
(function () {
  var CHORDS = [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 57, 60], [43, 50, 55, 59, 62]];
  var PLUCKS = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
  function mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function makeImpulse(ctx, sec, decay) {
    var len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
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
      var ctx = this.ctx = new AC(), self = this;
      var master = this.master = ctx.createGain();
      master.gain.value = 0; master.connect(ctx.destination);
      master.gain.setTargetAtTime(this.level(), ctx.currentTime, 1.4);
      var comp = ctx.createDynamicsCompressor(); comp.connect(master);
      var dry = ctx.createGain(); dry.gain.value = 0.5; dry.connect(comp);
      var conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, 7.5, 1.9);
      var wet = ctx.createGain(); wet.gain.value = 0.85; conv.connect(wet); wet.connect(comp);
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
      var len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var air = ctx.createBufferSource(); air.buffer = buf; air.loop = true;
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      var ag = ctx.createGain(); ag.gain.value = 0.5;
      air.connect(f); f.connect(ag); ag.connect(g); air.start();
      var lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 0.07; depth.gain.value = 0.018; lfo.connect(depth); depth.connect(g.gain); lfo.start();
    },
    tick: function () {
      var ctx = this.ctx;
      if (ctx.state !== 'running') return;
      while (this.nextChord < ctx.currentTime + 1.5) {
        this.playChord(CHORDS[this.chordIdx++ % CHORDS.length], this.nextChord, 14);
        this.nextChord += 15;
      }
      while (this.nextPluck < ctx.currentTime + 0.6) {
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
    apply: function () { if (this.ctx) this.master.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.15); },
    pause: function (on) { if (this.ctx) { if (on) this.ctx.suspend(); else this.ctx.resume(); } }
  };
})();
