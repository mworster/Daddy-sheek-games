// Catch sounds, a countdown, and a little tune, all made with WebAudio (no files).
const Sound = (() => {
  let ac = null, master = null, musicGain = null, muted = false, nextBar = 0, bar = 0, playing = false;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
  }

  function tone(freq, start, dur, type = 'square', vol = 0.2, slide = 0, out = master) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, start);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(out); o.start(start); o.stop(start + dur + 0.02);
  }

  function noise(start, dur, vol = 0.3, freq = 900, type = 'lowpass') {
    if (!ac) return;
    const n = Math.max(1, Math.floor(ac.sampleRate * dur)), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start(start);
  }

  const N = (k) => 440 * Math.pow(2, (k - 69) / 12);
  function sfx(name) {
    if (!ac) return;
    const t = ac.currentTime;
    switch (name) {
      case 'catch': tone(500, t, 0.18, 'triangle', 0.18, 900); [84, 88, 91].forEach((k, i) => tone(N(k), t + 0.05 + i * 0.05, 0.12, 'square', 0.08)); break;
      case 'boop': tone(330, t, 0.09, 'sine', 0.16, -120); break;
      case 'splash': noise(t, 0.3, 0.25, 1600); break;
      case 'count': tone(N(72), t, 0.14, 'square', 0.12); break;
      case 'go': tone(N(84), t, 0.3, 'square', 0.14); tone(N(79), t, 0.3, 'triangle', 0.14); break;
      case 'tick': tone(1400, t, 0.04, 'square', 0.07); break;
      case 'end': tone(N(60), t, 0.5, 'square', 0.14); tone(N(55), t, 0.5, 'square', 0.12); break;
      case 'win':
        [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((k, i) => {
          tone(N(k), t + i * 0.12, 0.24, 'triangle', 0.16); tone(N(k - 12), t + i * 0.12, 0.24, 'sine', 0.14);
        });
        break;
      case 'sad': [67, 66, 65, 64].forEach((k, i) => tone(N(k), t + i * 0.32, i === 3 ? 0.9 : 0.3, 'sawtooth', 0.08, i === 3 ? -40 : 0)); break;
    }
  }

  // a gentle music-box loop
  const CHORDS = [[48, 55, 64], [53, 57, 65], [55, 59, 62], [48, 55, 64]];
  const MEL = [
    [72, 0, 76, 79, 0, 76, 74, 0],
    [72, 0, 69, 72, 0, 77, 76, 0],
    [74, 0, 71, 74, 0, 79, 77, 74],
    [72, 0, 76, 0, 72, 0, 0, 0],
  ];
  const STEP = 0.24;
  function pump() {
    if (!ac || !playing) return;
    while (nextBar < ac.currentTime + 0.5) {
      const ch = CHORDS[bar % 4], mel = MEL[bar % 4];
      for (let s = 0; s < 8; s++) {
        const t = nextBar + s * STEP;
        if (s === 0 || s === 4) tone(N(ch[0]), t, STEP * 3, 'sine', 0.5, 0, musicGain);
        if (s % 2 === 1) for (const k of ch.slice(1)) tone(N(k), t, STEP * 0.9, 'triangle', 0.12, 0, musicGain);
        if (mel[s]) tone(N(mel[s] + 12), t, STEP * 2, 'sine', 0.3, 0, musicGain);
      }
      nextBar += STEP * 8; bar++;
    }
  }
  function music(on) {
    if (!ac) return;
    if (on && !playing) { playing = true; nextBar = ac.currentTime + 0.1; bar = 0; }
    if (!on) playing = false;
  }
  setInterval(pump, 100);

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }
  return { init, sfx, music, toggleMute, get muted() { return muted; } };
})();
