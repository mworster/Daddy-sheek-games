// Little synth sounds and a cheerful loop, all made with WebAudio (no files).
const Sound = (() => {
  let ac = null, master = null, musicGain = null, muted = false, nextBar = 0, bar = 0, playing = false;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ac = new C();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
  }

  function tone(freq, start, dur, type = 'square', vol = 0.2, slide = 0, out = master) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, start);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(out); o.start(start); o.stop(start + dur + 0.02);
  }

  function noise(start, dur, vol = 0.3, freq = 900) {
    if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start(start);
  }

  const N = (k) => 440 * Math.pow(2, (k - 69) / 12);
  function sfx(name) {
    if (!ac) return;
    const t = ac.currentTime;
    switch (name) {
      case 'hop': tone(520, t, 0.07, 'square', 0.08, 380); break;
      case 'bonk': tone(160, t, 0.09, 'square', 0.1, -60); break;
      case 'boop': tone(300, t, 0.12, 'square', 0.16, -180); tone(200, t + 0.12, 0.2, 'square', 0.14, -120); break;
      case 'splash': noise(t, 0.45, 0.35, 1400); tone(700, t, 0.25, 'sine', 0.1, -500); break;
      case 'whoosh': noise(t, 0.6, 0.25, 600); break;
      case 'chomp': tone(180, t, 0.07, 'square', 0.2, -80); noise(t + 0.02, 0.05, 0.3, 2200); tone(140, t + 0.11, 0.09, 'square', 0.2, -70); noise(t + 0.13, 0.06, 0.3, 2200); break;
      case 'home': [72, 76, 79, 84].forEach((k, i) => tone(N(k), t + i * 0.07, 0.14, 'square', 0.1)); break;
      case 'star': [88, 91, 96].forEach((k, i) => tone(N(k), t + i * 0.05, 0.12, 'triangle', 0.14)); break;
      case 'tick': tone(1200, t, 0.03, 'square', 0.05); break;
      case 'life': [76, 79, 88, 84, 88, 91].forEach((k, i) => tone(N(k), t + i * 0.06, 0.1, 'square', 0.1)); break;
      case 'clear': [72, 76, 79, 76, 79, 84].forEach((k, i) => tone(N(k), t + i * 0.12, 0.2, 'square', 0.1)); break;
      case 'over': [67, 64, 60, 55].forEach((k, i) => tone(N(k), t + i * 0.18, 0.3, 'triangle', 0.18)); break;
      case 'win': [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((k, i) => { tone(N(k), t + i * 0.13, 0.24, 'square', 0.09); tone(N(k - 12), t + i * 0.13, 0.24, 'triangle', 0.12); }); break;
    }
  }

  // A bouncy island-ish loop: bass + chords + a little melody, 4 bars.
  const CHORDS = [[48, 64, 67, 72], [53, 65, 69, 72], [55, 62, 67, 71], [48, 64, 67, 72]];
  const MEL = [
    [76, 0, 79, 0, 76, 74, 72, 0],
    [77, 0, 76, 74, 72, 0, 69, 0],
    [71, 0, 74, 0, 79, 77, 74, 0],
    [72, 0, 76, 0, 72, 0, 0, 0],
  ];
  const STEP = 0.18;
  function pump() {
    if (!ac || !playing) return;
    while (nextBar < ac.currentTime + 0.4) {
      const ch = CHORDS[bar % 4], mel = MEL[bar % 4];
      for (let s = 0; s < 8; s++) {
        const t = nextBar + s * STEP;
        if (s % 2 === 0) tone(N(ch[0] - (s === 4 ? -7 : 0)), t, STEP * 1.6, 'triangle', 0.5, 0, musicGain);
        if (s % 2 === 1) for (const k of ch.slice(1)) tone(N(k), t, STEP * 0.6, 'square', 0.05, 0, musicGain);
        if (mel[s]) tone(N(mel[s]), t, STEP * 1.4, 'triangle', 0.35, 0, musicGain);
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
