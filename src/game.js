import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  ZOMBİ: SAĞ QALMA — 3D survival game for mobile (touch) + desktop  */
/* ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ui = {
  hpbar: $('hpbar'), hptext: $('hptext'), wavenum: $('wavenum'), score: $('score'),
  ammo: $('ammo'), reload: $('reload'), banner: $('banner'), hurt: $('hurt'),
  stick: $('stick'), knob: $('knob'), fire: $('fire'),
  start: $('start'), over: $('over'), playbtn: $('playbtn'), againbtn: $('againbtn'),
  overscore: $('overscore'), overwave: $('overwave'), overkills: $('overkills'),
};

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WORLD_RADIUS = 36;

/* ----------------------------- renderer --------------------------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c1522);
scene.fog = new THREE.Fog(0x0c1522, 20, 64);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 160);

/* ------------------------------ lights ---------------------------- */
scene.add(new THREE.HemisphereLight(0x5b7ab0, 0x18202a, 1.35));
const moon = new THREE.DirectionalLight(0xb9cdf5, 1.25);
moon.position.set(-14, 24, -10);
scene.add(moon);
const lantern = new THREE.PointLight(0xffc27a, 38, 26, 1.6);
lantern.position.set(0, 3, 0);
scene.add(lantern);

const moonBall = new THREE.Mesh(
  new THREE.SphereGeometry(3.4, 20, 20),
  new THREE.MeshBasicMaterial({ color: 0xe6ecff, fog: false })
);
moonBall.position.set(-46, 52, -70);
scene.add(moonBall);

/* --------------------------- helpers ------------------------------ */
const mat = (color, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.85, metalness: o.m ?? 0.05, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1 });
const box = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#2a3833';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const s = rand(4, 26);
    g.fillStyle = `rgba(${rand(14, 42) | 0},${rand(28, 58) | 0},${rand(24, 50) | 0},${rand(0.15, 0.5)})`;
    g.fillRect(rand(0, 512), rand(0, 512), s, s * rand(0.3, 1));
  }
  g.strokeStyle = 'rgba(6,8,10,0.55)';
  for (let i = 0; i < 26; i++) {
    g.lineWidth = rand(1, 3);
    g.beginPath();
    let x = rand(0, 512), y = rand(0, 512);
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += rand(-50, 50); y += rand(-50, 50); g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------ world ----------------------------- */
const obstacles = [];

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(130, 130),
  new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// dark border ring (fog swallows it)
const wallMat = mat(0x0d1117, { r: 1 });
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  const w = box(8, rand(5, 9), 2, wallMat);
  w.position.set(Math.cos(a) * (WORLD_RADIUS + 4), 3, Math.sin(a) * (WORLD_RADIUS + 4));
  w.rotation.y = -a + Math.PI / 2;
  scene.add(w);
}

// ruined buildings around the arena
const winMat = mat(0x1b2028, { r: 0.6 });
const winLit = new THREE.MeshStandardMaterial({ color: 0x2a2a1a, emissive: 0xffb347, emissiveIntensity: 0.9, roughness: 0.5 });
for (let i = 0; i < 13; i++) {
  const a = (i / 13) * Math.PI * 2 + rand(-0.15, 0.15);
  const r = rand(29, 41);
  const bw = rand(4.5, 8), bh = rand(5, 16), bd = rand(4, 8);
  const b = box(bw, bh, bd, mat(new THREE.Color().setHSL(0.6, 0.12, rand(0.06, 0.11)), { r: 0.95 }));
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  b.position.set(x, bh / 2, z);
  b.rotation.y = rand(0, Math.PI);
  scene.add(b);
  for (let w = 0; w < 4; w++) {
    if (Math.random() < 0.45) continue;
    const win = box(0.55, 0.7, 0.08, winLit);
    win.position.set(rand(-bw / 2 + 0.8, bw / 2 - 0.8), rand(1.6, bh - 1.2), bd / 2 + 0.05);
    b.add(win);
  }
  obstacles.push({ x, z, r: Math.max(bw, bd) * 0.42 });
}

// barrels, crates, dead trees inside the arena
const barrelMat = mat(0x5b3a2a, { r: 0.8, m: 0.3 });
const crateMat = mat(0x6b5a3a, { r: 0.95 });
const trunkMat = mat(0x2b2320, { r: 1 });
for (let i = 0; i < 26; i++) {
  const a = rand(0, Math.PI * 2), r = rand(7, 27);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const kind = i % 3;
  if (kind === 0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.15, 10), barrelMat);
    m.position.set(x, 0.58, z);
    scene.add(m);
    obstacles.push({ x, z, r: 0.55 });
  } else if (kind === 1) {
    const m = box(0.95, 0.95, 0.95, crateMat);
    m.position.set(x, 0.48, z);
    m.rotation.y = rand(0, Math.PI);
    scene.add(m);
    obstacles.push({ x, z, r: 0.72 });
  } else {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, rand(3.2, 5), 7), trunkMat);
    tr.position.y = 2;
    g.add(tr);
    for (let k = 0; k < 3; k++) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, rand(1.0, 1.9), 6), trunkMat);
      br.position.set(rand(-0.5, 0.5), rand(2.4, 4.2), rand(-0.5, 0.5));
      br.rotation.set(rand(-1.1, 1.1), 0, rand(-1.1, 1.1));
      g.add(br);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    obstacles.push({ x, z, r: 0.35 });
  }
}

// a few warm street lamps for mood
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2 + 0.6, r = 15;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.6, 8), mat(0x1a1e24, { m: 0.5, r: 0.5 }));
  pole.position.set(x, 2.3, z);
  scene.add(pole);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  bulb.position.set(x, 4.7, z);
  scene.add(bulb);
  const pl = new THREE.PointLight(0xffb066, 10, 13, 1.8);
  pl.position.set(x, 4.4, z);
  scene.add(pl);
  obstacles.push({ x, z, r: 0.25 });
}

/* ------------------------------ player ---------------------------- */
const player = new THREE.Group();
{
  const skin = mat(0xe8b07a, { r: 0.8 });
  const shirt = mat(0x3fa3ad, { r: 0.85 });
  const pants = mat(0x252b38, { r: 0.9 });
  const dark = mat(0x15171c, { r: 0.55, m: 0.4 });

  const torso = box(0.74, 0.86, 0.42, shirt);
  torso.position.y = 1.26;
  player.add(torso);

  const head = box(0.5, 0.5, 0.5, skin);
  head.position.y = 1.97;
  player.add(head);

  const hair = box(0.54, 0.16, 0.54, mat(0x2a1d14));
  hair.position.y = 2.24;
  player.add(hair);

  // eyes on +z face
  for (const sx of [-0.12, 0.12]) {
    const eye = box(0.08, 0.08, 0.03, new THREE.MeshBasicMaterial({ color: 0x10161f }));
    eye.position.set(sx, 2.0, 0.26);
    player.add(eye);
  }

  const mkLimb = (w, h, d, material, px, py, oz = 0) => {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, 0);
    const m = box(w, h, d, material);
    m.position.y = -h / 2 + oz;
    pivot.add(m);
    player.add(pivot);
    return pivot;
  };
  const legL = mkLimb(0.28, 0.78, 0.32, pants, -0.19, 0.84);
  const legR = mkLimb(0.28, 0.78, 0.32, pants, 0.19, 0.84);
  const armL = mkLimb(0.22, 0.62, 0.24, shirt, -0.49, 1.64);
  const armR = mkLimb(0.22, 0.62, 0.24, shirt, 0.49, 1.64);

  const gun = box(0.14, 0.18, 0.72, dark);
  gun.position.set(0, -0.62, 0.34);
  armR.add(gun);
  const gunTip = new THREE.Object3D();
  gunTip.position.set(0, -0.62, 0.74);
  armR.add(gunTip);

  // soft "lantern" glow near the player
  const glow = new THREE.PointLight(0xffc27a, 20, 18, 1.7);
  glow.position.set(0, 2.4, 0.6);
  player.add(glow);

  player.userData = { legL, legR, armL, armR, gunTip, glow, phase: 0, recoil: 0 };
}
scene.add(player);

/* ----------------------------- zombies ---------------------------- */
const Z = {
  bodyGeo: new THREE.BoxGeometry(0.72, 0.92, 0.42),
  headGeo: new THREE.BoxGeometry(0.5, 0.5, 0.5),
  armGeo: new THREE.BoxGeometry(0.22, 0.66, 0.24),
  legGeo: new THREE.BoxGeometry(0.28, 0.8, 0.32),
  eyeGeo: new THREE.BoxGeometry(0.09, 0.07, 0.04),
  mats: [
    mat(0x4c8a3c, { r: 0.95 }),
    mat(0x3f7038, { r: 0.95 }),
    mat(0x5c9c4a, { r: 0.95 }),
    mat(0x6a8a4f, { r: 0.95 }),
  ],
  cloth: [mat(0x3a3130, { r: 1 }), mat(0x2e3a4a, { r: 1 }), mat(0x453a2a, { r: 1 })],
  eye: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
};

function buildZombie() {
  const g = new THREE.Group();
  const skin = Z.mats[(Math.random() * Z.mats.length) | 0];
  const cloth = Z.cloth[(Math.random() * Z.cloth.length) | 0];

  const torso = new THREE.Mesh(Z.bodyGeo, cloth);
  torso.position.y = 1.28;
  g.add(torso);

  const head = new THREE.Mesh(Z.headGeo, skin);
  head.position.y = 1.98;
  g.add(head);
  for (const sx of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(Z.eyeGeo, Z.eye);
    eye.position.set(sx, 2.02, 0.27);
    head.add(eye);
  }

  const mk = (geo, material, px, py) => {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, 0);
    const m = new THREE.Mesh(geo, material);
    m.position.y = -(geo.parameters.height / 2);
    pivot.add(m);
    g.add(pivot);
    return pivot;
  };
  const armL = mk(Z.armGeo, skin, -0.49, 1.66);
  const armR = mk(Z.armGeo, skin, 0.49, 1.66);
  const legL = mk(Z.legGeo, cloth, -0.19, 0.86);
  const legR = mk(Z.legGeo, cloth, 0.19, 0.86);

  g.userData = { armL, armR, legL, legR, torso, head };
  return g;
}

/* ------------------------------ state ----------------------------- */
const S = {
  state: 'menu',
  hp: 100, maxHp: 100,
  ammo: 12, ammoMax: 12, reloading: false, reloadT: 0, fireCd: 0,
  score: 0, kills: 0,
  wave: 1, toSpawn: 0, spawnT: 0, waveT: 0,
  camYaw: 0, shake: 0,
  bannerT: 0,
};

const zombies = [];
const particles = [];
const tracers = [];
const pickups = [];

const zTmp = new THREE.Vector3();

/* ------------------------------ audio ----------------------------- */
let actx = null;
function ensureAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) actx = new AC();
  }
  if (actx && actx.state === 'suspended') actx.resume();
}
function tone(f0, f1, dur, type, vol, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(actx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, q = 1, type = 'bandpass', delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay;
  const len = Math.max(1, (actx.sampleRate * dur) | 0);
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = actx.createBufferSource();
  src.buffer = buf;
  const f = actx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = actx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(actx.destination);
  src.start(t);
}
const sfx = {
  shoot() { noise(0.11, 0.32, 1500, 0.7); tone(170, 45, 0.1, 'square', 0.16); },
  hit() { noise(0.07, 0.2, 500, 1.2, 'lowpass'); },
  kill() { noise(0.22, 0.28, 260, 0.8, 'lowpass'); tone(90, 35, 0.22, 'sawtooth', 0.12); },
  growl() { tone(rand(70, 110), rand(45, 70), rand(0.3, 0.5), 'sawtooth', 0.045); },
  hurt() { tone(230, 80, 0.28, 'triangle', 0.28); noise(0.12, 0.18, 350, 1); },
  pickup() { tone(620, 980, 0.16, 'sine', 0.2); tone(930, 1350, 0.16, 'sine', 0.14, 0.1); },
  wave() { tone(140, 420, 0.5, 'sawtooth', 0.12); tone(70, 60, 0.7, 'triangle', 0.16, 0.05); },
  empty() { noise(0.05, 0.1, 2600, 2); },
};

/* ------------------------------ input ----------------------------- */
const input = { jx: 0, jy: 0, fire: false, keys: {} };
let stickId = null;

function stickRadius() { return 44; }
function setKnob(dx, dy) {
  ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
function stickMove(e) {
  const r = ui.stick.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const max = stickRadius();
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  setKnob(dx, dy);
  input.jx = dx / max;
  input.jy = dy / max;
}
function stickEnd(e) {
  if (e.pointerId !== stickId) return;
  stickId = null;
  input.jx = 0; input.jy = 0;
  setKnob(0, 0);
}
ui.stick.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  if (stickId !== null) return;
  stickId = e.pointerId;
  try { ui.stick.setPointerCapture(e.pointerId); } catch {}
  stickMove(e);
});
ui.stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
ui.stick.addEventListener('pointerup', stickEnd);
ui.stick.addEventListener('pointercancel', stickEnd);
ui.stick.addEventListener('lostpointercapture', stickEnd);

ui.fire.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  ensureAudio();
  input.fire = true;
  ui.fire.classList.add('down');
  try { ui.fire.setPointerCapture(e.pointerId); } catch {}
});
const fireEnd = () => { input.fire = false; ui.fire.classList.remove('down'); };
ui.fire.addEventListener('pointerup', fireEnd);
ui.fire.addEventListener('pointercancel', fireEnd);
ui.fire.addEventListener('lostpointercapture', fireEnd);

window.addEventListener('keydown', (e) => {
  ensureAudio();
  input.keys[e.code] = true;
  if (e.code === 'Space') { input.fire = true; e.preventDefault(); }
  if (e.code === 'Enter' && S.state !== 'playing') startGame();
});
window.addEventListener('keyup', (e) => {
  input.keys[e.code] = false;
  if (e.code === 'Space') input.fire = false;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

function keyVector() {
  const k = input.keys;
  let x = 0, y = 0;
  if (k.KeyA || k.ArrowLeft) x -= 1;
  if (k.KeyD || k.ArrowRight) x += 1;
  if (k.KeyW || k.ArrowUp) y -= 1;
  if (k.KeyS || k.ArrowDown) y += 1;
  const l = Math.hypot(x, y);
  return l > 0 ? { x: x / l, y: y / l } : null;
}

/* ----------------------------- visuals ---------------------------- */
const muzzleLight = new THREE.PointLight(0xffd27a, 0, 9, 2);
scene.add(muzzleLight);

const particleGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const particleMat = new THREE.MeshBasicMaterial({ color: 0x8f1414 });
const particleMat2 = new THREE.MeshBasicMaterial({ color: 0x3f7a2f });

function burst(pos, count, material) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(particleGeo, material);
    m.position.copy(pos);
    m.position.x += rand(-0.25, 0.25);
    m.position.y += rand(-0.25, 0.25);
    m.position.z += rand(-0.25, 0.25);
    m.rotation.set(rand(0, 3), rand(0, 3), 0);
    const v = new THREE.Vector3(rand(-3, 3), rand(1.5, 5.5), rand(-3, 3));
    scene.add(m);
    particles.push({ m, v, life: rand(0.35, 0.65), maxLife: 0.65 });
  }
}

const tracerMat = new THREE.LineBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.9 });
function tracer(from, to) {
  const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
  const line = new THREE.Line(geo, tracerMat.clone());
  scene.add(line);
  tracers.push({ line, life: 0.07 });
}

function pickupMesh() {
  const g = new THREE.Group();
  const boxM = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, emissive: 0x2b5c2b, emissiveIntensity: 0.7, roughness: 0.5 }));
  g.add(boxM);
  const red = new THREE.MeshStandardMaterial({ color: 0xe02828, emissive: 0xff2a2a, emissiveIntensity: 0.9, roughness: 0.4 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.5), red);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.5), red);
  g.add(a, b);
  g.position.y = 0.75;
  return g;
}

/* ------------------------------ HUD ------------------------------- */
const hudCache = {};
function setText(el, key, v) {
  if (hudCache[key] === v) return;
  hudCache[key] = v;
  el.textContent = v;
}
function updateHud() {
  const hp = Math.max(0, Math.round(S.hp));
  setText(ui.hptext, 'hp', String(hp));
  const pct = clamp(S.hp / S.maxHp, 0, 1) * 100;
  if (hudCache.pct !== pct) { hudCache.pct = pct; ui.hpbar.style.width = pct + '%'; }
  setText(ui.wavenum, 'wave', String(S.wave));
  setText(ui.score, 'score', String(S.score));
  setText(ui.ammo, 'ammo', S.reloading ? '...' : `${S.ammo} / ${S.ammoMax}`);
  const rl = S.reloading;
  if (hudCache.rl !== rl) { hudCache.rl = rl; ui.reload.classList.toggle('on', rl); }
}
function showBanner(big, sub, time = 1.7) {
  ui.banner.querySelector('.big').textContent = big;
  ui.banner.querySelector('.sub').textContent = sub || '';
  ui.banner.classList.add('show');
  S.bannerT = time;
}
function flashHurt() {
  ui.hurt.style.opacity = '0.65';
  setTimeout(() => { ui.hurt.style.opacity = '0'; }, 130);
}
function damagePlayer(amount) {
  if (S.state !== 'playing') return;
  S.hp -= amount;
  S.shake = Math.max(S.shake, 0.32);
  flashHurt();
  sfx.hurt();
  if (S.hp <= 0) {
    S.hp = 0;
    gameOver();
  }
}

/* ---------------------------- game flow --------------------------- */
function clearWorldObjects() {
  for (const z of zombies) scene.remove(z.g);
  zombies.length = 0;
  for (const p of particles) scene.remove(p.m);
  particles.length = 0;
  for (const t of tracers) scene.remove(t.line);
  tracers.length = 0;
  for (const p of pickups) scene.remove(p.g);
  pickups.length = 0;
}

function resetPlayer() {
  player.position.set(0, 0, 0);
  player.rotation.set(0, 0, 0);
  player.userData.phase = 0;
  player.userData.recoil = 0;
  S.camYaw = 0;
}

function startGame() {
  ensureAudio();
  clearWorldObjects();
  resetPlayer();
  S.state = 'playing';
  S.hp = S.maxHp = 100;
  S.ammo = S.ammoMax; S.reloading = false; S.reloadT = 0; S.fireCd = 0;
  S.score = 0; S.kills = 0;
  S.wave = 1;
  S.toSpawn = 5 + S.wave * 3;
  S.spawnT = 0.8;
  S.waveT = 0;
  S.shake = 0;
  ui.hurt.style.opacity = '0';
  ui.start.classList.add('hidden');
  ui.over.classList.add('hidden');
  document.body.classList.add('playing');
  showBanner('DALĞA 1', 'Ölülər gəlir...', 2);
  sfx.wave();
  updateHud();
}

function gameOver() {
  S.state = 'over';
  sfx.kill();
  ui.overscore.textContent = String(S.score);
  ui.overwave.textContent = String(S.wave);
  ui.overkills.textContent = String(S.kills);
  ui.over.classList.remove('hidden');
  document.body.classList.remove('playing');
  input.fire = false;
  ui.fire.classList.remove('down');
}

ui.playbtn.addEventListener('click', startGame);
ui.againbtn.addEventListener('click', startGame);

function nextWave() {
  S.wave++;
  S.toSpawn = 5 + S.wave * 3;
  S.spawnT = 0.6;
  S.hp = Math.min(S.maxHp, S.hp + (S.hp < S.maxHp ? 15 : 0));
  showBanner(`DALĞA ${S.wave}`, S.wave % 3 === 0 ? 'Böyük sürü gəlir!' : 'Daha çoxu gəlir...', 1.9);
  sfx.wave();
}

function spawnZombie() {
  const g = buildZombie();
  const a = rand(0, Math.PI * 2);
  const r = rand(28, 34);
  let x = player.position.x + Math.cos(a) * r;
  let z = player.position.z + Math.sin(a) * r;
  const d = Math.hypot(x, z);
  if (d > WORLD_RADIUS - 1) { x *= (WORLD_RADIUS - 1) / d; z *= (WORLD_RADIUS - 1) / d; }
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(player.position.x - x, player.position.z - z);
  scene.add(g);

  const hpScale = 1 + (S.wave - 1) * 0.16;
  const speedBase = rand(1.9, 2.7) + Math.min(2.2, S.wave * 0.16);
  const big = Math.random() < Math.min(0.35, 0.05 + S.wave * 0.03) && S.wave > 2;
  const scale = big ? rand(1.2, 1.45) : rand(0.9, 1.08);
  g.scale.setScalar(scale);

  zombies.push({
    g, hp: (big ? 110 : 55) * hpScale, maxHp: 55 * hpScale,
    speed: big ? speedBase * 0.72 : speedBase,
    radius: 0.55 * scale,
    attackT: rand(0.2, 0.8), phase: rand(0, 6), dying: false, fallT: 0,
    lunge: 0, hitFlash: 0,
  });
}

function startReload() {
  if (S.reloading || S.ammo === S.ammoMax) return;
  S.reloading = true;
  S.reloadT = 1.35;
}

function findTarget(maxDist) {
  let best = null, bestD = maxDist;
  for (const z of zombies) {
    if (z.dying) continue;
    const dx = z.g.position.x - player.position.x;
    const dz = z.g.position.z - player.position.z;
    const d = Math.hypot(dx, dz);
    if (d < bestD) { bestD = d; best = z; }
  }
  return best;
}

function shoot() {
  const yaw = player.rotation.y;
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const muzzle = player.position.clone().add(new THREE.Vector3(0, 1.4, 0)).addScaledVector(fwd, 0.85).addScaledVector(right, 0.3);

  const target = findTarget(22);
  let end;
  let hitZombie = null;
  if (target) {
    const tp = target.g.position;
    end = new THREE.Vector3(tp.x, 1.25 * target.g.scale.x, tp.z);
    hitZombie = target;
  } else {
    end = muzzle.clone().addScaledVector(fwd, 22);
  }

  S.ammo--;
  S.fireCd = 0.19;
  player.userData.recoil = 1;
  muzzleLight.position.copy(muzzle);
  muzzleLight.intensity = 22;
  tracer(muzzle, end);
  sfx.shoot();
  S.shake = Math.max(S.shake, 0.07);

  if (hitZombie) {
    const dmg = rand(24, 32);
    hitZombie.hp -= dmg;
    hitZombie.hitFlash = 0.12;
    burst(end, 2, particleMat);
    sfx.hit();
    if (hitZombie.hp <= 0) {
      killZombie(hitZombie);
    }
  }
  if (S.ammo <= 0) startReload();
}

function killZombie(z) {
  z.dying = true;
  z.fallT = 0.55;
  S.kills++;
  S.score += 10 + S.wave * 2;
  const p = z.g.position.clone();
  p.y = 1.1 * z.g.scale.x;
  burst(p, 7, particleMat);
  burst(p, 3, particleMat2);
  sfx.kill();
  // medkit drop
  const dropChance = S.hp < S.maxHp * 0.55 ? 0.34 : 0.15;
  if (Math.random() < dropChance) {
    const g = pickupMesh();
    g.position.set(p.x, 0.75, p.z);
    scene.add(g);
    pickups.push({ g, t: rand(0, 6), life: 26 });
  }
}

/* --------------------------- main update -------------------------- */
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(0, 6, -9);
const camLook = new THREE.Vector3(0, 1.6, 0);

function updatePlayer(dt) {
  const ud = player.userData;
  const kv = keyVector();
  let mx = input.jx, my = input.jy;
  if (kv) { mx = kv.x; my = kv.y; }
  const mag = Math.min(1, Math.hypot(mx, my));

  // camera basis
  const fwd = new THREE.Vector3(Math.sin(S.camYaw), 0, Math.cos(S.camYaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);

  const target = findTarget(22);
  let moving = false;

  if (target) {
    // lock facing on target while it is in range
    const tp = target.g.position;
    const ty = Math.atan2(tp.x - player.position.x, tp.z - player.position.z);
    let diff = ty - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, dt * 14);
  }

  if (mag > 0.1) {
    const dir = new THREE.Vector3().addScaledVector(fwd, -my).addScaledVector(right, mx);
    if (dir.lengthSq() > 0.0001) {
      dir.normalize();
      moving = true;
      const speed = 6.1;
      player.position.x += dir.x * speed * mag * dt;
      player.position.z += dir.z * speed * mag * dt;
      if (!target) {
        const ty = Math.atan2(dir.x, dir.z);
        let diff = ty - player.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.rotation.y += diff * Math.min(1, dt * 12);
      }
    }
  }

  // arena bounds
  const d0 = Math.hypot(player.position.x, player.position.z);
  if (d0 > WORLD_RADIUS - 0.6) {
    player.position.x *= (WORLD_RADIUS - 0.6) / d0;
    player.position.z *= (WORLD_RADIUS - 0.6) / d0;
  }
  // obstacle push-out
  for (const o of obstacles) {
    const dx = player.position.x - o.x, dz = player.position.z - o.z;
    const d = Math.hypot(dx, dz);
    const minD = o.r + 0.5;
    if (d < minD && d > 0.0001) {
      const push = (minD - d) / d;
      player.position.x += dx * push;
      player.position.z += dz * push;
    }
  }

  // camera yaw follows player facing
  {
    let diff = player.rotation.y - S.camYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    S.camYaw += diff * Math.min(1, dt * 4.5);
  }

  // limb animation
  if (moving) {
    ud.phase += dt * 10.5 * mag;
    const s = Math.sin(ud.phase);
    ud.legL.rotation.x = s * 0.75;
    ud.legR.rotation.x = -s * 0.75;
    ud.armL.rotation.x = -s * 0.55 - 0.15;
    ud.armR.rotation.x = -1.35 + s * 0.08;
    player.position.y = Math.abs(Math.sin(ud.phase)) * 0.045;
  } else {
    ud.legL.rotation.x *= 0.8;
    ud.legR.rotation.x *= 0.8;
    ud.armL.rotation.x = -0.1 + Math.sin(ud.phase * 0.5) * 0.03;
    ud.armR.rotation.x = -1.35 + Math.sin(ud.phase * 0.5) * 0.03;
    player.position.y *= 0.8;
    ud.phase += dt * 2;
  }
  ud.recoil = Math.max(0, ud.recoil - dt * 7);
  ud.armR.rotation.x += ud.recoil * 0.32;

  // shooting
  S.fireCd -= dt;
  if (S.reloading) {
    S.reloadT -= dt;
    if (S.reloadT <= 0) { S.reloading = false; S.ammo = S.ammoMax; }
  }
  if (input.fire && !S.reloading && S.fireCd <= 0) {
    if (S.ammo > 0) shoot();
    else { startReload(); sfx.empty(); }
  }
}

function updateZombies(dt) {
  const px = player.position.x, pz = player.position.z;
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    const g = z.g;
    const ud = g.userData;

    if (z.dying) {
      z.fallT -= dt;
      g.rotation.x = Math.max(-Math.PI / 2, g.rotation.x - dt * 7);
      g.position.y -= dt * 0.35;
      if (z.fallT <= 0) {
        scene.remove(g);
        zombies.splice(i, 1);
      }
      continue;
    }

    const dx = px - g.position.x, dz = pz - g.position.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const wantYaw = Math.atan2(dx, dz);
    let diff = wantYaw - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * Math.min(1, dt * 6);

    const stop = 0.95 + z.radius * 0.45;
    if (dist > stop) {
      const sp = z.speed;
      g.position.x += (dx / dist) * sp * dt;
      g.position.z += (dz / dist) * sp * dt;
      z.phase += dt * sp * 3.4;
    } else {
      z.phase += dt * 4;
    }

    // walk animation
    const s = Math.sin(z.phase);
    ud.armL.rotation.x = -1.38 + s * 0.22;
    ud.armR.rotation.x = -1.38 - s * 0.22;
    ud.legL.rotation.x = s * 0.6;
    ud.legR.rotation.x = -s * 0.6;
    g.position.y = Math.abs(s) * 0.05;
    ud.torso.rotation.z = Math.sin(z.phase * 0.5) * 0.07;
    ud.head.rotation.z = Math.sin(z.phase * 0.7) * 0.14;

    // lunge attack
    z.lunge = Math.max(0, z.lunge - dt * 4);
    ud.torso.rotation.x = z.lunge * 0.5;

    z.attackT -= dt;
    if (dist < 1.65 + z.radius * 0.3 && z.attackT <= 0) {
      z.attackT = 1.05;
      z.lunge = 1;
      damagePlayer(7 + S.wave * 0.55);
      if (S.state !== 'playing') return;
    }

    // hit flash
    if (z.hitFlash > 0) {
      z.hitFlash -= dt;
      const e = z.hitFlash > 0 ? 0.8 : 0;
      ud.torso.material.emissive.setRGB(e, e * 0.2, e * 0.2);
      ud.head.material.emissive.setRGB(e, e * 0.2, e * 0.2);
    }

    // occasional growl
    if (Math.random() < dt * 0.12) sfx.growl();
  }
}

function updateSpawns(dt) {
  if (S.toSpawn > 0) {
    S.spawnT -= dt;
    if (S.spawnT <= 0 && zombies.length < 26) {
      spawnZombie();
      S.toSpawn--;
      if (S.wave > 3 && Math.random() < 0.35 && S.toSpawn > 0) { spawnZombie(); S.toSpawn--; }
      S.spawnT = Math.max(0.18, 0.7 - S.wave * 0.05) * rand(0.7, 1.3);
    }
  } else if (zombies.length === 0) {
    S.waveT += dt;
    if (S.waveT > 2.2) { S.waveT = 0; nextWave(); }
  } else {
    S.waveT = 0;
  }
}

function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    p.life -= dt;
    p.g.rotation.y += dt * 2.2;
    p.g.position.y = 0.75 + Math.sin(p.t * 3) * 0.14;
    const dx = p.g.position.x - player.position.x;
    const dz = p.g.position.z - player.position.z;
    if ((dx * dx + dz * dz) < 1.7 * 1.7 && S.state === 'playing') {
      S.hp = Math.min(S.maxHp, S.hp + 30);
      S.score += 5;
      sfx.pickup();
      scene.remove(p.g);
      pickups.splice(i, 1);
      continue;
    }
    if (p.life <= 0) {
      scene.remove(p.g);
      pickups.splice(i, 1);
    }
  }
}

function updateFx(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.v.y -= 15 * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < 0.04) { p.m.position.y = 0.04; p.v.y *= -0.25; p.v.x *= 0.6; p.v.z *= 0.6; }
    p.m.rotation.x += dt * 8;
    p.m.rotation.y += dt * 6;
    const k = clamp(p.life / p.maxLife, 0, 1);
    p.m.scale.setScalar(Math.max(0.01, k));
    if (p.life <= 0) {
      scene.remove(p.m);
      particles.splice(i, 1);
    }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    t.line.material.opacity = Math.max(0, t.life / 0.07) * 0.9;
    if (t.life <= 0) {
      scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
      tracers.splice(i, 1);
    }
  }
  if (muzzleLight.intensity > 0) {
    muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 260);
  }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.8);
  if (S.bannerT > 0) {
    S.bannerT -= dt;
    if (S.bannerT <= 0) ui.banner.classList.remove('show');
  }
}

function updateCamera(dt) {
  if (S.state === 'menu') {
    S.camYaw += dt * 0.22;
  }
  const fwd = new THREE.Vector3(Math.sin(S.camYaw), 0, Math.cos(S.camYaw));
  const dist = 8.4, height = 6.2;
  const tx = player.position.x - fwd.x * dist;
  const tz = player.position.z - fwd.z * dist;
  const ty = height;
  const k = 1 - Math.exp(-dt * 6);
  camPos.x += (tx - camPos.x) * k;
  camPos.y += (ty - camPos.y) * k;
  camPos.z += (tz - camPos.z) * k;

  const lx = player.position.x + fwd.x * 2.2;
  const lz = player.position.z + fwd.z * 2.2;
  const ly = 1.6;
  const lk = 1 - Math.exp(-dt * 8);
  camLook.x += (lx - camLook.x) * lk;
  camLook.y += (ly - camLook.y) * lk;
  camLook.z += (lz - camLook.z) * lk;

  const sh = S.shake;
  camera.position.set(
    camPos.x + (Math.random() - 0.5) * sh,
    camPos.y + (Math.random() - 0.5) * sh,
    camPos.z + (Math.random() - 0.5) * sh
  );
  camera.lookAt(camLook);
  lantern.position.set(player.position.x, 2.8, player.position.z);
  lantern.intensity = 26 + Math.sin(performance.now() * 0.006) * 2;
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (S.state === 'playing') {
    updatePlayer(dt);
    if (S.state === 'playing') {
      updateZombies(dt);
      updateSpawns(dt);
      updatePickups(dt);
    }
    updateHud();
  } else if (S.state === 'menu') {
    player.userData.phase += dt * 2;
    player.userData.armR.rotation.x = -1.35 + Math.sin(player.userData.phase * 0.5) * 0.04;
    // idle zombies in the distance look menacing behind the menu? keep clean
  } else {
    // over: let animations settle, zombies idle
    for (const z of zombies) {
      if (z.dying) continue;
      z.phase += dt * 2;
      const s = Math.sin(z.phase);
      z.g.userData.armL.rotation.x = -1.2 + s * 0.2;
      z.g.userData.armR.rotation.x = -1.2 - s * 0.2;
    }
    updatePickups(dt);
  }

  updateFx(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

// start
resetPlayer();
updateHud();
tick();
