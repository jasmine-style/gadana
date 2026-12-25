// world.js — builds the house geometry, colliders, props, decor, lights, models.
import * as THREE from 'three';
import { pbr } from './materials.js';
import { ROOMS, OPENINGS, PROPS, DECOR, HIDES, WALL_H, WALL_T } from './level.js';

/* ------------------------------------------------------------------ */
/* small geometry helpers                                              */
/* ------------------------------------------------------------------ */
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();

function boxGeo(w, h, d, uvScale = 2.4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [du, dv] = dims[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * du / uvScale, uv.getY(k) * dv / uvScale);
    }
  }
  return g;
}

function mergeGeoms(items) {
  const pos = [], nor = [], uv = [];
  const nm = new THREE.Matrix3();
  for (const it of items) {
    const g = it.geo, m = it.matrix;
    const p = g.attributes.position, no = g.attributes.normal, u = g.attributes.uv;
    const idx = g.index ? g.index.array : null;
    const count = idx ? idx.length : p.count;
    nm.getNormalMatrix(m);
    for (let i = 0; i < count; i++) {
      const k = idx ? idx[i] : i;
      _v.fromBufferAttribute(p, k).applyMatrix4(m);
      _n.fromBufferAttribute(no, k).applyMatrix3(nm).normalize();
      pos.push(_v.x, _v.y, _v.z);
      nor.push(_n.x, _n.y, _n.z);
      uv.push(u.getX(k), u.getY(k));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

/* ------------------------------------------------------------------ */
/* procedural textures                                                 */
/* ------------------------------------------------------------------ */
function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function wallTexture() {
  const c = cv(256, 256), x = c.getContext('2d');
  x.fillStyle = '#4b453b'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * 0.16;
    x.fillStyle = Math.random() > 0.5 ? `rgba(20,16,12,${a})` : `rgba(120,110,92,${a * 0.7})`;
    const s = 1 + Math.random() * 5;
    x.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  // stains
  for (let i = 0; i < 7; i++) {
    const gx = Math.random() * 256, gy = Math.random() * 256, r = 18 + Math.random() * 44;
    const g = x.createRadialGradient(gx, gy, 2, gx, gy, r);
    g.addColorStop(0, 'rgba(26,18,12,.42)');
    g.addColorStop(1, 'rgba(26,18,12,0)');
    x.fillStyle = g; x.beginPath(); x.arc(gx, gy, r, 0, 7); x.fill();
  }
  // damp at the bottom
  const g2 = x.createLinearGradient(0, 180, 0, 256);
  g2.addColorStop(0, 'rgba(14,12,9,0)');
  g2.addColorStop(1, 'rgba(14,12,9,.6)');
  x.fillStyle = g2; x.fillRect(0, 180, 256, 76);
  // hairline cracks
  x.strokeStyle = 'rgba(16,12,9,.5)'; x.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    x.beginPath();
    let px = Math.random() * 256, py = Math.random() * 256;
    x.moveTo(px, py);
    for (let s = 0; s < 7; s++) { px += (Math.random() - 0.5) * 34; py += Math.random() * 26; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function floorTexture() {
  const c = cv(256, 256), x = c.getContext('2d');
  x.fillStyle = '#2b2119'; x.fillRect(0, 0, 256, 256);
  const plank = 42;
  for (let row = 0; row * plank < 256; row++) {
    const y = row * plank;
    const off = (row % 2) * 60;
    for (let px = -60; px < 256; px += 120) {
      const shade = 18 + Math.random() * 22;
      x.fillStyle = `rgb(${28 + shade},${20 + shade * 0.75},${14 + shade * 0.5})`;
      x.fillRect(px + off, y + 1, 118, plank - 2);
    }
    x.fillStyle = 'rgba(8,6,4,.75)';
    x.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ceilTexture() {
  const c = cv(128, 128), x = c.getContext('2d');
  x.fillStyle = '#191712'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.4})`;
    x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tileTexture() {
  const c = cv(256, 256), x = c.getContext('2d');
  x.fillStyle = '#3a3a38'; x.fillRect(0, 0, 256, 256);
  const n = 4, s = 256 / n;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const v = 42 + Math.random() * 16;
      x.fillStyle = `rgb(${v + 6},${v + 5},${v})`;
      x.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
      x.strokeStyle = 'rgba(10,9,8,.55)'; x.lineWidth = 3;
      x.strokeRect(i * s + 3, j * s + 3, s - 6, s - 6);
      // grime in the corners
      const g = x.createRadialGradient(i * s + s / 2, j * s + s / 2, 4, i * s + s / 2, j * s + s / 2, s * 0.7);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(12,10,8,.35)');
      x.fillStyle = g; x.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
    }
  }
  for (let i = 0; i < 500; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* symbol drawing (canvas) — used on decor and in the UI               */
/* ------------------------------------------------------------------ */
export function drawSymbol(ctx, type, size, color = '#e8d9a8') {
  const s = size, c = s / 2;
  if (!ctx.roundRect) ctx.roundRect = function (x, y, w2, h2) { this.rect(x, y, w2, h2); };
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s * 0.045);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (type === 'moon') {
    ctx.beginPath();
    ctx.arc(c, c, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(c + s * 0.14, c - s * 0.06, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  } else if (type === 'sun') {
    ctx.beginPath(); ctx.arc(c, c, s * 0.17, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * s * 0.24, c + Math.sin(a) * s * 0.24);
      ctx.lineTo(c + Math.cos(a) * s * 0.34, c + Math.sin(a) * s * 0.34);
      ctx.stroke();
    }
  } else if (type === 'eye') {
    ctx.beginPath();
    ctx.ellipse(c, c, s * 0.33, s * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(c, c, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'hand') {
    ctx.beginPath();
    ctx.roundRect(c - s * 0.16, c - s * 0.08, s * 0.32, s * 0.3, s * 0.06);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.roundRect(c - s * 0.16 + i * s * 0.085, c - s * 0.3, s * 0.055, s * 0.24, s * 0.03);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function symbolDataURL(type, size = 96, color = '#f0e2b6') {
  const c = cv(size, size), x = c.getContext('2d');
  drawSymbol(x, type, size, color);
  return c.toDataURL();
}

/* ------------------------------------------------------------------ */
/* main build                                                          */
/* ------------------------------------------------------------------ */
export function buildWorld(scene, opts = {}) {
  const quality = opts.quality || 'mid';
  const group = new THREE.Group();
  scene.add(group);

  const colliders = [];          // {minX,maxX,minZ,maxZ, id?}
  const doors = {};              // id -> {group, collider, open}
  const lights = [];
  const flickers = [];

  const wallTex = wallTexture();
  const floorTex = floorTexture();
  const ceilTex = ceilTexture();
  const tileTex = tileTexture();
  if (quality === 'low') { wallTex.anisotropy = 1; floorTex.anisotropy = 1; }

  const usePBR = opts.pbr !== false;
  const wallMat = usePBR
    ? Object.assign(pbr('wall', { repeat: 2.5, color: 0xb0a89c, roughness: 1, normalScale: 1.1 }), { map: wallTex })
    : new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: wallTex, bumpScale: 0.09, roughness: 0.96, metalness: 0.02 });
  const floorMat = usePBR
    ? pbr('wood_floor', { repeat: 3.2, color: 0x8a7562, roughness: 0.95, normalScale: 1 })
    : new THREE.MeshStandardMaterial({ map: floorTex, bumpMap: floorTex, bumpScale: 0.05, roughness: 0.72, metalness: 0.06 });
  const tileMat = usePBR
    ? pbr('wall', { repeat: 3, color: 0x9aa0a2, roughness: 0.55, normalScale: 0.7 })
    : new THREE.MeshStandardMaterial({ map: tileTex, bumpMap: tileTex, bumpScale: 0.04, roughness: 0.55, metalness: 0.05 });
  const ceilMat = new THREE.MeshLambertMaterial({ map: ceilTex });

  /* ---- floors & ceilings ---- */
  const floorItems = [], tileItems = [], ceilItems = [];
  for (const r of ROOMS) {
    const [x1, z1, x2, z2] = r.rect;
    const w = x2 - x1, d = z2 - z1;
    const fg = new THREE.PlaneGeometry(w, d);
    fg.rotateX(-Math.PI / 2);
    const fuv = fg.attributes.uv;
    const uvS = (r.id === 'kitchen' || r.id === 'bath') ? 1.6 : 2.6;
    for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * w / uvS, fuv.getY(i) * d / uvS);
    const fm = new THREE.Matrix4().makeTranslation(x1 + w / 2, 0, z1 + d / 2);
    (r.id === 'kitchen' || r.id === 'bath' ? tileItems : floorItems).push({ geo: fg, matrix: fm });

    const cg = new THREE.PlaneGeometry(w, d);
    cg.rotateX(Math.PI / 2);
    const cm = new THREE.Matrix4().makeTranslation(x1 + w / 2, WALL_H, z1 + d / 2);
    ceilItems.push({ geo: cg, matrix: cm });
  }
  const floorMesh = new THREE.Mesh(mergeGeoms(floorItems), floorMat);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  const tileMesh = new THREE.Mesh(mergeGeoms(tileItems), tileMat);
  tileMesh.receiveShadow = true;
  group.add(tileMesh);
  const ceilMesh = new THREE.Mesh(mergeGeoms(ceilItems), ceilMat);
  ceilMesh.receiveShadow = false;
  group.add(ceilMesh);

  /* ---- walls: union per line, then subtract openings ---- */
  const lines = new Map(); // key -> {o, at, intervals:[[a,b]]}
  const addLine = (o, at, a, b) => {
    const key = o + ':' + at.toFixed(2);
    if (!lines.has(key)) lines.set(key, { o, at, intervals: [] });
    lines.get(key).intervals.push([Math.min(a, b), Math.max(a, b)]);
  };
  for (const r of ROOMS) {
    const [x1, z1, x2, z2] = r.rect;
    addLine('h', z1, x1, x2); addLine('h', z2, x1, x2);
    addLine('v', x1, z1, z2); addLine('v', x2, z1, z2);
  }
  for (const op of OPENINGS) {
    const key = op.o + ':' + op.at.toFixed(2);
    if (lines.has(key)) lines.get(key).openings = (lines.get(key).openings || []).concat([[op.from, op.to]]);
  }

  const wallItems = [];
  const wallSegs = [];
  for (const L of lines.values()) {
    let segs = unionIntervals(L.intervals);
    for (const [oa, ob] of (L.openings || [])) segs = subtractInterval(segs, oa, ob);
    for (const [a, b] of segs) {
      const len = b - a;
      if (len < 0.02) continue;
      const geo = boxGeo(L.o === 'h' ? len : WALL_T, WALL_H, L.o === 'h' ? WALL_T : len, 2.4);
      const mat = new THREE.Matrix4().makeTranslation(
        L.o === 'h' ? (a + b) / 2 : L.at,
        WALL_H / 2,
        L.o === 'h' ? L.at : (a + b) / 2
      );
      wallItems.push({ geo, matrix: mat });
      wallSegs.push({ o: L.o, at: L.at, a, b });
      if (L.o === 'h') colliders.push({ minX: a, maxX: b, minZ: L.at - WALL_T / 2, maxZ: L.at + WALL_T / 2 });
      else colliders.push({ minX: L.at - WALL_T / 2, maxX: L.at + WALL_T / 2, minZ: a, maxZ: b });
    }
  }
  const wallMesh = new THREE.Mesh(mergeGeoms(wallItems), wallMat);
  wallMesh.receiveShadow = true;
  wallMesh.castShadow = true;
  group.add(wallMesh);

  const skirtItems = [];
  for (const seg of wallSegs) {
    const len = seg.b - seg.a;
    if (len < 0.12) continue;
    const geo = boxGeo(seg.o === 'h' ? len : 0.36, 0.16, seg.o === 'h' ? 0.36 : len, 1.2);
    const m = new THREE.Matrix4().makeTranslation(
      seg.o === 'h' ? (seg.a + seg.b) / 2 : seg.at,
      0.08,
      seg.o === 'h' ? seg.at : (seg.a + seg.b) / 2
    );
    skirtItems.push({ geo, matrix: m });
  }
  if (skirtItems.length) {
    const skirt = new THREE.Mesh(mergeGeoms(skirtItems),
      new THREE.MeshStandardMaterial({ color: 0x2a241d, roughness: 0.85, metalness: 0.03 }));
    skirt.receiveShadow = true;
    skirt.castShadow = true;
    group.add(skirt);
  }

  const frameItems = [];
  for (const op of OPENINGS) {
    const t = 0.34, hgt = 2.5;
    if (op.o === 'h') {
      frameItems.push({ geo: boxGeo(t, hgt, t, 1), matrix: new THREE.Matrix4().makeTranslation(op.from, hgt / 2, op.at) });
      frameItems.push({ geo: boxGeo(t, hgt, t, 1), matrix: new THREE.Matrix4().makeTranslation(op.to, hgt / 2, op.at) });
      frameItems.push({ geo: boxGeo(op.to - op.from + t, 0.16, t, 1), matrix: new THREE.Matrix4().makeTranslation((op.from + op.to) / 2, hgt, op.at) });
    } else {
      frameItems.push({ geo: boxGeo(t, hgt, t, 1), matrix: new THREE.Matrix4().makeTranslation(op.at, hgt / 2, op.from) });
      frameItems.push({ geo: boxGeo(t, hgt, t, 1), matrix: new THREE.Matrix4().makeTranslation(op.at, hgt / 2, op.to) });
      frameItems.push({ geo: boxGeo(t, 0.16, op.to - op.from + t, 1), matrix: new THREE.Matrix4().makeTranslation(op.at, hgt, (op.from + op.to) / 2) });
    }
  }
  const framesMesh = new THREE.Mesh(mergeGeoms(frameItems),
    new THREE.MeshStandardMaterial({ color: 0x231c15, roughness: 0.8, metalness: 0.04 }));
  framesMesh.castShadow = true; framesMesh.receiveShadow = true;
  group.add(framesMesh);

  /* ---- furniture ---- */
  const metalIds = new Set(['safe', 'kit_fridge', 'fusebox_mesh', 'tub', 'sink']);
  const leatherIds = new Set(['liv_sofa', 'liv_chair', 'study_chair', 'kit_chair1', 'kit_chair2', 'bed']);
  const propItems = new Map(); // material family -> items
  for (const p of PROPS) {
    const geo = boxGeo(p.w, p.h, p.d, 1.6);
    const m = new THREE.Matrix4().makeTranslation(p.x, p.h / 2, p.z);
    const fam = metalIds.has(p.id) ? 'metal' : leatherIds.has(p.id) ? 'leather' : 'wood';
    if (!propItems.has(fam)) propItems.set(fam, []);
    propItems.get(fam).push({ geo, matrix: m, color: p.color });
    if (p.solid !== false) {
      colliders.push({ minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2, prop: p.id });
    }
  }
  const propMats = {
    wood: pbr('wood_dark', { repeat: 1.6, color: 0x6d5946, roughness: 0.9, normalScale: 0.9 }),
    metal: pbr('metal', { repeat: 1.2, color: 0x7b8288, roughness: 0.55, metalness: 0.30 }),
    leather: pbr('leather', { repeat: 1.6, color: 0x6e5a4b, roughness: 0.75 }),
  };
  for (const [fam, items] of propItems) {
    const mesh = new THREE.Mesh(mergeGeoms(items), propMats[fam]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  /* ---- detailed props: real geometry for the pieces you walk up to ---- */
  {
    const wood = propMats.wood, met = propMats.metal, dark = pbr('wood_dark', { repeat: 1, color: 0x5c4c3d, roughness: 0.92 });
    const addBox = (w, h, d, mat, x, y, z, ry = 0) => {
      const m = new THREE.Mesh(boxGeo(w, h, d, 2.4), mat);
      m.position.set(x, y, z); m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true; group.add(m);
      return m;
    };
    const byId = Object.fromEntries(PROPS.map((p) => [p.id, p]));
    // wardrobe: carcass, plinth, cornice, doors + handles on every face
    const doorWood = pbr('wood_dark', { repeat: 1.2, color: 0x6a5238, roughness: 0.86, normalScale: 0.9 });
    const brass = pbr('metal', { repeat: 1, color: 0xc99a52, roughness: 0.38, metalness: 0.50 });
    const w = byId.wardrobe;
    if (w) {
      addBox(w.w + 0.06, 0.10, w.d + 0.04, dark, w.x, 0.05, w.z);
      addBox(w.w + 0.06, 0.08, w.d + 0.04, dark, w.x, w.h - 0.04, w.z);
      for (const s2 of [-1, 1]) {
        const fz = w.z + s2 * (w.d / 2 + 0.018);
        addBox(w.w - 0.02, w.h - 0.20, 0.02, dark, w.x, w.h / 2, fz - s2 * 0.026);
        for (const s of [-1, 1]) {
          addBox(w.w / 2 - 0.045, w.h - 0.24, 0.035, doorWood, w.x + s * (w.w / 4 + 0.004), w.h / 2, fz);
          addBox(0.026, 0.15, 0.026, brass, w.x + s * 0.052, w.h * 0.55, fz + s2 * 0.03);
          addBox(0.05, 0.012, 0.03, brass, w.x + s * 0.052, w.h * 0.55 - 0.085, fz + s2 * 0.03);
        }
        addBox(0.045, w.h - 0.2, 0.03, dark, w.x, w.h / 2, fz - s2 * 0.012);
        addBox(0.03, 0.03, 0.012, brass, w.x, w.h * 0.5, fz + s2 * 0.026);
        const fx = w.x + s2 * (w.w / 2 + 0.018);
        addBox(0.02, w.h - 0.20, w.d - 0.02, dark, fx - s2 * 0.026, w.h / 2, w.z);
        for (const s of [-1, 1]) {
          addBox(0.035, w.h - 0.24, w.d / 2 - 0.045, doorWood, fx, w.h / 2, w.z + s * (w.d / 4 + 0.004));
          addBox(0.026, 0.15, 0.026, brass, fx + s2 * 0.03, w.h * 0.55, w.z + s * 0.052);
        }
        addBox(0.03, w.h - 0.2, 0.045, dark, fx - s2 * 0.012, w.h / 2, w.z);
      }
    }
    // safe: body, door plate + frame + dial + handle on every face
    const sf = byId.safe;
    if (sf) {
      const doorMet = pbr('metal', { repeat: 1, color: 0x9aa1a7, roughness: 0.42, metalness: 0.45 });
      addBox(sf.w + 0.02, 0.05, sf.d + 0.02, dark, sf.x, 0.025, sf.z);
      for (const s2 of [-1, 1]) {
        const dz = sf.z + s2 * (sf.d / 2 + 0.010);
        addBox(sf.w - 0.10, sf.h - 0.12, 0.024, doorMet, sf.x, sf.h / 2, dz);
        addBox(sf.w - 0.06, 0.022, 0.03, doorMet, sf.x, sf.h - 0.055, dz + s2 * 0.004);
        addBox(sf.w - 0.06, 0.022, 0.03, doorMet, sf.x, 0.055, dz + s2 * 0.004);
        addBox(0.022, sf.h - 0.10, 0.03, doorMet, sf.x - (sf.w - 0.06) / 2, sf.h / 2, dz + s2 * 0.004);
        addBox(0.022, sf.h - 0.10, 0.03, doorMet, sf.x + (sf.w - 0.06) / 2, sf.h / 2, dz + s2 * 0.004);
        const dial = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.016, 8, 22), brass);
        dial.position.set(sf.x, sf.h * 0.60, dz + s2 * 0.020); group.add(dial);
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.028, 18), brass);
        knob.rotation.x = Math.PI / 2; knob.position.set(sf.x, sf.h * 0.60, dz + s2 * 0.030); group.add(knob);
        addBox(0.20, 0.026, 0.03, brass, sf.x + 0.24, sf.h * 0.42, dz + s2 * 0.022);
        addBox(0.026, 0.09, 0.03, brass, sf.x + 0.145, sf.h * 0.42, dz + s2 * 0.022);
        addBox(0.026, 0.09, 0.03, brass, sf.x + 0.335, sf.h * 0.42, dz + s2 * 0.022);
        for (const y of [sf.h * 0.22, sf.h * 0.78]) addBox(0.035, 0.09, 0.026, doorMet, sf.x - sf.w / 2 + 0.045, y, dz + s2 * 0.018);
        const dx = sf.x + s2 * (sf.w / 2 + 0.010);
        addBox(0.024, sf.h - 0.12, sf.d - 0.10, doorMet, dx, sf.h / 2, sf.z);
        addBox(0.03, 0.022, sf.d - 0.06, doorMet, dx + s2 * 0.004, sf.h - 0.055, sf.z);
        addBox(0.03, 0.022, sf.d - 0.06, doorMet, dx + s2 * 0.004, 0.055, sf.z);
        const dial2 = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.016, 8, 22), brass);
        dial2.rotation.y = Math.PI / 2;
        dial2.position.set(dx + s2 * 0.020, sf.h * 0.60, sf.z); group.add(dial2);
        const knob2 = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.028, 18), brass);
        knob2.rotation.z = Math.PI / 2; knob2.position.set(dx + s2 * 0.030, sf.h * 0.60, sf.z); group.add(knob2);
        addBox(0.03, 0.026, 0.20, brass, dx + s2 * 0.022, sf.h * 0.42, sf.z + 0.24);
      }
    }
    // desk + table: legs and top lip so they are not floating slabs
    for (const id of ['desk', 'kit_table', 'liv_coffee']) {
      const t = byId[id]; if (!t) continue;
      const lx = t.w / 2 - 0.09, lz = t.d / 2 - 0.09;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBox(0.08, t.h - 0.06, 0.08, wood, t.x + sx * lx, (t.h - 0.06) / 2, t.z + sz * lz);
      }
      addBox(t.w + 0.04, 0.05, t.d + 0.04, wood, t.x, t.h - 0.025, t.z);
    }
    // storage boxes: plank slats
    for (const id of ['st_box1', 'st_box2', 'st_box3', 'hide_crate']) {
      const bx = byId[id]; if (!bx) continue;
      for (let i = 0; i < 3; i++) {
        addBox(bx.w + 0.012, 0.03, bx.d + 0.012, dark, bx.x, 0.16 + i * (bx.h - 0.2) / 2.4, bx.z);
      }
    }
  }

  /* ---- doors ---- */
  // study door (locked, opens with the key)
  doors.study = makeDoor(group, 18, 8.0, 'v', 0x3a2a1e);
  doors.study.collider = { minX: 18 - 0.16, maxX: 18 + 0.16, minZ: 7.0, maxZ: 9.0 };
  colliders.push(doors.study.collider);
  // front door (locked forever in chapter 1)
  doors.front = makeDoor(group, 16.0, 28, 'h', 0x2f2118);
  doors.front.collider = { minX: 15.0, maxX: 17.0, minZ: 28 - 0.16, maxZ: 28 + 0.16 };
  colliders.push(doors.front.collider);

  /* ---- decor ---- */
  const decorMeshes = {};
  for (const d of DECOR) {
    const g = new THREE.Group();
    const rotY = d.face === 's' ? 0 : d.face === 'n' ? Math.PI : d.face === 'e' ? Math.PI / 2 : -Math.PI / 2;
    g.position.set(d.x, d.y, d.z);
    g.rotation.y = rotY;
    if (d.kind === 'window') {
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(d.w, d.h),
        new THREE.MeshBasicMaterial({ color: 0x2c3a52, transparent: true, opacity: 0.85 })
      );
      g.add(glass);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(d.w + 0.12, d.h + 0.12, 0.08),
        new THREE.MeshLambertMaterial({ color: 0x211a14 })
      );
      frame.position.z = -0.05;
      g.add(frame);
      const bars = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, d.h, 0.06),
        new THREE.MeshLambertMaterial({ color: 0x1b1510 })
      );
      g.add(bars);
      const wl = new THREE.PointLight(0x4b6ea8, 3.2, 7, 2);
      wl.position.set(d.x + (d.face === 'e' ? 0.6 : d.face === 'w' ? -0.6 : 0), d.y, d.z + (d.face === 's' ? 0.6 : d.face === 'n' ? -0.6 : 0));
      group.add(wl);
      lights.push(wl);
    } else if (d.kind === 'painting') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.1, d.h + 0.1, 0.07),
        new THREE.MeshLambertMaterial({ color: d.color }));
      g.add(frame);
      const canvasTex = cv(128, 96);
      const cx = canvasTex.getContext('2d');
      cx.fillStyle = '#241b12'; cx.fillRect(0, 0, 128, 96);
      cx.fillStyle = 'rgba(120,90,50,.35)'; cx.fillRect(6, 6, 116, 84);
      const pict = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvasTex) }));
      pict.position.z = 0.045;
      g.add(pict);
      if (d.id === 'sym_painting') {
        const sc = cv(96, 96), sx = sc.getContext('2d');
        drawSymbol(sx, 'sun', 96, 'rgba(240,220,160,.9)');
        const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true }));
        sMesh.position.set(0.24, -0.14, 0.05);
        g.add(sMesh);
        const nc = cv(64, 64), nx2 = nc.getContext('2d');
        nx2.fillStyle = '#e8d9a8'; nx2.font = 'bold 44px serif'; nx2.textAlign = 'center'; nx2.textBaseline = 'middle';
        nx2.fillText('٢', 32, 34);
        const nMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nc), transparent: true }));
        nMesh.position.set(-0.3, -0.2, 0.05);
        g.add(nMesh);
      }
    } else if (d.kind === 'mirror') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.08, d.h + 0.08, 0.06),
        new THREE.MeshLambertMaterial({ color: 0x4a3a28 }));
      g.add(frame);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h),
        new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.55 }));
      glass.position.z = 0.04;
      g.add(glass);
      if (d.id === 'sym_mirror') {
        const sc = cv(96, 96), sx = sc.getContext('2d');
        drawSymbol(sx, 'moon', 96, 'rgba(240,240,220,.85)');
        const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.85 }));
        sMesh.position.set(0, 0.18, 0.05);
        g.add(sMesh);
        const nc = cv(64, 64), nx2 = nc.getContext('2d');
        nx2.fillStyle = '#e8e0c0'; nx2.font = 'bold 44px serif'; nx2.textAlign = 'center'; nx2.textBaseline = 'middle';
        nx2.fillText('١', 32, 34);
        const nMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nc), transparent: true }));
        nMesh.position.set(0.24, -0.34, 0.05);
        g.add(nMesh);
      }
    } else if (d.kind === 'clock') {
      const face = new THREE.Mesh(new THREE.CircleGeometry(d.w / 2, 24),
        new THREE.MeshLambertMaterial({ color: 0xd9cfae }));
      g.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(d.w / 2, 0.035, 6, 24),
        new THREE.MeshLambertMaterial({ color: d.color }));
      g.add(ring);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.02, d.h * 0.3, 0.02),
        new THREE.MeshBasicMaterial({ color: 0x201a14 }));
      hand.position.y = d.h * 0.12; g.add(hand);
      if (d.id === 'sym_clock') {
        const sc = cv(96, 96), sx = sc.getContext('2d');
        drawSymbol(sx, 'eye', 96, 'rgba(40,30,20,.85)');
        const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true }));
        sMesh.position.set(0, -0.02, 0.02);
        g.add(sMesh);
        const nc = cv(64, 64), nx2 = nc.getContext('2d');
        nx2.fillStyle = '#3a2c18'; nx2.font = 'bold 40px serif'; nx2.textAlign = 'center'; nx2.textBaseline = 'middle';
        nx2.fillText('٤', 32, 34);
        const nMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(nc), transparent: true }));
        nMesh.position.set(0.0, 0.24, 0.02);
        g.add(nMesh);
      }
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(g);
    decorMeshes[d.id] = g;
  }

  /* ---- the doll (a real little model, not a plane) ---- */
  const doll = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.34, 8),
      new THREE.MeshLambertMaterial({ color: 0x6d5a48 }));
    body.position.y = 0.2; doll.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xbfae94 }));
    head.position.y = 0.46; doll.add(head);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.04),
      new THREE.MeshLambertMaterial({ color: 0x6d5a48 }));
    armL.position.set(0.11, 0.22, 0); armL.rotation.z = -0.5; doll.add(armL);
    const armR = armL.clone(); armR.position.x = -0.11; armR.rotation.z = 0.9; doll.add(armR);
    const sc = cv(64, 64), sx = sc.getContext('2d');
    drawSymbol(sx, 'hand', 64, 'rgba(230,210,170,.9)');
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true }));
    mark.position.set(0, 0.2, 0.1);
    doll.add(mark);
    doll.position.set(16.0, 0, 1.45);
    doll.rotation.y = -0.6;
    group.add(doll);
  }

  /* ---- lights ---- */
  const amb = new THREE.AmbientLight(0x2f3442, 1.15);
  scene.add(amb);
  const hemi = new THREE.HemisphereLight(0x1a2130, 0x0a0806, 0.35);
  scene.add(hemi);

  const bulb = (x, y, z, color, intensity, dist) => {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(x, y, z);
    scene.add(l);
    lights.push(l);
    return l;
  };
  flickers.push({ light: bulb(16, 2.6, 25, 0xffcf9a, 14, 13), base: 14, speed: 0.7, depth: 0.55 });
  flickers.push({ light: bulb(16, 2.6, 12, 0x9fb4d8, 7, 10), base: 7, speed: 1.3, depth: 0.75 });
  flickers.push({ light: bulb(24, 2.5, 17.5, 0xffe2b0, 9, 11), base: 9, speed: 0.5, depth: 0.3 });
  flickers.push({ light: bulb(7, 2.5, 5, 0x6d7fb0, 5, 9), base: 5, speed: 0.9, depth: 0.5 });
  flickers.push({ light: bulb(24, 2.5, 5, 0xffd9a0, 8, 10), base: 8, speed: 0.6, depth: 0.4 });
  flickers.push({ light: bulb(16, 2.2, 3, 0x8a3030, 4, 7), base: 4, speed: 1.7, depth: 0.8 });
  flickers.push({ light: bulb(27, 2.4, 25, 0x7f8fbf, 5, 9), base: 5, speed: 0.4, depth: 0.3 });

  /* ---- fog & sky ---- */
  scene.fog = new THREE.FogExp2(0x05060a, 0.062);
  scene.background = new THREE.Color(0x05060a);

  /* ---- the creature ---- */
  const creature = buildCreature();
  creature.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  creature.visible = false;
  scene.add(creature);

  return {
    group, colliders, doors, decorMeshes, lights, flickers, creature,
    wallMat, floorMat, tileMat, ceilMat, wallTex, floorTex, ceilTex, tileTex,
    doll,
  };
}

function makeDoor(parent, x, z, axis, color) {
  const g = new THREE.Group();
  const slabW = 2.0, slabT = 0.1, slabH = 2.35;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabT),
    new THREE.MeshLambertMaterial({ color }));
  slab.position.set(slabW / 2, slabH / 2, 0);
  g.add(slab);
  // handle
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6),
    new THREE.MeshLambertMaterial({ color: 0xb9a06a }));
  knob.position.set(slabW - 0.18, 1.05, 0.08);
  g.add(knob);
  if (axis === 'v') {
    g.position.set(x, 0, z - 1.0);
    g.rotation.y = Math.PI / 2;
  } else {
    g.position.set(x - 1.0, 0, z);
  }
  parent.add(g);
  return { group: g, open: false, axis };
}

/* ------------------------------------------------------------------ */
/* character models (used on the character select screen)              */
/* ------------------------------------------------------------------ */
export function buildCharacter(kind) {
  const g = new THREE.Group();
  const isOmar = kind === 'p1';
  const jacket = isOmar ? 0xa32323 : 0x1f232c;
  const shirt = isOmar ? 0xd8cfbc : 0x333844;
  const pants = isOmar ? 0x2a2e3a : 0x24272f;
  const skin = isOmar ? 0xc59a76 : 0xb08661;
  const hair = 0x1a1512;

  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.22), mat(pants));
  hips.position.y = 0.92; g.add(hips);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), mat(isOmar ? shirt : jacket));
  torso.position.y = 1.28; g.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.5, 0.29), mat(jacket));
  vest.position.y = 1.26; vest.scale.set(1, 1, 1);
  if (isOmar) { // open jacket: two panels
    vest.scale.set(0.34, 1, 1);
    const l = vest.clone(); l.position.x = -0.14; g.add(l);
    const r = vest.clone(); r.position.x = 0.14; g.add(r);
  } else {
    g.add(vest);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.08, 8), mat(skin));
  neck.position.y = 1.6; g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), mat(skin));
  head.position.y = 1.73; head.scale.set(0.92, 1.08, 0.95); g.add(head);

  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(hair));
  hairMesh.position.y = 1.745; hairMesh.scale.set(0.96, 1.02, 0.98); g.add(hairMesh);
  if (!isOmar) { // hood
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.75), mat(0x101218));
    hood.position.set(0, 1.7, -0.03); hood.scale.set(1, 1.05, 1.15); g.add(hood);
  }

  const armGeo = new THREE.BoxGeometry(0.115, 0.5, 0.13);
  const armL = new THREE.Mesh(armGeo, mat(isOmar ? jacket : jacket));
  armL.position.set(0.28, 1.28, 0); armL.rotation.z = 0.06; g.add(armL);
  const armR = armL.clone(); armR.position.x = -0.28; armR.rotation.z = -0.06; g.add(armR);
  const handGeo = new THREE.SphereGeometry(0.06, 8, 6);
  const hL = new THREE.Mesh(handGeo, mat(skin)); hL.position.set(0.3, 1.0, 0); g.add(hL);
  const hR = hL.clone(); hR.position.x = -0.3; g.add(hR);

  const legGeo = new THREE.BoxGeometry(0.15, 0.78, 0.17);
  const legL = new THREE.Mesh(legGeo, mat(pants)); legL.position.set(0.1, 0.44, 0); g.add(legL);
  const legR = legL.clone(); legR.position.x = -0.1; g.add(legR);
  const shoeGeo = new THREE.BoxGeometry(0.17, 0.1, 0.26);
  const sL = new THREE.Mesh(shoeGeo, mat(0x14110f)); sL.position.set(0.1, 0.05, 0.03); g.add(sL);
  const sR = sL.clone(); sR.position.x = -0.1; g.add(sR);

  // simple face
  const eyeGeo = new THREE.SphereGeometry(0.014, 6, 5);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x120e0c });
  const eL = new THREE.Mesh(eyeGeo, eyeMat); eL.position.set(0.045, 1.75, 0.112); g.add(eL);
  const eR = eL.clone(); eR.position.x = -0.045; g.add(eR);

  g.userData.parts = { armL, armR, head, torso };
  return g;
}

/* ------------------------------------------------------------------ */
/* the creature                                                        */
/* ------------------------------------------------------------------ */
export function buildCreature() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.96, metalness: 0 });
  const darker = new THREE.MeshStandardMaterial({ color: 0x040508, roughness: 1, metalness: 0 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x0a0b10, roughness: 1, metalness: 0, side: THREE.DoubleSide });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 1.3, 10), dark);
  torso.position.y = 1.45; torso.rotation.x = 0.12; g.add(torso);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 9), dark);
  shoulders.position.set(0, 2.08, 0.05); shoulders.scale.set(1.05, 0.62, 0.85); g.add(shoulders);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.22, 7), darker);
  neck.position.set(0, 2.16, 0.09); neck.rotation.x = 0.3; g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 11), darker);
  head.position.set(0, 2.24, 0.16); head.scale.set(0.85, 1.15, 0.92); g.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3322 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), eyeMat);
  eyeL.position.set(0.055, 2.26, 0.28); g.add(eyeL);
  const eyeR = eyeL.clone(); eyeR.position.x = -0.055; g.add(eyeR);
  const glow = new THREE.PointLight(0xff2a18, 1.1, 2.4, 2);
  glow.position.set(0, 2.26, 0.3); g.add(glow);

  const armGeo = new THREE.CylinderGeometry(0.055, 0.032, 1.55, 7);
  const armL = new THREE.Mesh(armGeo, dark);
  armL.position.set(0.31, 1.28, 0.02); armL.rotation.z = 0.1; g.add(armL);
  const armR = new THREE.Mesh(armGeo, dark);
  armR.position.set(-0.31, 1.28, 0.02); armR.rotation.z = -0.1; g.add(armR);
  const clawGeo = new THREE.ConeGeometry(0.05, 0.16, 5);
  const clawL = new THREE.Mesh(clawGeo, darker); clawL.position.set(0.36, 0.5, 0.05); clawL.rotation.x = Math.PI; g.add(clawL);
  const clawR = clawL.clone(); clawR.position.x = -0.36; g.add(clawR);

  const legGeo = new THREE.CylinderGeometry(0.07, 0.045, 1.0, 6);
  const legL = new THREE.Mesh(legGeo, dark); legL.position.set(0.12, 0.5, 0); g.add(legL);
  const legR = new THREE.Mesh(legGeo, dark); legR.position.set(-0.12, 0.5, 0); g.add(legR);

  for (let i = 0; i < 5; i++) {
    const w = 0.22 + Math.random() * 0.14;
    const h = 0.9 + Math.random() * 0.7;
    const geo = new THREE.PlaneGeometry(w, h, 2, 5);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      if (y < -h / 2 + 0.01) pos.setY(v, y + (Math.random() - 0.6) * 0.28);
      pos.setZ(v, Math.sin((pos.getX(v) / w) * 3.1) * 0.02);
    }
    geo.computeVertexNormals();
    const rag = new THREE.Mesh(geo, cloth);
    const a = (i / 5) * Math.PI * 2;
    rag.position.set(Math.cos(a) * 0.24, 1.6 - h * 0.1, Math.sin(a) * 0.18);
    rag.rotation.y = -a;
    rag.rotation.x = 0.06;
    g.add(rag);
  }

  g.userData.parts = { armL, armR, legL, legR, head };
  return g;
}

/* ------------------------------------------------------------------ */
/* interval helpers                                                    */
/* ------------------------------------------------------------------ */
function unionIntervals(list) {
  const s = list.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const seg of s) {
    if (!out.length) { out.push(seg.slice()); continue; }
    const last = out[out.length - 1];
    if (seg[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], seg[1]);
    else out.push(seg.slice());
  }
  return out;
}

function subtractInterval(segs, a, b) {
  const out = [];
  for (const [s, e] of segs) {
    if (b <= s || a >= e) { out.push([s, e]); continue; }
    if (a > s) out.push([s, a]);
    if (b < e) out.push([b, e]);
  }
  return out;
}

export { unionIntervals, subtractInterval };
