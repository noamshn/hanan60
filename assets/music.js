// Background music made in the browser with Web Audio: no audio files, no copyright issues.
// A cheerful loop (C - G - Am - F, 120 bpm) and the "Happy Birthday" melody (public domain) for the podium.
// Browsers only allow sound after a click, so call Music.start() from a click handler.
const Music = (() => {
  let ctx = null, master = null, timer = null, nextTime = 0, step = 0, playing = false, volume = 0.5;
  const EIGHTH = 0.25; // seconds per 8th note at 120 bpm
  const CHORDS = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]]; // C, G, Am, F (MIDI)
  const ARP = [0, 1, 2, 1, 0, 1, 2, 1];
  const LEAD = [72, null, 76, 74, 72, null, 67, null, 71, null, 74, 72, 71, null, 67, null,
                69, null, 72, 71, 69, null, 64, null, 65, null, 69, 72, 74, null, 72, null];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(midi, t, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function tick(t) {
    const bar = Math.floor(step / 8) % 4, pos = step % 8, chord = CHORDS[bar];
    if (pos === 0 || pos === 4) tone(chord[0] - 12, t, 0.45, 'triangle', 0.22);        // bass
    tone(chord[ARP[pos]] + 12, t, 0.2, 'square', 0.035);                               // arpeggio
    const lead = LEAD[step % LEAD.length];
    if (lead) tone(lead, t, 0.3, 'triangle', 0.07);                                    // melody
    if (pos % 2 === 1) tone(96, t, 0.03, 'sine', 0.02);                                // soft hi-hat tick
    step++;
  }

  function schedule() {
    while (nextTime < ctx.currentTime + 0.15) { tick(nextTime); nextTime += EIGHTH; }
  }

  return {
    get playing() { return playing; },
    start() {
      ensure();
      if (playing) return;
      playing = true;
      nextTime = ctx.currentTime + 0.05;
      timer = setInterval(schedule, 40);
    },
    stop() {
      playing = false;
      clearInterval(timer);
      timer = null;
    },
    toggle() { playing ? this.stop() : this.start(); return playing; },
    setVolume(v) { volume = v; if (master) master.gain.value = v; },
    // Happy Birthday (public domain). Returns its length in seconds.
    happyBirthday() {
      ensure();
      const B = 0.55;
      const song = [
        [67, .75], [67, .25], [69, 1], [67, 1], [72, 1], [71, 2],
        [67, .75], [67, .25], [69, 1], [67, 1], [74, 1], [72, 2],
        [67, .75], [67, .25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
        [77, .75], [77, .25], [76, 1], [72, 1], [74, 1], [72, 3],
      ];
      let t = ctx.currentTime + 0.1;
      for (const [m, d] of song) {
        tone(m, t, d * B * 0.95, 'triangle', 0.2);
        tone(m - 12, t, d * B * 0.95, 'sine', 0.08);
        t += d * B;
      }
      return t - ctx.currentTime;
    },
  };
})();
