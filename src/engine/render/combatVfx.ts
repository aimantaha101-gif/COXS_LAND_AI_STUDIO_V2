// Lightweight mobile-safe pooled Combat VFX (tracers + impact puffs) for 3-5 GB RAM Android devices.
// Zero per-frame allocations inside update(), strict pool caps, and complete dispose().
// Only src/engine/render imports Three.js.
import * as THREE from 'three';

const MAX_TRACERS = 14;
const MAX_PUFFS = 22;

type TracerSlot = {
  line: THREE.Line;
  positions: Float32Array;
  life: number;
  maxLife: number;
};

type PuffSlot = {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
};

export type CombatVfxSystem = {
  spawnTracer: (
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    colorHex?: number,
  ) => void;
  spawnImpact: (x: number, y: number, z: number, colorHex?: number, scale?: number) => void;
  update: (dtSeconds: number) => void;
  dispose: () => void;
};

export function createCombatVfx(scene: THREE.Scene): CombatVfxSystem {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'combatVfx';
  scene.add(root);

  // Pooled tracer lines.
  const tracers: TracerSlot[] = [];
  for (let i = 0; i < MAX_TRACERS; i++) {
    const positions = new Float32Array(6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.visible = false;
    line.frustumCulled = false;
    root.add(line);
    disposables.push(geo, mat);
    tracers.push({ line, positions, life: 0, maxLife: 0.12 });
  }

  // Pooled low-poly impact spark/dust puffs (single shared geometry!).
  const puffGeo = new THREE.IcosahedronGeometry(0.14, 0);
  disposables.push(puffGeo);
  const puffs: PuffSlot[] = [];
  for (let i = 0; i < MAX_PUFFS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    disposables.push(mat);
    puffs.push({ mesh, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.3 });
  }

  let nextTracerIdx = 0;
  let nextPuffIdx = 0;

  return {
    spawnTracer(fromX, fromY, fromZ, toX, toY, toZ, colorHex = 0xffd166): void {
      const slot = tracers[nextTracerIdx];
      nextTracerIdx = (nextTracerIdx + 1) % MAX_TRACERS;
      slot.positions[0] = fromX;
      slot.positions[1] = fromY;
      slot.positions[2] = fromZ;
      slot.positions[3] = toX;
      slot.positions[4] = toY;
      slot.positions[5] = toZ;
      (slot.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (slot.line.material as THREE.LineBasicMaterial).color.setHex(colorHex);
      slot.life = slot.maxLife;
      slot.line.visible = true;
    },

    spawnImpact(x, y, z, colorHex = 0xe2e8f0, scale = 1.0): void {
      for (let k = 0; k < 2; k++) {
        const slot = puffs[nextPuffIdx];
        nextPuffIdx = (nextPuffIdx + 1) % MAX_PUFFS;
        slot.mesh.position.set(x, y, z);
        slot.mesh.scale.setScalar(scale * (k === 0 ? 0.85 : 0.6));
        slot.mat.color.setHex(colorHex);
        slot.mat.opacity = 0.85;
        slot.vx = (k === 0 ? 0.8 : -0.7);
        slot.vy = 1.1 + k * 0.5;
        slot.vz = (k === 0 ? -0.5 : 0.8);
        slot.life = slot.maxLife;
        slot.mesh.visible = true;
      }
    },

    update(dtSeconds: number): void {
      const dt = Math.min(0.05, Math.max(0, dtSeconds));
      if (dt <= 0) return;

      for (let i = 0; i < tracers.length; i++) {
        const t = tracers[i];
        if (t.life <= 0) continue;
        t.life -= dt;
        if (t.life <= 0) {
          t.line.visible = false;
        } else {
          (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.life / t.maxLife) * 0.88;
        }
      }

      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          const ratio = Math.max(0, p.life / p.maxLife);
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.vy -= 4.2 * dt;
          p.mesh.scale.multiplyScalar(1 + dt * 1.4);
          p.mat.opacity = ratio * 0.82;
        }
      }
    },

    dispose(): void {
      scene.remove(root);
      for (const d of disposables) d.dispose();
    },
  };
}
