'use strict';
/* Atic Atac - first person 3D version.
   Rooms, doors, items, colours and sprites all come from the original disassembly (data.js).
   World scale: 1 ZX pixel = K world units. */

const K = 0.1, SS = 0.085, WALLH = 4, DOORH = 3, EYE = 1.35;
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- colours / helpers
const ZX = [['#000000', '#000000'], ['#2a3cd8', '#4a64ff'], ['#d02828', '#ff4444'], ['#c82cc8', '#ff54ff'],
            ['#24c038', '#44ff64'], ['#24c0d0', '#44ffff'], ['#d0c024', '#fff048'], ['#cccccc', '#ffffff']];
const inkOf = a => (a & 7) === 0 ? '#2c3050' : ZX[a & 7][(a & 0x40) ? 1 : 0];
const paperOf = a => ZX[(a >> 3) & 7][(a & 0x40) ? 1 : 0];
const rgb = h => [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = n => Math.floor(Math.random() * n);
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- sprite pipeline (same as the 2D version)
function mkPix(w, h) { return { w, h, bit: new Uint8Array(w * h), at: new Uint8Array(w * h) }; }
function spritePix(name, attrName, constAttr) {
  const s = DATA.sprites[name]; const W = s.w * 8, H = s.h; const p = mkPix(W, H);
  const A = attrName && DATA.attrs[attrName];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    p.bit[y * W + x] = (s.d[(H - 1 - y) * s.w + (x >> 3)] >> (7 - (x & 7))) & 1;   // rows are stored bottom-up
    p.at[y * W + x] = A ? (A.d[(y >> 3) * A.w + (x >> 3)] || 0) : constAttr;
  }
  return p;
}
const BANDS = {
  knight: [[0, .22, '#ff5a5a'], [.22, .68, '#e8eeff'], [.68, 1, '#8ea4d8']],
  wizard: [[0, .30, '#b878ff'], [.30, .46, '#ffe2b8'], [.46, 1, '#6a8cff']],
  serf: [[0, .28, '#d89050'], [.28, .70, '#5cd870'], [.70, 1, '#b07838']],
  mummy: [[0, .15, '#fff0c0'], [.15, 1, '#e8d8a0']], dracula: [[0, .3, '#e8e8f8'], [.3, 1, '#ff3860']],
  devil: [[0, .3, '#ff7a30'], [.3, 1, '#e02020']], franken: [[0, .3, '#68e068'], [.3, .6, '#c8c8ff'], [.6, 1, '#7a68d0']],
  hunch: [[0, .35, '#d8a070'], [.35, 1, '#9a7a50']], witch: [[0, .35, '#a050e0'], [.35, 1, '#40c070']],
  monk: [[0, .3, '#e0b080'], [.3, 1, '#a07040']], chicken: [[0, .4, '#ffd060'], [.4, 1, '#d08830']],
  sword: [[0, .6, '#e8f0ff'], [.6, 1, '#ffc040']], axe: [[0, 1, '#d8e0f0']], fire: [[0, .5, '#ffe060'], [.5, 1, '#ff5020']],
};
function bake(pix, o) {
  const W = pix.w + 2, H = pix.h + 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const im = g.createImageData(W, H); const d = im.data;
  const bit = (x, y) => (x < 0 || y < 0 || x >= pix.w || y >= pix.h) ? 0 : pix.bit[y * pix.w + x];
  let reach = null;
  if (o.entity) {
    reach = new Uint8Array(W * H); const st = [0]; reach[0] = 1;
    while (st.length) {
      const i = st.pop(), x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx; if (reach[ni]) continue; if (bit(nx - 1, ny - 1)) continue; reach[ni] = 1; st.push(ni);
      }
    }
  }
  const put = (x, y, col, a = 255) => { const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a; };
  for (let y = 0; y < pix.h; y++) for (let x = 0; x < pix.w; x++) {
    const at = pix.at[y * pix.w + x]; const b = pix.bit[y * pix.w + x];
    let base = o.tint || inkOf(at);
    if (o.bands) for (const bd of o.bands) if (y / pix.h >= bd[0] && y / pix.h < bd[1] && bd[2]) { base = bd[2]; break; }
    const col = rgb(base);
    if (b) {
      let f = 1.2 - 0.55 * (y / pix.h);
      if (!bit(x - 1, y)) f += 0.12; if (!bit(x, y - 1)) f += 0.12; if (!bit(x + 1, y) || !bit(x, y + 1)) f -= 0.12;
      put(x + 1, y + 1, col.map(v => clamp(v * f, 0, 255)));
    } else if (o.entity && !reach[(y + 1) * W + x + 1]) {
      put(x + 1, y + 1, col.map(v => clamp(v * (0.62 - 0.25 * y / pix.h), 0, 255)));
    } else if (!o.entity && (at & 0x38) && ((at >> 3) & 7) !== (at & 7)) {
      put(x + 1, y + 1, rgb(paperOf(at)).map(v => v * 0.3), 150);
    }
  }
  if (o.entity) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (d[(y * W + x) * 4 + 3]) continue;
    if (bit(x - 2, y - 1) || bit(x, y - 1) || bit(x - 1, y - 2) || bit(x - 1, y)) put(x, y, [0, 0, 0], 210);
  }
  g.putImageData(im, 0, 0);
  return c;
}
const spriteCache = {};
function entSprite(name, attr, bandKey, tint) {
  const k = name + '|' + attr + '|' + bandKey + '|' + tint;
  if (!spriteCache[k]) spriteCache[k] = bake(spritePix(name, null, attr), { entity: true, bands: BANDS[bandKey], tint });
  return spriteCache[k];
}
function staticSprite(type) {
  const k = 's' + type;
  if (!spriteCache[k]) {
    const gn = DATA.gfx_data[type - 1], an = DATA.gfx_attrs[type - 1];
    spriteCache[k] = bake(spritePix(gn, DATA.attrs[an] ? an : null, 0x47), { entity: false });
  }
  return spriteCache[k];
}
const SPR = n => DATA.sprite_table[n];
const sprByType = t => DATA.sprite_table[t - 1];
function sizeOf(type) { const s = DATA.sprites[DATA.gfx_data[type - 1]]; return s ? [s.w * 8, s.h] : [16, 16]; }

// ---------------------------------------------------------------- three.js setup
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
const scene3 = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, 1, 0.1, 80);
camera.rotation.order = 'YXZ';
scene3.add(camera);
const torch = new THREE.PointLight(0xffe0b0, 1.1, 18, 1.4); torch.position.set(0, 0.2, 0.4); camera.add(torch);
const ambient = new THREE.AmbientLight(0x404060, 1.0); scene3.add(ambient);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const texMap = new WeakMap();
function texOf(c) {
  let t = texMap.get(c);
  if (!t) { t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.encoding = THREE.sRGBEncoding; texMap.set(c, t); }
  return t;
}
function procCanvas(sz, fn) { const c = document.createElement('canvas'); c.width = c.height = sz; fn(c.getContext('2d'), sz); return c; }
function repTex(c, rx, ry) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; return t; }
const BRICK = procCanvas(128, (g, s) => {
  const R = seeded(3); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 4; col++) {
    const x = col * 32 + (row & 1) * 16, y = row * 16, v = 140 + R() * 70;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x % s, y, 31, 15); if (x + 31 > s) g.fillRect(x - s, y, 31, 15);
  }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .14})`; g.fillRect(R() * s, R() * s, 1 + R() * 3, 1 + R() * 2); }
});
const ROCK = procCanvas(128, (g, s) => {
  const R = seeded(8); g.fillStyle = '#777'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) { const v = 90 + R() * 110; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(R() * s, R() * s, 6 + R() * 16, 0, 7); g.fill(); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${R() * .25})`; g.fillRect(R() * s, R() * s, 1 + R() * 3, 1 + R() * 3); }
});
const TILE = procCanvas(128, (g, s) => {
  const R = seeded(5);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const v = 150 + R() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 64, y * 64, 64, 64); }
  g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 3; for (let i = 0; i < 2; i++) { g.strokeRect(i * 64 + 1.5, 1.5, 64, 128); g.strokeRect(1.5, i * 64 + 1.5, 128, 64); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .12})`; g.fillRect(R() * s, R() * s, 1 + R() * 2, 1 + R() * 2); }
});
const WOOD = procCanvas(64, (g, s) => {
  g.fillStyle = '#8a5a2a'; g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 8) { g.fillStyle = `rgba(0,0,0,${.1 + (x / 8 & 1) * .1})`; g.fillRect(x, 0, 2, s); }
  g.fillStyle = '#3a3a44'; g.fillRect(0, 8, s, 5); g.fillRect(0, s - 14, s, 5);
});
const GLOW = procCanvas(64, (g, s) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });
const FLAME = procCanvas(64, (g, s) => { const q = g.createRadialGradient(32, 40, 0, 32, 40, 30); q.addColorStop(0, 'rgba(255,250,200,1)'); q.addColorStop(.4, 'rgba(255,160,40,.85)'); q.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });
const SHADOW = procCanvas(64, (g, s) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });

// ---------------------------------------------------------------- audio
let AC = null, muted = false;
function beep(f, d, type = 'square', v = .04, slide = 0) {
  if (muted) return; try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), gn = AC.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), AC.currentTime + d);
    gn.gain.value = v; gn.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(gn); gn.connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch (e) { }
}
const SND = {
  step: () => ZXS.walk(), pick: () => ZXS.inventory(), drop: () => ZXS.drop(), eat: () => ZXS.eat(),
  hit: () => ZXS.touching(), pop: () => ZXS.weaponPop(), door: () => ZXS.door(),
  fire: () => ZXS.weapon(CHARS[G.ch].weapon), room: () => ZXS.entry(), fall: () => ZXS.tunnel(),
  unlock: () => ZXS.door(), die: () => ZXS.startBeep(), win: () => ZXS.startBeep(), appear: () => ZXS.appear(),
};

// ---------------------------------------------------------------- input
const keys = {}, pressed = {};
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!keys[e.code]) pressed[e.code] = true; keys[e.code] = true;
  if (AC && AC.state === 'suspended') AC.resume();
});
addEventListener('keyup', e => { keys[e.code] = false; });
let mouseDX = 0, mouseDY = 0, locked = false;
$('gl').addEventListener('click', () => { if (scene === 'play' && !locked) $('gl').requestPointerLock && $('gl').requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === $('gl'); });
addEventListener('mousemove', e => { if (locked) { mouseDX += e.movementX; mouseDY += e.movementY; } });
addEventListener('mousedown', e => { if (locked && e.button === 0) pressed.Space = true; });

// ---------------------------------------------------------------- data tables
const CHARS = [{ name: 'KNIGHT', base: 0, band: 'knight', weapon: 'sword' }, { name: 'WIZARD', base: 16, band: 'wizard', weapon: 'fire' },
               { name: 'SERF', base: 32, band: 'serf', weapon: 'axe' }];
const ITEMNAME = { 0x80: 'LEAF', 0x81: 'KEY', 0x82: 'WINE', 0x83: 'COIN', 0x84: 'WING', 0x85: 'WHIP', 0x86: "FROG'S LEG", 0x87: 'JEWEL', 0x88: 'MONEY BAG', 0x89: 'SKULL', 0x8a: 'CRUCIFIX', 0x8b: 'SPANNER', 0x8c: 'ACG KEY', 0x8d: 'ACG KEY', 0x8e: 'ACG KEY' };
const KEYCOL = { 2: 'RED', 4: 'GREEN', 5: 'CYAN', 6: 'YELLOW' };
const KINDS = {
  0x5c: { fr: [0x5c, 0x5d], sp: 26, chase: .15, dmg: 5, sc: 20 }, 0x5e: { fr: [0x5e, 0x5f], sp: 38, chase: .35, dmg: 6, sc: 30 },
  0x98: { fr: [0x98, 0x99, 0x9a, 0x9b], sp: 50, chase: .3, dmg: 6, sc: 40, fly: 1 }, 0x90: { fr: [0x90, 0x91, 0x92, 0x93], sp: 30, chase: .7, dmg: 9, sc: 60, band: 'witch' },
  0x94: { fr: [0x94, 0x95, 0x96, 0x97], sp: 30, chase: .6, dmg: 8, sc: 60, band: 'monk' }, 0x60: { fr: [0x60, 0x61], sp: 18, chase: .8, dmg: 6, sc: 25 },
  0x62: { fr: [0x62, 0x63], sp: 28, chase: .6, dmg: 8, sc: 50 }, 0x4c: { fr: [0x4c, 0x4d], sp: 30, chase: .2, dmg: 5, sc: 25 },
  0x4e: { fr: [0x4e, 0x4f], sp: 32, chase: .4, dmg: 5, sc: 25 }, 0x68: { fr: [0x68, 0x69], sp: 36, chase: .55, dmg: 7, sc: 40 },
  0x6a: { fr: [0x6a, 0x6b], sp: 44, chase: .3, dmg: 5, sc: 30, fly: 1 },
};
const BOSSBAND = { 0x70: 'mummy', 0x7c: 'dracula', 0x78: 'devil', 0x74: 'franken', 0x9c: 'hunch' };
const DOORTYPES = new Set([1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15, 0x20, 0x21, 0x22, 0x23]);
const MOUNT = new Set([0x11, 0x15, 0x16, 0x1c, 0x1d, 0x25, 0x26]);          // pictures, trophies, shields (hang on the wall)
const WALLFLOOR = new Set([0x1e]);                                    // suits of armour stand on the floor against a wall

// ---------------------------------------------------------------- room geometry
function floorRect(st) { return { x0: 88 - st.w, x1: 88 + st.w + 16, y0: 104 - st.h - 18, y1: 104 + st.h }; }
const roomInk = r => { const a = DATA.room_attrs[r] & 0xff; return inkOf(a === 0 ? 0x47 : a); };
function roomDims(r) {
  const style = DATA.room_attrs[r] >> 8, st = DATA.styles[style], fr = floorRect(st);
  const W = Math.max(6, (fr.x1 - fr.x0) * K), D = Math.max(6, (fr.y1 - fr.y0) * K);
  return { W, D, cx: (fr.x0 + fr.x1) / 2, cy: (fr.y0 + fr.y1) / 2, cave: style === 1 || style === 9 || style === 10, style };
}
function wallOf(b5) { return (b5 & 0x40) ? ((b5 & 0x80) ? 'W' : 'E') : ((b5 & 0x80) ? 'S' : 'N'); }
// world coordinate along the wall (u, as seen from inside the room) of an entity centre
function alongU(wall, c, dm) {   // c = [zx centre, zy centre]
  switch (wall) { case 'N': return (c[0] - dm.cx) * K; case 'S': return -(c[0] - dm.cx) * K; case 'W': return -(c[1] - dm.cy) * K; default: return (c[1] - dm.cy) * K; }
}
function wallCentre(chunk, dm) {
  const [w0] = sizeOf(chunk[0]); const wall = wallOf(chunk[5]);
  const c = (wall === 'N' || wall === 'S') ? [chunk[3] + w0 / 2, 0] : [0, chunk[4] - w0 / 2];
  return { wall, u: alongU(wall, c, dm), w0 };
}
function spawnAt(chunk, r) {     // arrive at the far side of a door (chunk = partner's data)
  const dm = roomDims(r), wc = wallCentre(chunk, dm); const inset = 1.7;
  let x, z, yaw;
  switch (wc.wall) {
    case 'N': x = wc.u; z = -dm.D / 2 + inset; yaw = Math.PI; break;
    case 'S': x = -wc.u; z = dm.D / 2 - inset; yaw = 0; break;
    case 'W': x = -dm.W / 2 + inset; z = -wc.u; yaw = -Math.PI / 2; break;
    default: x = dm.W / 2 - inset; z = wc.u; yaw = Math.PI / 2;
  }
  return { x, z, yaw };
}
const toWorld = (zx, zy, dm) => [(zx - dm.cx) * K, (zy - dm.cy) * K];

// ---------------------------------------------------------------- game state
let G = null, scene = 'menu', menuSel = 0, paused = false, sceneT = 0;
let RM = null;      // current room object: { id, dm, group, ents, solids, torches, dyn }

function newGame(ch) {
  const R = a => a[rint(a.length)];
  const items = DATA.pickups.filter(p => p[0] && p[0] !== 0x8f && p[0] !== 0xa1).map(p => ({ type: p[0], room: p[1], zx: p[3], zy: p[4], attr: p[5], gone: 0 }));
  const mush = DATA.pickups.filter(p => p[0] === 0xa1).map(p => ({ room: p[1], zx: p[3], zy: p[4], gone: 0 }));
  const find = (t, col) => items.find(i => i.type === t && (col === undefined || (i.attr & 7) === col));
  const gk = find(0x81, 4), rk = find(0x81, 2), ck = find(0x81, 5);
  gk.room = R(DATA.green_key_rooms); rk.room = R(DATA.red_key_rooms); ck.room = R(DATA.cyan_key_rooms);
  const ACG = [[0x81, 0x45, 0x7c], [0x85, 0x49, 0x2b], [0x6a, 0x3b, 0x7c], [0x69, 0x71, 0x2b], [0x67, 0x85, 0x7c], [0x68, 0x7f, 0x2b], [0x4d, 0x73, 0x7c], [0x17, 0x10, 0x2b]];
  const row = R(ACG); [0x8c, 0x8d, 0x8e].forEach((t, i) => { find(t).room = row[i]; });
  const bosses = DATA.monsters_init.map(m => ({ type: m[0], room: m[1], x: 0, z: 0, placed: false, t: 0, hop: rnd(6, 14), cd: 0, spr: null }));
  bosses[0].room = rk.room;
  const state = {}, seen = {};
  for (const r in DATA.room_ents) for (const e of DATA.room_ents[r]) {
    if ((e.e[0] === 1 || e.e[0] === 2) && !seen[e.name]) { seen[e.name] = 1; if (Math.random() < .2) state[e.name] = { toggle: 1, open: Math.random() < .5, t: rnd(1, 4) }; }
    if (e.e[0] === 0x19 && !state[e.name]) state[e.name] = { trap: 1, open: Math.random() < .5, t: rnd(2, 6) };
  }
  G = {
    ch, room: 0, x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, step: 0, energy: 240, lives: 3, score: 0, time: 0, t: 0,
    items, mush, bosses, state, inv: [], visited: {}, mons: [], parts: [], proj: null, fireCd: 0, hurtT: 0, dead: 0, fall: null,
    msg: '', msgT: 0, drain: 0, foodQ: [], spawnT: 1.5, bob: 0, handT: 0, entryT: 0, fadeT: 1,
  };
  const dm = roomDims(0); const p = toWorld(0x60 + 8, 0x68 - 8, dm); G.x = p[0]; G.z = p[1]; G.yaw = 0;
  G.visited[0] = 1; enterRoomObj(0); ZXS.startBeep();
}
const visitedPct = () => Math.round(Object.keys(G.visited).length / 149 * 100);
function msg(t, d = 2.4) { G.msg = t; G.msgT = d; }

// ---------------------------------------------------------------- room construction
function mats(ink, cave) {
  const col = new THREE.Color(ink);
  const wallMat = (w, h) => new THREE.MeshLambertMaterial({ map: repTex(cave ? ROCK : BRICK, Math.max(1, w / 2.2), Math.max(1, h / 2.2)), color: col.clone().multiplyScalar(cave ? .62 : .75) });
  const floorMat = (w, d) => new THREE.MeshLambertMaterial({ map: repTex(TILE, w / 2, d / 2), color: col.clone().multiplyScalar(.5) });
  const ceilMat = (w, d) => new THREE.MeshLambertMaterial({ map: repTex(cave ? ROCK : BRICK, w / 3, d / 3), color: col.clone().multiplyScalar(.25) });
  return { wallMat, floorMat, ceilMat, col };
}
function plane(canvas, w, h, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ map: texOf(canvas), transparent: true, alphaTest: .35, side: THREE.DoubleSide, color: opts.color || 0xffffff });
  if (opts.lit) { const l = new THREE.MeshLambertMaterial({ map: texOf(canvas), transparent: true, alphaTest: .35, side: THREE.DoubleSide }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), l); }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
function effType(e) {
  const st = G.state[e.name];
  if (e.type >= 8 && e.type <= 11 && st && st.unlocked) return 2;
  if (e.type >= 12 && e.type <= 15 && st && st.unlocked) return 1;
  if (st && st.toggle) { const cave = e.type === 1; return st.open ? (cave ? 0x23 : 0x21) : (cave ? 0x22 : 0x20); }
  if (e.type === 0x19) return st && st.open ? 0x19 : 0x18;
  return e.type;
}
const hasType = t => G.inv.some(i => i.type === t);
const hasAcg = () => [0x8c, 0x8d, 0x8e].every(hasType);
const hasKey = col => G.inv.some(i => i.type === 0x81 && (i.attr & 7) === col);
function doorOpen(e) {
  if (e.acg) return hasAcg(); if (e.secret) return true;
  const t = effType(e); return t === 1 || t === 2 || t === 3 || t === 0x21 || t === 0x23;
}

function enterRoomObj(r) {
  if (RM) { scene3.remove(RM.group); RM.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.userData.own) o.material.dispose(); }); }
  const dm = roomDims(r), ink = roomInk(r), M = mats(ink, dm.cave);
  const group = new THREE.Group(); scene3.add(group);
  RM = { id: r, dm, ink, group, ents: [], solids: [], torches: [], doors: [], wallsOpen: { N: [], S: [], W: [], E: [] }, doorViews: [], floorObjs: [] };
  G.mons = []; G.parts = []; G.proj = null; G.spawnT = 2;
  scene3.background = new THREE.Color(M.col).multiplyScalar(.05); scene3.fog = new THREE.Fog(M.col.clone().multiplyScalar(.08), 4, 24 + dm.W);
  ambient.color.copy(M.col).multiplyScalar(.45); ambient.intensity = 1.0;
  torch.color.set(0xffe2b8);

  // floor and ceiling
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(dm.W, dm.D), M.floorMat(dm.W, dm.D)); fl.rotation.x = -Math.PI / 2; group.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(dm.W, dm.D), M.ceilMat(dm.W, dm.D)); ce.rotation.x = Math.PI / 2; ce.position.y = WALLH; group.add(ce);

  // entities of this room
  const ents = [];
  for (const en of DATA.room_ents[r] || []) {
    const e = { name: en.name, type: en.e[0], zx: en.e[3], zy: en.e[4], b5: en.e[5], p: en.p, off: en.e[2], r };
    const sec = (e.type === 0x10 || e.type === 0x17 || e.type === 0x1a) && e.p;
    e.door = DOORTYPES.has(e.type) || sec || e.type === 0x24; e.secret = !!sec; e.acg = e.type === 0x24;
    e.trap = e.type === 0x19 && !!e.p;
    [e.w0, e.h0] = sizeOf(e.type === 0x19 ? 0x18 : e.type);
    e.wall = wallOf(e.b5);
    ents.push(e);
  }
  RM.ents = ents;
  // door-like entities that cut openings
  for (const e of ents) if (e.door && !e.secret) {
    const c = (e.wall === 'N' || e.wall === 'S') ? [e.zx + e.w0 / 2, 0] : [0, e.zy - e.w0 / 2];
    e.u = alongU(e.wall, c, dm); e.ow = Math.min(e.w0 * K, (e.wall === 'N' || e.wall === 'S' ? dm.W : dm.D) - 2);
    RM.wallsOpen[e.wall].push(e);
  }
  for (const e of ents) if (e.secret || ((MOUNT.has(e.type) || WALLFLOOR.has(e.type)) )) {
    const c = (e.wall === 'N' || e.wall === 'S') ? [e.zx + e.w0 / 2, 0] : [0, e.zy - e.w0 / 2];
    e.u = alongU(e.wall, c, dm);
  }
  // walls
  const WT = 0.8;
  const wallDefs = {
    N: { pos: [0, 0, -dm.D / 2], rot: 0, L: dm.W }, S: { pos: [0, 0, dm.D / 2], rot: Math.PI, L: dm.W },
    W: { pos: [-dm.W / 2, 0, 0], rot: Math.PI / 2, L: dm.D }, E: { pos: [dm.W / 2, 0, 0], rot: -Math.PI / 2, L: dm.D },
  };
  RM.wallDefs = wallDefs;
  for (const w of 'NSWE') {
    const def = wallDefs[w], wg = new THREE.Group(); wg.position.set(...def.pos); wg.rotation.y = def.rot; group.add(wg); def.g = wg;
    const L = def.L + WT * 2, ops = RM.wallsOpen[w].slice().sort((a, b) => a.u - b.u);
    let cur = -L / 2;
    const seg = (u0, u1, y0, y1) => {
      if (u1 - u0 < .01 || y1 - y0 < .01) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, WT), M.wallMat(u1 - u0, y1 - y0)); m.material.userData.own = 1;
      m.position.set((u0 + u1) / 2, (y0 + y1) / 2, -WT / 2); wg.add(m);
    };
    for (const o of ops) {
      const a = clamp(o.u - o.ow / 2, -def.L / 2 + .3, def.L / 2 - o.ow - .3); o.u = a + o.ow / 2;
      seg(cur, a, 0, WALLH); seg(a, a + o.ow, DOORH, WALLH); cur = a + o.ow;
    }
    seg(cur, L / 2, 0, WALLH);
    // dark passage behind each opening
    for (const o of ops) {
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(o.ow, DOORH), new THREE.MeshBasicMaterial({ color: 0x020206 })); dark.position.set(o.u, DOORH / 2, -.5); wg.add(dark);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(o.ow, DOORH), new THREE.MeshBasicMaterial({ color: M.col, transparent: true, opacity: .1 })); glow.position.set(o.u, DOORH / 2, -.45); wg.add(glow);
    }
  }
  // door views (panel or frame in the opening) + wall decor
  for (const e of ents) {
    const wg = wallDefs[e.wall].g;
    if (e.door && !e.secret) {
      const t = effType(e), [dw, dh] = sizeOf(t);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(e.ow, DOORH), new THREE.MeshLambertMaterial({ color: new THREE.Color(ink).multiplyScalar(.12) }));
      back.position.set(e.u, DOORH / 2, .015); wg.add(back); e.back = back; back.visible = !doorOpen(e);
      const view = new THREE.Mesh(voxGeo(staticSprite(t), { half: 2, relief: true, vs: K }), voxMat);
      view.scale.set(e.ow / (dw * K), DOORH / (dh * K), 1); view.position.set(e.u, 0, .02); wg.add(view);
      e.view = view; e.shownType = t; RM.doorViews.push(e);
    } else if (e.secret || MOUNT.has(e.type) || WALLFLOOR.has(e.type)) {
      const cv = staticSprite(e.type); const h = (cv.height - 2) * K; const floorAligned = e.secret || WALLFLOOR.has(e.type);
      const m = new THREE.Mesh(voxGeo(cv, { half: floorAligned ? 3 : 2, relief: true, vs: K }), voxMat);
      const sc = Math.min(1, 3.4 / h), hs = h * sc; m.scale.setScalar(sc);
      m.position.set(e.u, floorAligned ? 0 : clamp(2.1 - hs / 2, .2, WALLH - hs - .1), .02); wg.add(m);
    }
  }
  // floor-lying and standing objects
  for (const e of ents) {
    if (e.door || MOUNT.has(e.type) || WALLFLOOR.has(e.type) || e.secret) continue;
    const [px, pz] = toWorld(e.zx + e.w0 / 2, e.zy - e.h0 / 2, dm); const w = e.w0 * K, d = e.h0 * K;
    if (e.type === 0x1b || e.type === 0x26 || e.trap || e.type === 0x18) {   // flat on the floor, as a low relief
      const cv = staticSprite(e.type === 0x19 || e.type === 0x18 ? 0x18 : e.type);
      const m = new THREE.Mesh(voxGeo(cv, { half: 1, relief: true, vs: K }), voxMat);
      m.rotation.x = -Math.PI / 2; m.position.set(px, .01, pz + (cv.height - 2) * K / 2); group.add(m); e.floorMesh = m; e.fx = px; e.fz = pz;
      if (e.trap) { const hole = new THREE.Mesh(new THREE.CircleGeometry(Math.min(w, d) * .38, 20), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.rotation.x = -Math.PI / 2; hole.position.set(px, .3, pz); group.add(hole); e.hole = hole; }
    } else if (e.type === 0x12) {           // table
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, .18, d), new THREE.MeshLambertMaterial({ map: texOf(staticSprite(0x12)), color: 0xffffff }));
      top.position.set(px, 1.0, pz); group.add(top);
      const base = new THREE.Mesh(new THREE.BoxGeometry(w * .8, 1, d * .8), new THREE.MeshLambertMaterial({ color: 0x4a1a14 })); base.position.set(px, .5, pz); group.add(base);
      RM.solids.push({ x: px, z: pz, hw: w / 2 + .1, hd: d / 2 + .1 });
    } else if (e.type === 0x1a || e.type === 0x27) {   // barrels
      const n = e.type === 0x27 ? 3 : 1, br = Math.min(w, d) / (n > 1 ? 3.4 : 2.2);
      for (let i = 0; i < n; i++) {
        const bx = px + (n > 1 ? (i === 2 ? 0 : (i - .5) * br * 2.1) : 0), bz = pz, by = i === 2 ? br * 1.7 : 0;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(br, br * .88, br * 2.1, 18), new THREE.MeshLambertMaterial({ map: repTex(WOOD, 2, 1) }));
        b.position.set(bx, br * 1.05 + by, bz); group.add(b);
      }
      RM.solids.push({ x: px, z: pz, hw: w / 2 * .8, hd: d / 2 * .8 });
    }
  }
  // torches
  const tl = [];
  for (const w of 'NSWE') {
    const L = wallDefs[w].L; for (const s of [-.33, .33]) {
      const u = s * L; if (RM.wallsOpen[w].some(o => Math.abs(o.u - u) < o.ow / 2 + 1)) continue;
      if (ents.some(e => e.wall === w && e.u !== undefined && !e.door && Math.abs(e.u - u) < e.w0 * K / 2 + .8)) continue;
      tl.push({ w, u });
    }
  }
  for (const t of tl.slice(0, 6)) {
    const wg = wallDefs[t.w].g;
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(.12, .5, .12), new THREE.MeshLambertMaterial({ color: 0x3a2a1a })); bracket.position.set(t.u, 2.3, .12); wg.add(bracket);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(FLAME), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    f.scale.set(.8, 1, 1); f.position.set(t.u, 2.75, .2); wg.add(f); t.flame = f; RM.torches.push(t);
  }
  // two real lights from the nicest torches
  RM.lights = [];
  for (const t of RM.torches.slice(0, 2)) {
    const l = new THREE.PointLight(0xff9a40, 1.0, 12, 1.5); const wp = new THREE.Vector3(); t.flame.getWorldPosition(wp); l.position.copy(wp); l.position.add(new THREE.Vector3(0, -.2, 0)); group.add(l); RM.lights.push(l);
  }
  RM.dynGroup = new THREE.Group(); group.add(RM.dynGroup); RM.dyn = {};
  clearSmoke(); RM.mist = [];
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(SMOKE_TEX), transparent: true, depthWrite: false, opacity: .1, color: new THREE.Color(ink).lerp(new THREE.Color(0x8890a8), .55), fog: true }));
    const sc = rnd(5, 8); m.scale.set(sc, sc * .6, 1); m.userData.bx = rnd(-dm.W / 2, dm.W / 2); m.userData.bz = rnd(-dm.D / 2, dm.D / 2); m.position.set(m.userData.bx, rnd(.25, .7), m.userData.bz); group.add(m); RM.mist.push(m);
  }
}

// billboards ---------------------------------------------------------------
function billboard(canvas, parent) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(canvas), transparent: true, alphaTest: .3, fog: true }));
  s.center.set(.5, 0); s.scale.set(canvas.width * SS, canvas.height * SS, 1); (parent || RM.dynGroup).add(s); s.userData.cv = canvas; return s;
}
function setBB(s, canvas) { if (s.userData.cv !== canvas) { s.material.map = texOf(canvas); s.material.needsUpdate = true; s.scale.set(canvas.width * SS, canvas.height * SS, 1); s.userData.cv = canvas; } }
function blob(parent, r = .7) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: texOf(SHADOW), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .03; (parent || RM.dynGroup).add(m); return m;
}
function dyn(key, make) { if (!RM.dyn[key]) { RM.dyn[key] = make(); RM.dyn[key].userData.used = true; } RM.dyn[key].userData.used = true; return RM.dyn[key]; }


// ---------------------------------------------------------------- voxel models (every sprite pixel becomes a cube)
const voxCache = new Map();
const voxMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const lin = v => Math.pow(v / 255, 2.2);
function voxGeo(cv, opt) {
  opt = opt || {}; const HALF = opt.half === undefined ? 2 : opt.half, RELIEF = !!opt.relief, VS = opt.vs || SS;
  const CEN = !!opt.center; const key = HALF + (RELIEF ? 'r' : 's') + VS + (CEN ? 'c' : '');
  let per = voxCache.get(cv); if (!per) { per = {}; voxCache.set(cv, per); }
  if (per[key]) return per[key];
  const W = cv.width, H = cv.height, id = cv.getContext('2d').getImageData(0, 0, W, H).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && id[(y * W + x) * 4 + 3] >= 250;
  const dist = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) dist[y * W + x] = 1;
  for (let k = 1; k <= HALF + 1; k++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (dist[y * W + x] !== k) continue;
    const ok = (a, b) => a >= 0 && b >= 0 && a < W && b < H && dist[b * W + a] >= k;
    if (ok(x - 1, y) && ok(x + 1, y) && ok(x, y - 1) && ok(x, y + 1)) dist[y * W + x] = k + 1;
  }
  const half = (x, y) => (x < 0 || y < 0 || x >= W || y >= H || !solid(x, y)) ? -1 : Math.min(dist[y * W + x] - 1, HALF);
  const occ = (x, y, z) => { const h = half(x, y); return h >= 0 && (RELIEF ? (z >= 0 && z <= h) : Math.abs(z) <= h); };
  const pos = [], nor = [], col = [], idx = [];
  const R = seeded(W * 31 + H);
  const FACES = [
    [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], .78], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], .78],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 1.1], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], .5],
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], 1.0], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], .68],
  ];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const h = half(x, y); if (h < 0) continue;
    const r0 = id[(y * W + x) * 4], g0 = id[(y * W + x) * 4 + 1], b0 = id[(y * W + x) * 4 + 2];
    for (let z = RELIEF ? 0 : -h; z <= h; z++) {
      const vr = .93 + R() * .14;
      for (const [n, cs, sh] of FACES) {
        if (occ(x + n[0], y - n[1], z + n[2])) continue;
        if (RELIEF && z + n[2] < 0) continue;          // back of a relief sits against the wall or floor
        const base = pos.length / 3, f = sh * vr;
        for (const c of cs) {
          pos.push((x + c[0] - W / 2) * VS, (H - 2 - y + c[1] - (CEN ? (H - 2) / 2 : 0)) * VS, (RELIEF ? z + c[2] : z + c[2] - .5) * VS); nor.push(n[0], n[1], n[2]);
          col.push(lin(Math.min(255, r0 * f)), lin(Math.min(255, g0 * f)), lin(Math.min(255, b0 * f)));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
  per[key] = geo; return geo;
}
function voxMesh(cv, opt) { const m = new THREE.Mesh(voxGeo(cv, opt), voxMat); m.rotation.order = 'YXZ'; RM.dynGroup.add(m); return m; }
function faceYaw(m, x, z, age, sway) { m.rotation.y = Math.atan2(G.x - x, G.z - z) + Math.sin(age * 2.1) * sway; }


// ---------------------------------------------------------------- walking animation, smoke, mist and monster lights
const SMOKE_TEX = procCanvas(64, (g, sz) => {
  const R = seeded(21);
  for (let i = 0; i < 9; i++) { const x = 32 + (R() - .5) * 26, y = 32 + (R() - .5) * 26, r = 10 + R() * 12, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, sz, sz); }
});
const smokeGroup = new THREE.Group(); scene3.add(smokeGroup);
const smoke = []; let smokeI = 0;
for (let i = 0; i < 200; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(SMOKE_TEX), transparent: true, depthWrite: false, opacity: 0, fog: true }));
  sp.visible = false; smokeGroup.add(sp); smoke.push({ sp, life: 1, max: 1, vx: 0, vy: 0, vz: 0, s0: .5, s1: 1.5, a: .3, rot: 0 });
}
function emitSmoke(x, y, z, col, n, big) {
  for (let i = 0; i < n; i++) {
    const p = smoke[smokeI++ % smoke.length];
    p.life = 0; p.max = big ? rnd(.7, 1.3) : rnd(.9, 1.7); p.s0 = big ? .6 : .35; p.s1 = big ? rnd(1.8, 2.8) : rnd(1.1, 1.8); p.a = big ? .5 : .3;
    const sp = (big ? 2.2 : .35); p.vx = rnd(-sp, sp); p.vz = rnd(-sp, sp); p.vy = big ? rnd(.2, 1.4) : rnd(.35, .9);
    p.sp.position.set(x + rnd(-.25, .25), y + rnd(-.1, .3), z + rnd(-.25, .25)); p.sp.material.color.set(col); p.sp.material.rotation = rnd(0, 6.28);
    p.sp.visible = true; p.sp.scale.set(p.s0, p.s0, 1);
  }
}
function updateSmoke(dt) {
  for (const p of smoke) {
    if (p.life >= p.max) continue; p.life += dt; const k = p.life / p.max;
    if (k >= 1) { p.sp.visible = false; continue; }
    p.sp.position.x += p.vx * dt; p.sp.position.y += p.vy * dt; p.sp.position.z += p.vz * dt; p.vx *= .985; p.vz *= .985;
    const sz = p.s0 + (p.s1 - p.s0) * k; p.sp.scale.set(sz, sz, 1); p.sp.material.opacity = p.a * (1 - k) * Math.min(1, k * 7);
  }
}
function clearSmoke() { for (const p of smoke) { p.life = p.max; p.sp.visible = false; } }
const mLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 7, 1.6); scene3.add(l); return l; });
function makeGlow(col) {
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(GLOW), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: new THREE.Color(col), opacity: .5 }));
  g.scale.set(2.8, 2.8, 1); RM.dynGroup.add(g); return g;
}
// squash/stretch, hop, rock and wing flap, driven by how fast the creature moves
function animVox(m, age, speed, fly, x, z, sway) {
  const mv = Math.min(1, speed / 2.4), ph = age * (7 + speed * 1.7);
  let y, sx, sy, rz, rx;
  if (fly) {
    const f = Math.sin(ph * 1.8); y = .75 + Math.sin(age * 5) * .2; sx = 1 + .32 * f; sy = 1 - .14 * f; rz = Math.sin(age * 3.1) * .3 + f * .12; rx = .18 * mv;
  } else {
    const hop = Math.abs(Math.sin(ph)), sq = Math.cos(ph * 2);
    y = hop * .38 * mv; sy = 1 + .13 * sq * mv + (1 - mv) * Math.sin(age * 2.4) * .035; sx = 1 - .08 * sq * mv; rz = Math.sin(ph) * .22 * mv; rx = .14 * mv;
  }
  m.position.set(x, y, z); m.scale.set(sx, sy, sx);
  m.rotation.set(rx, Math.atan2(G.x - x, G.z - z) + Math.sin(age * 2.1) * sway, rz);
  return y;
}
const BOSSGLOW = { 0x70: '#e8d8a0', 0x7c: '#ff3860', 0x78: '#ff7a30', 0x74: '#68e068', 0x9c: '#d8a070' };

// ---------------------------------------------------------------- game logic
function bounds() { return { x: RM.dm.W / 2 - .55, z: RM.dm.D / 2 - .55 }; }
function inSolid(x, z) { for (const s of RM.solids) if (Math.abs(x - s.x) < s.hw + .4 && Math.abs(z - s.z) < s.hd + .4) return s; return null; }
function itemPos(it) {
  if (it.wx !== undefined) return [it.wx, it.wz];
  const b = bounds(); const p = toWorld(it.zx + 8, it.zy - 8, RM.dm);
  return [clamp(p[0], -b.x, b.x), clamp(p[1], -b.z, b.z)];
}
function hurt(n) { if (G.hurtT > 0) return; G.energy = Math.max(0, G.energy - n); G.hurtT = .4; SND.hit(); const h = $('hurt'); h.style.opacity = .55; setTimeout(() => h.style.opacity = 0, 120); }
function puff(x, z, tint, rev) { G.parts.push({ x, z, tint, t: 0, rev, sp: null }); }
function goRoom(r, x, z, yaw) {
  G.room = r; G.x = x; G.z = z; G.yaw = yaw; G.vx = G.vz = 0; G.entryT = .6; G.fadeT = 1;
  if (!G.visited[r]) { G.visited[r] = 1; G.score += 5; }
  enterRoomObj(r); SND.room();
  for (const b of G.bosses) if (b.room === r) b.placed = false;
}
function useDoor(e) {
  const p = e.p; if (!p) return; const s = spawnAt(p, p[1]); const b = { x: RM.dm.W };
  goRoom(p[1], s.x, s.z, s.yaw);
}
const wallDist = (e, x, z) => { const dm = RM.dm; switch (e.wall) { case 'N': return z + dm.D / 2; case 'S': return dm.D / 2 - z; case 'W': return x + dm.W / 2; default: return dm.W / 2 - x; } };
const playerU = (e, x, z) => { switch (e.wall) { case 'N': return x; case 'S': return -x; case 'W': return -z; default: return z; } };

function updateWorld(dt) {
  G.t += dt;
  for (const k in G.state) { const s = G.state[k]; if (!s.toggle && !s.trap) continue; s.t -= dt; if (s.t <= 0) { s.open = !s.open; s.t = s.trap ? rnd(2, 6) : rnd(3.2, 4.2); if (RM && RM.ents.some(e => e.name === k)) SND.door(); } }
  for (const f of G.foodQ.slice()) { f.t -= dt; if (f.t <= 0) { f.it.gone = 0; G.foodQ.splice(G.foodQ.indexOf(f), 1); } }
}
function playerStep(dt) {
  if (G.fall) {
    G.fall.t += dt;
    if (G.fall.t > 1.4) { const p = G.fall.p, r = p[1], dm = roomDims(r), q = toWorld(p[3] + 8, p[4] - 8, dm); G.fall = null; goRoom(r, q[0], q[1], G.yaw); G.entryT = .8; msg('YOU FELL THROUGH A TRAPDOOR'); }
    return;
  }
  if (G.dead) {
    G.dead += dt;
    if (G.dead > 2) { G.lives--; if (G.lives <= 0) { endGame(false); return; } SND.appear(); G.dead = 0; G.energy = 240; G.hurtT = 1.5; G.entryT = 1; G.fadeT = 1; enterRoomObj(G.room); }
    return;
  }
  G.hurtT -= dt; G.entryT -= dt; G.msgT -= dt; G.fireCd -= dt; G.fadeT = Math.max(0, G.fadeT - dt * 2.5);
  G.drain += dt; if (G.drain >= 1.1) { G.drain = 0; G.energy--; }
  if (G.energy <= 0) { G.dead = .001; SND.die(); return; }
  // look
  const turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
  G.yaw -= turn * 2.3 * dt; G.yaw -= mouseDX * .0024; G.pitch = clamp(G.pitch - mouseDY * .0024, -.6, .6); mouseDX = mouseDY = 0;
  // move
  const fw = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? .7 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const sy = Math.sin(G.yaw), cy = Math.cos(G.yaw);
  let tx = (-sy * fw + cy * st), tz = (-cy * fw - sy * st); const tl = Math.hypot(tx, tz); if (tl > 1) { tx /= tl; tz /= tl; }
  const sp = 4.2, acc = 28;
  G.vx += (tx * sp - G.vx) * Math.min(1, acc * dt / sp); G.vz += (tz * sp - G.vz) * Math.min(1, acc * dt / sp);
  const b = bounds();
  let nx = G.x + G.vx * dt, nz = G.z + G.vz * dt;
  // doorways let the player reach the wall plane
  const pass = (x, z) => RM.ents.some(e => e.door && !e.secret && doorOpen(e) && Math.abs(playerU(e, x, z) - e.u) < e.ow / 2 - .35);
  const okx = Math.abs(nx) <= b.x || (pass(nx, G.z) && Math.abs(nx) <= RM.dm.W / 2 - .2 && Math.abs(G.z) <= b.z);
  const okz = Math.abs(nz) <= b.z || (pass(G.x, nz) && Math.abs(nz) <= RM.dm.D / 2 - .2 && Math.abs(G.x) <= b.x);
  if (okx && !inSolid(nx, G.z)) G.x = nx; else G.vx = 0;
  if (okz && !inSolid(G.x, nz)) G.z = nz; else G.vz = 0;
  const spd = Math.hypot(G.vx, G.vz); G.bob += spd * dt * 2.1; G.step += spd * dt;
  if (Math.floor(G.step / 1.6) !== Math.floor((G.step - spd * dt) / 1.6) && spd > 1) SND.step();
  // doors
  if (G.entryT <= 0) for (const e of RM.ents) {
    if (e.trap) { if (effType(e) === 0x19 && Math.hypot(G.x - e.fx, G.z - e.fz) < .95) { G.fall = { t: 0, p: e.p }; SND.fall(); return; } continue; }
    if (!e.door) continue;
    if (e.secret) {
      const d = wallDist(e, G.x, G.z); if (d < 1.1 && Math.abs(playerU(e, G.x, G.z) - e.u) < e.w0 * K / 2 - .2) { useDoor(e); return; }
      continue;
    }
    const d = wallDist(e, G.x, G.z), du = Math.abs(playerU(e, G.x, G.z) - e.u);
    if (e.type >= 8 && e.type <= 15) {
      const stt = G.state[e.name] || (G.state[e.name] = {});
      if (!stt.unlocked && d < 2.4 && du < e.ow / 2 + .8) {
        const col = [2, 4, 5, 6][(e.type - 8) & 3];
        if (hasKey(col)) { stt.unlocked = true; SND.unlock(); msg('DOOR UNLOCKED'); }
        else if (G.msgT < 0) msg('YOU NEED THE ' + KEYCOL[col] + ' KEY');
      }
    }
    if (e.acg && d < 2.4 && du < e.ow / 2 + .8 && !hasAcg() && G.msgT < 0) msg('YOU NEED THE 3 PIECES OF THE ACG KEY');
    if (!doorOpen(e)) continue;
    if (d < .75 && du < e.ow / 2 - .2) { if (e.acg) { endGame(true); return; } useDoor(e); return; }
  }
  // items
  let near = null, nd = 1.7;
  for (const it of G.items) if (!it.gone && it.room === G.room) {
    const p = itemPos(it), d = Math.hypot(p[0] - G.x, p[1] - G.z);
    if (it.type < 0x80) { if (d < 1.1) { it.gone = 1; G.energy = Math.min(240, G.energy + 64); G.score += 10; SND.eat(); G.foodQ.push({ it, t: rnd(30, 70) }); } }
    else if (d < nd) { nd = d; near = it; }
  }
  G.near = near;
  for (const m of G.mush) if (!m.gone && m.room === G.room) {
    const p = toWorld(m.zx + 8, m.zy - 8, RM.dm); if (Math.hypot(p[0] - G.x, p[1] - G.z) < .9) { m.gone = 1; hurt(60); msg('POISONOUS MUSHROOM!'); puff(p[0], p[1], '#ff4040'); }
  }
  if (pressed.KeyX || pressed.KeyE) {
    if (near && G.inv.length < 3) { near.gone = 1; G.inv.push(near); SND.pick(); msg(ITEMNAME[near.type] || 'ITEM'); G.score += 5; refreshPockets(); }
    else if (near) msg('POCKETS FULL');
    else if (G.inv.length) { const it = G.inv.pop(); it.gone = 0; it.room = G.room; it.wx = clamp(G.x - sy * 1.4, -b.x, b.x); it.wz = clamp(G.z - cy * 1.4, -b.z, b.z); SND.drop(); refreshPockets(); }
  }
  if (pressed.Space && !G.proj && G.fireCd <= 0) {
    const d = [-sy, -cy]; G.proj = { x: G.x + d[0] * .8, z: G.z + d[1] * .8, vx: d[0] * 15, vz: d[1] * 15, t: 0, y: 1.0 + G.pitch * 0 }; G.fireCd = .25; G.handT = .25; SND.fire();
  }
}
function endGame(win) {
  scene = 'over'; sceneT = 0; if (document.exitPointerLock) document.exitPointerLock();
  const tt = Math.floor(G.time), p2 = n => String(n).padStart(2, '0');
  $('otitle').textContent = win ? 'CONGRATULATIONS!' : 'GAME OVER';
  $('osub').textContent = win ? 'YOU ESCAPED FROM THE CASTLE' : 'THE CASTLE CLAIMS YOUR SOUL';
  $('ostats').innerHTML = `TIME ${Math.floor(tt / 3600)}:${p2(Math.floor(tt / 60) % 60)}:${p2(tt % 60)} &nbsp; SCORE ${String(G.score + (win ? 1000 : 0)).padStart(6, '0')} &nbsp; EXPLORED ${visitedPct()}%`;
  $('over').classList.remove('hidden'); if (win) SND.win();
}
function monsStep(dt) {
  const b = bounds();
  G.spawnT -= dt;
  if (G.spawnT <= 0 && G.mons.length < 3 && !G.dead && !G.fall) {
    G.spawnT = rnd(.6, 2.4);
    if (Math.random() < .45) {
      const t = DATA.creatures[rint(DATA.creatures.length)], k = KINDS[t];
      if (k) for (let i = 0; i < 8; i++) {
        const x = rnd(-b.x, b.x), z = rnd(-b.z, b.z);
        if (Math.hypot(x - G.x, z - G.z) > 5 && !inSolid(x, z)) { G.mons.push({ t, k, x, z, vx: 0, vz: 0, dt: 0, age: 0, appear: .7, ink: 2 + rint(6), pop: 0, spr: null, sh: null }); break; }
      }
    }
  }
  for (const m of G.mons) {
    m.age += dt; if (m.pop) { m.pop += dt; continue; } if (m.appear > 0) { m.appear -= dt; continue; }
    m.dt -= dt;
    if (m.dt <= 0) {
      m.dt = rnd(.5, 1.8); let a;
      if (Math.random() < m.k.chase && !G.dead) a = Math.atan2(G.x - m.x, G.z - m.z); else a = rnd(0, Math.PI * 2);
      const sp = m.k.sp * K * rnd(.8, 1.3) * 1.15; m.vx = Math.sin(a) * sp; m.vz = Math.cos(a) * sp;
    }
    let nx = m.x + m.vx * dt, nz = m.z + m.vz * dt;
    if (Math.abs(nx) > b.x || inSolid(nx, m.z)) { m.vx = -m.vx; nx = m.x; }
    if (Math.abs(nz) > b.z || inSolid(m.x, nz)) { m.vz = -m.vz; nz = m.z; }
    m.x = nx; m.z = nz;
    if (!G.dead && !G.fall && G.entryT <= 0 && Math.hypot(m.x - G.x, m.z - G.z) < 1.0 && G.hurtT <= 0) { hurt(m.k.dmg); m.pop = .001; }
    const w = G.proj; if (w && Math.hypot(m.x - w.x, m.z - w.z) < 1.0) { m.pop = .001; G.score += m.k.sc; SND.pop(); G.proj = null; }
  }
  for (const m of G.mons) if (m.pop > .45) { if (m.spr) { RM.dynGroup.remove(m.spr); RM.dynGroup.remove(m.sh); RM.dynGroup.remove(m.glow); } }
  G.mons = G.mons.filter(m => !(m.pop > .45));
  const w = G.proj;
  if (w) { w.t += dt; w.x += w.vx * dt; w.z += w.vz * dt; const s = inSolid(w.x, w.z); if (w.t > 1.2 || Math.abs(w.x) > RM.dm.W / 2 || Math.abs(w.z) > RM.dm.D / 2 || s) { puff(w.x, w.z, '#ffffff'); G.proj = null; SND.pop(); } }
  for (const p of G.parts) p.t += dt;
  for (const p of G.parts) if (p.t >= .5 && p.sp) RM.dynGroup.remove(p.sp);
  G.parts = G.parts.filter(p => p.t < .5);
}
function bossStep(dt) {
  const b = bounds();
  for (const bs of G.bosses) {
    bs.t += dt; bs.cd -= dt;
    if (bs.room !== G.room) {
      bs.hop -= dt;
      if (bs.hop <= 0) {
        bs.hop = rnd(7, 16);
        const ex = (DATA.room_ents[bs.room] || []).filter(en => en.p && [1, 2, 3, 0x20, 0x21, 0x22, 0x23].includes(en.e[0]));
        if (ex.length) { bs.room = ex[rint(ex.length)].p[1]; bs.placed = false; }
      }
      continue;
    }
    if (!bs.placed) { bs.placed = true; for (let i = 0; i < 20; i++) { bs.x = rnd(-b.x, b.x); bs.z = rnd(-b.z, b.z); if (Math.hypot(bs.x - G.x, bs.z - G.z) > 6 && !inSolid(bs.x, bs.z)) break; } bs.spr = null; }
    if (G.dead || G.fall) continue;
    let tx = G.x, tz = G.z, dirv = 1, sp = 2.4;
    const lf = G.items.find(i => i.type === 0x80 && !i.gone && i.room === G.room);
    if (bs.type === 0x70 && lf) { const p = itemPos(lf); tx = p[0]; tz = p[1]; }
    if (bs.type === 0x7c && hasType(0x8a)) dirv = -1;
    if (bs.type === 0x74 && hasType(0x8b)) dirv = -1;
    if (bs.type === 0x78 && hasType(0x82)) dirv = -1;
    if (bs.type === 0x9c) sp = 3.2;
    const a = Math.atan2(tx - bs.x, tz - bs.z) + (dirv < 0 ? Math.PI : 0);
    bs.spd = sp; const nx = bs.x + Math.sin(a) * sp * dt, nz = bs.z + Math.cos(a) * sp * dt;
    if (Math.abs(nx) < b.x && !inSolid(nx, bs.z)) bs.x = nx; if (Math.abs(nz) < b.z && !inSolid(bs.x, nz)) bs.z = nz;
    if (G.entryT <= 0 && Math.hypot(bs.x - G.x, bs.z - G.z) < 1.1 && bs.cd <= 0) { bs.cd = .5; hurt(8); }
  }
}

// ---------------------------------------------------------------- per-frame scene sync
function syncScene(dt) {
  if (!RM) return;
  // reset "used" marks
  for (const k in RM.dyn) RM.dyn[k].userData.used = false;
  // doors that change state
  for (const e of RM.doorViews) {
    const t = effType(e);
    if (t !== e.shownType) { e.shownType = t; const [dw, dh] = sizeOf(t); e.view.geometry = voxGeo(staticSprite(t), { half: 2, relief: true, vs: K }); e.view.scale.set(e.ow / (dw * K), DOORH / (dh * K), 1); }
    e.back.visible = !doorOpen(e);
  }
  for (const e of RM.ents) if (e.trap) { const open = effType(e) === 0x19; e.hole.visible = open; }
  // torches
  for (const t of RM.torches) { const f = .85 + Math.sin(G.t * 11 + t.u * 3) * .12 + Math.random() * .08; t.flame.scale.set(.8 * f, 1 * f, 1); }
  RM.lights.forEach((l, i) => l.intensity = .8 + Math.sin(G.t * 9 + i * 2) * .15 + Math.random() * .1);
  // items: spinning voxel objects
  for (const it of G.items) if (!it.gone && it.room === G.room) {
    const ix = G.items.indexOf(it), p = itemPos(it); const cv = entSprite(sprByType(it.type), it.attr || 0x47, null);
    const s = dyn('i' + ix, () => { const s = voxMesh(cv, { half: 3 }); s.userData.sh = blob(null, .5); return s; });
    const bob = it.type >= 0x80 ? .15 + Math.sin(G.t * 3 + p[0]) * .08 : .05;
    s.position.set(p[0], bob, p[1]); s.rotation.set(0, G.t * (it.type >= 0x80 ? 1.6 : .9) + ix, 0); s.userData.sh.position.set(p[0], .03, p[1]); s.visible = true; s.userData.sh.visible = true;
    if (it.type >= 0x80 && it.type <= 0x8e) {
      const gl = dyn('g' + ix, () => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(GLOW), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: 0xffffaa })); g.scale.set(2.2, 2.2, 1); RM.dynGroup.add(g); return g; });
      gl.position.set(p[0], .7 + bob, p[1]); gl.material.opacity = .45 + .25 * Math.sin(G.t * 4);
    }
  }
  for (const m of G.mush) if (!m.gone && m.room === G.room) {
    const mi = G.mush.indexOf(m), p = toWorld(m.zx + 8, m.zy - 8, RM.dm); const cv = entSprite(SPR(0xa0), 0x42, null);
    const s = dyn('m' + mi, () => voxMesh(cv, { half: 3 })); s.position.set(p[0], 0, p[1]); s.rotation.y = Math.sin(G.t * .8 + mi) * .6;
  }
  // monsters
  const em = [];
  G.mons.forEach((m, i) => {
    let cv;
    if (m.pop) cv = entSprite(['g_pop1', 'g_pop2', 'g_pop3', 'g_pop4'][clamp(Math.floor(m.pop / .12), 0, 3)], 0x47, null, ZX[m.ink][1]);
    else if (m.appear > 0) cv = entSprite(['g_sparkle1', 'g_sparkle2', 'g_sparkle3', 'g_sparkle4'][clamp(Math.floor((.7 - m.appear) / .18), 0, 3)], 0x47, null, ZX[m.ink][1]);
    else {
      const fr = m.k.fr, fi = fr.length === 4 ? ((m.vx < 0 ? [0, 1] : [2, 3])[Math.floor(m.age * 6) & 1]) : (Math.floor(m.age * 6) & 1);
      cv = entSprite(sprByType(fr[fi]), 0x40 | m.ink, m.k.band || null);
    }
    const col = ZX[m.ink][1];
    if (!m.spr) { m.spr = voxMesh(cv); m.sh = blob(null, .6); m.glow = makeGlow(col); m.sacc = 0; }
    m.spr.userData.used = true; m.spr.geometry = voxGeo(cv);
    const spd = (m.pop || m.appear > 0) ? 0 : Math.hypot(m.vx, m.vz);
    const y = animVox(m.spr, m.age, spd, !!m.k.fly, m.x, m.z, .5);
    m.spr.visible = Math.hypot(m.x - G.x, m.z - G.z) > .85;      // never draw a body around the camera
    m.sh.position.set(m.x, .03, m.z); m.sh.scale.setScalar(clamp(1 - y * .6, .5, 1));
    m.glow.position.set(m.x, y + .9, m.z); m.glow.material.opacity = m.pop ? 0 : (m.appear > 0 ? .8 : .32 + .12 * Math.sin(m.age * 5));
    if (!m.pop) { m.sacc += dt * (m.k.fly ? 13 : 9); while (m.sacc >= 1) { m.sacc--; emitSmoke(m.x, y + .2, m.z, col, 1); } em.push({ x: m.x, y: y + .9, z: m.z, col }); }
    else if (!m.burst) { m.burst = 1; emitSmoke(m.x, .7, m.z, col, 18, true); }
  });
  // bosses
  for (const bs of G.bosses) if (bs.room === G.room && bs.placed) {
    const fr = [0, 1, 2, 1][Math.floor(bs.t * 5) & 3]; const cv = entSprite(SPR(bs.type - 1 + fr), 0x47, BOSSBAND[bs.type]);
    const s = dyn('b' + bs.type, () => voxMesh(cv)); s.geometry = voxGeo(cv);
    const by = animVox(s, bs.t, bs.spd || 0, false, bs.x, bs.z, .4); const bc = BOSSGLOW[bs.type];
    const bg = dyn('bg' + bs.type, () => makeGlow(bc)); bg.position.set(bs.x, by + 1, bs.z); bg.material.opacity = .3 + .1 * Math.sin(bs.t * 4);
    bs.sacc = (bs.sacc || 0) + dt * 14; while (bs.sacc >= 1) { bs.sacc--; emitSmoke(bs.x, by + .3, bs.z, bc, 1); } em.push({ x: bs.x, y: by + 1, z: bs.z, col: bc });
    const sh = dyn('bs' + bs.type, () => blob(null, .8)); sh.position.set(bs.x, .03, bs.z);
  }
  em.sort((p, q) => Math.hypot(p.x - G.x, p.z - G.z) - Math.hypot(q.x - G.x, q.z - G.z));
  mLights.forEach((l, i) => { const e = em[i]; if (e) { l.position.set(e.x, e.y, e.z); l.color.set(e.col); l.intensity = 1.1 + Math.sin(G.t * 7 + i) * .2; } else l.intensity = 0; });
  updateSmoke(dt);
  if (RM.mist) RM.mist.forEach((m, i) => { m.position.x = m.userData.bx + Math.sin(G.t * .25 + i * 1.7) * 1.6; m.position.z = m.userData.bz + Math.cos(G.t * .2 + i * 2.3) * 1.3; m.material.opacity = .09 + .04 * Math.sin(G.t * .6 + i); });
  // projectile
  const w = G.proj;
  if (w) {
    const ch = CHARS[G.ch], O = { half: 3, vs: .07, center: true };
    const nm = ch.weapon === 'sword' ? 'g_sword1' : ch.weapon === 'axe' ? 'g_axe1' : 'g_fireball' + (1 + Math.floor(w.t * 20) % 3);
    const cv = entSprite(nm, 0x47, ch.weapon);
    const s = dyn('proj', () => voxMesh(cv, O)); s.geometry = voxGeo(cv, O);
    const phi = Math.atan2(-w.vx, -w.vz);
    if (ch.weapon === 'sword') { s.position.set(w.x, .95, w.z); s.rotation.set(-Math.PI / 2, phi, 0); }
    else if (ch.weapon === 'axe') { s.position.set(w.x, .95, w.z); s.rotation.set(0, phi + Math.PI / 2, -w.t * 17); }
    else { s.position.set(w.x, .9, w.z); s.rotation.set(0, Math.atan2(G.x - w.x, G.z - w.z), w.t * 9); }
    if (ch.weapon === 'fire') { const gl = dyn('pg', () => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(GLOW), blending: THREE.AdditiveBlending, transparent: true, color: 0xff8030, depthWrite: false })); g.scale.set(3, 3, 1); RM.dynGroup.add(g); return g; }); gl.position.set(w.x, .9, w.z); }
  }
  // particles
  for (const p of G.parts) {
    const cv = entSprite((p.rev ? ['g_sparkle1', 'g_sparkle2', 'g_sparkle3', 'g_sparkle4'] : ['g_pop1', 'g_pop2', 'g_pop3', 'g_pop4'])[clamp(Math.floor(p.t / .12), 0, 3)], 0x47, null, p.tint);
    if (!p.sp) p.sp = billboard(cv); setBB(p.sp, cv); p.sp.position.set(p.x, .4, p.z); p.sp.userData.used = true;
  }
  // hide unused dynamic objects
  for (const k in RM.dyn) { const o = RM.dyn[k]; o.visible = !!o.userData.used; if (o.userData.sh) o.userData.sh.visible = !!o.userData.used; }
  // camera
  const bob = Math.sin(G.bob) * .05 * Math.min(1, Math.hypot(G.vx, G.vz) / 3);
  camera.position.set(G.x, EYE + bob + (G.dead ? -Math.min(.9, G.dead * 1.5) : 0), G.z);
  camera.rotation.set(G.pitch + (G.dead ? .3 : 0), G.yaw, G.dead ? Math.min(.6, G.dead) : 0);
  if (G.fall) { camera.position.y = EYE - G.fall.t * 1.1; camera.rotation.z = G.fall.t * .6; }
  torch.intensity = 1.0 + Math.sin(G.t * 13) * .08;
}

// ---------------------------------------------------------------- weapon held in front of the camera (voxel)
let handMesh = null;
const HAND_OPT = { half: 3, vs: .055 };
function buildHand() {
  if (handMesh) camera.remove(handMesh);
  const ch = CHARS[G.ch], nm = ch.weapon === 'sword' ? 'g_sword1' : ch.weapon === 'axe' ? 'g_axe1' : 'g_fireball1';
  handMesh = new THREE.Mesh(voxGeo(entSprite(nm, 0x47, ch.weapon), HAND_OPT), voxMat); handMesh.rotation.order = 'YXZ'; camera.add(handMesh);
  $('hand').style.display = 'none';
}
function updateHand() {
  if (!handMesh) return;
  handMesh.visible = scene === 'play' && !G.dead && !G.fall;
  const sw = G.handT > 0 ? Math.sin((1 - G.handT / .25) * Math.PI) : 0, mv = Math.min(1, Math.hypot(G.vx, G.vz) / 3);
  handMesh.position.set(.52 + Math.sin(G.bob * .5) * .03 * mv, -.8 + Math.abs(Math.sin(G.bob)) * .035 * mv + sw * .3 + Math.sin(G.t * 2) * .01, -.95 - sw * .45);
  handMesh.rotation.set(-.2 - sw * 1.1, -.4, -.12 + sw * .25);
}

// ---------------------------------------------------------------- HUD
const miniCtx = $('mini').getContext('2d');
function drawMini() {
  const c = miniCtx, S = 150; c.clearRect(0, 0, S, S); if (!RM) return;
  const dm = RM.dm, sc = Math.min((S - 22) / dm.W, (S - 22) / dm.D), ox = S / 2, oz = S / 2;
  const X = x => ox + x * sc, Z = z => oz + z * sc;
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, S, S);
  c.strokeStyle = RM.ink; c.lineWidth = 2; c.strokeRect(X(-dm.W / 2), Z(-dm.D / 2), dm.W * sc, dm.D * sc);
  for (const e of RM.ents) if (e.door && !e.secret || e.secret) {
    let col = doorOpen(e) ? '#44ffff' : '#ff6060'; if (e.type >= 8 && e.type <= 15 && !(G.state[e.name] || {}).unlocked) col = ZX[[2, 4, 5, 6][(e.type - 8) & 3]][1];
    if (e.acg) col = '#ff54ff'; if (e.secret) col = '#ffe060';
    const w = e.wall, u = e.u === undefined ? 0 : e.u, l = (e.ow || 2) * sc; c.fillStyle = col;
    if (w === 'N') c.fillRect(X(u) - l / 2, Z(-dm.D / 2) - 2, l, 5); else if (w === 'S') c.fillRect(X(-u) - l / 2, Z(dm.D / 2) - 2, l, 5);
    else if (w === 'W') c.fillRect(X(-dm.W / 2) - 2, Z(-u) - l / 2, 5, l); else c.fillRect(X(dm.W / 2) - 2, Z(u) - l / 2, 5, l);
  }
  for (const it of G.items) if (!it.gone && it.room === G.room) { const p = itemPos(it); c.fillStyle = it.type >= 0x80 ? '#ffe060' : '#60ff80'; c.fillRect(X(p[0]) - 2, Z(p[1]) - 2, 4, 4); }
  c.fillStyle = '#ff4040'; for (const m of G.mons) if (!m.pop) c.fillRect(X(m.x) - 2, Z(m.z) - 2, 5, 5);
  c.fillStyle = '#ff40ff'; for (const b of G.bosses) if (b.room === G.room && b.placed) c.fillRect(X(b.x) - 3, Z(b.z) - 3, 7, 7);
  c.save(); c.translate(X(G.x), Z(G.z)); c.rotate(-G.yaw); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(-5, 5); c.closePath(); c.fill(); c.restore();
}
function refreshPockets() {
  const s = $('slots'); s.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const d = document.createElement('div'); d.className = 'slot'; const it = G.inv[i];
    if (it) { const c = document.createElement('canvas'); const src = entSprite(sprByType(it.type), it.attr, null); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.style.height = (src.height * 3) + 'px'; d.appendChild(c); }
    s.appendChild(d);
  }
}
function drawChicken() {
  const cv = $('chick').querySelector('canvas'); const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  const e = clamp(G.energy / 240, 0, 1);
  if (!drawChicken.ce) {
    drawChicken.ce = bake(spritePix('g_chicken_empty', null, 0x47), { entity: true, bands: [[0, 1, '#9c8a68']] });
    drawChicken.cf = bake(spritePix('g_chicken_full', null, 0x47), { entity: true, bands: BANDS.chicken });
  }
  g.drawImage(drawChicken.ce, 0, 2); g.save(); g.beginPath(); g.rect(0, 2 + 32 * (1 - e), 60, 40); g.clip(); g.drawImage(drawChicken.cf, 0, 2); g.restore();
  const bar = $('ebar').firstChild; bar.style.width = (e * 100) + '%'; bar.style.background = e > .5 ? '#40d050' : e > .25 ? '#f0c030' : '#e03030';
}
function refreshLives() {
  const L = $('lives'); L.innerHTML = ''; const ch = CHARS[G.ch];
  for (let i = 0; i < G.lives; i++) { const src = entSprite(SPR(ch.base + 13), 0x47, ch.band); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); L.appendChild(c); }
}
function refreshHand() {
  const ch = CHARS[G.ch]; const name = ch.weapon === 'sword' ? 'g_sword1' : ch.weapon === 'axe' ? 'g_axe1' : 'g_fireball1';
  const src = entSprite(name, 0x47, ch.weapon); const c = $('hand').querySelector('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').clearRect(0, 0, c.width, c.height); c.getContext('2d').drawImage(src, 0, 0);
}
let hudLast = {};
function updateHud() {
  const tt = Math.floor(G.time), p2 = n => String(n).padStart(2, '0');
  $('time').textContent = `${Math.floor(tt / 3600) % 16}:${p2(Math.floor(tt / 60) % 60)}:${p2(tt % 60)}`;
  $('score').textContent = String(G.score).padStart(6, '0'); $('map').textContent = visitedPct() + '%';
  if (hudLast.e !== G.energy) { hudLast.e = G.energy; drawChicken(); }
  if (hudLast.l !== G.lives) { hudLast.l = G.lives; refreshLives(); }
  $('msg').textContent = G.msgT > 0 && !G.dead ? G.msg : '';
  const nm = G.inv.length ? ITEMNAME[G.inv[G.inv.length - 1].type] : ''; $('itemname').textContent = nm;
  $('hint').textContent = G.near && !G.dead ? `X: PICK UP ${ITEMNAME[G.near.type]}` : '';
  $('hand').style.transform = `translate(${Math.sin(G.bob * .5) * 6}px,${Math.abs(Math.sin(G.bob)) * 5 - (G.handT > 0 ? 40 * Math.sin(Math.min(1, (.25 - G.handT) / .25) * Math.PI) : 0)}px) rotate(${G.handT > 0 ? -25 * Math.sin((.25 - G.handT) / .25 * Math.PI) : 0}deg)`;
  $('fade').style.opacity = G.fall ? Math.min(1, G.fall.t / 1.2) : G.dead ? Math.min(1, G.dead / 1.6) : G.fadeT;
  drawMini();
}

// ---------------------------------------------------------------- menu
function buildMenu() {
  const c = $('cards'); c.innerHTML = '';
  CHARS.forEach((ch, i) => {
    const d = document.createElement('div'); d.className = 'card' + (i === menuSel ? ' sel' : '');
    const src = entSprite(SPR(ch.base + 13), 0x47, ch.band); const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0);
    d.appendChild(cv); const t = document.createElement('div'); t.innerHTML = `<b>${i + 1}</b> ${ch.name}`; d.appendChild(t);
    d.onclick = () => { menuSel = i; startGame(); }; c.appendChild(d);
  });
}
function startGame() {
  newGame(menuSel); scene = 'play'; $('menu').classList.add('hidden'); $('over').classList.add('hidden');
  refreshPockets(); refreshLives(); refreshHand(); buildHand(); hudLast = {}; SND.room();
}
buildMenu();

// ---------------------------------------------------------------- main loop
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (pressed.KeyM) muted = !muted;
  if (scene === 'menu') {
    if (pressed.ArrowLeft) { menuSel = (menuSel + 2) % 3; buildMenu(); }
    if (pressed.ArrowRight) { menuSel = (menuSel + 1) % 3; buildMenu(); }
    for (let i = 0; i < 3; i++) if (pressed['Digit' + (i + 1)]) { menuSel = i; buildMenu(); }
    if (pressed.Enter) startGame();
    camera.position.set(0, 1, 0);
    renderer.render(scene3, camera);
  } else if (scene === 'play') {
    if (pressed.KeyP) paused = !paused;
    if (!paused) {
      acc += dt;
      while (acc >= 1 / 60) { acc -= 1 / 60; const h = 1 / 60; G.time += h; updateWorld(h); playerStep(h); if (scene !== 'play') break; if (!G.fall) { monsStep(h); bossStep(h); } if (G.handT > 0) G.handT -= h; }
    }
    if (scene === 'play') { syncScene(dt); updateHand(); renderer.render(scene3, camera); updateHud(); }
  } else if (scene === 'over') {
    sceneT += dt; syncScene(dt); renderer.render(scene3, camera);
    if (sceneT > .8 && pressed.Enter) { scene = 'menu'; $('over').classList.add('hidden'); $('menu').classList.remove('hidden'); }
  }
  for (const k in pressed) pressed[k] = false;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
