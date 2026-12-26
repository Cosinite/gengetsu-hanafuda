/* ==========================================================================
   花札触感音效合成器 (Web Audio API — 无需外部音频资源)
   ========================================================================== */

(function (global) {
  'use strict';

  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  // Crisp thick-cardboard Hanafuda slap ("パチッ")
  function playSlap() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    // Short filtered noise burst for card snap
    const bufferSize = Math.floor(ac.sampleRate * 0.045);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }

    const noise = ac.createBufferSource();
    noise.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start(now);

    // Subtle wooden tabletop thump
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.055);

    const thumpGain = ac.createGain();
    thumpGain.gain.setValueAtTime(0.24, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(thumpGain);
    thumpGain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Soft card flip / draw sound
  function playFlip() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    const bufferSize = Math.floor(ac.sampleRate * 0.055);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }

    const noise = ac.createBufferSource();
    noise.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start(now);
  }

  // Traditional wooden clapper (拍子木) for Yaku / Koi-Koi / Shobu
  function playClapper() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;

    [0, 0.14].forEach(function (offset, idx) {
      const t = now + offset;
      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 1180 : 1320, t);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 960 : 1080, t + 0.09);

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  // Subtle warm wooden UI click sound for menus & controls
  function playUiClick() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.032);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // Warm, cozy Major Pentatonic (C-D-E-G-A, bright teahouse lounge vibe — NO eerie semitones!)
  let bgmEnabled = false;
  let bgmTimer = null;
  let bgmBar = 0;

  function ensureContextRaw() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playWarmTone(freq, startOffset, dur, vol, type) {
    const ac = ensureContextRaw();
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime + startOffset;
    const osc = ac.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);

    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // 4-bar cozy progression: Cmaj7 -> Am7 -> Fmaj7 -> G6 (warm, cheerful, relaxing)
  const COZY_BARS = [
    { bass: 130.81, chord: [261.63, 329.63, 392.00], melody: [[0.0, 523.25], [0.75, 587.33], [1.5, 659.25], [2.25, 523.25]] },
    { bass: 110.00, chord: [220.00, 261.63, 329.63], melody: [[0.0, 440.00], [0.75, 523.25], [1.5, 587.33], [2.4, 523.25]] },
    { bass: 174.61, chord: [261.63, 329.63, 440.00], melody: [[0.0, 440.00], [0.75, 392.00], [1.5, 329.63], [2.25, 392.00]] },
    { bass: 196.00, chord: [246.94, 293.66, 392.00], melody: [[0.0, 392.00], [0.8, 440.00], [1.6, 587.33], [2.4, 523.25]] }
  ];

  function scheduleCozyBar() {
    if (!bgmEnabled) return;
    const bar = COZY_BARS[bgmBar % COZY_BARS.length];
    bgmBar++;

    // Soft warm bass pad
    playWarmTone(bar.bass, 0, 2.9, 0.032, 'sine');
    // Gentle Rhodes-like chord arpeggio
    bar.chord.forEach(function (f, i) {
      playWarmTone(f, i * 0.09, 2.3, 0.017, 'triangle');
    });
    // Light, cheerful major-pentatonic melody notes
    bar.melody.forEach(function (pair) {
      playWarmTone(pair[1], pair[0], 0.95, 0.024, 'sine');
    });

    bgmTimer = setTimeout(scheduleCozyBar, 3200);
  }

  function startBgmLoop() {
    if (bgmTimer) return;
    ensureContextRaw();
    scheduleCozyBar();
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = null;
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', function () {
      if (bgmEnabled) {
        ensureContextRaw();
        if (!bgmTimer) startBgmLoop();
      }
    }, { passive: true });
  }

  global.HanafudaAudio = {
    playSlap: playSlap,
    playFlip: playFlip,
    playClapper: playClapper,
    playUiClick: playUiClick,
    toggle: function () {
      enabled = !enabled;
      return enabled;
    },
    isEnabled: function () {
      return enabled;
    },
    setBgmEnabled: function (on) {
      bgmEnabled = Boolean(on);
      if (bgmEnabled) startBgmLoop();
      else stopBgmLoop();
      return bgmEnabled;
    },
    isBgmEnabled: function () {
      return bgmEnabled;
    }
  };
})(window);
