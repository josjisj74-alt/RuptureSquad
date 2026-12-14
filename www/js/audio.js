/* 8-bit music and effects made with the Web Audio API. No sound files. */
window.RS = window.RS || {};
RS.audio = (() => {
  let ac = null, master = null, timer = null, step = 0, next = 0, track = 'lobby', level = 0.6;
  const lastPlayed = {};
  const freq = n => 440 * Math.pow(2, (n - 69) / 12);
  const TRACKS = {
    lobby: { bpm: 104, wave: 'square', lead: [72, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 71, 0, 74, 0], bass: [48, 48, 45, 45, 41, 41, 43, 43] },
    boss:  { bpm: 148, wave: 'sawtooth', lead: [69, 69, 72, 69, 75, 69, 74, 72, 69, 69, 72, 69, 77, 75, 74, 68], bass: [33, 33, 33, 33, 32, 32, 34, 34] }
  };
  function tone(note, at, dur, type, vol, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq(note), at);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq(slide), at + dur);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    o.connect(g).connect(master); o.start(at); o.stop(at + dur);
  }
  function noise(at, dur, vol) {
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; g.gain.value = vol; src.connect(g).connect(master); src.start(at);
  }
  function schedule() {
    const t = TRACKS[track], len = 60 / t.bpm / 2;
    if (next < ac.currentTime) next = ac.currentTime;
    for (; next < ac.currentTime + 0.3; next += len, step++) {
      const lead = t.lead[step % t.lead.length];
      if (lead) tone(lead, next, len * 0.9, t.wave, 0.05);
      if (step % 2 === 0) tone(t.bass[(step / 2) % t.bass.length], next, len * 1.7, 'triangle', 0.14);
    }
  }
  const SFX = {
    click: n => tone(84, n, 0.05, 'square', 0.12),
    hit: n => noise(n, 0.05, 0.12),
    down: n => tone(52, n, 0.15, 'square', 0.12, 36),
    boom: n => { noise(n, 0.5, 0.45); tone(45, n, 0.45, 'sawtooth', 0.25, 21); },
    fanfare: n => [72, 76, 79, 84, 88].forEach((m, i) => tone(m, n + i * 0.09, 0.25, 'square', 0.14)),
    win: n => [72, 72, 72, 77].forEach((m, i) => tone(m, n + i * 0.11, i === 3 ? 0.45 : 0.09, 'square', 0.14)),
    lose: n => [64, 61, 57, 52].forEach((m, i) => tone(m, n + i * 0.16, 0.22, 'triangle', 0.25)),
    warn: n => [0, 0.3, 0.6].forEach(d => tone(70, n + d, 0.22, 'sawtooth', 0.18, 82))
  };
  function sfx(name) {
    if (!ac || !level || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (now - (lastPlayed[name] || 0) < 0.09) return;       // many heroes hit at once
    lastPlayed[name] = now; SFX[name](now);
  }
  function apply(settings) {
    level = settings.mute ? 0 : settings.volume / 100;
    if (master) master.gain.value = level;
  }
  function unlock() {                                        // browsers need a tap before sound
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ac) { ac = new AC(); master = ac.createGain(); master.gain.value = level; master.connect(ac.destination); }
    ac.resume?.();
    if (!timer) timer = setInterval(schedule, 100);
  }
  function pause(hidden) { if (ac) hidden ? ac.suspend() : ac.resume(); }
  const music = name => { if (name !== track) { track = name; step = 0; } };
  return { unlock, apply, sfx, music, pause };
})();
