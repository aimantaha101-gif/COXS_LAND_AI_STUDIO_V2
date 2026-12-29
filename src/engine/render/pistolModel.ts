// Mobile-conscious procedural sidearm meshes. Original stylized game geometry;
// no downloaded firearm mesh or trademarked real-world model is embedded.
import * as THREE from 'three';
import { getPistolProfile, PISTOL_ATTACHMENTS } from '../../systems/gameplay/pistolSystem.ts';

export type PistolModelHandle = {
  group: THREE.Group; muzzleFlash: THREE.Mesh;
  setRecoil: (amount: number) => void;
  setReloadProgress: (progress: number) => void;
  setMuzzleFlash: (visible: boolean) => void;
  dispose: () => void;
};

export function createPistolModel(weaponId = 'wpn-p1', attachmentIds: readonly string[] = []): PistolModelHandle {
  const profile = getPistolProfile(weaponId) ?? getPistolProfile('wpn-p1')!;
  const group = new THREE.Group();
  group.name = 'coxs-pistol-' + weaponId;
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(value: T): T => { disposables.push(value); return value; };
  const finish = {
    'harbor-steel': 0x68747d, 'coral-polymer': 0x344c50,
    'tide-brass': 0x45494c, 'vanguard-black': 0x242a30,
  }[profile.finish];
  const slideMat = track(new THREE.MeshStandardMaterial({ color: finish, metalness: 0.78, roughness: 0.3 }));
  const frameMat = track(new THREE.MeshStandardMaterial({ color: profile.finish === 'coral-polymer' ? 0x254e4b : 0x30353a, metalness: 0.18, roughness: 0.72 }));
  const gripMat = track(new THREE.MeshStandardMaterial({ color: profile.finish === 'tide-brass' ? 0x70553c : 0x171d22, metalness: 0.08, roughness: 0.88 }));
  const detailMat = track(new THREE.MeshStandardMaterial({ color: profile.finish === 'tide-brass' ? 0xc49a52 : 0x11161b, metalness: 0.82, roughness: 0.32 }));
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(track(geometry), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };

  const slide = new THREE.Group(); slide.name = 'slide'; group.add(slide);
  add(slide, new THREE.BoxGeometry(0.092, 0.078, 0.285), slideMat, 0, 0.045, -0.105);
  add(slide, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), detailMat, 0, 0.052, -0.245).rotation.x = Math.PI / 2;
  add(slide, new THREE.BoxGeometry(0.044, 0.022, 0.13), detailMat, 0, 0.088, -0.09);
  add(slide, new THREE.BoxGeometry(0.004, 0.026, 0.075), detailMat, 0.047, 0.058, -0.11);
  for (let i = 0; i < 5; i++) add(slide, new THREE.BoxGeometry(0.003, 0.052, 0.008), detailMat, 0.048, 0.042, 0.005 + i * 0.014);
  add(slide, new THREE.BoxGeometry(0.018, 0.022, 0.024), detailMat, 0, 0.096, 0.014);
  add(slide, new THREE.BoxGeometry(0.018, 0.018, 0.022), detailMat, 0, 0.094, -0.225);

  const frame = new THREE.Group(); frame.name = 'frame'; group.add(frame);
  add(frame, new THREE.BoxGeometry(0.084, 0.055, 0.235), frameMat, 0, -0.006, -0.095);
  add(frame, new THREE.BoxGeometry(0.068, 0.16, 0.092), gripMat, 0, -0.092, 0.018).rotation.x = -0.22;
  add(frame, new THREE.BoxGeometry(0.058, 0.092, 0.076), detailMat, 0, -0.18, 0.03).rotation.x = -0.22;
  const guard = add(frame, new THREE.TorusGeometry(0.034, 0.006, 5, 12, Math.PI), detailMat, 0, -0.046, -0.018);
  guard.rotation.z = Math.PI;
  add(frame, new THREE.BoxGeometry(0.009, 0.047, 0.009), detailMat, 0, -0.055, -0.018).rotation.z = -0.2;
  add(frame, new THREE.BoxGeometry(0.052, 0.014, 0.09), detailMat, 0, -0.04, -0.19);
  for (let i = 0; i < 4; i++) add(frame, new THREE.BoxGeometry(0.058, 0.008, 0.009), detailMat, 0, -0.049, -0.225 + i * 0.021);

  const magazine = new THREE.Group(); magazine.name = 'magazine';
  add(magazine, new THREE.BoxGeometry(0.052, 0.105, 0.066), detailMat, 0, -0.075, 0.025);
  add(magazine, new THREE.BoxGeometry(0.055, 0.012, 0.07), gripMat, 0, -0.13, 0.025);
  group.add(magazine);

  const equipped = new Set(attachmentIds);
  for (const attachment of PISTOL_ATTACHMENTS) {
    if (!equipped.has(attachment.id) || !profile.supportedAttachments.includes(attachment.slot)) continue;
    const accessory = new THREE.Group();
    accessory.name = 'attachment-' + attachment.id;
    if (attachment.slot === 'optic') {
      add(accessory, new THREE.BoxGeometry(0.052, 0.025, 0.062), detailMat, 0, 0.105, -0.075);
      add(accessory, new THREE.SphereGeometry(0.009, 6, 5), track(new THREE.MeshBasicMaterial({ color: 0xff4545 })), 0, 0.124, -0.075);
    } else if (attachment.slot === 'muzzle') {
      const can = add(accessory, new THREE.CylinderGeometry(0.027, 0.027, 0.15, 10), slideMat, 0, 0.052, -0.385);
      can.rotation.x = Math.PI / 2;
      add(accessory, new THREE.CylinderGeometry(0.019, 0.019, 0.008, 10), detailMat, 0, 0.052, -0.462).rotation.x = Math.PI / 2;
    } else if (attachment.slot === 'magazine') {
      magazine.scale.y = 1.28;
      add(accessory, new THREE.BoxGeometry(0.058, 0.012, 0.073), gripMat, 0, -0.205, 0.025);
    } else if (attachment.slot === 'grip') {
      for (let band = 0; band < 3; band++) {
        add(accessory, new THREE.BoxGeometry(0.071, 0.009, 0.096), detailMat, 0, -0.07 - band * 0.036, 0.02);
      }
    }
    group.add(accessory);
  }

  const flashMat = track(new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.92, depthWrite: false }));
  const muzzleFlash = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.045, 0)), flashMat);
  muzzleFlash.position.set(0, 0.052, -0.29); muzzleFlash.visible = false; group.add(muzzleFlash);

  return {
    group, muzzleFlash,
    setRecoil(amount: number): void {
      const k = THREE.MathUtils.clamp(amount, 0, 1);
      group.position.z = k * profile.recoilKick;
      group.rotation.x = -k * profile.recoilKick * 1.8;
      slide.position.z = -k * 0.025;
    },
    setReloadProgress(progress: number): void {
      const p = THREE.MathUtils.clamp(progress, 0, 1);
      magazine.position.y = p < 0.34 ? -p * 0.42 : p < 0.7 ? -0.14 * (1 - (p - 0.34) / 0.36) : 0;
      magazine.rotation.x = p < 0.34 ? -0.12 * Math.sin((p / 0.34) * Math.PI) : 0;
      slide.position.z = p > 0.78 ? -0.035 * Math.sin(((p - 0.78) / 0.22) * Math.PI) : 0;
    },
    setMuzzleFlash(visible: boolean): void { muzzleFlash.visible = visible; },
    dispose(): void { for (const item of disposables) item.dispose(); },
  };
}
