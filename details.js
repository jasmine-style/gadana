// details.js — richer set dressing: curtains, rugs, frames, broken chairs, lamps, books, dust.
import * as THREE from 'three';
import { DECOR, ROOMS } from './level.js';

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function rugTexture(base, accent) {
  const c = cv(256, 256), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = accent; x.lineWidth = 6;
  x.strokeRect(12, 12, 232, 232);
  x.lineWidth = 2;
  for (let i = 0; i < 4; i++) x.strokeRect(24 + i * 10, 24 + i * 10, 208 - i * 20, 208 - i * 20);
  x.fillStyle = accent;
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * 0.18;
    x.globalAlpha = a;
    x.fillRect(Math.random() * 256, Math.random() * 256, 6, 6);
  }
  x.globalAlpha = 1;
  x.strokeStyle = accent; x.lineWidth = 3;
  x.beginPath(); x.moveTo(128, 60); x.lineTo(196, 128); x.lineTo(128, 196); x.lineTo(60, 128); x.closePath(); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function artTexture(seed) {
  const c = cv(160, 120), x = c.getContext('2d');
  const hue = (seed * 47) % 360;
  x.fillStyle = `hsl(${hue},18%,16%)`; x.fillRect(0, 0, 160, 120);
  for (let i = 0; i < 12; i++) {
    x.fillStyle = `hsla(${(hue + i * 22) % 360},28%,${18 + i * 3}%,${0.25 + Math.random() * 0.4})`;
    const w = 20 + Math.random() * 90, h = 12 + Math.random() * 70;
    x.fillRect(Math.random() * (160 - w), Math.random() * (120 - h), w, h);
  }
  const g = x.createRadialGradient(80, 50, 5, 80, 60, 90);
  g.addColorStop(0, 'rgba(255,220,150,.20)');
  g.addColorStop(1, 'rgba(0,0,0,.55)');
  x.fillStyle = g; x.fillRect(0, 0, 160, 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function addDetails(scene, group, colliders, opts = {}) {
  const quality = opts.quality || 'mid';
  const dust = { mesh: null, data: null };
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x4a3230, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const clothMat2 = new THREE.MeshStandardMaterial({ color: 0x2e3540, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: 0.45, metalness: 0.6 });

  /* ---------- curtains on every window ---------- */
  for (const d of DECOR.filter((x) => x.kind === 'window')) {
    const side = d.face === 'n' || d.face === 's' ? 'x' : 'z';
    const inward = d.face === 's' ? 1 : d.face === 'n' ? -1 : d.face === 'e' ? 1 : -1;
    for (const s of [-1, 1]) {
      const w = 0.42, h = d.h + 0.5;
      const g = new THREE.PlaneGeometry(w, h, 6, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        pos.setZ(i, Math.sin((px / w) * Math.PI * 3) * 0.035);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, Math.random() > 0.5 ? clothMat : clothMat2);
      if (side === 'x') {
        m.position.set(d.x + s * (d.w / 2 + 0.16), d.y - 0.1, d.z - inward * 0.12);
      } else {
        m.rotation.y = Math.PI / 2;
        m.position.set(d.x - inward * 0.12, d.y - 0.1, d.z + s * (d.w / 2 + 0.16));
      }
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
    }
    // curtain rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, d.w + 0.9, 6), metalMat);
    rod.rotation.z = Math.PI / 2;
    if (side === 'x') rod.position.set(d.x, d.y + d.h / 2 + 0.14, d.z - inward * 0.12);
    else { rod.rotation.set(Math.PI / 2, 0, 0); rod.position.set(d.x - inward * 0.12, d.y + d.h / 2 + 0.14, d.z); }
    group.add(rod);
  }

  /* ---------- rugs ---------- */
  const rugs = [
    { x: 5.4, z: 18.2, w: 3.6, d: 2.6, tex: rugTexture('#3a2320', '#7a5a3a') },
    { x: 16.0, z: 24.6, w: 3.2, d: 2.2, tex: rugTexture('#26242c', '#6a5a44') },
    { x: 6.0, z: 6.4, w: 2.8, d: 2.0, tex: rugTexture('#2c2028', '#7a4a4a') },
    { x: 24.0, z: 6.6, w: 3.0, d: 2.2, tex: rugTexture('#20242a', '#5a6a5a') },
  ];
  for (const r of rugs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d),
      new THREE.MeshStandardMaterial({ map: r.tex, roughness: 1, metalness: 0 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(r.x, 0.012, r.z);
    m.receiveShadow = true;
    group.add(m);
  }

  /* ---------- picture frames on the walls ---------- */
  const frames = [
    { x: 11.0, y: 1.75, z: 21.9, face: 'n', w: 0.9, h: 0.7, seed: 3 },
    { x: 3.2, y: 1.9, z: 14.15, face: 's', w: 0.7, h: 0.9, seed: 7 },
    { x: 21.5, y: 1.8, z: 14.15, face: 's', w: 1.0, h: 0.7, seed: 11 },
    { x: 9.0, y: 1.85, z: 1.15, face: 's', w: 0.8, h: 0.6, seed: 15 },
    { x: 29.85, y: 1.9, z: 4.0, face: 'w', w: 0.7, h: 0.9, seed: 21 },
    { x: 14.15, y: 1.8, z: 12.0, face: 'e', w: 0.7, h: 0.55, seed: 27 },
  ];
  for (const f of frames) {
    const g = new THREE.Group();
    const rotY = f.face === 's' ? 0 : f.face === 'n' ? Math.PI : f.face === 'e' ? Math.PI / 2 : -Math.PI / 2;
    g.position.set(f.x, f.y, f.z);
    g.rotation.y = rotY;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(f.w + 0.09, f.h + 0.09, 0.05), frameMat);
    fr.castShadow = true;
    g.add(fr);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.h),
      new THREE.MeshStandardMaterial({ map: artTexture(f.seed), roughness: 0.85 }));
    art.position.z = 0.032;
    g.add(art);
    group.add(g);
  }

  /* ---------- broken chairs / clutter ---------- */
  const chairAt = (x, z, rot, tilt) => {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x2f241b, roughness: 0.9 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), wood);
    seat.position.y = 0.45; seat.castShadow = true; seat.receiveShadow = true; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.05), wood);
    back.position.set(0, 0.72, -0.2); back.castShadow = true; g.add(back);
    for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.45, 0.045), wood);
      leg.position.set(dx, 0.22, dz); leg.castShadow = true; g.add(leg);
    }
    g.position.set(x, 0, z);
    g.rotation.set(tilt, rot, tilt * 0.6);
    group.add(g);
    colliders.push({ minX: x - 0.26, maxX: x + 0.26, minZ: z - 0.26, maxZ: z + 0.26 });
  };
  chairAt(6.2, 15.0, 0.6, 0.0);
  chairAt(12.6, 20.2, -1.1, 0.9);
  chairAt(19.6, 15.6, 2.4, 0.0);
  chairAt(25.8, 19.4, 0.9, 1.2);
  chairAt(22.4, 7.6, -0.4, 0.0);
  chairAt(16.4, 21.0, 1.9, 0.0);

  /* ---------- books on the shelves ---------- */
  const bookColors = [0x5a2a24, 0x2a3a4a, 0x3a3a24, 0x4a2a4a, 0x243a34, 0x6a5a2a];
  const bookGeo = new THREE.BoxGeometry(0.05, 0.22, 0.16);
  const shelves = [
    { x: 20.2, z: 1.45, w: 2.6, d: 0.5, h: 2.3 },
    { x: 27.2, z: 1.45, w: 2.6, d: 0.5, h: 2.3 },
    { x: 1.5, z: 17.5, w: 0.55, d: 2.4, h: 2.2 },
    { x: 14.6, z: 3.2, w: 0.5, d: 2.6, h: 2.2 },
    { x: 17.4, z: 3.2, w: 0.5, d: 2.6, h: 2.2 },
  ];
  for (const s of shelves) {
    for (let lvl = 0; lvl < 3; lvl++) {
      const y = 0.55 + lvl * 0.62;
      const along = s.w > s.d ? 'x' : 'z';
      const span = (along === 'x' ? s.w : s.d) - 0.2;
      let t = -span / 2;
      while (t < span / 2 - 0.06) {
        if (Math.random() < 0.75) {
          const m = new THREE.Mesh(bookGeo, new THREE.MeshStandardMaterial({
            color: bookColors[Math.floor(Math.random() * bookColors.length)], roughness: 0.95,
          }));
          if (along === 'x') {
            m.position.set(s.x + t, y, s.z);
          } else {
            m.rotation.y = Math.PI / 2;
            m.position.set(s.x, y, s.z + t);
          }
          m.castShadow = true;
          group.add(m);
        }
        t += 0.075;
      }
    }
  }

  /* ---------- lamp fixtures ---------- */
  const lampSpots = [[16, 2.72, 25], [16, 2.72, 12], [24, 2.66, 17.5], [7, 2.66, 5], [24, 2.66, 5], [27, 2.6, 25]];
  for (const [x, y, z] of lampSpots) {
    const g = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), metalMat);
    cord.position.y = 0.15; g.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.16, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.8, side: THREE.DoubleSide }));
    shade.position.y = 0.0; g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffdca8 }));
    bulb.position.y = -0.05; g.add(bulb);
    g.position.set(x, y, z);
    group.add(g);
  }

  /* ---------- dust motes ---------- */
  if (quality !== 'low') {
    const N = quality === 'high' ? 1400 : 800;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = 1 + Math.random() * 29;
      pos[i * 3 + 1] = 0.2 + Math.random() * 2.6;
      pos[i * 3 + 2] = 1 + Math.random() * 26;
      seed[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = cv(32, 32), x2 = c.getContext('2d');
    const g2 = x2.createRadialGradient(16, 16, 0, 16, 16, 16);
    g2.addColorStop(0, 'rgba(255,240,210,.85)');
    g2.addColorStop(1, 'rgba(255,240,210,0)');
    x2.fillStyle = g2; x2.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.PointsMaterial({
      size: 0.035, map: tex, transparent: true, opacity: 0.42, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    dust.mesh = new THREE.Points(geo, mat);
    dust.mesh.frustumCulled = false;
    scene.add(dust.mesh);
    dust.data = { pos, seed, N };
  }

  const update = (dt, t) => {
    if (!dust.mesh) return;
    const { pos, seed, N } = dust.data;
    const arr = dust.mesh.geometry.attributes.position.array;
    for (let i = 0; i < N; i++) {
      const s = seed[i];
      arr[i * 3] += Math.sin(t * 0.0003 + s) * dt * 0.06;
      arr[i * 3 + 1] += Math.cos(t * 0.00021 + s * 1.7) * dt * 0.035 - dt * 0.008;
      arr[i * 3 + 2] += Math.cos(t * 0.00026 + s) * dt * 0.05;
      if (arr[i * 3 + 1] < 0.1) arr[i * 3 + 1] = 2.8;
    }
    dust.mesh.geometry.attributes.position.needsUpdate = true;
  };

  return { update, dust: dust.mesh };
}
