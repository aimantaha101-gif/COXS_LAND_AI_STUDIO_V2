// High-detail procedural CanvasTextures & DataTextures for COX'S LAND:
// - Terrain fine sand/soil/grass grain albedo & bump map
// - Asphalt road texture with lane markings & wear
// - Ringed coconut palm bark & feathered alpha-cutout palm frond leaflets
// - Feathery Jhau (Casuarina) needle canopy texture
// - Soft multi-lobe volumetric cloud puff texture
// - Baked world heightmap DataTexture for GPU ocean waves & synchronized shoreline white foam
// - Flowing river texture, barbed-wire fence, and bilingual Bengali/English signs
// Zero external/unlicensed photos — mobile-friendly and fully offline.
import * as THREE from 'three';

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createTerrainDetailTexture(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cctx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (cctx && bctx) {
    const cImg = cctx.createImageData(size, size);
    const bImg = bctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fine = hash2(x * 0.9, y * 0.9);
        const grain = hash2(Math.floor(x / 3), Math.floor(y / 3));
        const soft = (Math.sin(x * 0.08 + y * 0.04) * 0.5 + 0.5) * 0.3;
        const val = 0.84 + fine * 0.1 + grain * 0.08 - soft * 0.06;
        const byte = Math.min(255, Math.max(0, Math.round(val * 255)));
        const idx = (y * size + x) * 4;
        cImg.data[idx] = byte;
        cImg.data[idx + 1] = Math.min(255, Math.round(byte * 0.99));
        cImg.data[idx + 2] = Math.min(255, Math.round(byte * 0.96));
        cImg.data[idx + 3] = 255;

        const bv = Math.min(255, Math.max(0, Math.round((fine * 0.55 + grain * 0.35 + soft * 0.2) * 255)));
        bImg.data[idx] = bv;
        bImg.data[idx + 1] = bv;
        bImg.data[idx + 2] = bv;
        bImg.data[idx + 3] = 255;
      }
    }
    cctx.putImageData(cImg, 0, 0);
    bctx.putImageData(bImg, 0, 0);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(36, 36);

  return { map, bumpMap };
}

export type AsphaltPBRTextures = {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
};

/**
 * Generates seamless tileable PBR maps for Bangladeshi roads by category:
 * warm/dark-grey aggregate, tire-wear ruts, fine cracks, tar repair patches,
 * occasional small potholes/edge deterioration, dusty shoulders & category markings.
 */
export function createAsphaltRoadPBRTextures(
  category: 'highway' | 'urban' | 'secondary' | 'rural' | 'access',
  maxAnisotropy = 4,
): AsphaltPBRTextures {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const height = new Float32Array(size * size);
  const roughBytes = new Uint8Array(size * size * 4);

  const isRural = category === 'rural';
  const isHighway = category === 'highway';
  const isUrban = category === 'urban';
  const isAccess = category === 'access';
  const seedShift =
    category === 'highway' ? 11 :
    category === 'urban' ? 29 :
    category === 'secondary' ? 47 :
    category === 'access' ? 67 : 89;

  // Base fill color (rural track is warm dusty laterite-soil/broken gravel).
  if (ctx) {
    ctx.fillStyle = isRural ? '#6d5c48' : isAccess ? '#464543' : isHighway ? '#3a3b3e' : '#404144';
    ctx.fillRect(0, 0, size, size);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const edgeDist = Math.min(u, 1 - u);
      const agg = hash2(x * 1.17 + seedShift, y * 1.43 + seedShift);
      const med = Math.sin((u * 6 + v * 4) * Math.PI * 2 + seedShift) * 0.5 + 0.5;
      const shoulderMask = isRural
        ? Math.max(0, Math.min(1, (0.28 - edgeDist) / 0.24))
        : Math.max(0, Math.min(1, ((isHighway ? 0.08 : 0.14) - edgeDist) / 0.11));

      // Subtle depressions / tire ruts for natural drainage & rain puddles.
      const rutL = Math.exp(-Math.pow((u - 0.27) / 0.09, 2));
      const rutR = Math.exp(-Math.pow((u - 0.73) / 0.09, 2));
      const pothole1 = Math.hypot((u - 0.34) * 1.2, (v - 0.28) * 1.5);
      const pothole2 = Math.hypot((u - 0.68) * 1.35, (v - 0.74) * 1.6);
      const dip =
        (category !== 'highway' && pothole1 < 0.085 ? (0.085 - pothole1) * 4.2 : 0) +
        (isRural && pothole2 < 0.11 ? (0.11 - pothole2) * 3.8 : 0);

      const hVal = 0.54 + agg * 0.22 + med * 0.08 - (rutL + rutR) * 0.09 - dip;
      height[y * size + x] = Math.max(0, Math.min(1, hVal));

      const baseR = isRural ? 0.96 : 0.87;
      const rVal = Math.max(
        0.48,
        Math.min(0.98, baseR - (rutL + rutR) * 0.11 + (agg - 0.5) * 0.12 + shoulderMask * 0.12),
      );
      const byte = Math.round(rVal * 255);
      const idx = (y * size + x) * 4;
      roughBytes[idx] = byte;
      roughBytes[idx + 1] = byte;
      roughBytes[idx + 2] = byte;
      roughBytes[idx + 3] = 255;
    }
  }

  if (ctx) {
    // Granular warm/dark-grey aggregate breakup.
    for (let i = 0; i < (isRural ? 5200 : 4400); i++) {
      const px = Math.floor(hash2(i * 1.31 + seedShift, 7.1) * size);
      const py = Math.floor(hash2(i * 2.71 + seedShift, 3.3) * size);
      if (isRural) {
        const s = 76 + Math.floor(hash2(i, 9.2) * 48);
        ctx.fillStyle = `rgba(${s + 18},${s + 4},${s - 12},0.55)`;
      } else {
        const s = 44 + Math.floor(hash2(i, 9.2) * 44);
        ctx.fillStyle = `rgba(${s + 3},${s + 2},${s},0.48)`;
      }
      ctx.fillRect(px, py, 2, 2);
    }

    // Tire wear strips.
    ctx.fillStyle = isRural ? 'rgba(66,52,36,0.28)' : 'rgba(22,23,26,0.26)';
    ctx.fillRect(size * 0.18, 0, size * 0.18, size);
    ctx.fillRect(size * 0.64, 0, size * 0.18, size);

    // Repaired dark tar patches (characteristic of Bangladeshi highways & urban roads).
    if (!isRural) {
      ctx.fillStyle = 'rgba(28, 29, 32, 0.58)';
      ctx.fillRect(size * 0.56, size * 0.12, 34, 42);
      ctx.fillRect(size * 0.12, size * 0.58, 28, 36);
      // Fine weathered cracks.
      ctx.strokeStyle = 'rgba(18, 19, 22, 0.65)';
      ctx.lineWidth = 1.4;
      for (let c = 0; c < (isHighway ? 3 : 5); c++) {
        let cx = hash2(c + seedShift, 1.9) * size * 0.72 + size * 0.14;
        let cy = hash2(c + seedShift, 4.7) * size * 0.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) {
          cx += (hash2(c * 11 + s, seedShift) - 0.5) * 18;
          cy += 8 + hash2(s, c * 17) * 10;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      // Small weathered pothole marks on secondary/urban roads.
      if (!isHighway) {
        ctx.fillStyle = 'rgba(38, 34, 29, 0.72)';
        ctx.beginPath();
        ctx.ellipse(size * 0.34, size * 0.28, 10, 7, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dusty / sandy deteriorated shoulders along road edges.
    const leftDust = ctx.createLinearGradient(0, 0, isRural ? 58 : isHighway ? 22 : 34, 0);
    leftDust.addColorStop(0, isRural ? 'rgba(126,104,74,0.82)' : 'rgba(116,102,78,0.58)');
    leftDust.addColorStop(1, 'rgba(116,102,78,0)');
    ctx.fillStyle = leftDust;
    ctx.fillRect(0, 0, 58, size);

    const rightDust = ctx.createLinearGradient(size, 0, size - (isRural ? 58 : isHighway ? 22 : 34), 0);
    rightDust.addColorStop(0, isRural ? 'rgba(126,104,74,0.82)' : 'rgba(116,102,78,0.58)');
    rightDust.addColorStop(1, 'rgba(116,102,78,0)');
    ctx.fillStyle = rightDust;
    ctx.fillRect(size - 58, 0, 58, size);

    // Category-specific Bangladeshi road markings.
    if (isHighway || isUrban || isAccess) {
      ctx.fillStyle = isHighway ? 'rgba(232, 236, 238, 0.86)' : 'rgba(218, 222, 224, 0.68)';
      ctx.fillRect(10, 0, 5, size);
      ctx.fillRect(size - 15, 0, 5, size);
      ctx.fillStyle = isAccess ? 'rgba(232, 200, 96, 0.72)' : 'rgba(238, 198, 72, 0.88)';
      ctx.fillRect(size * 0.5 - 3, 20, 6, 88);
      ctx.fillRect(size * 0.5 - 3, 148, 6, 88);
    } else if (category === 'secondary') {
      // Slightly faded edge stripes & worn short dashed center.
      ctx.fillStyle = 'rgba(205, 208, 206, 0.42)';
      ctx.fillRect(12, 0, 4, size);
      ctx.fillRect(size - 16, 0, 4, size);
      ctx.fillStyle = 'rgba(222, 192, 92, 0.56)';
      ctx.fillRect(size * 0.5 - 2, 34, 4, 62);
      ctx.fillRect(size * 0.5 - 2, 162, 4, 62);
    }
  }

  // Build tangent-space normal map from height array.
  const normBytes = new Uint8Array(size * size * 4);
  const strength = isRural ? 3.2 : 2.5;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      normBytes[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      normBytes[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      normBytes[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normBytes[i + 3] = 255;
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normalMap = new THREE.DataTexture(normBytes, size, size, THREE.RGBAFormat);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.anisotropy = maxAnisotropy;
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughBytes, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  return {
    map,
    normalMap,
    roughnessMap,
    dispose(): void {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createZebraCrossingTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(232, 236, 238, 0.84)';
    const stripes = 6;
    const step = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillRect(i * step + step * 0.18, 8, step * 0.56, h - 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsphaltRoadTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3c3e42';
    ctx.fillRect(0, 0, w, h);

    // Subtle granular aggregate & weathered tire wear tracks.
    for (let i = 0; i < 4200; i++) {
      const x = Math.floor(hash2(i * 1.3, 7.1) * w);
      const y = Math.floor(hash2(i * 2.7, 3.3) * h);
      const shade = 48 + Math.floor(hash2(i, 9.2) * 34);
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 3})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Tire wear strips.
    ctx.fillStyle = 'rgba(24,26,30,0.22)';
    ctx.fillRect(w * 0.18, 0, w * 0.16, h);
    ctx.fillRect(w * 0.66, 0, w * 0.16, h);

    // Outer white edge lines.
    ctx.fillStyle = 'rgba(235, 238, 240, 0.85)';
    ctx.fillRect(8, 0, 5, h);
    ctx.fillRect(w - 13, 0, 5, h);

    // Dashed yellow center lane marking.
    ctx.fillStyle = 'rgba(238, 198, 72, 0.9)';
    ctx.fillRect(w * 0.5 - 3, 24, 6, 86);
    ctx.fillRect(w * 0.5 - 3, 152, 6, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPalmBarkTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7e6347';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 11) {
      ctx.fillStyle = y % 22 === 0 ? '#5c4631' : '#967959';
      ctx.fillRect(0, y, w, 4);
      ctx.fillStyle = 'rgba(42,30,18,0.28)';
      ctx.fillRect(0, y + 4, w, 2);
    }
    for (let i = 0; i < 650; i++) {
      const x = hash2(i, 1.4) * w;
      const y = hash2(i, 8.2) * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(182,158,125,0.22)' : 'rgba(55,40,26,0.25)';
      ctx.fillRect(x, y, 2, 5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPalmFrondTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    // Central rachis stem tapering toward tip with sunlit ridge.
    const stemGrad = ctx.createLinearGradient(w * 0.5 - 5, 0, w * 0.5 + 5, 0);
    stemGrad.addColorStop(0, '#4f6629');
    stemGrad.addColorStop(0.5, '#8fa64c');
    stemGrad.addColorStop(1, '#4f6629');
    ctx.fillStyle = stemGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 5, h);
    ctx.lineTo(w * 0.5 + 5, h);
    ctx.lineTo(w * 0.5 + 1.2, 8);
    ctx.lineTo(w * 0.5 - 1.2, 8);
    ctx.closePath();
    ctx.fill();

    // Dense narrow feathered coconut leaflets with natural spacing, droop & subtle vein sheen.
    for (let y = h - 28; y > 14; y -= 11) {
      const t = 1 - y / h;
      const env = Math.sin(Math.pow(t, 0.78) * Math.PI * 0.96);
      const len = env * (w * 0.47) + 8;
      const droop = 12 + t * 22;
      const jitter = (hash2(y, 3.7) - 0.5) * 6;
      for (const dir of [-1, 1]) {
        const tipX = w * 0.5 + dir * (len + jitter);
        const tipY = y + droop * 0.65;
        ctx.fillStyle =
          t > 0.72 ? '#5d8c37' :
          t > 0.35 ? (hash2(y, dir) > 0.45 ? '#41712b' : '#4e8132') :
          '#345c23';
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y - 2);
        ctx.quadraticCurveTo(w * 0.5 + dir * len * 0.56, y - droop * 0.25, tipX, tipY);
        ctx.quadraticCurveTo(w * 0.5 + dir * len * 0.52, y + 5, w * 0.5, y + 4);
        ctx.closePath();
        ctx.fill();

        // Thin bright midrib line along each leaflet.
        ctx.strokeStyle = 'rgba(162, 196, 102, 0.35)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, y + 1);
        ctx.quadraticCurveTo(w * 0.5 + dir * len * 0.55, y, tipX, tipY);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCasuarinaNeedleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Slender forked coastal twigs with distinctive drooping/hanging Casuarina needle curtains.
    const topX = size * 0.5;
    const topY = size * 0.14;
    for (let b = 0; b < 11; b++) {
      const spread = (b - 5) * 19 + (hash2(b, 2.3) - 0.5) * 14;
      const midX = topX + spread * 0.72;
      const midY = size * (0.34 + hash2(b, 5.1) * 0.16);
      const endX = topX + spread * 1.15;
      const endY = size * (0.76 + hash2(b, 8.7) * 0.2);

      // Fine brown-grey slender branchlet spine.
      ctx.strokeStyle = 'rgba(72, 62, 50, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(topX, topY + (b % 3) * 12);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();

      // Wispy hanging needle filaments drooping gently downward off each branchlet.
      for (let n = 0; n < 22; n++) {
        const t = n / 21;
        const bx = (1 - t) * (1 - t) * topX + 2 * (1 - t) * t * midX + t * t * endX;
        const by = (1 - t) * (1 - t) * (topY + (b % 3) * 12) + 2 * (1 - t) * t * midY + t * t * endY;
        const swayX = (hash2(b * 23 + n, 4.4) - 0.5) * 26;
        const dropY = 26 + hash2(b * 13 + n, 9.2) * 44;
        ctx.strokeStyle =
          n % 4 === 0 ? '#588250' :
          n % 4 === 1 ? '#3d693d' :
          n % 4 === 2 ? '#2e542f' : '#4a7545';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + swayX * 0.45, by + dropY * 0.55, bx + swayX, by + dropY);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Elongated lance-shaped mango leaf cluster texture with pale yellow-green midribs. */
export function createMangoLeafClusterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.52;
    const leafCount = 17;
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2 + (hash2(i, 3.1) - 0.5) * 0.25;
      const len = 72 + hash2(i, 7.3) * 46;
      const w = 15 + hash2(i, 9.1) * 7;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, '#244e23');
      grad.addColorStop(0.55, i % 3 === 0 ? '#3f7631' : '#33672a');
      grad.addColorStop(1, i % 4 === 0 ? '#688f39' : '#4a7f34');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.42, -w, len, 0);
      ctx.quadraticCurveTo(len * 0.42, w, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(155, 192, 92, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(len * 0.92, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Broad thick leathery dark-green jackfruit leaf cluster texture. */
export function createJackfruitLeafClusterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.5;
    const leafCount = 13;
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2 + (hash2(i, 4.7) - 0.5) * 0.3;
      const len = 62 + hash2(i, 6.2) * 34;
      const w = 26 + hash2(i, 1.9) * 10;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, -w, len, w);
      grad.addColorStop(0, '#1d4620');
      grad.addColorStop(0.5, i % 2 === 0 ? '#2f6529' : '#285925');
      grad.addColorStop(1, '#477d33');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(len * 0.52, 0, len * 0.5, w * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(135, 178, 86, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(len * 0.9, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Alpha-cutout fallen tropical leaves, twigs & damp humus patch for realistic jungle floor. */
export function createForestLitterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Soft damp soil blotch underneath scattered leaves.
    const bg = ctx.createRadialGradient(128, 128, 18, 128, 128, 118);
    bg.addColorStop(0, 'rgba(62, 46, 30, 0.72)');
    bg.addColorStop(0.65, 'rgba(72, 54, 34, 0.38)');
    bg.addColorStop(1, 'rgba(72, 54, 34, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Small twigs.
    ctx.strokeStyle = '#3f2e1f';
    for (let t = 0; t < 16; t++) {
      const tx = 42 + hash2(t, 1.7) * 172;
      const ty = 42 + hash2(t, 8.3) * 172;
      const ta = hash2(t, 5.4) * Math.PI * 2;
      const tl = 18 + hash2(t, 2.2) * 32;
      ctx.lineWidth = 1.5 + hash2(t, 9.9) * 1.4;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(ta) * tl, ty + Math.sin(ta) * tl);
      ctx.stroke();
    }

    // Scattered dry & damp fallen leaves.
    const palette = ['#6f4f2c', '#825c32', '#523b24', '#946f38', '#465429', '#775631'];
    for (let i = 0; i < 64; i++) {
      const lx = 36 + hash2(i, 3.3) * 184;
      const ly = 36 + hash2(i, 6.6) * 184;
      if (Math.hypot(lx - 128, ly - 128) > 106) continue;
      const a = hash2(i, 4.1) * Math.PI * 2;
      const rx = 6 + hash2(i, 7.4) * 11;
      const ry = 2.6 + hash2(i, 2.8) * 4.5;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a);
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCloudPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const lobes = [
      [128, 128, 66, 0.85],
      [88, 134, 52, 0.72],
      [168, 136, 54, 0.74],
      [112, 98, 48, 0.65],
      [152, 102, 46, 0.62],
      [64, 148, 38, 0.45],
      [194, 150, 38, 0.44],
    ];
    for (const [cx, cy, r, a] of lobes) {
      const g = ctx.createRadialGradient(cx, cy - r * 0.16, r * 0.1, cx, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(232,240,248,${a * 0.58})`);
      g.addColorStop(1, 'rgba(205,220,235,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Bakes terrain heights over [-halfSize, +halfSize] into a fast linear RGBA DataTexture
 * so the GPU ocean shader computes real-time depth, estuary blending & synchronized white breaking foam
 * with zero per-frame CPU vertex updates!
 */
export function createOceanHeightDataTexture(
  terrainHeightAt: (x: number, z: number) => number,
  worldSize: number,
  res = 192,
): THREE.DataTexture {
  const data = new Uint8Array(res * res * 4);
  const half = worldSize * 0.5;
  for (let iy = 0; iy < res; iy++) {
    const z = -half + (iy / (res - 1)) * worldSize;
    for (let ix = 0; ix < res; ix++) {
      const x = -half + (ix / (res - 1)) * worldSize;
      const h = terrainHeightAt(x, z);
      // Map [-12m .. +12m] -> [0 .. 255].
      const normH = Math.min(1, Math.max(0, (h + 12) / 24));
      const idx = (iy * res + ix) * 4;
      const byte = Math.round(normH * 255);
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createFlowingRiverTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich translucent tropical emerald-teal river gradient blending into sandy edges.
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0.0, 'rgba(225, 248, 246, 0.85)');
    grad.addColorStop(0.1, 'rgba(68, 178, 176, 0.72)');
    grad.addColorStop(0.5, 'rgba(28, 128, 142, 0.68)');
    grad.addColorStop(0.9, 'rgba(68, 178, 176, 0.72)');
    grad.addColorStop(1.0, 'rgba(225, 248, 246, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 84; i++) {
      const rx = ((i * 53) % (size - 28)) + 14;
      const ry = (i * 37) % size;
      const len = 18 + (i % 4) * 10;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(235, 253, 255, 0.38)' : 'rgba(18, 86, 102, 0.28)';
      ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + (i % 2 === 0 ? 6 : -6), ry + len * 0.5, rx, ry + len);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(248, 254, 255, 0.58)';
    for (let y = 0; y < size; y += 14) {
      ctx.fillRect(2, y + (y % 7), 7 + (y % 5), 5);
      ctx.fillRect(size - 11, y + ((y + 5) % 9), 8 + (y % 4), 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(
  line1: string,
  line2: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = fgHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(line1, canvas.width * 0.5, 46);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(line2, canvas.width * 0.5, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSecurityFenceTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = '#333834';
    ctx.lineWidth = 4;
    for (let x = 0; x <= size; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    for (let y = 0; y <= size; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let i = -size; i < size * 2; i += 24) {
      ctx.strokeStyle = 'rgba(65, 72, 66, 0.72)';
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, size);
      ctx.lineTo(i + size, 0);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type BarkVariant = 'palm' | 'furrowed' | 'banyan' | 'jackfruit' | 'paleArjun';

export type BarkPBRSet = {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  dispose: () => void;
};

function tileNoise(x: number, y: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0);
  const b = hash2(x1, y0);
  const c = hash2(x0, y1);
  const d = hash2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Generates mobile-optimized seamless PBR bark maps (128x256) with irregular vertical grooves,
 * cracks, ridges, leaf scars, knots, natural moss aging, tangent-space normal & roughness maps.
 */
export function createTropicalBarkPBRSet(variant: BarkVariant, maxAnisotropy = 4): BarkPBRSet {
  const w = 128;
  const h = 256;
  const height = new Float32Array(w * h);
  const albedo = new Uint8Array(w * h * 4);
  const rough = new Uint8Array(w * h * 4);

  // Species-specific base RGB palettes (sRGB) and groove frequencies.
  const pal =
    variant === 'palm'
      ? { r: 128, g: 102, b: 74, moss: 0.08, ridgeFreq: 0, scarFreq: 18 }
      : variant === 'banyan'
        ? { r: 112, g: 98, b: 80, moss: 0.24, ridgeFreq: 14, scarFreq: 0 }
        : variant === 'jackfruit'
          ? { r: 104, g: 78, b: 56, moss: 0.28, ridgeFreq: 11, scarFreq: 6 }
          : variant === 'paleArjun'
            ? { r: 144, g: 132, b: 116, moss: 0.16, ridgeFreq: 9, scarFreq: 4 }
            : { r: 102, g: 80, b: 60, moss: 0.18, ridgeFreq: 16, scarFreq: 2 };

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const warp = tileNoise(u * 4, v * 8, 8) * 0.45;
      const fine = hash2(x * 1.13 + (variant.length * 7), y * 1.71);
      const med = tileNoise(u * 10, v * 16, 16);

      // Irregular vertical fissures / ridges vs palm horizontal leaf-scar rings.
      let groove = 0.5;
      if (variant === 'palm') {
        const ring = Math.sin((v * pal.scarFreq + warp * 0.65) * Math.PI * 2);
        const scarCrack = Math.abs(ring) > 0.78 ? -0.3 : ring * 0.18;
        const fiber = Math.sin((u * 38 + warp * 1.4) * Math.PI * 2) * 0.1;
        groove = 0.54 + scarCrack + fiber + (med - 0.5) * 0.22;
      } else {
        const vert = Math.sin((u * pal.ridgeFreq + warp * 2.1) * Math.PI * 2);
        const cross = pal.scarFreq > 0 ? Math.sin((v * pal.scarFreq + med * 1.8) * Math.PI * 2) * 0.14 : 0;
        const crack = Math.abs(vert) > 0.74 ? -0.28 : vert * 0.22;
        groove = 0.52 + crack + cross + (med - 0.5) * 0.28 + (fine - 0.5) * 0.14;
      }

      // Occasional bark knot / burl darkening and raised edge.
      const kDist = Math.hypot((u - 0.34) * 1.0, (v - 0.42) * 2.0);
      const kDist2 = Math.hypot((u - 0.74) * 1.0, (v - 0.76) * 2.0);
      const knot = Math.max(0, 1 - Math.min(kDist, kDist2) * 11);
      const hVal = Math.max(0, Math.min(1, groove + knot * 0.24 - Math.pow(knot, 2.5) * 0.38));
      height[y * w + x] = hVal;

      // Natural greenish-olive moss/lichen clinging to damper fissures and lower crevices.
      const mossMask =
        Math.max(0, (med - 0.56) * 2.2) *
        pal.moss *
        (0.65 + (1 - hVal) * 0.55) *
        (0.45 + 0.55 * (1 - v));

      const shade = 0.6 + hVal * 0.56 - knot * 0.18;
      const idx = (y * w + x) * 4;
      const baseR = pal.r * shade;
      const baseG = pal.g * shade;
      const baseB = pal.b * shade;
      albedo[idx] = Math.min(255, Math.max(0, Math.round(baseR * (1 - mossMask) + 64 * mossMask)));
      albedo[idx + 1] = Math.min(255, Math.max(0, Math.round(baseG * (1 - mossMask) + 92 * mossMask)));
      albedo[idx + 2] = Math.min(255, Math.max(0, Math.round(baseB * (1 - mossMask) + 48 * mossMask)));
      albedo[idx + 3] = 255;

      // Deep crevices are rougher (0.98); worn outer ridges & knots slightly smoother (0.76).
      const rv = Math.round(Math.max(0.72, Math.min(0.99, 0.96 - hVal * 0.2 + mossMask * 0.12)) * 255);
      rough[idx] = rv;
      rough[idx + 1] = rv;
      rough[idx + 2] = rv;
      rough[idx + 3] = 255;
    }
  }

  // Build tangent-space normal map directly from bark relief height.
  const normBytes = new Uint8Array(w * h * 4);
  const strength = variant === 'palm' ? 2.6 : 3.8;
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const dx = (height[y * w + xp] - height[y * w + xm]) * strength;
      const dy = (height[yp * w + x] - height[ym * w + x]) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      normBytes[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      normBytes[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      normBytes[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normBytes[i + 3] = 255;
    }
  }

  const setup = (tex: THREE.DataTexture, isSrgb: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
    tex.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(new THREE.DataTexture(albedo, w, h, THREE.RGBAFormat), true);
  const normalMap = setup(new THREE.DataTexture(normBytes, w, h, THREE.RGBAFormat), false);
  const roughnessMap = setup(new THREE.DataTexture(rough, w, h, THREE.RGBAFormat), false);
  return {
    map,
    normalMap,
    roughnessMap,
    dispose(): void {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export type BroadleafTextureVariant = 'banyan' | 'rainTree' | 'koroi' | 'arjun';

/**
 * Generates species-specific veined leaf-cluster alpha-cutout textures (no round blob spheres!)
 * with distinct leaf edges, pale central midribs, lateral veins, twig stems & natural color variation.
 */
export function createBroadleafClusterTexture(variant: BroadleafTextureVariant): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Fine branching woody twig skeleton tying leaves together naturally.
    ctx.strokeStyle = variant === 'arjun' ? '#6d6253' : '#4f3e2d';
    ctx.lineWidth = 3.0;
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2 + 0.35;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
      ctx.stroke();
    }

    const leafCount = variant === 'rainTree' ? 30 : variant === 'koroi' ? 24 : variant === 'banyan' ? 16 : 19;
    const colors =
      variant === 'banyan'
        ? ['#1d4a21', '#2c642c', '#3c7732']
        : variant === 'rainTree'
          ? ['#295d28', '#3c7a35', '#58943c']
          : variant === 'koroi'
            ? ['#2f682b', '#448237', '#619c42']
            : ['#1f5026', '#2e6830', '#447f3a'];

    for (let i = 0; i < leafCount; i++) {
      const ring = i < leafCount * 0.4 ? 14 : 34;
      const a = i * 2.39996 + (hash2(i, variant.length) - 0.5) * 0.35;
      const ox = cx + Math.cos(a) * (ring + hash2(i, 2.2) * 28);
      const oy = cy + Math.sin(a) * (ring + hash2(i, 4.9) * 28);

      const len =
        variant === 'rainTree'
          ? 28 + hash2(i, 1.3) * 14
          : variant === 'koroi'
            ? 38 + hash2(i, 1.3) * 18
            : variant === 'banyan'
              ? 54 + hash2(i, 1.3) * 26
              : 52 + hash2(i, 1.3) * 22;
      const wid =
        variant === 'rainTree'
          ? 12 + hash2(i, 7.1) * 6
          : variant === 'koroi'
            ? 14 + hash2(i, 7.1) * 6
            : variant === 'banyan'
              ? 24 + hash2(i, 7.1) * 9
              : 17 + hash2(i, 7.1) * 7;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a + (hash2(i, 8.8) - 0.5) * 0.45);
      const grad = ctx.createLinearGradient(0, -wid * 0.5, len, wid * 0.5);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.55, i % 3 === 0 ? colors[2] : colors[1]);
      grad.addColorStop(1, colors[2]);
      ctx.fillStyle = grad;

      // Distinct pointed elliptical leaf silhouette with natural mid-edge curve.
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.34, -wid * 0.92, len * 0.72, -wid * 0.42);
      ctx.quadraticCurveTo(len * 0.9, -wid * 0.14, len, 0);
      ctx.quadraticCurveTo(len * 0.9, wid * 0.14, len * 0.72, wid * 0.42);
      ctx.quadraticCurveTo(len * 0.34, wid * 0.92, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Subtle dark edge outline for depth separation between overlapping leaves.
      ctx.strokeStyle = 'rgba(16, 36, 14, 0.38)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Central midrib + diagonal lateral veins.
      ctx.strokeStyle = 'rgba(166, 204, 108, 0.48)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(len * 0.92, 0);
      ctx.stroke();

      ctx.lineWidth = 0.65;
      for (let vIdx = 1; vIdx <= 4; vIdx++) {
        const vx = len * (vIdx * 0.19);
        const vw = wid * (0.48 - Math.abs(vIdx - 2.3) * 0.08);
        ctx.beginPath();
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.09, -vw);
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.09, vw);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft dappled radial contact shadow decal grounding trees on terrain without extra shadow passes. */
export function createTreeContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.06, size * 0.5, size * 0.5, size * 0.48);
    grad.addColorStop(0, 'rgba(12, 18, 10, 0.54)');
    grad.addColorStop(0.45, 'rgba(16, 24, 12, 0.28)');
    grad.addColorStop(0.78, 'rgba(20, 28, 14, 0.08)');
    grad.addColorStop(1, 'rgba(20, 28, 14, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type ShrubTextureVariant = 'broadleaf' | 'spreading' | 'jungle';

/**
 * Generates realistic tropical shrub alpha-cutout foliage textures (256x256) with
 * branching woody twigs, individually distinguishable oval/pointed leaves, visible
 * midribs & lateral veins, dark inner shading, and natural green/olive color variation
 * (avoiding solid balls, flat rectangles, or plastic neon green).
 */
export function createShrubLeafClusterTexture(variant: ShrubTextureVariant): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.54;

    // Fine asymmetric branching woody twig skeleton tying every leaf to a real stem.
    ctx.strokeStyle = variant === 'spreading' ? '#65543e' : '#4a3929';
    ctx.lineCap = 'round';
    const twigCount = variant === 'spreading' ? 6 : 5;
    for (let t = 0; t < twigCount; t++) {
      const a = (t / twigCount) * Math.PI * 2 + (hash2(t, 9.1) - 0.5) * 0.45;
      const reach = variant === 'spreading' ? 86 : variant === 'jungle' ? 76 : 72;
      const mx = cx + Math.cos(a + 0.14) * reach * 0.52;
      const my = cy + Math.sin(a + 0.14) * reach * 0.52;
      const ex = cx + Math.cos(a) * reach;
      const ey = cy + Math.sin(a) * reach;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      // Secondary sub-twig fork.
      const subA = a + (t % 2 === 0 ? 0.58 : -0.58);
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(subA) * 34, my + Math.sin(subA) * 34);
      ctx.stroke();
    }

    const leafCount = variant === 'spreading' ? 32 : variant === 'jungle' ? 20 : 24;
    // Natural muted tropical greens & olives (zero neon plastic saturation).
    const palette =
      variant === 'spreading'
        ? ['#2f4920', '#48682e', '#637f3e', '#748a4b']
        : variant === 'jungle'
          ? ['#153214', '#234c1e', '#356628', '#4a7a33']
          : ['#20401a', '#315c25', '#477431', '#5f873f'];

    // Draw interior shadowed leaves first, then outer sunlit leaves for crisp layering.
    for (let i = 0; i < leafCount; i++) {
      const layerFrac = i / Math.max(1, leafCount - 1);
      const golden = 2.399963229728653;
      const a = i * golden + (hash2(i, variant.length * 3.1) - 0.5) * 0.36;
      const dist =
        (variant === 'spreading' ? 18 : 12) + layerFrac * (variant === 'spreading' ? 68 : 62) + (hash2(i, 5.2) - 0.5) * 14;
      const ox = cx + Math.cos(a) * dist * 0.86;
      const oy = cy + Math.sin(a) * dist * 0.86;

      const len =
        variant === 'spreading'
          ? 24 + hash2(i, 1.7) * 14
          : variant === 'jungle'
            ? 46 + hash2(i, 1.7) * 24
            : 34 + hash2(i, 1.7) * 20;
      const wid =
        variant === 'spreading'
          ? 12 + hash2(i, 7.3) * 6
          : variant === 'jungle'
            ? 20 + hash2(i, 7.3) * 10
            : 16 + hash2(i, 7.3) * 8;

      const cInner = layerFrac < 0.42 ? palette[0] : palette[1];
      const cMid = layerFrac < 0.45 ? palette[1] : palette[2];
      const cOuter = layerFrac < 0.35 ? palette[2] : palette[3];

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a + (hash2(i, 8.4) - 0.5) * 0.52);

      // Short petiole stem connecting leaf base toward twig center.
      ctx.strokeStyle = variant === 'spreading' ? '#584b34' : '#3c3022';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(2, 0);
      ctx.stroke();

      const grad = ctx.createLinearGradient(0, -wid * 0.5, len, wid * 0.5);
      grad.addColorStop(0, cInner);
      grad.addColorStop(0.55, cMid);
      grad.addColorStop(1, cOuter);
      ctx.fillStyle = grad;

      // Natural oval-pointed leaf silhouette (more rounded for spreading, sharper tip for jungle).
      const tipPull = variant === 'jungle' ? 0.86 : variant === 'broadleaf' ? 0.78 : 0.7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.28, -wid * 0.96, len * tipPull, -wid * 0.38);
      ctx.quadraticCurveTo(len * 0.94, -wid * 0.12, len, 0);
      ctx.quadraticCurveTo(len * 0.94, wid * 0.12, len * tipPull, wid * 0.38);
      ctx.quadraticCurveTo(len * 0.28, wid * 0.96, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Subtle dark silhouette edge so overlapping leaves stay clearly distinguishable.
      ctx.strokeStyle = 'rgba(12, 26, 10, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Pale central midrib + angled lateral veins.
      ctx.strokeStyle = 'rgba(170, 200, 118, 0.44)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(len * 0.9, 0);
      ctx.stroke();

      ctx.lineWidth = 0.6;
      const veinPairs = variant === 'spreading' ? 3 : 4;
      for (let v = 1; v <= veinPairs; v++) {
        const vx = len * (v / (veinPairs + 1.2));
        const vw = wid * (0.46 - Math.abs(v - veinPairs * 0.5) * 0.08);
        ctx.beginPath();
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.08, -vw);
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.08, vw);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

