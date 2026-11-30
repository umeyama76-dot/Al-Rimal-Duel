/* Al-Rimal Duel — sound effects.
 *
 * Short, dry, percussive effects only: no music, no loops, no melodies, no
 * chants, nothing longer than about 600 ms. Everything is synthesised with
 * WebAudio — noise bursts, filtered air and low thumps — so there are no audio
 * files to ship and no licence questions.
 *
 * The mix: every voice goes to a master gain, through a compressor, with a
 * short synthesised room behind it (a decaying noise impulse). Sounds can be
 * panned left/right so an attack from the top of the board is heard on the
 * left and one from your own side on the right.
 *
 * API: RimalSfx.play(name, {pan}), .setMuted(b), .setVolume(0..1),
 *      .setQuiet(b), .unlock(), .muted(), .volume(), .names()
 */
(function (root) {
  'use strict';

  var ctx = null, master = null, comp = null, room = null, roomGain = null;
  var noiseBuf = null;
  var muted = false, quiet = false, volume = 0.7, live = 0;
  var MAX_VOICES = 5;

  /* effects that still play in quiet mode */
  var QUIET_OK = {
    click: 1, impact: 1, error: 1, phase: 1, damage: 1, win: 1, lose: 1
  };

  function ensure() {
    if (muted) return null;
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      return null;
    }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.22;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(comp);

    /* a very short room: decaying noise, no musical tail */
    try {
      var len = Math.floor(ctx.sampleRate * 0.28);
      var ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var ch = 0; ch < 2; ch++) {
        var d = ir.getChannelData(ch);
        for (var i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 7);
        }
      }
      room = ctx.createConvolver();
      room.buffer = ir;
      roomGain = ctx.createGain();
      roomGain.gain.value = 0.13;
      room.connect(roomGain);
      roomGain.connect(comp);
    } catch (e) {
      room = null;
    }
    return ctx;
  }

  function noise() {
    if (noiseBuf) return noiseBuf;
    var c = ctx, len = Math.floor(c.sampleRate * 0.6);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function out(pan) {
    var c = ensure();
    if (!c) return null;
    if (pan && c.createStereoPanner) {
      var p = c.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(master);
      if (room) p.connect(room);
      return p;
    }
    master && master.gain && null;
    return master;
  }

  function count(node) {
    live++;
    node.onended = function () { live--; };
  }

  /* filtered noise burst: the backbone of every effect */
  function hit(o) {
    var c = ensure();
    if (!c || live >= MAX_VOICES) return;
    var t = c.currentTime + (o.delay || 0);
    var dur = o.dur || 0.08;
    var src = c.createBufferSource();
    src.buffer = noise();
    src.loop = true;
    var f = c.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(Math.max(40, o.f0 || 1200), t);
    if (o.f1 && o.f1 !== o.f0) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t + dur);
    f.Q.value = o.q == null ? 1 : o.q;
    var g = c.createGain();
    var peak = Math.max(0.0001, o.gain == null ? 0.2 : o.gain);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var dest = out(o.pan);
    if (!dest) return;
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.02);
    count(src);
  }

  /* low body: a short pitched thump, not a note */
  function thump(o) {
    var c = ensure();
    if (!c || live >= MAX_VOICES) return;
    var t = c.currentTime + (o.delay || 0);
    var dur = o.dur || 0.16;
    var osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0 || 90, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, o.f1 || 45), t + dur);
    var g = c.createGain();
    var peak = Math.max(0.0001, o.gain == null ? 0.4 : o.gain);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var dest = out(o.pan);
    if (!dest) return;
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    count(osc);
  }

  function ticks(n, gap, o) {
    for (var i = 0; i < n; i++) {
      hit({
        dur: o.dur || 0.03,
        gain: (o.gain || 0.12) * (1 - i * 0.18),
        type: o.type || 'bandpass',
        f0: o.f0 || 2400,
        f1: o.f1 || o.f0,
        q: o.q || 2,
        pan: o.pan,
        delay: (o.delay || 0) + i * gap
      });
    }
  }

  var SOUNDS = {
    hover: function (p) {
      hit({ dur: 0.018, gain: 0.025, type: 'highpass', f0: 3000, q: 0.7, pan: p });
    },
    click: function (p) {
      hit({ dur: 0.03, gain: 0.075, f0: 2100, f1: 1500, q: 1.8, pan: p });
    },
    select: function (p) {
      hit({ dur: 0.035, gain: 0.09, f0: 1800, f1: 1300, q: 1.8, pan: p });
      hit({ dur: 0.04, gain: 0.06, f0: 1050, f1: 850, q: 1.4, pan: p, delay: 0.045 });
    },
    cancel: function (p) {
      hit({ dur: 0.05, gain: 0.12, f0: 1100, f1: 900, q: 1.6, pan: p });
      thump({ f0: 120, f1: 90, dur: 0.08, gain: 0.16, pan: p, delay: 0.02 });
    },
    deploy: function (p) {
      hit({ dur: 0.14, gain: 0.12, f0: 700, f1: 280, q: 0.8, pan: p });
      thump({ f0: 96, f1: 54, dur: 0.16, gain: 0.28, pan: p });
    },
    boss: function (p) {
      hit({ dur: 0.22, gain: 0.15, f0: 560, f1: 190, q: 0.7, pan: p });
      thump({ f0: 74, f1: 40, dur: 0.28, gain: 0.38, pan: p });
      thump({ f0: 120, f1: 60, dur: 0.18, gain: 0.2, pan: p, delay: 0.06 });
    },
    set: function (p) {
      hit({ dur: 0.07, gain: 0.24, f0: 1600, f1: 1200, q: 1.2, pan: p });
      hit({ dur: 0.04, gain: 0.12, type: 'highpass', f0: 3200, pan: p, delay: 0.01 });
    },
    flip: function (p) {
      hit({ dur: 0.1, gain: 0.18, type: 'highpass', f0: 1200, f1: 3600, q: 0.9, pan: p });
    },
    draw: function (p) {
      hit({ dur: 0.09, gain: 0.14, f0: 2800, f1: 1900, q: 0.9, pan: p });
    },
    shuffle: function (p) {
      ticks(4, 0.035, { dur: 0.03, gain: 0.1, f0: 2200, q: 1.6, pan: p });
    },
    technique: function (p) {
      hit({ dur: 0.22, gain: 0.2, f0: 500, f1: 2200, q: 1.5, pan: p });
      hit({ dur: 0.05, gain: 0.16, type: 'highpass', f0: 4200, pan: p, delay: 0.14 });
    },
    buff: function (p) {
      hit({ dur: 0.24, gain: 0.16, f0: 320, f1: 900, q: 1.1, pan: p });
      ticks(2, 0.07, { dur: 0.04, gain: 0.09, f0: 2400, pan: p, delay: 0.1 });
    },
    heal: function (p) {
      hit({ dur: 0.2, gain: 0.12, f0: 900, f1: 1600, q: 0.8, pan: p });
      ticks(2, 0.09, { dur: 0.05, gain: 0.07, f0: 3000, pan: p, delay: 0.08 });
    },
    attack: function (p) {
      hit({ dur: 0.13, gain: 0.12, type: 'lowpass', f0: 950, f1: 360, q: 0.8, pan: p });
      thump({ f0: 150, f1: 76, dur: 0.14, gain: 0.24, pan: p, delay: 0.01 });
    },
    impact: function (p) {
      thump({ f0: 88, f1: 40, dur: 0.2, gain: 0.34, pan: p });
      hit({ dur: 0.14, gain: 0.14, type: 'lowpass', f0: 1100, f1: 180, q: 0.7, pan: p });
    },
    block: function (p) {
      hit({ dur: 0.1, gain: 0.14, type: 'lowpass', f0: 900, f1: 500, q: 1.2, pan: p });
      thump({ f0: 110, f1: 70, dur: 0.11, gain: 0.18, pan: p });
    },
    destroy: function (p) {
      hit({ dur: 0.15, gain: 0.18, type: 'lowpass', f0: 1800, f1: 340, q: 0.7, pan: p });
      hit({ dur: 0.11, gain: 0.12, type: 'lowpass', f0: 980, f1: 240, q: 0.8, pan: p, delay: 0.06 });
      thump({ f0: 86, f1: 38, dur: 0.2, gain: 0.24, pan: p, delay: 0.02 });
    },
    damage: function (p) {
      thump({ f0: 58, f1: 38, dur: 0.22, gain: 0.36, pan: p });
      hit({ dur: 0.1, gain: 0.1, type: 'lowpass', f0: 700, f1: 220, q: 0.7, pan: p, delay: 0.01 });
    },
    win: function (p) {
      thump({ f0: 132, f1: 76, dur: 0.25, gain: 0.26, pan: p });
      hit({ dur: 0.28, gain: 0.08, type: 'lowpass', f0: 1200, f1: 520, q: 0.7, pan: p, delay: 0.03 });
    },
    lose: function (p) {
      hit({ dur: 0.28, gain: 0.1, type: 'lowpass', f0: 650, f1: 220, q: 0.7, pan: p });
      thump({ f0: 70, f1: 34, dur: 0.32, gain: 0.28, pan: p, delay: 0.03 });
    },
    error: function (p) {
      thump({ f0: 150, f1: 120, dur: 0.05, gain: 0.16, type: 'square', pan: p });
      thump({ f0: 130, f1: 105, dur: 0.05, gain: 0.14, type: 'square', pan: p, delay: 0.07 });
    },
    phase: function (p) {
      hit({ dur: 0.08, gain: 0.26, f0: 680, f1: 560, q: 4, pan: p });
      thump({ f0: 140, f1: 90, dur: 0.12, gain: 0.22, pan: p, delay: 0.01 });
    },
    turn: function (p) {
      hit({ dur: 0.07, gain: 0.22, f0: 760, q: 4, pan: p });
      hit({ dur: 0.08, gain: 0.2, f0: 620, q: 4, pan: p, delay: 0.1 });
    },
    lowlp: function (p) {
      thump({ f0: 58, f1: 44, dur: 0.16, gain: 0.4, pan: p });
      thump({ f0: 54, f1: 40, dur: 0.18, gain: 0.34, pan: p, delay: 0.22 });
    }
  };

  function play(name, opts) {
    if (muted) return;
    if (quiet && !QUIET_OK[name]) return;
    var fn = SOUNDS[name];
    if (!fn) return;
    if (!ensure()) return;
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    var pan = opts && typeof opts.pan === 'number' ? opts.pan : 0;
    fn(pan);
  }

  root.RimalSfx = {
    play: play,
    names: function () { return Object.keys(SOUNDS); },
    unlock: function () {
      ensure();
      if (ctx && ctx.state === 'suspended' && ctx.resume) ctx.resume();
    },
    setMuted: function (b) { muted = !!b; if (master) master.gain.value = muted ? 0 : volume; },
    setVolume: function (v) {
      volume = Math.max(0, Math.min(1, Number(v) || 0));
      if (master) master.gain.value = muted ? 0 : volume;
    },
    setQuiet: function (b) { quiet = !!b; },
    muted: function () { return muted; },
    volume: function () { return volume; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RimalSfx;
})(typeof window !== 'undefined' ? window : globalThis);
