// materials.js — PBR material factory on top of the CC0 Poly Haven textures in textures.js.
import * as THREE from 'three';
import { TEX } from './textures.js';

const cache = new Map();
const loader = new THREE.TextureLoader();

function load(url, srgb, repeat) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  if (repeat) t.repeat.set(repeat, repeat);
  return t;
}

// name: wood_floor | wall | wood_dark | metal | fabric | leather
export function pbr(name, { repeat = 1, color = 0xffffff, roughness = 1, metalness = 0.05, normalScale = 1, noMap = false } = {}) {
  const key = `${name}|${repeat}|${color}|${roughness}|${metalness}|${normalScale}|${noMap}`;
  if (cache.has(key)) return cache.get(key);
  const set = TEX[name];
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    map: (!noMap && set && set.map) ? load(set.map, true, repeat) : null,
    normalMap: set && set.normalMap ? load(set.normalMap, false, repeat) : null,
    roughnessMap: set && set.roughnessMap ? load(set.roughnessMap, false, repeat) : null,
  });
  if (m.normalMap) m.normalScale.set(normalScale, normalScale);
  cache.set(key, m);
  return m;
}

// a soft procedural normal map so flat skin/cloth is not perfectly smooth
export function noiseNormal(strength = 1, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  const h = (i, j) => {
    const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      const dx = (h(i + 1, j) - h(i - 1, j)) * strength;
      const dy = (h(i, j + 1) - h(i, j - 1)) * strength;
      img.data[k] = 128 + dx * 90;
      img.data[k + 1] = 128 + dy * 90;
      img.data[k + 2] = 255;
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
