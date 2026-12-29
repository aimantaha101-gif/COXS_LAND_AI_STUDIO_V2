// Composite procedural tactical humanoid mesh (zero bare capsules) shared by
// the Player character and Army Camp armed guards.
// Only src/engine/render imports Three.js.
import * as THREE from 'three';
import { createPistolModel } from './pistolModel.ts';

export type HumanoidRig = {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  muzzleFlash: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  setStride: (timeSec: number, speedNorm: number, aimRaised?: boolean) => void;
  setMuzzleFlash: (visible: boolean) => void;
  setWeapon: (weaponId: string | undefined) => void;
  updateWeaponAnimation: (dtSeconds: number, firing: boolean, reloadProgress?: number) => void;
  setHitReaction: (intensity: number) => void;
  setDeathPose: (dead: boolean) => void;
  dispose: () => void;
};

export function createHumanoidRig(opts: {
  suitHex: number;
  vestHex: number;
  skinHex: number;
  helmetHex: number;
  visorHex: number;
  withRifle: boolean;
  withBackpack: boolean;
}): HumanoidRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();

  const bodyMat = track(new THREE.MeshStandardMaterial({ color: opts.suitHex, roughness: 0.78, metalness: 0.05 }));
  const vestMat = track(new THREE.MeshStandardMaterial({ color: opts.vestHex, roughness: 0.68, metalness: 0.14 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: opts.skinHex, roughness: 0.72, metalness: 0.02 }));
  const bootMat = track(new THREE.MeshStandardMaterial({ color: 0x242629, roughness: 0.82, metalness: 0.08 }));
  const helmetMat = track(new THREE.MeshStandardMaterial({ color: opts.helmetHex, roughness: 0.56, metalness: 0.18 }));
  const visorMat = track(new THREE.MeshStandardMaterial({ color: opts.visorHex, roughness: 0.18, metalness: 0.65 }));
  const metalMat = track(new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.36, metalness: 0.72 }));

  const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(track(geo), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // Pelvis / belt
  addMesh(group, new THREE.BoxGeometry(0.42, 0.18, 0.24), vestMat, 0, 0.86, 0);

  // Legs (articulated at hips)
  const makeLeg = (xSign: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(xSign * 0.12, 0.84, 0);
    addMesh(hip, new THREE.CylinderGeometry(0.085, 0.075, 0.38, 8), bodyMat, 0, -0.2, 0);
    addMesh(hip, new THREE.CylinderGeometry(0.074, 0.062, 0.36, 8), bodyMat, 0, -0.54, 0);
    addMesh(hip, new THREE.BoxGeometry(0.14, 0.11, 0.24), bootMat, 0, -0.78, -0.04);
    group.add(hip);
    return hip;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso + tactical plate carrier vest + collar
  addMesh(group, new THREE.BoxGeometry(0.44, 0.5, 0.25), bodyMat, 0, 1.18, 0);
  addMesh(group, new THREE.BoxGeometry(0.46, 0.38, 0.29), vestMat, 0, 1.18, 0);
  // Chest pouches
  addMesh(group, new THREE.BoxGeometry(0.1, 0.11, 0.05), bootMat, -0.11, 1.1, -0.16);
  addMesh(group, new THREE.BoxGeometry(0.1, 0.11, 0.05), bootMat, 0.11, 1.1, -0.16);

  if (opts.withBackpack) {
    addMesh(group, new THREE.BoxGeometry(0.32, 0.38, 0.16), vestMat, 0, 1.2, 0.19);
    addMesh(group, new THREE.CylinderGeometry(0.06, 0.06, 0.28, 7), bootMat, 0, 1.0, 0.26).rotation.z = Math.PI * 0.5;
  }

  // Neck, head, tactical helmet & visor
  addMesh(group, new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat, 0, 1.46, 0);
  addMesh(group, new THREE.SphereGeometry(0.135, 10, 8), skinMat, 0, 1.6, 0);
  addMesh(group, new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat, 0, 1.62, 0.01);
  addMesh(group, new THREE.BoxGeometry(0.22, 0.068, 0.09), visorMat, 0, 1.6, -0.115);

  // Arms (articulated at shoulders)
  const makeArm = (xSign: number): THREE.Group => {
    const sh = new THREE.Group();
    sh.position.set(xSign * 0.28, 1.38, 0);
    addMesh(sh, new THREE.SphereGeometry(0.075, 8, 6), vestMat, 0, 0, 0);
    addMesh(sh, new THREE.CylinderGeometry(0.062, 0.054, 0.28, 8), bodyMat, 0, -0.16, 0);
    addMesh(sh, new THREE.CylinderGeometry(0.052, 0.044, 0.26, 8), skinMat, 0, -0.4, -0.02);
    group.add(sh);
    return sh;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const pistolModels = ['wpn-p1', 'wpn-p2', 'wpn-p3', 'wpn-p4'].map((id) => createPistolModel(id));
  let pistol = pistolModels[0];
  for (const model of pistolModels) {
    model.group.position.set(0.015, -0.43, -0.18);
    model.group.rotation.x = -0.08;
    model.group.visible = false;
    rightArm.add(model.group);
  }

  // Weapon family rack: compact SMG, service rifle, and long-range marksman/sniper.
  const muzzleFlash = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.11, 0)), track(new THREE.MeshBasicMaterial({ color: 0xffd166 })));
  muzzleFlash.visible = false;
  const rifleGun = new THREE.Group();
  rifleGun.position.set(0.02, -0.44, -0.18);
  rightArm.add(rifleGun);
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x765337, roughness: 0.86, metalness: 0.02 }));
  const weaponVariants: Array<{ ids: readonly string[]; group: THREE.Group }> = [];
  const makeVariant = (name: string, ids: readonly string[]): THREE.Group => { const g = new THREE.Group(); g.name = name; g.visible = false; rifleGun.add(g); weaponVariants.push({ ids, group: g }); return g; };
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rz = 0): THREE.Mesh => { const m = new THREE.Mesh(track(geo), mat); m.position.set(x,y,z); m.rotation.z=rz; m.castShadow=true; m.receiveShadow=true; parent.add(m); return m; };

  // Assault rifle: receiver, ventilated handguard, barrel, stock, magazine and sights.
  const ar=makeVariant('assault-rifle-family',['wpn-r1','wpn-r2','wpn-r3','wpn-r4']);
  part(ar,new THREE.BoxGeometry(.075,.105,.34),metalMat,0,0,-.11);
  part(ar,new THREE.BoxGeometry(.064,.082,.27),bootMat,0,0,-.39);
  part(ar,new THREE.CylinderGeometry(.014,.014,.44,8),metalMat,0,.012,-.66).rotation.x=Math.PI/2;
  part(ar,new THREE.BoxGeometry(.052,.16,.075),bootMat,0,-.12,-.13,.16);
  part(ar,new THREE.BoxGeometry(.065,.09,.23),bootMat,0,.015,.19);
  part(ar,new THREE.BoxGeometry(.058,.17,.09),metalMat,0,-.13,-.22,-.08);
  part(ar,new THREE.BoxGeometry(.025,.025,.035),metalMat,0,.075,-.36);
  for(let i=0;i<6;i++) part(ar,new THREE.BoxGeometry(.004,.018,.018),metalMat,.039,.004,-.31-i*.035);
  ar.add(muzzleFlash); muzzleFlash.position.set(0,.01,-.9);

  // UMP-style compact SMG: short barrel, straight magazine, folding stock and foregrip.
  const smg=makeVariant('compact-smg-family',['wpn-ump1','wpn-c4','wpn-c5','wpn-c6']);
  part(smg,new THREE.BoxGeometry(.085,.115,.29),metalMat,0,0,-.12);
  part(smg,new THREE.BoxGeometry(.07,.075,.19),bootMat,0,0,-.34);
  part(smg,new THREE.CylinderGeometry(.014,.014,.22,8),metalMat,0,.012,-.52).rotation.x=Math.PI/2;
  part(smg,new THREE.BoxGeometry(.06,.19,.075),bootMat,0,-.14,-.15,-.08);
  part(smg,new THREE.BoxGeometry(.06,.08,.19),bootMat,0,.015,.18);
  part(smg,new THREE.BoxGeometry(.058,.2,.09),metalMat,0,-.15,-.2,-.12);
  part(smg,new THREE.BoxGeometry(.045,.14,.06),bootMat,0,-.14,-.39);
  const smgFlash=muzzleFlash.clone(); smgFlash.position.set(0,.01,-.65); smg.add(smgFlash);

  // SKS-inspired semi-auto marksman rifle: long barrel, wood furniture, fixed stock and optic rail.
  const sks=makeVariant('sks-marksman-family',['wpn-sks1','wpn-s1']);
  part(sks,new THREE.BoxGeometry(.07,.09,.39),metalMat,0,0,-.16);
  part(sks,new THREE.CylinderGeometry(.012,.012,.57,8),metalMat,0,.018,-.68).rotation.x=Math.PI/2;
  part(sks,new THREE.BoxGeometry(.065,.075,.3),woodMat,0,-.005,-.47);
  part(sks,new THREE.BoxGeometry(.065,.095,.31),woodMat,0,.01,.2);
  part(sks,new THREE.BoxGeometry(.05,.14,.075),metalMat,0,-.11,-.2,-.05);
  part(sks,new THREE.BoxGeometry(.025,.025,.23),metalMat,0,.078,-.37);
  part(sks,new THREE.CylinderGeometry(.022,.022,.15,10),metalMat,0,.11,-.38).rotation.x=Math.PI/2;
  const sksFlash=muzzleFlash.clone(); sksFlash.position.set(0,.018,-.99); sks.add(sksFlash);

  // Bolt-action sniper: precision barrel, large optic, cheek rest and long stock.
  const sniper=makeVariant('bolt-sniper-family',['wpn-s2','wpn-s3']);
  part(sniper,new THREE.BoxGeometry(.075,.105,.38),metalMat,0,0,-.13);
  part(sniper,new THREE.CylinderGeometry(.013,.013,.78,8),metalMat,0,.018,-.75).rotation.x=Math.PI/2;
  part(sniper,new THREE.BoxGeometry(.064,.09,.34),bootMat,0,.005,-.48);
  part(sniper,new THREE.BoxGeometry(.07,.1,.34),bootMat,0,.01,.22);
  part(sniper,new THREE.BoxGeometry(.07,.035,.13),bootMat,0,.075,.2);
  part(sniper,new THREE.CylinderGeometry(.025,.025,.24,12),metalMat,0,.13,-.36).rotation.x=Math.PI/2;
  part(sniper,new THREE.CylinderGeometry(.018,.018,.1,10),metalMat,0,.13,-.36).rotation.x=Math.PI/2;
  const sniperFlash=muzzleFlash.clone(); sniperFlash.position.set(0,.018,-1.16); sniper.add(sniperFlash);
  // Pump-action shotgun family: broad receiver, tubular magazine and short stock.
  const shotgun=makeVariant('shotgun-family',['wpn-sg1','wpn-sg2','wpn-sg3']);
  part(shotgun,new THREE.BoxGeometry(.09,.12,.31),metalMat,0,0,-.12);
  part(shotgun,new THREE.CylinderGeometry(.018,.018,.42,10),metalMat,0,-.055,-.43).rotation.x=Math.PI/2;
  part(shotgun,new THREE.BoxGeometry(.065,.09,.24),bootMat,0,.005,.18);
  part(shotgun,new THREE.BoxGeometry(.06,.15,.08),bootMat,0,-.12,-.17,.12);
  part(shotgun,new THREE.CylinderGeometry(.012,.012,.3,8),metalMat,0,-.09,-.43).rotation.x=Math.PI/2;
  const shotgunFlash=muzzleFlash.clone(); shotgunFlash.position.set(0,.01,-.72); shotgun.add(shotgunFlash);

  // Support LMG family: long receiver, heavy barrel, bipod and box magazine.
  const lmg=makeVariant('support-lmg-family',['wpn-sp2','wpn-sp3']);
  part(lmg,new THREE.BoxGeometry(.09,.13,.4),metalMat,0,0,-.12);
  part(lmg,new THREE.CylinderGeometry(.018,.018,.62,10),metalMat,0,.015,-.61).rotation.x=Math.PI/2;
  part(lmg,new THREE.BoxGeometry(.07,.1,.25),bootMat,0,.01,.2);
  part(lmg,new THREE.BoxGeometry(.085,.19,.12),metalMat,0,-.15,-.22);
  part(lmg,new THREE.BoxGeometry(.012,.19,.025),metalMat,-.025,-.15,-.52,.12);
  part(lmg,new THREE.BoxGeometry(.012,.19,.025),metalMat,.025,-.15,-.52,-.12);
  const lmgFlash=muzzleFlash.clone(); lmgFlash.position.set(0,.015,-.96); lmg.add(lmgFlash);

  const weaponMuzzleFlashes = [muzzleFlash, smgFlash, sksFlash, sniperFlash, shotgunFlash, lmgFlash];

  let pistolRecoil = 0;
  let firearmRecoil = 0;
  let activeFirearmGroup: THREE.Group | null = null;

  return {
    group,
    bodyMat,
    visorMat,
    muzzleFlash,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    setStride(timeSec: number, speedNorm: number, aimRaised = false): void {
      const amp = Math.min(1, speedNorm) * 0.52;
      const swing = Math.sin(timeSec * (speedNorm > 0.65 ? 11.5 : 7.5)) * amp;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      if (aimRaised) {
        rightArm.rotation.x = 1.25;
        leftArm.rotation.x = 0.95;
        leftArm.rotation.z = -0.35;
      } else {
        leftArm.rotation.x = -swing * 0.65;
        leftArm.rotation.z = 0;
        rightArm.rotation.x = opts.withRifle ? 0.55 + swing * 0.18 : swing * 0.65;
      }
    },
    setMuzzleFlash(visible: boolean): void {
      for (const flash of weaponMuzzleFlashes) flash.visible = visible;
      pistol.setMuzzleFlash(visible);
    },
    setWeapon(weaponId: string | undefined): void {
      const isPistol = Boolean(weaponId && weaponId.startsWith('wpn-p'));
      const selected = pistolModels.find((model) => model.group.name === 'coxs-pistol-' + (weaponId ?? 'wpn-p1')) ?? pistolModels[0];
      pistol = selected;
      for (const model of pistolModels) model.group.visible = isPistol && model === selected;
      const hasRifleModel = weaponVariants.some((variant) => Boolean(weaponId && variant.ids.includes(weaponId)));
      rifleGun.visible = opts.withRifle && !isPistol && hasRifleModel;
      activeFirearmGroup = null;
      for (const variant of weaponVariants) {
        const selectedVariant = Boolean(weaponId && variant.ids.includes(weaponId));
        variant.group.visible = selectedVariant;
        if (selectedVariant) activeFirearmGroup = variant.group;
      }
      firearmRecoil = 0;
    },
    updateWeaponAnimation(dtSeconds: number, firing: boolean, reloadProgress = 0): void {
      const dt = Math.max(0, Math.min(0.1, dtSeconds));
      pistolRecoil = firing ? 1 : Math.max(0, pistolRecoil - dt * 8.8);
      pistol.setRecoil(pistolRecoil);
      pistol.setReloadProgress(reloadProgress);
      firearmRecoil = firing ? 1 : Math.max(0, firearmRecoil - dt * 6.5);
      if (activeFirearmGroup) {
        const reloadWave = reloadProgress > 0 && reloadProgress < 1
          ? Math.sin(reloadProgress * Math.PI)
          : 0;
        activeFirearmGroup.position.z = -0.045 * firearmRecoil - 0.025 * reloadWave;
        activeFirearmGroup.rotation.x = 0.11 * firearmRecoil + 0.08 * reloadWave;
        activeFirearmGroup.rotation.y = 0;
      }
    },
    setHitReaction(intensity: number): void {
      const k = Math.max(0, Math.min(1, intensity));
      group.rotation.x = -0.22 * k;
      group.rotation.z = 0.08 * k;
    },
    setDeathPose(dead: boolean): void {
      if (dead) {
        group.rotation.x = Math.PI * 0.48;
        group.position.y += 0.14;
        muzzleFlash.visible = false;
      } else {
        group.rotation.x = 0;
        group.rotation.z = 0;
      }
    },
    dispose(): void {
      for (const model of pistolModels) model.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
