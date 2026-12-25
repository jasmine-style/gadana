// character.js — authored humanoid with real proportions, a sculpted head and layered clothing.
// Geometry is generated in code; the surface detail comes from CC0 PBR textures (textures.js).
import * as THREE from 'three';
import { pbr, noiseNormal } from './materials.js';

const SKIN_N = noiseNormal(1.1, 96);

function rbox(w, h, d, r = 0.02, seg = 2) {
  // rounded box from an extruded rounded rectangle
  const s = new THREE.Shape();
  const x = -w / 2 + r, y = -h / 2 + r;
  const w2 = w - 2 * r, h2 = h - 2 * r;
  s.moveTo(x, y - r);
  s.lineTo(x, y + h2 + r);
  s.quadraticCurveTo(x, y + h2 + 2 * r, x + r, y + h2 + 2 * r);
  s.lineTo(x + w2, y + h2 + 2 * r);
  s.quadraticCurveTo(x + w2 + r, y + h2 + 2 * r, x + w2 + r, y + h2 + r);
  s.lineTo(x + w2 + r, y);
  s.quadraticCurveTo(x + w2 + r, y - r, x + w2, y - r);
  s.lineTo(x + r, y - r);
  s.quadraticCurveTo(x, y - r, x, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true,
    bevelThickness: r, bevelSize: r, bevelSegments: seg, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
}

function lathe(profile, segs = 20, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, segs, phiStart, phiLength);
}

function skinMat(tone) {
  const m = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.9, metalness: 0.0,
    normalMap: SKIN_N });
  m.normalScale.set(0.14, 0.14);
  return m;
}

const HEAD_R = 0.101;
const HEAD_SY = 1.10, HEAD_SZ = 1.02;

function gauss(d, s) { return Math.exp(-(d * d) / (2 * s * s)); }

// sculpt a sphere into a head: eye sockets, brow, nose ridge, cheeks, lips, jaw, chin.
// UVs are spherical around +Z so the painted face texture lines up with the geometry.
function headShape(geo) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  const eyes = [[0.034, 0.014, 0.086], [-0.034, 0.014, 0.086]];
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) * HEAD_R, p.getY(i) * HEAD_R * HEAD_SY, p.getZ(i) * HEAD_R * HEAD_SZ);
    let x = v.x, y = v.y, z = v.z;
    const t = Math.max(0, Math.min(1, -y / (HEAD_R * HEAD_SY)));
    x *= 1 - 0.05 * t * t;                     // narrow jaw
    z *= 1 - 0.12 * t * t;
    if (z < 0) z *= 0.88;                      // flat back of the skull
    z += 0.012 * t * t;                        // chin forward
    y = Math.max(y, -HEAD_R * HEAD_SY * 0.94); // flatten the very bottom of the chin
    let disp = 0;
    // eye sockets
    for (const e of eyes) {
      const d = Math.hypot(x - e[0], y - e[1], z - e[2]);
      disp -= 0.013 * gauss(d, 0.026);
    }
    // brow ridge
    for (const sx of [1, -1]) disp += 0.007 * gauss(Math.hypot(x - sx * 0.036, y - 0.041, z - 0.075), 0.020);
    // cheekbones
    for (const sx of [1, -1]) disp += 0.006 * gauss(Math.hypot(x - sx * 0.052, y + 0.012, z - 0.066), 0.028);
    // nose ridge + tip
    const ridge = Math.exp(-(x * x) / (2 * 0.011 * 0.011));
    const yr = Math.max(0, Math.min(1, (0.040 - y) / 0.070));
    if (z > 0) disp += 0.013 * ridge * yr * yr;
    disp += 0.008 * gauss(Math.hypot(x, y + 0.026, z - 0.080), 0.016);
    // lips: groove between them, volume above and below
    disp -= 0.004 * gauss(Math.hypot(x, y + 0.052, z - 0.082), 0.016);
    disp += 0.004 * gauss(Math.hypot(x, y + 0.044, z - 0.082), 0.014);
    disp += 0.004 * gauss(Math.hypot(x, y + 0.060, z - 0.082), 0.014);
    // chin
    disp += 0.005 * gauss(Math.hypot(x, y + 0.082, z - 0.062), 0.026);
    // temples in slightly
    for (const sx of [1, -1]) disp -= 0.004 * gauss(Math.hypot(x - sx * 0.080, y - 0.030, z - 0.020), 0.024);
    const len = Math.hypot(x, y, z) || 1;
    const k = (len + disp) / len;
    p.setXYZ(i, x * k, y * k, z * k);
    // spherical uv from the normalized direction, consistent with faceTexture()
    const nx = x / HEAD_R, ny = y / (HEAD_R * HEAD_SY), nz = z / (HEAD_R * HEAD_SZ);
    const nl = Math.hypot(nx, ny, nz) || 1;
    const phi = Math.atan2(nx / nl, nz / nl);
    const th = Math.acos(Math.max(-1, Math.min(1, ny / nl)));
    geo.attributes.uv.setXY(i, 0.5 + phi / (Math.PI * 2), 1 - th / Math.PI);
  }
  geo.computeVertexNormals();
  return geo;
}

// paint the face directly in head space: every texel is converted back to a 3D point
function faceTexture(kind, size = 512) {
  const isP1 = kind !== 'p2';
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const x2 = c.getContext('2d');
  const img = x2.createImageData(size, size);
  const base = isP1 ? [169, 122, 82] : [138, 95, 66];
  const lipCol = isP1 ? [141, 84, 70] : [110, 66, 56];
  const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const smooth = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < size; j++) {
    const vv = (j + 0.5) / size;   // canvas row 0 = top of the head (flipY)
    const th = vv * Math.PI;
    for (let i = 0; i < size; i++) {
      const uu = (i + 0.5) / size;
      const phi = (uu - 0.5) * Math.PI * 2;
      const sx = Math.sin(th) * Math.sin(phi), sy = Math.cos(th), sz = Math.sin(th) * Math.cos(phi);
      const px = sx * HEAD_R, py = sy * HEAD_R * HEAD_SY, pz = sz * HEAD_R * HEAD_SZ;
      let r = base[0], g = base[1], b = base[2];
      const front = smooth(0.15, 0.75, sz);           // how much this texel faces forward
      // skin variation
      const n = hash(Math.round(px * 900), Math.round(py * 900));
      const shade = 1 + (n - 0.5) * 0.05 - Math.max(0, py) * 0.25;
      r *= shade; g *= shade; b *= shade;
      // cheeks a bit warmer
      for (const s of [1, -1]) {
        const d = Math.hypot(px - s * 0.050, py + 0.020) ;
        const k = gauss(d, 0.030) * 0.16 * front;
        r += 26 * k; g += 6 * k; b += 2 * k;
      }
      // brows
      for (const s of [1, -1]) {
        const bx = (px - s * 0.035) / 0.019, by = (py - 0.0365 - 0.004 * bx * bx) / 0.0032;
        const d = Math.hypot(bx, by);
        const k = (1 - smooth(0.75, 1.05, d)) * front;
        if (k > 0) { const dark = isP1 ? [62, 44, 32] : [34, 27, 22]; r += (dark[0] - r) * k * 0.9; g += (dark[1] - g) * k * 0.9; b += (dark[2] - b) * k * 0.9; }
      }
      // eyes
      for (const s of [1, -1]) {
        const ex = px - s * 0.034, ey = py - 0.014;
        const almond = Math.hypot(ex / 0.0128, ey / 0.0062);
        if (almond < 1.05 && pz > 0.05) {
          const k = (1 - smooth(0.85, 1.05, almond)) * front;
          const ir = Math.hypot(ex, ey);
          let col = [196, 186, 174];                       // sclera
          if (ir < 0.0070) col = isP1 ? [78, 48, 26] : [58, 68, 50];
          if (ir < 0.0032) col = [10, 8, 7];
          if (ir < 0.0070 && ir > 0.0058) col = [34, 22, 14];
          if (ir > 0.0048 && ir < 0.0068 && ey > 0.0005) col = [104, 70, 40];
          r += (col[0] - r) * k; g += (col[1] - g) * k; b += (col[2] - b) * k;
          // highlight
          if (Math.hypot(ex + s * 0.0022, ey - 0.0024) < 0.0016) { r = 235; g = 232; b = 226; }
          // upper lid shadow
          if (ey > 0.0022) { r *= 0.80; g *= 0.80; b *= 0.80; }
        }
        // lash line above the eye
        const ldx = (px - s * 0.034) / 0.0135;
        const ly = py - (0.0205 - 0.0022 * ldx * ldx);
        if (Math.abs(ldx) < 1 && Math.abs(ly) < 0.0014 && pz > 0.05) {
          const k = (1 - Math.abs(ldx)) * 0.55 * front;
          r += (30 - r) * k; g += (22 - g) * k; b += (18 - b) * k;
        }
      }
      // nose shading + nostrils
      if (pz > 0.05) {
        const nx = Math.abs(px);
        if (nx < 0.022 && py < 0.02 && py > -0.035) {
          const k = (1 - smooth(0.006, 0.020, nx)) * 0.30 * front;
          r *= 1 - 0.10 * k; g *= 1 - 0.10 * k; b *= 1 - 0.10 * k;
        }
        for (const s of [1, -1]) {
          const d = Math.hypot((px - s * 0.0095) / 0.0052, (py + 0.0315) / 0.0030);
          if (d < 1) { const k = (1 - smooth(0.35, 1, d)) * 0.7 * front; r += (58 - r) * k; g += (36 - g) * k; b += (28 - b) * k; }
        }
        const sd = Math.hypot(px / 0.016, (py + 0.0365) / 0.006);
        if (sd < 1 && pz > 0.05) { const k = (1 - smooth(0.3, 1, sd)) * 0.35 * front; r *= 1 - 0.22 * k; g *= 1 - 0.22 * k; b *= 1 - 0.22 * k; }
      }
      // lips
      if (pz > 0.05) {
        const up = Math.hypot((px) / 0.0195, (py + 0.0455) / 0.0048);
        const lo = Math.hypot((px) / 0.0175, (py + 0.0575) / 0.0058);
        for (const [d, amt] of [[up, 0.9], [lo, 0.95]]) {
          if (d < 1) {
            const k = (1 - smooth(0.6, 1, d)) * amt * front;
            r += (lipCol[0] - r) * k; g += (lipCol[1] - g) * k; b += (lipCol[2] - b) * k;
          }
        }
        if (Math.abs(py + 0.0525) < 0.0016 && Math.abs(px) < 0.019) {
          const k = (1 - smooth(0.0, 0.0016, Math.abs(py + 0.0525))) * 0.9 * front;
          r += (48 - r) * k; g += (26 - g) * k; b += (22 - b) * k;
        }
      }
      // stubble / beard shadow on the jaw
      if (py < -0.062 && pz > -0.01) {
        const k = smooth(-0.062, -0.098, py) * 0.18 * (0.6 + 0.4 * hash(i, j));
        r *= 1 - 0.22 * k; g *= 1 - 0.22 * k; b *= 1 - 0.20 * k;
      }
      // hair: painted above a wavy hairline (front) and down the back
      {
        const wave = 0.0022 * Math.sin(px * 220) + 0.0016 * Math.sin(px * 95 + 1.7);
        const hairLine = (pz > -0.02) ? 0.049 + wave - 0.10 * Math.max(0, Math.abs(px) - 0.055) : -0.075;
        if (py > hairLine) {
          const k = smooth(hairLine, hairLine + 0.0035, py);
          const strand = 0.85 + 0.3 * hash(Math.round(px * 1400), Math.round(py * 900));
          const hc = isP1 ? [36, 25, 19] : [24, 19, 16];
          r += (hc[0] * strand - r) * k;
          g += (hc[1] * strand - g) * k;
          b += (hc[2] * strand - b) * k;
        }
      }
      const o = (j * size + i) * 4;
      img.data[o] = Math.max(0, Math.min(255, r));
      img.data[o + 1] = Math.max(0, Math.min(255, g));
      img.data[o + 2] = Math.max(0, Math.min(255, b));
      img.data[o + 3] = 255;
    }
  }
  x2.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildRiggedCharacter(kind) {
  const isP1 = kind !== 'p2';
  const skinTone = isP1 ? 0x8d6342 : 0x6f4c34;
  const cloth = isP1 ? 0x7d2a24 : 0x272c36;
  const shirtCol = isP1 ? 0xa8a49a : 0x39404d;
  const pantsCol = isP1 ? 0x2a2e36 : 0x23272e;

  const skin = skinMat(skinTone);
  const jacket = pbr('fabric', { repeat: 2.2, color: cloth, roughness: 0.95, normalScale: 0.7 });
  const shirt = pbr('fabric', { repeat: 3, color: shirtCol, roughness: 0.95, normalScale: 0.5 });
  const pants = pbr('fabric', { repeat: 3, color: pantsCol, roughness: 0.96, normalScale: 0.6 });
  const shoe = pbr('leather', { repeat: 2, color: 0x1d1815, roughness: 0.65 });
  const metal = pbr('metal', { repeat: 2, color: 0x8d8f93, roughness: 0.45, metalness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isP1 ? 0x241a14 : 0x181310, roughness: 0.88 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xded8cc, roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: isP1 ? 0x4a2d1a : 0x2b3527, roughness: 0.3 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x080605, roughness: 0.25 });
  const lipMat = new THREE.MeshStandardMaterial({ color: isP1 ? 0x7d4b3e : 0x5f3a30, roughness: 0.5 });
  const browMat = new THREE.MeshStandardMaterial({ color: isP1 ? 0x1e1611 : 0x14100d, roughness: 0.9 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x2a1512, roughness: 0.6 });

  /* ---------------- skeleton ---------------- */
  const root = new THREE.Bone(); root.position.set(0, 0.95, 0);
  const spine = new THREE.Bone(); spine.position.set(0, 0.19, 0); root.add(spine);
  const chest = new THREE.Bone(); chest.position.set(0, 0.255, 0); spine.add(chest);
  const neck = new THREE.Bone(); neck.position.set(0, 0.135, 0); chest.add(neck);
  const head = new THREE.Bone(); head.position.set(0, 0.105, 0); neck.add(head);
  head.scale.setScalar(1.16);   // ~7.5 heads tall

  const shL = new THREE.Bone(); shL.position.set(0.175, 0.07, 0); chest.add(shL);
  const armL = new THREE.Bone(); shL.add(armL);
  const foreL = new THREE.Bone(); foreL.position.set(0, -0.30, 0); armL.add(foreL);
  const handL = new THREE.Bone(); handL.position.set(0, -0.27, 0); foreL.add(handL);

  const shR = new THREE.Bone(); shR.position.set(-0.175, 0.07, 0); chest.add(shR);
  const armR = new THREE.Bone(); shR.add(armR);
  const foreR = new THREE.Bone(); foreR.position.set(0, -0.30, 0); armR.add(foreR);
  const handR = new THREE.Bone(); handR.position.set(0, -0.27, 0); foreR.add(handR);

  const thighL = new THREE.Bone(); thighL.position.set(0.095, -0.05, 0); root.add(thighL);
  const shinL = new THREE.Bone(); shinL.position.set(0, -0.405, 0); thighL.add(shinL);
  const footL = new THREE.Bone(); footL.position.set(0, -0.385, 0); shinL.add(footL);

  const thighR = new THREE.Bone(); thighR.position.set(-0.095, -0.05, 0); root.add(thighR);
  const shinR = new THREE.Bone(); shinR.position.set(0, -0.405, 0); thighR.add(shinR);
  const footR = new THREE.Bone(); footR.position.set(0, -0.385, 0); shinR.add(footR);

  const bones = { root, spine, chest, neck, head, shL, armL, foreL, handL, shR, armR, foreR, handR,
    thighL, shinL, footL, thighR, shinR, footR };

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.y = Math.PI;   // the game rotates the avatar with yaw + PI; the model faces -Z
  group.add(body);
  body.add(root);

  const add = (bone, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    bone.add(m);
    return m;
  };

  /* ---------------- torso ---------------- */
  const torso = [
    [0.005, -0.215], [0.145, -0.215], [0.158, -0.180], [0.150, -0.100],
    [0.148, -0.020], [0.162, 0.060], [0.176, 0.140], [0.180, 0.210], [0.172, 0.250], [0.150, 0.270], [0.005, 0.270],
  ];
  add(spine, lathe(torso, 24), shirt, 0, 0, 0, 0, 0, 0, 1, 1, 0.70);
  const jacketProfile = torso.map(([r, y]) => [r + 0.012, y]);
  add(spine, lathe(jacketProfile, 26, 0.24, Math.PI * 2 - 0.48), jacket, 0, 0, 0, 0, 0, 0, 1, 1, 0.72);
  // collar
  add(chest, new THREE.TorusGeometry(0.072, 0.020, 8, 18), jacket, 0, 0.085, -0.004, Math.PI / 2, 0, 0, 1, 0.85, 1);
  // shoulder caps
  for (const sx of [1, -1]) {
    add(chest, new THREE.SphereGeometry(0.050, 16, 12), jacket, sx * 0.148, 0.046, 0, 0, 0, 0, 1, 0.92, 1.0);
  }
  // zip
  add(spine, new THREE.BoxGeometry(0.011, 0.40, 0.006), metal, 0, 0.005, 0.108);

  /* ---------------- neck + head ---------------- */
  add(neck, new THREE.CylinderGeometry(0.048, 0.058, 0.13, 14), skin, 0, -0.03, 0);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture(kind), color: 0x7f6d58, roughness: 0.94, metalness: 0.0, normalMap: SKIN_N });
  faceMat.normalScale.set(0.07, 0.07);
  const skull = headShape(new THREE.SphereGeometry(1, 44, 36));   // already in metres
  add(head, skull, faceMat, 0, 0.008, 0, 0, 0, 0, 1, 1, 1);
  // ears
  for (const sx of [1, -1]) {
    add(head, new THREE.SphereGeometry(0.017, 12, 10), skin, sx * 0.093, 0.004, -0.006, 0, 0, 0, 0.38, 1.15, 0.8);
  }
  // hairline shadow
  add(head, new THREE.SphereGeometry(0.0985, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.30), hairMat,
    0, 0.010, -0.004, 0.05, 0, 0, 1.01, 1.16, 1.03);

  if (isP1) {
    add(head, new THREE.SphereGeometry(0.1065, 28, 22, Math.PI / 2 + 0.98, Math.PI * 2 - 1.96, 0, Math.PI * 0.76), hairMat,
      0, 0.004, -0.004, 0.02, 0, 0, 1.02, 1.12, 1.03);
  } else {
    add(head, new THREE.SphereGeometry(0.1065, 26, 22, Math.PI / 2 + 0.86, Math.PI * 2 - 1.72, 0, Math.PI * 0.82), hairMat,
      0, 0.004, -0.004, 0.02, 0, 0, 1.02, 1.10, 1.03);
    add(head, new THREE.SphereGeometry(0.118, 20, 16), jacket, 0, -0.014, -0.056, 0, 0, 0, 1.06, 1.04, 0.74);
    add(neck, new THREE.TorusGeometry(0.068, 0.020, 8, 18), jacket, 0, 0.045, -0.008, Math.PI / 2, 0, 0, 1, 1, 0.9);
  }

  /* ---------------- arms ---------------- */
  for (const [sx, armB, foreB, handB] of [[1, armL, foreL, handL], [-1, armR, foreR, handR]]) {
    add(armB, new THREE.CapsuleGeometry(0.050, 0.175, 6, 14), jacket, 0, -0.128, 0, 0, 0, sx * 0.05);
    add(armB, new THREE.SphereGeometry(0.049, 12, 10), jacket, 0, -0.262, 0);
    add(foreB, new THREE.CapsuleGeometry(0.042, 0.150, 6, 14), jacket, 0, -0.120, 0);
    add(foreB, new THREE.CylinderGeometry(0.044, 0.046, 0.040, 12), jacket, 0, -0.222, 0);
    add(handB, rbox(0.068, 0.095, 0.034, 0.012), skin, 0, -0.042, 0.004);
    for (let f = 0; f < 4; f++) {
      add(handB, new THREE.CapsuleGeometry(0.0088, 0.042, 4, 8), skin, -0.024 + f * 0.016, -0.098, 0.004, 0, 0, 0);
    }
    add(handB, new THREE.CapsuleGeometry(0.0100, 0.032, 4, 8), skin, sx * 0.035, -0.050, 0.012, 0.5, 0, sx * 0.6);
  }

  /* ---------------- legs ---------------- */
  for (const [thighB, shinB, footB] of [[thighL, shinL, footL], [thighR, shinR, footR]]) {
    add(thighB, new THREE.CapsuleGeometry(0.079, 0.27, 6, 14), pants, 0, -0.185, 0);
    add(thighB, new THREE.SphereGeometry(0.068, 12, 10), pants, 0, -0.405, 0);
    add(shinB, new THREE.CapsuleGeometry(0.058, 0.255, 6, 14), pants, 0, -0.175, 0);
    add(footB, rbox(0.095, 0.070, 0.225, 0.020), shoe, 0, -0.030, 0.042);
    add(footB, rbox(0.100, 0.020, 0.235, 0.008), new THREE.MeshStandardMaterial({ color: 0x121010, roughness: 0.85 }), 0, -0.062, 0.042);
  }
  add(root, new THREE.SphereGeometry(0.150, 16, 12), pants, 0, -0.020, 0, 0, 0, 0, 1.0, 0.72, 0.74);
  add(root, new THREE.CylinderGeometry(0.150, 0.150, 0.042, 20), pbr('leather', { repeat: 2, color: 0x241a14, roughness: 0.6 }), 0, 0.005, 0, 0, 0, 0, 1, 1, 0.74);
  add(root, new THREE.BoxGeometry(0.046, 0.036, 0.010), metal, 0, 0.005, 0.108);

  const rig = { mesh: group, bones, phase: 0, kind };
  group.userData.rig = rig;
  return rig;
}

// procedural animation: mode = 'idle' | 'walk' | 'run' | 'crouch'
export function animateRig(rig, dt, mode, speed = 1) {
  const b = rig.bones;
  const isRun = mode === 'run';
  const freq = isRun ? 11 : mode === 'walk' ? 7 : mode === 'crouch' ? 5 : 1.4;
  rig.phase += dt * freq;
  const ph = rig.phase;

  if (mode === 'idle') {
    const br = Math.sin(ph) * 0.02;
    b.chest.rotation.x = br;
    b.spine.rotation.x = br * 0.5;
    b.head.rotation.y = Math.sin(ph * 0.6) * 0.12;
    b.head.rotation.x = Math.sin(ph * 0.9) * 0.03;
    b.armL.rotation.x = Math.sin(ph * 0.8) * 0.05;
    b.armR.rotation.x = -Math.sin(ph * 0.8) * 0.05;
    b.armL.rotation.z = 0.09; b.armR.rotation.z = -0.09;
    b.foreL.rotation.x = -0.12; b.foreR.rotation.x = -0.12;
    b.thighL.rotation.x = 0; b.thighR.rotation.x = 0;
    b.shinL.rotation.x = 0; b.shinR.rotation.x = 0;
    b.root.position.y = 0.95;
    b.root.rotation.y = 0;
  } else {
    const amp = isRun ? 0.85 : mode === 'crouch' ? 0.42 : 0.55;
    const armAmp = isRun ? 0.75 : 0.4;
    b.thighL.rotation.x = Math.sin(ph) * amp;
    b.thighR.rotation.x = -Math.sin(ph) * amp;
    b.shinL.rotation.x = Math.max(0, -Math.sin(ph + 0.7)) * amp * 1.5;
    b.shinR.rotation.x = Math.max(0, Math.sin(ph + 0.7)) * amp * 1.5;
    b.armL.rotation.x = -Math.sin(ph) * armAmp;
    b.armR.rotation.x = Math.sin(ph) * armAmp;
    b.armL.rotation.z = 0.1; b.armR.rotation.z = -0.1;
    b.foreL.rotation.x = -0.35 - Math.max(0, Math.sin(ph)) * 0.3;
    b.foreR.rotation.x = -0.35 - Math.max(0, -Math.sin(ph)) * 0.3;
    b.spine.rotation.x = isRun ? 0.22 : 0.06;
    b.chest.rotation.x = isRun ? 0.12 : 0.03;
    b.head.rotation.x = isRun ? -0.16 : -0.03;
    b.head.rotation.y = 0;
    const bob = Math.abs(Math.sin(ph)) * (isRun ? 0.055 : 0.03);
    b.root.position.y = (mode === 'crouch' ? 0.72 : 0.95) - bob;
    b.root.rotation.y = 0;
  }
  rig.mesh.updateMatrixWorld();
}
