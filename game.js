// game.js — رعب الجدانة / THE LAST NIGHT — chapter 1
import * as THREE from 'three';
import {
  ROOMS, PROPS, SPOTS, HIDES, SYMBOLS, DIAL_ANSWER, START_POS, START_YAW,
  CREATURE_SPAWN, PATROL_NODES, CHECKPOINTS
} from './level.js';
import { buildWorld, buildCharacter, symbolDataURL } from './world.js';
import { addDetails } from './details.js';
import { AudioEngine } from './audio.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SAVE_KEY = 'gadana_save_v1';
const SET_KEY = 'gadana_settings_v1';

/* ================= renderer ================= */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 90);
camera.rotation.order = 'YXZ';
scene.add(camera);

/* flashlight */
const flash = new THREE.SpotLight(0xfff0cf, 82, 26, 0.52, 0.5, 1.25);
flash.castShadow = true;
flash.shadow.mapSize.set(1024, 1024);
flash.shadow.camera.near = 0.35;
flash.shadow.camera.far = 26;
flash.shadow.bias = -0.0012;
flash.shadow.normalBias = 0.03;
flash.position.set(0, 0, 0);
camera.add(flash);
const flashTarget = new THREE.Object3D();
flashTarget.position.set(0, 0, -1);
camera.add(flashTarget);
flash.target = flashTarget;
const fill = new THREE.PointLight(0xffe9c4, 1.6, 6, 2);
camera.add(fill);
const moon = new THREE.DirectionalLight(0x7f96c8, 0.55);
moon.position.set(-14, 22, 10);
scene.add(moon);

/* ================= character showcase scene ================= */
const showScene = new THREE.Scene();
showScene.background = new THREE.Color(0x06060b);
const showCam = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
showCam.position.set(0, 1.72, 6.5);
showCam.lookAt(0, 0.72, 0);
showScene.add(new THREE.AmbientLight(0x7d8498, 4.4));
const front = new THREE.PointLight(0xffe0bc, 22, 10, 2);
front.position.set(0, 2.0, 3.2);
showScene.add(front);
const key = new THREE.SpotLight(0xffe6c8, 85, 16, 0.8, 0.55, 1.05);
key.position.set(2.2, 3.2, 3.2);
showScene.add(key);
const rim = new THREE.SpotLight(0x6a8cff, 55, 16, 0.9, 0.65, 1.05);
rim.position.set(-2.6, 2.6, -2.2);
showScene.add(rim);
for (const [lx, col] of [[-1.2, 0xffd9b0], [1.2, 0xcfd8ff]]) {
  const l = new THREE.PointLight(col, 14, 5, 2);
  l.position.set(lx, 1.75, 1.35);
  showScene.add(l);
}
const floorShow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32),
  new THREE.MeshBasicMaterial({ color: 0x0d0d14 }));
floorShow.rotation.x = -Math.PI / 2;
showScene.add(floorShow);
const omarModel = buildCharacter('omar');
omarModel.position.set(-0.62, 0, 0);
showScene.add(omarModel);
const doushaModel = buildCharacter('dousha');
doushaModel.position.set(0.62, 0, 0);
showScene.add(doushaModel);

function frameShowcase() {
  const a = window.innerWidth / Math.max(1, window.innerHeight);
  if (a > 1.25) {
    showCam.position.set(0, 1.28, 3.75);
    showCam.lookAt(0, 1.02, 0);
    omarModel.position.set(-1.12, 0, 0);
    doushaModel.position.set(1.12, 0, 0);
    omarModel.rotation.y = 0.28;
    doushaModel.rotation.y = -0.28;
  } else {
    showCam.position.set(0, 1.72, 6.5);
    showCam.lookAt(0, 0.72, 0);
    omarModel.position.set(-0.62, 0, 0);
    doushaModel.position.set(0.62, 0, 0);
  }
  showCam.updateProjectionMatrix();
}
frameShowcase();

/* ================= state ================= */
const G = {
  mode: 'boot',
  prev: 'menu',
  quality: 'mid', sens: 1, vib: true, reduceFlash: false,
  character: null,
  flags: { cabinetOpen: false, keyTaken: false, studyOpen: false, gramo: false, safeOpen: false, projectTaken: false, powerOn: false, creatureActive: false },
  evidence: [],
  symbols: {},
  items: [],
  torchOn: true,
  xp: 0,
  rooms: [],
  checkpoint: 'cp0',
  elapsed: 0,
  world: null,
  spots: [],
  keyMesh: null,
  glows: [],
  doorAnim: null,
};
const P = {
  pos: new THREE.Vector3(START_POS[0], 0, START_POS[2]),
  yaw: START_YAW, pitch: 0,
  crouch: false, run: false, stamina: 1,
  hidden: null, abilityUntil: 0, abilityReady: 0, bob: 0, stepAcc: 0, shake: 0,
};
const C = {
  pos: new THREE.Vector3(CREATURE_SPAWN[0], 0, CREATURE_SPAWN[2]),
  yaw: 0, state: 'wander', t: 0, path: [], pi: 0, repath: 0,
  lastKnown: null, sees: false, stepAcc: 0, growlT: 6, listenT: 0, searchT: 0, seenT: 0,
};
const audio = new AudioEngine();
let NAV = null;
let lastT = 0;
let frameCount = 0;

/* ================= evidence / clues ================= */
const EVIDENCE = {
  ev_photo: { title: 'صورة قديمة', desc: 'صورة لعمر ودوشة وأبونا واقفين قدام البيت، مكتوب عليها ٢٠٠٩.' },
  ev_note: { title: 'ورقة على رخامة المطبخ', desc: '«مشروع الجدانة ما اتدفنش. اللي بنى البيت عارف كل حاجة.»' },
  ev_tape: { title: 'شريط كاسيت', desc: 'شريط مكتوب عليه بخط اليد: تسجيل ٧ — متسمعش لوحدك.' },
  ev_notebook: { title: 'دفتر قديم', desc: 'دفتر بحسابات قديمة، وفيه صفحة مقطوعة بالطول.' },
  ev_project: { title: 'ملف المشروع', desc: 'الملف اللي كل حاجة كانت بتدور عليه. جوّاه أسماء وتواريخ ومخطط البيت.' },
};
const ITEMS = {
  flashlight: { type: 'tool', title: 'كشاف', desc: 'كشاف يدوي قديم. بطاريته ضعيفة، بس لسه بينوّر قدامك.' },
  key1: { type: 'key', title: 'المفتاح الأول', desc: 'مفتاح نحاسي قديم لقيته في خزانة البهو. بيفتح باب المكتب.' },
  cylinder: { type: 'tool', title: 'أسطوانة الجرامافون', desc: 'أسطوانة مسجّلة بصوت واطي. شغّلتها على جرامافون المكتب.' },
  ev_photo: { type: 'evidence', title: 'صورة قديمة', desc: 'صورة لعمر ودوشة وأبونا واقفين قدام البيت، مكتوب عليها ٢٠٠٩.' },
  ev_note: { type: 'evidence', title: 'ورقة المطبخ', desc: '«مشروع الجدانة ما اتدفنش. اللي بنى البيت عارف كل حاجة.»' },
  ev_tape: { type: 'evidence', title: 'شريط كاسيت', desc: 'شريط مكتوب عليه بخط اليد: تسجيل ٧ — متسمعش لوحدك.' },
  ev_notebook: { type: 'evidence', title: 'دفتر قديم', desc: 'دفتر بحسابات قديمة، وفيه صفحة مقطوعة بالطول.' },
  bottle: { type: 'tool', title: 'زجاجة فاضية', desc: 'زجاجة ممكن ترميها بعيد. صوت كسرها بيشد الكائن لمكان تاني.' },
  fuse: { type: 'tool', title: 'فيوز', desc: 'فيوز سليم لقيته في درج المطبخ. لوحة الكهربا في المخزن محتاجاه.' },
  ev_project: { type: 'file', title: 'ملف المشروع', desc: 'الملف اللي كل حاجة كانت بتدور عليه. جوّاه أسماء وتواريخ ومخطط البيت.' },
};

const SYMBOL_INFO = {
  moon: { where: 'على المرآة في غرفة النوم' },
  sun: { where: 'على اللوحة في غرفة الجلوس' },
  hand: { where: 'على العروسة في المخزن' },
  eye: { where: 'على ساعة الحيط في المطبخ' },
};
const CODE = '371';

/* ================= save / load ================= */
function snapshot() {
  return {
    v: 3, torchOn: G.torchOn, character: G.character, flags: { ...G.flags }, evidence: G.evidence.slice(),
    symbols: { ...G.symbols }, items: G.items.map((i) => ({ ...i })), xp: G.xp, rooms: G.rooms.slice(),
    checkpoint: G.checkpoint, elapsed: G.elapsed,
    pos: [P.pos.x, P.pos.z], yaw: P.yaw,
  };
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); } catch (e) { /* ignore */ }
}
function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}
function readSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
}
function applySave(s) {
  G.character = s.character || 'omar';
  G.flags = { cabinetOpen: false, keyTaken: false, studyOpen: false, gramo: false, safeOpen: false, creatureActive: false, ...(s.flags || {}) };
  G.evidence = (s.evidence || []).slice();
  G.symbols = { ...(s.symbols || {}) };
  G.items = (s.items || []).map((i) => ({ ...i }));
  G.torchOn = s.torchOn !== false;
  G.xp = s.xp || 0;
  G.rooms = (s.rooms || []).slice();
  UI.setXp(G.xp);
  G.checkpoint = s.checkpoint || 'cp0';
  G.elapsed = s.elapsed || 0;
  const cp = CHECKPOINTS[G.checkpoint] || CHECKPOINTS.cp0;
  P.pos.set(s.pos ? s.pos[0] : cp.pos[0], 0, s.pos ? s.pos[1] : cp.pos[2]);
  P.yaw = typeof s.yaw === 'number' ? s.yaw : cp.yaw;
  P.pitch = 0;
  if (G.flags.studyOpen && G.world) openStudyDoor(true);
  if (G.flags.cabinetOpen && !G.flags.keyTaken) spawnKey();
}
function setCheckpoint(id) {
  G.checkpoint = id;
  const cp = CHECKPOINTS[id];
  if (cp) { P.pos.set(cp.pos[0], 0, cp.pos[2]); P.yaw = cp.yaw; P.pitch = 0; }
  save();
  if (cp) UI.toast('نقطة حفظ: ' + cp.name, 1800);
}

/* ================= navigation grid + A* ================= */
function buildNav(colliders) {
  const cell = 0.5, minX = -1, minZ = 0, maxX = 31, maxZ = 29;
  const cols = Math.round((maxX - minX) / cell), rows = Math.round((maxZ - minZ) / cell);
  const walk = new Uint8Array(cols * rows);
  const R = 0.42;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = minX + (i + 0.5) * cell, z = minZ + (j + 0.5) * cell;
      let ok = 1;
      for (const c of colliders) {
        if (x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R) { ok = 0; break; }
      }
      walk[j * cols + i] = ok;
    }
  }
  return { cell, minX, minZ, cols, rows, walk };
}
function navIdx(x, z) {
  const i = clamp(Math.floor((x - NAV.minX) / NAV.cell), 0, NAV.cols - 1);
  const j = clamp(Math.floor((z - NAV.minZ) / NAV.cell), 0, NAV.rows - 1);
  return j * NAV.cols + i;
}
function navWalkable(x, z) {
  const i = Math.floor((x - NAV.minX) / NAV.cell), j = Math.floor((z - NAV.minZ) / NAV.cell);
  if (i < 0 || j < 0 || i >= NAV.cols || j >= NAV.rows) return false;
  return NAV.walk[j * NAV.cols + i] === 1;
}
function nearestWalkable(x, z) {
  if (navWalkable(x, z)) return [x, z];
  for (let r = 1; r < 8; r++) {
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const nx = x + Math.cos(ang) * r * 0.5, nz = z + Math.sin(ang) * r * 0.5;
      if (navWalkable(nx, nz)) return [nx, nz];
    }
  }
  return [x, z];
}
function lineWalkable(x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(2, Math.ceil(d / 0.3));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!navWalkable(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
  }
  return true;
}
function findPath(sx, sz, tx, tz) {
  if (!NAV) return [];
  [sx, sz] = nearestWalkable(sx, sz);
  [tx, tz] = nearestWalkable(tx, tz);
  const start = navIdx(sx, sz), goal = navIdx(tx, tz);
  if (start === goal) return [[tx, tz]];
  const N = NAV.cols * NAV.rows;
  const gScore = new Float32Array(N).fill(Infinity);
  const fScore = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const open = [];
  const push = (node, f) => {
    open.push({ node, f });
    let i = open.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (open[p].f <= open[i].f) break;
      [open[p], open[i]] = [open[i], open[p]]; i = p;
    }
  };
  const pop = () => {
    const top = open[0], last = open.pop();
    if (open.length && last) {
      open[0] = last; let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let s = i;
        if (l < open.length && open[l].f < open[s].f) s = l;
        if (r < open.length && open[r].f < open[s].f) s = r;
        if (s === i) break;
        [open[s], open[i]] = [open[i], open[s]]; i = s;
      }
    }
    return top.node;
  };
  const gx = goal % NAV.cols, gz = (goal / NAV.cols) | 0;
  const h = (n) => { const x = n % NAV.cols, z = (n / NAV.cols) | 0; return Math.hypot(x - gx, z - gz); };
  gScore[start] = 0; fScore[start] = h(start); push(start, fScore[start]);
  let guard = 0;
  while (open.length && guard++ < 9000) {
    const cur = pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % NAV.cols, cz = (cur / NAV.cols) | 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= NAV.cols || nz >= NAV.rows) continue;
        const ni = nz * NAV.cols + nx;
        if (!NAV.walk[ni] || closed[ni]) continue;
        if (dx && dz) {
          if (!NAV.walk[cz * NAV.cols + nx] || !NAV.walk[nz * NAV.cols + cx]) continue;
        }
        const step = (dx && dz) ? 1.414 : 1;
        const ng = gScore[cur] + step;
        if (ng < gScore[ni]) {
          gScore[ni] = ng; came[ni] = cur; fScore[ni] = ng + h(ni);
          push(ni, fScore[ni]);
        }
      }
    }
  }
  if (came[goal] === -1 && goal !== start) return [];
  const raw = [];
  let n = goal, guard2 = 0;
  while (n !== -1 && guard2++ < 4000) {
    raw.push([NAV.minX + (n % NAV.cols + 0.5) * NAV.cell, NAV.minZ + (((n / NAV.cols) | 0) + 0.5) * NAV.cell]);
    if (n === start) break;
    n = came[n];
  }
  raw.reverse();
  // smooth
  const out = [];
  let i = 0;
  while (i < raw.length) {
    out.push(raw[i]);
    let j = raw.length - 1;
    for (; j > i + 1; j--) {
      if (lineWalkable(raw[i][0], raw[i][1], raw[j][0], raw[j][1])) break;
    }
    i = Math.max(i + 1, j);
  }
  return out;
}

/* ================= player ================= */
function collide(px, pz, r) {
  const cols = G.world.colliders;
  for (let it = 0; it < 2; it++) {
    for (const c of cols) {
      const cx = clamp(px, c.minX, c.maxX), cz = clamp(pz, c.minZ, c.maxZ);
      let dx = px - cx, dz = pz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 < 1e-7) {
          const dl = px - c.minX, dr = c.maxX - px, dt = pz - c.minZ, db = c.maxZ - pz;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) px = c.minX - r; else if (m === dr) px = c.maxX + r;
          else if (m === dt) pz = c.minZ - r; else pz = c.maxZ + r;
        } else {
          const d = Math.sqrt(d2);
          px = cx + (dx / d) * r; pz = cz + (dz / d) * r;
        }
      }
    }
  }
  return [px, pz];
}

let joyVec = { x: 0, y: 0 };
const keys = {};
let lookDrag = null;

function updatePlayer(dt) {
  if (P.hidden) {
    camera.position.set(P.hidden.cam[0], P.hidden.cam[1], P.hidden.cam[2]);
    camera.rotation.set(P.pitch * 0.4, P.yaw, 0);
    return;
  }
  const speed = P.crouch ? 1.15 : P.run ? 3.9 : 2.15;
  let mx = joyVec.x, my = joyVec.y;
  if (keys['w'] || keys['arrowup']) my = 1;
  if (keys['s'] || keys['arrowdown']) my = -1;
  if (keys['a'] || keys['arrowleft']) mx = -1;
  if (keys['d'] || keys['arrowright']) mx = 1;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }

  const fwdX = -Math.sin(P.yaw), fwdZ = -Math.cos(P.yaw);
  const rightX = Math.cos(P.yaw), rightZ = -Math.sin(P.yaw);
  const vx = (fwdX * my + rightX * mx) * speed;
  const vz = (fwdZ * my + rightZ * mx) * speed;
  const moving = Math.hypot(vx, vz) > 0.05;

  let nx = P.pos.x + vx * dt, nz = P.pos.z + vz * dt;
  const r = 0.34;
  [nx, nz] = collide(nx, nz, r);
  // keep inside the house
  nx = clamp(nx, 0.6, 30.4); nz = clamp(nz, 0.6, 27.4);
  P.pos.x = nx; P.pos.z = nz;

  // stamina
  if (P.run && moving) P.stamina = clamp(P.stamina - dt * 0.16, 0, 1);
  else P.stamina = clamp(P.stamina + dt * 0.11, 0, 1);
  if (P.stamina < 0.06) P.run = false;

  // head bob & footsteps
  const eye = P.crouch ? 1.02 : 1.64;
  if (moving) {
    P.bob += dt * (P.run ? 13 : 8);
    P.stepAcc += dt * (P.run ? 2.6 : 1.7);
    if (P.stepAcc > 1) {
      P.stepAcc = 0;
      const surf = (G.curRoom === 'kitchen' || G.curRoom === 'bath') ? 'tile'
        : (G.curRoom === 'storage') ? 'dirt' : 'wood';
      audio.footstep(P.crouch ? 'crouch' : P.run ? 'run' : 'walk', surf);
      if (P.run && !P.hidden) noise(P.pos.x, P.pos.z, 13);
      else if (!P.crouch) noise(P.pos.x, P.pos.z, 5.5);
    }
  } else {
    P.bob += dt * 1.4;
  }
  const bobY = Math.sin(P.bob * 2) * (moving ? (P.run ? 0.045 : 0.028) : 0.006);
  const sway = Math.cos(P.bob) * (moving ? 0.012 : 0.003);

  camera.position.set(P.pos.x, eye + bobY, P.pos.z);
  camera.rotation.set(P.pitch + (P.shake ? (Math.random() - 0.5) * P.shake : 0), P.yaw, sway * 0.35);

  P.shake = Math.max(0, P.shake - dt * 2.4);
  fill.intensity = 1.4 + Math.sin(performance.now() * 0.004) * 0.15;
}

function noise(x, z, radius) {
  if (!G.flags.creatureActive) return;
  const d = Math.hypot(C.pos.x - x, C.pos.z - z);
  if (d > radius) return;
  if (C.state === 'wander' || C.state === 'listen' || C.state === 'return') {
    C.state = 'listen'; C.t = 0;
    C.lastKnown = { x, z };
  } else if (C.state === 'search') {
    C.lastKnown = { x, z };
  }
}

/* ================= creature ================= */
function creatureFwd() { return { x: Math.sin(C.yaw), z: Math.cos(C.yaw) }; }

function blockedByWall(x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(d / 0.28));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
    for (const c of G.world.colliders) {
      if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return true;
    }
  }
  return false;
}

function updateCreature(dt) {
  const mesh = G.world.creature;
  if (!G.flags.creatureActive) { mesh.visible = false; return; }
  mesh.visible = true;

  const px = P.pos.x, pz = P.pos.z;
  const dist = Math.hypot(px - C.pos.x, pz - C.pos.z);
  const toP = { x: (px - C.pos.x) / (dist || 1), z: (pz - C.pos.z) / (dist || 1) };
  const fwd = creatureFwd();
  const dot = fwd.x * toP.x + fwd.z * toP.z;
  const viewDist = (P.crouch ? 7.5 : 15) * (G.torchOn ? 1.15 : 0.65);
  const canSee = !P.hidden && dist < viewDist && dot > 0.45 && !blockedByWall(C.pos.x, C.pos.z, px, pz);

  if (canSee) { C.seenT += dt; C.sees = true; } else { C.seenT = 0; C.sees = false; }
  if (C.sees && C.seenT > 0.25) {
    if (C.state !== 'chase') { C.state = 'chase'; C.t = 0; audio.stinger(); P.shake = 0.35; vibrate(120); UI.subtitle('حسّ بيك. اجري!', 1800); }
    C.lastKnown = { x: px, z: pz };
  }

  C.t += dt;
  let speed = 1.05;
  let target = null;

  if (C.state === 'wander') {
    speed = 1.0;
    C.repath -= dt;
    if (!C.target || (C.path.length === 0 && C.repath <= 0)) {
      const node = PATROL_NODES[Math.floor(Math.random() * PATROL_NODES.length)];
      C.path = findPath(C.pos.x, C.pos.z, node[0], node[1]);
      C.pi = 0;
      C.repath = 3 + Math.random() * 4;
      C.target = node;
    }
    if (dist < 9 && !P.hidden && Math.random() < dt * 0.25) { C.state = 'listen'; C.t = 0; C.lastKnown = { x: px, z: pz }; }
  } else if (C.state === 'listen') {
    speed = 0;
    target = C.lastKnown;
    if (target) C.yaw = Math.atan2(target.x - C.pos.x, target.z - C.pos.z);
    if (C.t > 1.5) { C.state = 'search'; C.t = 0; C.searchArrived = false; C.path = findPath(C.pos.x, C.pos.z, C.lastKnown.x, C.lastKnown.z); C.pi = 0; }
  } else if (C.state === 'search') {
    speed = 1.9;
    if (C.lastKnown && !C.searchArrived) {
      if (C.path.length === 0) { C.path = findPath(C.pos.x, C.pos.z, C.lastKnown.x, C.lastKnown.z); C.pi = 0; }
      if (Math.hypot(C.pos.x - C.lastKnown.x, C.pos.z - C.lastKnown.z) < 1.5) C.searchArrived = true;
      if (C.t > 15) C.searchArrived = true;
    }
    if (C.searchArrived) {
      speed = 0.35;
      C.yaw += dt * 1.5;
      if (C.t > 6) { C.state = 'return'; C.t = 0; C.path = []; }
    }
  } else if (C.state === 'chase') {
    speed = 3.05;
    C.repath -= dt;
    if (C.repath <= 0 && C.lastKnown) {
      C.repath = 0.45;
      C.path = findPath(C.pos.x, C.pos.z, C.lastKnown.x, C.lastKnown.z);
      C.pi = 0;
    }
    if (C.t > 4.5 && !C.sees) { C.state = 'search'; C.t = 0; C.searchArrived = false; C.path = []; }
    if (!P.hidden && dist < 1.15) { caught(); return; }
    if (P.hidden && dist < 3.6) {
      C.hideT = (C.hideT || 0) + dt;
      if (C.hideT > 5.5) { caught(); return; }
      if (C.hideT > 1 && C.hideT < 1.1) { audio.growl(0, 1.4); UI.subtitle('حاسس بيك… ما تتحركش.', 2200); }
    } else C.hideT = 0;
  } else if (C.state === 'return') {
    speed = 1.5;
    if (!C.path.length) {
      let best = PATROL_NODES[0], bd = -1;
      for (const n of PATROL_NODES) {
        const d2 = Math.hypot(n[0] - px, n[1] - pz);
        if (d2 > bd) { bd = d2; best = n; }
      }
      C.path = findPath(C.pos.x, C.pos.z, best[0], best[1]);
      C.pi = 0;
    }
    if (C.t > 20) { C.state = 'wander'; C.t = 0; C.path = []; }
  }

  // follow path
  if (C.path.length && speed > 0) {
    while (C.pi < C.path.length) {
      const [tx, tz] = C.path[C.pi];
      const dx = tx - C.pos.x, dz = tz - C.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.32) { C.pi++; continue; }
      const step = Math.min(speed * dt, d);
      C.pos.x += (dx / d) * step;
      C.pos.z += (dz / d) * step;
      const wantYaw = Math.atan2(dx, dz);
      let diff = wantYaw - C.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      C.yaw += clamp(diff, -4 * dt, 4 * dt);
      break;
    }
  }

  // audio + animation
  if (speed > 0.2) {
    C.stepAcc += dt * (C.state === 'chase' ? 2.4 : 1.15);
    if (C.stepAcc > 1) {
      C.stepAcc = 0;
      const pan = clamp(Math.sin(Math.atan2(px - C.pos.x, pz - C.pos.z) - P.yaw), -1, 1) * -0.8;
      audio.creatureStep(clamp(1.25 - dist / 22, 0.1, 1), pan);
    }
  }
  C.growlT -= dt;
  if (C.growlT <= 0) {
    C.growlT = 7 + Math.random() * 9;
    if (dist < 20) {
      const pan = clamp(Math.sin(Math.atan2(px - C.pos.x, pz - C.pos.z) - P.yaw), -1, 1) * -0.8;
      audio.growl(pan, clamp(1.2 - dist / 24, 0.15, 1));
    }
  }

  mesh.position.set(C.pos.x, 0, C.pos.z);
  mesh.rotation.y = C.yaw;
  const parts = mesh.userData.parts;
  const walkPhase = performance.now() * (C.state === 'chase' ? 0.011 : 0.005);
  parts.legL.rotation.x = Math.sin(walkPhase) * 0.5;
  parts.legR.rotation.x = -Math.sin(walkPhase) * 0.5;
  parts.armL.rotation.x = -Math.sin(walkPhase) * 0.42;
  parts.armR.rotation.x = Math.sin(walkPhase) * 0.42;
  parts.head.rotation.z = Math.sin(walkPhase * 0.5) * 0.06;

  // tension feedback
  const near = clamp(1 - dist / 16, 0, 1);
  if (near > 0.25 && C.state !== 'wander') {
    P.hb = (P.hb || 0) - dt;
    if (P.hb <= 0) { P.hb = 0.85 - near * 0.4; audio.heartbeat(near); }
    P.shake = Math.max(P.shake, near * 0.06);
  }
  if (C.state === 'chase') {
    document.body.classList.add('chasing');
    P.shake = Math.max(P.shake, 0.12);
  } else document.body.classList.remove('chasing');
}

/* ================= interaction ================= */
function spotById(id) { return G.spots.find((s) => s.id === id); }

function nearestSpot() {
  let best = null, bd = 1e9;
  const fwdX = -Math.sin(P.yaw), fwdZ = -Math.cos(P.yaw);
  for (const s of G.spots) {
    if (s.used) continue;
    const dx = s.pos[0] - P.pos.x, dz = s.pos[2] - P.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > s.r) continue;
    const dot = (dx / (d || 1)) * fwdX + (dz / (d || 1)) * fwdZ;
    if (dot < -0.35 && d > 1.2) continue;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

function refreshPrompt() {
  if (G.mode !== 'playing' || P.hidden) { UI.prompt(null); return; }
  const s = nearestSpot();
  G.near = s;
  UI.prompt(s ? s.label : null);
}

function itemList() {
  return G.items.map((it) => ({ ...ITEMS[it.id], id: it.id, used: !!it.used }));
}
function hasItem(id) { return G.items.some((i) => i.id === id); }
function addItem(id) {
  if (!ITEMS[id] || hasItem(id)) return;
  G.items.push({ id, used: false });
  save();
}
function useItem(id) {
  const it = G.items.find((i) => i.id === id);
  if (it) it.used = true;
}
function gainXp(n, why) {
  G.xp += n;
  UI.setXp(G.xp);
  if (why) UI.toast(`+${n} نقطة — ${why}`, 1800);
}
function openBag() {
  if (['playing', 'paused'].indexOf(G.mode) < 0) return;
  G.mode = 'inventory';
  UI.inventory(itemList(), G.xp);
  UI.show('scr-inventory');
  UI.showHud(false);
  save();
}

function addEvidence(id) {
  if (G.evidence.includes(id)) return;
  G.evidence.push(id);
  addItem(id);
  audio.pickup();
  gainXp(30, 'دليل جديد: ' + EVIDENCE[id].title);
  save();
}

function addSymbol(k) {
  if (G.symbols[k]) { UI.toast('شفت النقش ده قبل كده: ' + SYMBOLS[k].name); return; }
  const order = { moon: 1, sun: 2, hand: 3, eye: 4 }[k];
  G.symbols[k] = { key: k, name: SYMBOLS[k].name, order, where: SYMBOL_INFO[k].where };
  audio.pickup();
  gainXp(25, 'نقش جديد');
  UI.toast(`نقش جديد: ${SYMBOLS[k].name} — الرقم ${order}`, 2800);
  UI.subtitle('الرموز بتتسجل في شاشة الأدلة.', 2200);
  save();
}

function spawnKey() {
  if (G.keyMesh) return;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04),
    new THREE.MeshLambertMaterial({ color: 0xc9a227, emissive: 0x4a3a00 }));
  g.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 12),
    new THREE.MeshLambertMaterial({ color: 0xd9b23a, emissive: 0x4a3a00 }));
  ring.position.y = 0.11; ring.rotation.x = Math.PI / 2; g.add(ring);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.03),
    new THREE.MeshLambertMaterial({ color: 0xd9b23a }));
  teeth.position.set(0.03, -0.06, 0); g.add(teeth);
  g.position.set(9.4, 0.95, 26.55);
  scene.add(g);
  G.keyMesh = g;
  const spot = { id: 'key_hall', label: 'المفتاح الأول', pos: [9.4, 0.9, 26.55], r: 2.6 };
  G.spots.push(spot);
}

function openStudyDoor(instant) {
  const d = G.world.doors.study;
  if (d.open) return;
  d.open = true;
  const ci = G.world.colliders.indexOf(d.collider);
  if (ci >= 0) G.world.colliders.splice(ci, 1);
  if (instant) { d.group.rotation.y = (d.axis === 'v' ? Math.PI / 2 : 0) + Math.PI * 0.55; return; }
  G.doorAnim = { obj: d.group, from: d.group.rotation.y, to: d.group.rotation.y + Math.PI * 0.62, t: 0, dur: 1.1 };
  audio.door();
}

function applyTorch() {
  flash.intensity = G.torchOn ? 82 : 0;
  fill.intensity = G.torchOn ? 1.4 : 0.22;
  UI.torch(G.torchOn);
}
function toggleTorch() {
  if (G.mode !== 'playing') return;
  G.torchOn = !G.torchOn;
  applyTorch();
  audio.click();
  UI.toast(G.torchOn ? 'الكشاف شغال — باين من بعيد.' : 'الكشاف مقفول — أخفى ليك.', 2000);
  save();
}
function throwBottle() {
  if (G.mode !== 'playing') return;
  if (!hasItem('bottle')) { UI.toast('مفيش زجاجة معاك.'); return; }
  const it = G.items.find((i) => i.id === 'bottle');
  if (it && it.used) { UI.toast('الزجاجة اتكسرت خلاص.'); return; }
  useItem('bottle');
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  let tx = P.pos.x + fx * 7, tz = P.pos.z + fz * 7;
  [tx, tz] = nearestWalkable(tx, tz);
  audio.glass();
  noise(tx, tz, 26);
  UI.bottle(false);
  UI.toast('الزجاجة اتكسرت بعيد — الكائن سمعها واتجه ناحيتها.', 2600);
  save();
}

function doInteract() {
  const s = nearestSpot() || G.near;
  if (!s) return;
  const id = s.id;
  if (id === 'cabinet') {
    if (!G.flags.cabinetOpen) { G.mode = 'dial'; UI.openDial(); return; }
    UI.toast('الخزانة مفتوحة وفاضية.');
    return;
  }
  if (id === 'key_hall') {
    G.flags.keyTaken = true;
    s.used = true;
    if (G.keyMesh) { scene.remove(G.keyMesh); G.keyMesh = null; }
    audio.pickup();
    addItem('key1');
    gainXp(40, 'خدت المفتاح الأول');
    UI.toast('خدت المفتاح الأول.', 2400);
    save();
    return;
  }
  if (id === 'study_door') {
    if (G.flags.studyOpen) { UI.toast('باب المكتب مفتوح.'); return; }
    if (G.flags.keyTaken) {
      G.flags.studyOpen = true;
      useItem('key1');
      openStudyDoor(false);
      setCheckpoint('cp3');
      gainXp(50, 'فتحت باب المكتب');
      UI.toast('المفتاح فتح باب المكتب.', 2400);
      return;
    }
    audio.locked();
    UI.toast('الباب مقفول. محتاج مفتاح.', 2400);
    return;
  }
  if (id === 'gramophone') {
    if (!G.flags.powerOn) {
      audio.locked();
      UI.toast('الجرامافون مش واصل بكهربا. لوحة الكهربا في المخزن.', 3000);
      return;
    }
    if (G.flags.gramo) { audio.gramophone(); playWhisper(); return; }
    G.flags.gramo = true;
    addItem('cylinder');
    useItem('cylinder');
    audio.gramophone();
    playWhisper();
    gainXp(50, 'شغّلت الأسطوانة');
    UI.toast('شغّلت الأسطوانة.', 2000);
    save();
    return;
  }
  if (id === 'safe') {
    if (G.flags.safeOpen && !G.flags.projectTaken) {
      G.flags.projectTaken = true;
      addEvidence('ev_project');
      gainXp(100, 'خدت ملف المشروع');
      setCheckpoint('cp4');
      UI.subtitle('ملف المشروع في إيدك. اطلع من الباب الأمامي.', 4200);
      return;
    }
    if (G.flags.projectTaken) { UI.toast('خدت كل حاجة من الخزنة.'); return; }
    G.mode = 'keypad';
    UI.openKeypad();
    return;
  }
  if (id === 'fuse') {
    if (hasItem('fuse')) { UI.toast('خدت الفيوز خلاص.'); return; }
    addItem('fuse');
    s.used = true;
    audio.pickup();
    gainXp(20, 'لقيت الفيوز');
    UI.toast('خدت فيوز سليم.', 2200);
    return;
  }
  if (id === 'fusebox') {
    if (G.flags.powerOn) { UI.toast('الكهربا شغالة.'); return; }
    if (!hasItem('fuse')) {
      audio.locked();
      UI.toast('الفيوز محروق. دوّر على فيوز جديد (جرّب درج المطبخ).', 3000);
      return;
    }
    G.flags.powerOn = true;
    useItem('fuse');
    audio.success();
    gainXp(60, 'رجّعت الكهربا');
    UI.toast('الكهربا رجعت. النور بقى بيشتغل في المكتب.', 3000);
    setCheckpoint('cp3');
    return;
  }
  if (id === 'front_door') {
    if (G.flags.projectTaken) { endChapter(); return; }
    audio.locked();
    UI.toast('الباب مقفول. لسه فيه حاجة ناقصة في البيت.', 2600);
    return;
  }
  if (id.startsWith('hide_')) {
    enterHide(id);
    return;
  }
  if (id.startsWith('ev_')) {
    if (id === 'ev_project') return;
    addEvidence(id);
    s.used = true;
    UI.subtitle(EVIDENCE[id].desc, 5200);
    return;
  }
  if (id.startsWith('sym_')) {
    const map = { sym_mirror: 'moon', sym_painting: 'sun', sym_clock: 'eye', sym_doll: 'hand' };
    const where = { sym_mirror: 'المرآة', sym_painting: 'اللوحة', sym_clock: 'الساعة', sym_doll: 'العروسة' };
    const k = map[id];
    addSymbol(k);
    s.used = true;
    UI.subtitle('نقش محفور على ' + where[id] + '.', 2600);
    return;
  }
}

function playWhisper() {
  audio.whisper();
  setTimeout(() => UI.subtitle('…تلاتة… سبعة… واحد…', 5000), 900);
  setTimeout(() => UI.subtitle('الجرامافون بيقول: تلاتة، سبعة، واحد.', 4200), 6200);
}

function enterHide(id) {
  const h = HIDES[id];
  if (!h) return;
  P.hidden = { id, cam: h.cam, out: h.out };
  P.pos.set(h.cam[0], 0, h.cam[2]);
  UI.prompt(null);
  $('hidebar').classList.remove('hidden');
  $('controls').classList.add('hidden');
  audio.door();
  if (G.flags.creatureActive && C.state === 'chase') UI.subtitle('اتخبّى… واقف مكانك.', 2500);
  else UI.subtitle('انت مختبئ. الكائن مش شايفك.', 2500);
}
function exitHide() {
  const h = HIDES[P.hidden.id];
  P.pos.set(h.out[0], 0, h.out[2]);
  P.hidden = null;
  $('hidebar').classList.add('hidden');
  $('controls').classList.remove('hidden');
}

/* ================= ability ================= */
function useAbility() {
  if (G.mode !== 'playing') return;
  const now = performance.now();
  if (now < P.abilityReady) {
    UI.toast('القدرة لسه بتشحن.', 1200);
    return;
  }
  P.abilityUntil = now + 8000;
  P.abilityReady = now + 45000;
  if (G.character === 'omar') {
    UI.toast('عين الصقر: التفاصيل ظاهرة.', 2200);
    makeGlows();
  } else {
    UI.toast('أذن الجدار: بتسمع اتجاه الكائن.', 2200);
    audio.growl(0, 1.2);
  }
}

function makeGlows() {
  clearGlows();
  const tex = glowTexture();
  for (const s of G.spots) {
    if (s.used) continue;
    const d = Math.hypot(s.pos[0] - P.pos.x, s.pos[2] - P.pos.z);
    if (d > 16) continue;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffd98a, transparent: true, opacity: 0.85, depthWrite: false }));
    sp.position.set(s.pos[0], s.pos[1] + 0.15, s.pos[2]);
    sp.scale.set(0.7, 0.7, 0.7);
    scene.add(sp);
    G.glows.push(sp);
  }
}
function clearGlows() {
  for (const g of G.glows) { scene.remove(g); g.material.dispose(); }
  G.glows = [];
}
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,230,170,1)');
  g.addColorStop(0.35, 'rgba(255,200,110,.5)');
  g.addColorStop(1, 'rgba(255,180,80,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}

/* ================= chapter flow ================= */
function caught() {
  if (G.mode === 'caught') return;
  G.mode = 'caught';
  audio.stinger();
  vibrate(400);
  UI.showHud(false);
  UI.show('scr-caught');
}

function endChapter() {
  if (G.mode === 'end') return;
  G.mode = 'end';
  G.flags.exited = true;
  const truth = G.evidence.length >= 5;
  G.ending = truth ? 'نهاية الحقيقة' : 'نهاية الهروب';
  G.xp += truth ? 200 : 150;
  UI.setXp(G.xp);
  audio.success();
  save();
  UI.showHud(false);
  const mins = Math.floor(G.elapsed / 60), secs = Math.floor(G.elapsed % 60);
  UI.end([
    ['الشخصية', G.character === 'omar' ? 'عمر كرتون' : 'دوشة'],
    ['نقاط الخبرة', `${G.xp} نقطة`],
    ['الأدلة', `${G.evidence.length} من 5`],
    ['الرموز', `${Object.keys(G.symbols).length} من 4`],
    ['الغرف اللي دخلتها', `${G.rooms.length} من 8`],
    ['العناصر', `${G.items.length}`],
    ['الوقت', `${mins} دقيقة ${secs} ثانية`],
    ['النهاية', G.ending],
    ['مكافأة إتمام الفصل', truth ? '+200 نقطة' : '+150 نقطة'],
  ]);
}

function checkRooms() {
  for (const r of ROOMS) {
    const [x1, z1, x2, z2] = r.rect;
    if (P.pos.x > x1 + 0.5 && P.pos.x < x2 - 0.5 && P.pos.z > z1 + 0.5 && P.pos.z < z2 - 0.5) {
      if (G.rooms.indexOf(r.id) < 0) {
        G.rooms.push(r.id);
        gainXp(10, 'غرفة جديدة: ' + r.name);
        save();
      }
      G.curRoom = r.id;
    }
  }
}

function checkObjectives() {
  const f = G.flags;
  let txt = 'ادخل البيت وافتح خزانة البهو.';
  if (f.cabinetOpen && !f.keyTaken) txt = 'خد المفتاح من الخزانة.';
  else if (f.keyTaken && !f.studyOpen) txt = 'افتح باب المكتب بالمفتاح.';
  else if (f.studyOpen && !f.powerOn) txt = 'رجّع الكهربا: فيوز من درج المطبخ، وبعدين لوحة الكهربا في المخزن.';
  else if (f.studyOpen && !f.gramo) txt = 'شغّل الجرامافون في المكتب واسمع الكود.';
  else if (f.gramo && !f.safeOpen) txt = 'افتح خزنة المكتب بالكود.';
  else if (f.safeOpen && !f.projectTaken) txt = 'خد ملف المشروع من الخزنة.';
  else if (f.projectTaken) txt = 'اطلع من الباب الأمامي وخلّص الفصل.';
  if (txt !== G._objTxt) { G._objTxt = txt; UI.objective(txt); }
}

function questList() {
  const f = G.flags;
  return [
    { text: 'ادخل البيت واستكشف البهو', done: true },
    { text: 'لاقي الرموز الأربعة وافتح خزانة البهو', done: f.cabinetOpen },
    { text: 'خد المفتاح الأول', done: f.keyTaken },
    { text: 'افتح باب المكتب', done: f.studyOpen },
    { text: 'رجّع الكهربا للبيت', done: f.powerOn },
    { text: 'شغّل الجرامافون واعرف الكود', done: f.gramo },
    { text: 'افتح الخزنة', done: f.safeOpen },
    { text: 'خد ملف المشروع', done: f.projectTaken },
    { text: 'اطلع من الباب الأمامي', done: f.projectTaken && G.mode === 'end' },
  ];
}

function refreshClues() {
  UI.clues({
    quests: questList(),
    evidence: G.evidence.map((id) => EVIDENCE[id]).filter(Boolean),
    symbols: Object.values(G.symbols).sort((a, b) => a.order - b.order),
  });
}

/* ================= screens / modes ================= */
function setMode(m, screen) {
  G.mode = m;
  updateOrientationHint();
  if (screen === null) { UI.show(null); UI.showHud(true); }
  else if (screen) { UI.show(screen); UI.showHud(false); }
}

function newGame() {
  G.flags = { cabinetOpen: false, keyTaken: false, studyOpen: false, gramo: false, safeOpen: false, projectTaken: false, powerOn: false, creatureActive: false };
  G.evidence = []; G.symbols = {}; G.checkpoint = 'cp0'; G.elapsed = 0; G.character = null;
  G.items = [{ id: 'flashlight', used: false }, { id: 'bottle', used: false }]; G.xp = 0; G.rooms = [];
  G.torchOn = true;
  P.pos.set(START_POS[0], 0, START_POS[2]); P.yaw = START_YAW; P.pitch = 0; P.hidden = null;
  P.abilityUntil = 0; P.abilityReady = 0;
  P.hidden = null;
  $('hidebar').classList.add('hidden');
  $('controls').classList.remove('hidden');
  if (G.keyMesh) { scene.remove(G.keyMesh); G.keyMesh = null; }
  G.spots = SPOTS.map((s) => ({ ...s }));
  resetDoors();
  resetCreature();
  UI.show('scr-chars');
  G.mode = 'chars';
}

function resetDoors() {
  const d = G.world.doors.study;
  d.open = false;
  d.group.rotation.y = Math.PI / 2;
  if (!G.world.colliders.includes(d.collider)) G.world.colliders.push(d.collider);
}

function resetCreature() {
  C.pos.set(CREATURE_SPAWN[0], 0, CREATURE_SPAWN[2]);
  C.state = 'wander'; C.t = 0; C.path = []; C.pi = 0; C.target = null; C.lastKnown = null;
  C.hideT = 0; C.yaw = 0;
  G.world.creature.visible = false;
}

function startPlaying() {
  updateOrientationHint();
  P.hidden = null;
  $('hidebar').classList.add('hidden');
  $('controls').classList.remove('hidden');
  UI.show(null);
  UI.showHud(true);
  G.mode = 'playing';
  audio.init(); audio.resume();
  UI.setXp(G.xp);
  applyTorch();
  UI.bottle(hasItem('bottle') && !(G.items.find((i) => i.id === 'bottle') || {}).used);
  checkObjectives();
  refreshPrompt();
  UI.toast('اتحرك بالعصا. بُص بالسحب على الشاشة.', 3600);
  save();
}

/* ================= input ================= */
function vibrate(ms) { if (G.vib && navigator.vibrate) navigator.vibrate(ms); }

let wentFullscreen = false;
function goFullscreen() {
  if (wentFullscreen) return;
  wentFullscreen = true;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req && !document.fullscreenElement) { try { req.call(el, { navigationUI: 'hide' }); } catch (e) { /* ignore */ } }
  const so = screen.orientation;
  if (so && so.lock) { try { so.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ } }
  updateOrientationHint();
}

function updateOrientationHint() {
  const portrait = window.innerHeight > window.innerWidth;
  const el = document.getElementById('rotate');
  if (!el) return;
  const playing = ['playing', 'paused', 'clues', 'dial', 'keypad'].includes(G.mode);
  el.classList.toggle('hidden', !(portrait && playing));
}

function bindInput() {
  // joystick
  const joy = $('joy'), knob = $('joyKnob');
  let joyId = null, cx = 0, cy = 0, R = 46;
  const move = (e) => {
    const dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    const k = Math.min(1, d / R);
    const nx = d ? (dx / d) * k : 0, ny = d ? (dy / d) * k : 0;
    knob.style.transform = `translate(${nx * R}px,${ny * R}px)`;
    joyVec.x = nx; joyVec.y = -ny;
  };
  joy.addEventListener('pointerdown', (e) => {
    joyId = e.pointerId;
    const r = joy.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width * 0.36;
    joy.setPointerCapture(e.pointerId);
    move(e);
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) move(e); });
  const endJoy = (e) => {
    if (e.pointerId !== joyId) return;
    joyId = null; joyVec.x = 0; joyVec.y = 0;
    knob.style.transform = 'translate(0,0)';
  };
  joy.addEventListener('pointerup', endJoy);
  joy.addEventListener('pointercancel', endJoy);

  // look
  canvas.addEventListener('pointerdown', (e) => {
    if (G.mode !== 'playing') return;
    lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id || G.mode !== 'playing') return;
    const dx = e.clientX - lookDrag.x, dy = e.clientY - lookDrag.y;
    lookDrag.x = e.clientX; lookDrag.y = e.clientY;
    P.yaw -= dx * 0.0035 * G.sens;
    P.pitch = clamp(P.pitch - dy * 0.0032 * G.sens, -1.1, 1.05);
  });
  const endLook = (e) => { if (lookDrag && e.pointerId === lookDrag.id) lookDrag = null; };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);

  const firstGesture = () => { goFullscreen(); };
  addEventListener('pointerdown', firstGesture, { once: true });
  addEventListener('keydown', firstGesture, { once: true });
  addEventListener('orientationchange', () => setTimeout(updateOrientationHint, 250));

  // keyboard (desktop testing)
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e' && G.mode === 'playing') doInteract();
    if (k === 'q' && G.mode === 'playing') useAbility();
    if (k === 'i' && ['playing', 'paused'].indexOf(G.mode) >= 0) openBag();
    if (k === 'f') toggleTorch();
    if (k === 'g') throwBottle();
    if (k === 'escape') {
      if (G.mode === 'playing') pauseGame();
      else if (G.mode === 'paused') resumeGame();
    }
    if (k === 'shift') P.run = true;
    if (k === 'c') { P.crouch = !P.crouch; $('btnCrouch').classList.toggle('on', P.crouch); }
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (k === 'shift') P.run = false;
  });
  addEventListener('blur', () => { keys.length = 0; joyVec.x = joyVec.y = 0; });
}

function applySettings(s) {
  G.btnSize = s.btnSize || 1;
  G.hand = s.hand || 'right';
  document.documentElement.style.setProperty('--btn-scale', String(G.btnSize));
  document.body.classList.toggle('lefty', G.hand === 'left');
}

function pauseGame() {
  if (G.mode !== 'playing') return;
  G.mode = 'paused';
  UI.show('scr-pause');
  UI.showHud(false);
  save();
}
function resumeGame() {
  if (['settings', 'paused', 'clues', 'inventory'].indexOf(G.mode) >= 0) {
    UI.show(null); UI.showHud(true); G.mode = 'playing';
  }
}

/* ================= UI handlers ================= */
function wireUI() {
  UI.init({
    onNew: () => { audio.init(); newGame(); },
    onContinue: () => {
      const s = readSave();
      if (!s) return;
      G.character = s.character || 'omar';
      applySave(s);
      audio.init();
      startPlaying();
    },
    onSettings: () => { G.prev = G.mode; G.mode = 'settings'; UI.show('scr-settings'); },
    onSettingsClose: () => {
      G.mode = G.prev === 'paused' ? 'paused' : G.prev;
      if (G.mode === 'paused') UI.show('scr-pause'); else if (G.mode === 'playing') { UI.show(null); UI.showHud(true); }
      else if (G.mode === 'menu') UI.show('scr-start');
    },
    onPickChar: (c) => { G.character = c; },
    onStart: () => { if (!G.character) return; startPlaying(); },
    onBack: () => { G.mode = 'menu'; UI.show('scr-start'); },
    onPause: pauseGame,
    onResume: resumeGame,
    onClues: () => { G.mode = 'clues'; refreshClues(); UI.show('scr-clues'); },
    onBag: openBag,
    onTorch: toggleTorch,
    onThrow: throwBottle,
    onMenu: () => { save(); G.mode = 'menu'; UI.showHud(false); UI.show('scr-start'); refreshContinue(); },
    onInteract: doInteract,
    onAbility: useAbility,
    onCrouch: () => { P.crouch = !P.crouch; $('btnCrouch').classList.toggle('on', P.crouch); },
    onRun: () => { P.run = !P.run; $('btnRun').classList.toggle('on', P.run); },
    onUnhide: exitHide,
    onRetry: () => {
      const s = readSave();
      if (s) applySave(s); else { P.pos.set(START_POS[0], 0, START_POS[2]); P.yaw = START_YAW; }
      resetCreature();
      C.state = 'return'; C.t = 0;
      UI.show(null); UI.showHud(true); G.mode = 'playing';
      UI.toast('رجعت من آخر نقطة حفظ.', 2200);
    },
    onDialClose: () => { UI.closeDial(); UI.show(null); UI.showHud(true); G.mode = 'playing'; },
    onDialClose2: null,
    onKeyClose: () => { UI.show(null); UI.showHud(true); G.mode = 'playing'; },
    onClick: () => audio.click(),
    onSettingsChange: (s) => {
      G.sens = s.sens; G.vib = s.vib; G.reduceFlash = s.flash;
      applySettings(s);
      audio.setMusic(s.music ?? 0.6);
      audio.setSfx(s.sfx ?? 1);
      audio.setSudden(!!s.sudden);
      audio.setVolume(s.vol);
      if (s.quality !== G.quality) {
        G.quality = s.quality;
        renderer.shadowMap.enabled = s.quality !== 'low';
        if (G.details) G.details.dust && (G.details.dust.visible = s.quality !== 'low');
        renderer.setPixelRatio(s.quality === 'low' ? 1 : s.quality === 'high' ? Math.min(devicePixelRatio || 1, 2) : Math.min(devicePixelRatio || 1, 1.5));
      }
      try { localStorage.setItem(SET_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
    },
  });

  UI.onDial = (sel) => {
    if (sel.join(',') === DIAL_ANSWER.join(',')) {
      G.flags.cabinetOpen = true;
      audio.success();
      UI.closeDial();
      UI.show(null); UI.showHud(true);
      G.mode = 'playing';
      spawnKey();
      UI.toast('الخزانة اتفتحت. جوّاها مفتاح.', 3000);
      setCheckpoint('cp2');
      return true;
    }
    audio.beep(false);
    return false;
  };
  UI.onKey = (code) => {
    if (code === CODE) {
      G.flags.safeOpen = true;
      audio.success();
      UI.show(null); UI.showHud(true);
      G.mode = 'playing';
      gainXp(80, 'فتحت الخزنة');
      setCheckpoint('cp4');
      UI.toast('الخزنة اتفتحت. جوّاها ملف — دوس تفاعل تاني تاخده.', 3600);
      save();
      return true;
    }
    audio.beep(false);
    UI.keyError();
    return false;
  };
}

function refreshContinue() {
  const b = $('btnContinue');
  b.disabled = !hasSave();
}

/* ================= loop ================= */
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  showCam.aspect = w / h; showCam.updateProjectionMatrix();
  if (typeof frameShowcase === 'function') frameShowcase();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'playing') pauseGame(); });
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));

function tick(t) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.08, (t - lastT) / 1000 || 0.016);
  lastT = t;
  frameCount++;

  if (G.mode === 'chars') {
    const rot = t * 0.0004;
    const wide = (window.innerWidth / Math.max(1, window.innerHeight)) > 1.25;
    const amp = wide ? 0.16 : 0.5;
    const base = wide ? 0.26 : 0.2;
    omarModel.rotation.y = Math.sin(rot) * amp + base;
    doushaModel.rotation.y = Math.sin(rot + 0.6) * amp - base;
    omarModel.position.y = Math.sin(t * 0.0016) * 0.012;
    doushaModel.position.y = Math.sin(t * 0.0016 + 1) * 0.012;
    renderer.render(showScene, showCam);
    return;
  }

  if (G.mode === 'playing') {
    G.elapsed += dt;
    updatePlayer(dt);
    updateCreature(dt);
    refreshPrompt();
    checkObjectives();
    checkRooms();
    // door animation
    if (G.doorAnim) {
      const d = G.doorAnim;
      d.t += dt;
      const k = Math.min(1, d.t / d.dur);
      d.obj.rotation.y = d.from + (d.to - d.from) * (1 - Math.pow(1 - k, 2));
      if (k >= 1) G.doorAnim = null;
    }
    if (G.details) G.details.update(dt, t);
    {
      const cd = Math.hypot(C.pos.x - P.pos.x, C.pos.z - P.pos.z);
      let tens = 0;
      if (G.flags.creatureActive) {
        tens = clamp(1 - cd / 22, 0, 1) * 0.6;
        if (C.state === 'chase') tens = Math.max(tens, 0.95);
        else if (C.state === 'search') tens = Math.max(tens, 0.55);
        else if (C.state === 'listen') tens = Math.max(tens, 0.35);
      }
      audio.setTension(tens);
      audio.tickAmbience(dt, Math.sin(Math.atan2(C.pos.x - P.pos.x, C.pos.z - P.pos.z) - P.yaw) * -0.6);
    }
    // flicker lights
    for (const f of G.world.flickers) {
      const n = Math.sin(t * 0.001 * f.speed * 6 + f.light.position.x) * 0.5 + 0.5;
      const spike = Math.random() < 0.006 ? Math.random() * 0.8 : 0;
      f.light.intensity = f.base * (1 - f.depth * n) + spike * f.base;
    }
    // ability timers
    const now = performance.now();
    if (G.glows.length && now > P.abilityUntil) clearGlows();
    if (G.character === 'dousha' && now < P.abilityUntil && G.flags.creatureActive) {
      const dx = C.pos.x - P.pos.x, dz = C.pos.z - P.pos.z;
      const ang = Math.atan2(dx, dz) - P.yaw;
      const dist = Math.round(Math.hypot(dx, dz));
      UI.dirArrow(-ang, dist);
      UI.hint(`الكائن على بعد ${dist} متر`);
    } else { UI.dirArrow(null); UI.hint(null); }
    // ability button label
    const left = Math.max(0, (P.abilityReady - now) / 1000);
    $('btnAbility').textContent = left > 0 ? `${Math.ceil(left)} ث` : 'قدرة';

    // creature activation
    if (!G.flags.creatureActive) {
      const inCorridor = P.pos.x > 13.2 && P.pos.x < 18.8 && P.pos.z < 21.4;
      if (inCorridor || G.elapsed > 75) {
        G.flags.creatureActive = true;
        C.pos.set(CREATURE_SPAWN[0], 0, CREATURE_SPAWN[2]);
        C.state = 'wander'; C.path = [];
        audio.stinger();
        vibrate(200);
        UI.toast('في حاجة بتتحرك في البيت. خلي بالك.', 3600);
        UI.subtitle('حسّيت بخطوات مش بتاعتك…', 3000);
      }
    }
  }

  // always render the 3D scene except when a full-screen menu is up
  const overlay = ['menu', 'paused', 'clues', 'caught', 'end', 'settings'].includes(G.mode);
  if (!overlay) renderer.render(scene, camera);
  else if (G.mode === 'menu') renderer.render(showScene, showCam);
}

/* ================= boot ================= */
function boot() {
  G.world = buildWorld(scene, { quality: 'mid' });
  G.details = addDetails(scene, G.world.group, G.world.colliders, { quality: 'mid' });
  NAV = buildNav(G.world.colliders);
  G.spots = SPOTS.map((s) => ({ ...s }));

  // restore settings
  let st = null;
  try { st = JSON.parse(localStorage.getItem(SET_KEY) || 'null'); } catch (e) { /* ignore */ }
  if (st) { UI.applySettings(st); }
  wireUI();
  if (st) {
    $('setSens').value = st.sens ?? 1; $('setVol').value = st.vol ?? 0.9;
    $('setQuality').value = st.quality ?? 'mid'; $('setVib').checked = st.vib ?? true; $('setFlash').checked = st.flash ?? false;
    G.sens = st.sens ?? 1; G.vib = st.vib ?? true; G.reduceFlash = st.flash ?? false;
    audio.setVolume(st.vol ?? 0.9);
    applySettings(st);
  }
  bindInput();
  applySettings(UI.readSettings ? UI.readSettings() : { btnSize: 1, hand: 'right' });
  setInterval(() => { if (G.mode === 'playing') save(); }, 20000);
  resize();
  refreshContinue();
  UI.show('scr-start');
  G.mode = 'menu';
  lastT = performance.now();
  requestAnimationFrame(tick);

  // hide loader
  setTimeout(() => { $('scr-loading').classList.add('hidden'); }, 400);

  // debug hooks (used for automated testing)
  window.__DBG = {
    get state() { return { mode: G.mode, char: G.character, flags: { ...G.flags }, evidence: G.evidence.slice(), symbols: Object.keys(G.symbols), pos: [P.pos.x, P.pos.z], yaw: P.yaw, checkpoint: G.checkpoint, creature: { state: C.state, pos: [C.pos.x, C.pos.z] } }; },
    teleport(x, z) { P.pos.set(x, 0, z); },
    face(yaw) { P.yaw = yaw; },
    interact() { doInteract(); },
    near() { return G.near ? G.near.id : null; },
    ability() { useAbility(); },
    setCreature(x, z, state) { C.pos.set(x, 0, z); if (state) { C.state = state; C.t = 0; C.lastKnown = { x: P.pos.x, z: P.pos.z }; } G.flags.creatureActive = true; },
    activateCreature() { G.flags.creatureActive = true; },
    save, newGame, startPlaying,
    pick(c) { G.character = c; },
    dial(sel) { return UI.onDial(sel); },
    bag() { openBag(); },
    items() { return G.items.map((i) => i.id + (i.used ? '*' : '')); },
    xp() { return G.xp; },
    key(code) { return UI.onKey(code); },
    spotIds() { return G.spots.map((s) => s.id); },
    hide(id) { enterHide(id); },
    unhide() { exitHide(); },
    timeLeft: () => (P.abilityReady - performance.now()) / 1000,
    path(x1, z1, x2, z2) { const p = findPath(x1, z1, x2, z2); return { len: p.length, pts: p.slice(0, 6) }; },
    nav(x, z) { return navWalkable(x, z); },
    creaturePath() { return { state: C.state, path: C.path.slice(0, 6), pi: C.pi, repath: C.repath, lastKnown: C.lastKnown }; },
    renderer, scene, camera, details: () => !!G.details, shadows: () => renderer.shadowMap.enabled,
  };
}

boot();
