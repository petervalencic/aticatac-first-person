'use strict';
/* ZX Spectrum 48K beeper sound, ported from the original Atic Atac routines.
   The game's `beep` routine toggles the speaker bit (port &FE, bit 4) with DJNZ delay loops.
   One cycle costs about 26*B+59 T-states at 3.5 MHz, and C cycles are played, so every
   effect below is rebuilt from the same B/C values and loop code as the original.
   Sound effects that the game queued as "entities" play one note per 1/50 s frame. */
const ZXS = (function () {
  const CPU = 3500000, FRAME = 0.02;
  let ctx = null, walkLow = true;
  const rl = (a, n = 1) => { a &= 255; while (n--) a = ((a << 1) | (a >> 7)) & 255; return a; };
  const rr = (a, n = 1) => { a &= 255; while (n--) a = ((a >> 1) | (a << 7)) & 255; return a; };

  function seq() {
    const seg = [];
    const o = {
      seg,
      beep(B, C) {                     // original `beep`: B = half-period delay, C = number of cycles
        B = (B & 255) || 256; C = (C & 255) || 256;
        const hi = (13 * B + 31) / CPU, lo = (13 * B + 28) / CPU;
        for (let i = 0; i < C; i++) seg.push(1, hi, 0, lo);
        return o;
      },
      click(B) { return o.beep(B, 1); },
      rest(s) { if (s > 0) seg.push(0, s); return o; },
      note(B, C) {                      // a queued effect: one note per frame
        const before = o.len(); o.beep(B, C); o.rest(FRAME - (o.len() - before)); return o;
      },
      len() { let t = 0; for (let i = 1; i < seg.length; i += 2) t += seg[i]; return t; },
      play(vol) { play(o, vol); return o; },
    };
    return o;
  }

  function play(s, vol = 0.16) {
    if (typeof muted !== 'undefined' && muted) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const sr = ctx.sampleRate, total = Math.max(1, Math.ceil(s.len() * sr) + 8);
      const buf = ctx.createBuffer(1, total, sr), d = buf.getChannelData(0);
      let t = 0, i0 = 0;
      for (let i = 0; i < s.seg.length; i += 2) {
        const lvl = s.seg[i] ? 1 : -1, t1 = t + s.seg[i + 1], i1 = Math.min(total, Math.round(t1 * sr));
        for (let k = i0; k < i1; k++) d[k] = lvl; i0 = Math.max(i0, i1); t = t1;
      }
      const src = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; src.buffer = buf; src.connect(g); g.connect(ctx.destination); src.start();
    } catch (e) { }
  }
  ['keydown', 'mousedown'].forEach(ev => addEventListener(ev, () => { if (ctx && ctx.state === 'suspended') ctx.resume(); }));

  // first 48 bytes of the Spectrum ROM, used by the game as white noise for its door sound
  const ROM = [0xF3, 0xAF, 0x11, 0xFF, 0xFF, 0xC3, 0xCB, 0x11, 0x2A, 0x5D, 0x5C, 0x22, 0x5F, 0x5C, 0x18, 0x43,
               0xC3, 0xF2, 0x15, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0x2A, 0x5D, 0x5C, 0x7E, 0xCD, 0x7D, 0x00, 0xD0,
               0xCD, 0x74, 0x00, 0x18, 0xF7, 0xFF, 0xFF, 0xFF, 0xC3, 0xB2, 0x33, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF];
  const EAT = [0x80, 0x90, 0x80, 0x90, 0x80, 0x90, 0x80, 0x90, 0x80, 0x70, 0x60, 0x50, 0x40, 0x30, 0x20, 0x10];

  const fx = {
    seq, play,
    walk() { const s = seq(); walkLow ? s.beep(0x60, 4) : s.beep(0x40, 4); walkLow = !walkLow; s.play(); },
    inventory() { seq().beep(0x40, 0x40).play(); },                  // pick up
    drop() { seq().beep(0x20, 0x80).play(); },
    startBeep() { seq().beep(0x80, 0x60).play(); },
    appear() { seq().beep(0x40, 0x10).play(); },                      // player (re)appears
    touching() { const s = seq(); for (let c = 15; c >= 1; c--) s.note(c ^ 0x43, c); s.play(); },      // monster touches player
    entry() { const s = seq(); for (let c = 9; c >= 1; c--) s.note(((~rl(c, 3)) & 255) ^ 0x40, c); s.play(); },   // enter a room
    eat() { const s = seq(); for (let c = 15; c >= 0; c--) s.note(EAT[c], 8); s.play(); },
    axe() { const s = seq(); for (let d = 12; d >= 1; d--) s.click(rr(d)); s.play(); },
    sword() { const s = seq(); for (let d = 16; d >= 1; d--) s.click(rl(rl(d, 2) ^ 7, 2)); s.play(); },
    fireball() { const s = seq(); for (let d = 8; d >= 1; d--) s.click(rl((~d) & 255)); s.play(); },
    weaponPop(n = 1) {                                                // weapon vanishes / creature popped
      const s = seq(); let d = ((rl(n + 1, 4)) | 0x0f) & 0x7f;
      for (;;) { s.click(d ^ 0x20); if (--d === 0) break; if (--d === 0) break; }
      s.play();
    },
    door() {                                                          // short burst of ROM "white noise"
      const s = seq(); const unit = 43 / CPU;
      for (const byte of ROM) { let e = byte; for (let b = 0; b < 8; b++) { e = rr(e); s.seg.push((e & 0x10) ? 1 : 0, unit); } }
      s.play(0.2);
    },
    tunnel() { const s = seq(); for (let i = 0; i < 24; i++) { s.click(0x40 + i * 3); s.rest(0.045); } s.play(); },   // trapdoor fall: clicks
    weapon(kind) { kind === 'sword' ? fx.sword() : kind === 'axe' ? fx.axe() : fx.fireball(); },
  };
  return fx;
})();
