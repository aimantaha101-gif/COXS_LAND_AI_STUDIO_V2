import * as THREE from 'three';

export type SurvivorSex = 'male' | 'female';

/** Local procedural mesh forward is +Z; player simulation forward is -Z. */
export const SURVIVOR_FORWARD_YAW_OFFSET = Math.PI;

export interface HighDetailSurvivor {
  group: THREE.Group;
  update(deltaSeconds: number, locomotion: number): void;
  setPose(pose: 'idle' | 'walk' | 'run' | 'aim' | 'jump' | 'fall' | 'land' | 'swim' | 'climb'): void;
  setAppearance(suitHex: number, accentHex: number, scale: number): void;
  setMuzzleFlash(visible: boolean): void;
  /** Named rig sockets for weapons, tools, backpacks and future accessories. */
  getAttachment(name: 'rightHand' | 'leftHand' | 'weaponGrip' | 'backpack'): THREE.Object3D | null;
  dispose(): void;
}

type CharacterPalette = {
  skin: number; skinShadow: number; hair: number; shirt: number;
  vest: number; pants: number; boots: number; webbing: number;
  metal: number; accent: number;
};

const PALETTES: Record<SurvivorSex, CharacterPalette> = {
  male: {
    skin: 0x9b694d, skinShadow: 0x674431, hair: 0x171513,
    shirt: 0x465443, vest: 0x333b31, pants: 0x343b35,
    boots: 0x211f1b, webbing: 0x8a7955, metal: 0x303638,
    accent: 0xc0a36a,
  },
  female: {
    skin: 0xb77f62, skinShadow: 0x80543f, hair: 0x201713,
    shirt: 0x655347, vest: 0x3d4038, pants: 0x39404a,
    boots: 0x28231f, webbing: 0x897957, metal: 0x303638,
    accent: 0xc0a36a,
  },
};

function standard(color: number, roughness = 0.78, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  name: string,
  position?: THREE.Vector3,
): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material);
  result.name = name;
  if (position) result.position.copy(position);
  result.castShadow = true;
  result.receiveShadow = true;
  parent.add(result);
  return result;
}

function ellipsoid(
  parent: THREE.Object3D,
  name: string,
  material: THREE.Material,
  position: [number, number, number],
  scale: [number, number, number],
  segments = 24,
): THREE.Mesh {
  const result = mesh(
    parent,
    new THREE.SphereGeometry(1, segments, Math.max(12, Math.floor(segments * 0.7))),
    material,
    name,
    new THREE.Vector3(...position),
  );
  result.scale.set(...scale);
  return result;
}

function capsule(
  parent: THREE.Object3D,
  name: string,
  material: THREE.Material,
  radius: number,
  length: number,
  position: [number, number, number],
  rotationZ = 0,
): THREE.Mesh {
  const result = mesh(
    parent,
    new THREE.CapsuleGeometry(radius, length, 5, 12),
    material,
    name,
    new THREE.Vector3(...position),
  );
  result.rotation.z = rotationZ;
  return result;
}

function link(
  parent: THREE.Object3D,
  name: string,
  material: THREE.Material,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radiusA: number,
  radiusB = radiusA,
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(b, a);
  const result = mesh(
    parent,
    new THREE.CylinderGeometry(radiusB, radiusA, direction.length(), 16, 1),
    material,
    name,
    a.clone().add(b).multiplyScalar(0.5),
  );
  result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return result;
}

function torsoGeometry(width: number, depth: number): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(width * 0.72, -0.31),
    new THREE.Vector2(width * 0.86, -0.24),
    new THREE.Vector2(width * 0.82, -0.08),
    new THREE.Vector2(width, 0.13),
    new THREE.Vector2(width * 0.94, 0.25),
    new THREE.Vector2(width * 0.70, 0.31),
  ];
  const geometry = new THREE.LatheGeometry(profile, 32);
  // LatheGeometry is already aligned to the character's vertical Y axis.
  geometry.scale(1, 1, depth / width);
  geometry.computeVertexNormals();
  return geometry;
}

function makeHead(
  parent: THREE.Object3D,
  palette: CharacterPalette,
  sex: SurvivorSex,
  mats: Map<string, THREE.MeshStandardMaterial>,
) {
  const get = (hex: number) => {
    const key = `face:${hex}`;
    let found = mats.get(key);
    if (!found) { found = standard(hex); mats.set(key, found); }
    return found;
  };
  const skin = get(palette.skin);
  const shadow = get(palette.skinShadow);
  const hair = get(palette.hair);
  const eyeWhite = get(0xe9e5dd);
  const iris = get(0x38271e);
  const mouth = get(0x59352e);

  const head = new THREE.Group();
  head.name = 'Head_Neck_Rig';
  head.position.set(0, 1.57, 0);
  parent.add(head);

  ellipsoid(head, 'Cranium', skin, [0, 0.015, 0], [0.135, 0.178, 0.125], 32);
  ellipsoid(head, 'Jawline', skin, [0, -0.085, 0.025], [0.105, 0.092, 0.105], 28);
  ellipsoid(head, 'Chin', skin, [0, -0.135, 0.055], [0.061, 0.035, 0.06], 20);
  ellipsoid(head, 'NoseBridge', skin, [0, -0.005, 0.119], [0.022, 0.052, 0.025], 20);
  ellipsoid(head, 'NoseTip', skin, [0, -0.039, 0.133], [0.03, 0.022, 0.025], 20);
  ellipsoid(head, 'Mouth', mouth, [0, -0.092, 0.119], [0.037, 0.008, 0.008], 16);

  for (const side of [-1, 1]) {
    ellipsoid(head, 'Ear', skin, [side * 0.132, -0.006, -0.004], [0.026, 0.047, 0.032], 18);
    ellipsoid(head, 'EarInner', shadow, [side * 0.148, -0.008, 0.012], [0.009, 0.023, 0.014], 14);
    ellipsoid(head, 'EyeSocket', shadow, [side * 0.052, 0.031, 0.101], [0.039, 0.026, 0.018], 20);
    ellipsoid(head, 'EyeWhite', eyeWhite, [side * 0.052, 0.032, 0.115], [0.026, 0.016, 0.012], 20);
    ellipsoid(head, 'Iris', iris, [side * 0.052, 0.032, 0.126], [0.011, 0.013, 0.006], 16);
    ellipsoid(head, 'Pupil', get(0x100d0b), [side * 0.052, 0.032, 0.131], [0.005, 0.008, 0.004], 12);
    capsule(head, 'Eyebrow', hair, 0.009, 0.052, [side * 0.052, 0.068, 0.112], side * -0.12);
    ellipsoid(head, 'Cheek', skin, [side * 0.078, -0.045, 0.083], [0.045, 0.037, 0.026], 18);
  }

  // Layered hair cap and shaped fringe; female gets longer side/back locks.
  ellipsoid(head, 'HairCap', hair, [0, 0.125, -0.012], [0.14, 0.092, 0.13], 28);
  ellipsoid(head, 'HairFringe', hair, [0, 0.087, 0.091], [0.112, 0.044, 0.046], 24);
  if (sex === 'female') {
    ellipsoid(head, 'HairBackVolume', hair, [0, -0.105, -0.066], [0.145, 0.205, 0.085], 28);
    for (const side of [-1, 1]) {
      capsule(head, 'LongHairLock', hair, 0.034, 0.19, [side * 0.12, -0.105, -0.018], side * 0.08);
    }
    ellipsoid(head, 'HairTie', get(0x554033), [0, -0.015, -0.145], [0.045, 0.035, 0.035], 16);
  } else {
    ellipsoid(head, 'HairBack', hair, [0, 0.015, -0.092], [0.13, 0.13, 0.065], 24);
    ellipsoid(head, 'BeardJaw', hair, [0, -0.12, 0.015], [0.09, 0.045, 0.095], 24);
    ellipsoid(head, 'Mustache', hair, [0, -0.075, 0.118], [0.052, 0.018, 0.018], 18);
  }
  return head;
}

function makeHand(
  parent: THREE.Object3D,
  name: string,
  skin: THREE.Material,
  palmWidth: number,
) {
  const hand = new THREE.Group();
  hand.name = name;
  parent.add(hand);
  ellipsoid(hand, 'Palm', skin, [0, -0.045, 0], [palmWidth, 0.052, 0.035], 18);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * palmWidth * 0.43;
    capsule(hand, 'Finger', skin, 0.012, 0.047, [x, -0.105, 0.005]);
  }
  capsule(hand, 'Thumb', skin, 0.014, 0.038, [palmWidth * 0.9, -0.055, 0.018], -0.8);
  return hand;
}

export function createHighDetailSurvivor(sex: SurvivorSex): HighDetailSurvivor {
  const palette = PALETTES[sex];
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const getMat = (hex: number, roughness = 0.78, metalness = 0.02) => {
    const key = `body:${hex}:${roughness}:${metalness}`;
    let found = mats.get(key);
    if (!found) { found = standard(hex, roughness, metalness); mats.set(key, found); }
    return found;
  };

  const skin = getMat(palette.skin);
  const shirt = getMat(palette.shirt);
  const vest = getMat(palette.vest, 0.72, 0.08);
  const pants = getMat(palette.pants);
  const boots = getMat(palette.boots, 0.88);
  const webbing = getMat(palette.webbing);
  const metal = getMat(palette.metal, 0.34, 0.68);
  const accent = getMat(palette.accent, 0.48, 0.25);
  const dark = getMat(0x242722);
  const group = new THREE.Group();
  group.name = sex === 'male' ? 'COXS_LAND_Male_Survivor_HD' : 'COXS_LAND_Female_Survivor_HD';
  group.userData.characterType = sex;
  group.userData.heightMeters = 1.78;

  const female = sex === 'female';
  const shoulder = female ? 0.345 : 0.405;
  const hip = female ? 0.31 : 0.285;
  const torsoWidth = female ? 0.175 : 0.195;

  // Pelvis and shaped torso
  ellipsoid(group, 'Pelvis', pants, [0, 0.88, 0], [hip, 0.145, 0.13], 28);
  mesh(group, torsoGeometry(torsoWidth, 0.13), shirt, 'Tailored_Torso',
    new THREE.Vector3(0, 1.17, 0));
  ellipsoid(group, 'Shoulder_Yoke', shirt, [0, 1.405, 0], [shoulder, 0.105, 0.12], 28);
  capsule(group, 'Neck', skin, 0.058, 0.085, [0, 1.46, 0]);

  // Collar, layered tactical plate carrier and MOLLE webbing
  ellipsoid(group, 'Collar', dark, [0, 1.385, 0.025], [0.105, 0.045, 0.11], 20);
  ellipsoid(group, 'PlateCarrier', vest, [0, 1.19, 0.103], [female ? 0.158 : 0.18, 0.235, 0.065], 28);
  for (let row = 0; row < 3; row++) {
    for (let col = -1; col <= 1; col++) {
      const pouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.066, 0.042),
        row === 1 && col === 0 ? accent : dark,
      );
      pouch.name = 'MOLLE_Chest_Pouch';
      pouch.position.set(col * 0.078, 1.285 - row * 0.09, 0.16);
      pouch.castShadow = true;
      group.add(pouch);
    }
  }
  for (const side of [-1, 1]) {
    capsule(group, 'Shoulder_Webbing', webbing, 0.018, 0.29,
      [side * 0.105, 1.30, 0.035], side * 0.24);
    ellipsoid(group, 'Shoulder_Pad', vest, [side * shoulder * 0.83, 1.37, 0],
      [0.09, 0.065, 0.11], 20);
  }

  // Belt, buckle, hip utility pouches and radio
  capsule(group, 'Utility_Belt', dark, 0.035, 0.27, [0, 0.91, 0], Math.PI / 2);
  mesh(group, new THREE.BoxGeometry(0.065, 0.055, 0.025), accent,
    'Belt_Buckle', new THREE.Vector3(0, 0.91, 0.145));
  for (const side of [-1, 1]) {
    mesh(group, new THREE.BoxGeometry(0.09, 0.115, 0.075), webbing,
      'Hip_Pouch', new THREE.Vector3(side * 0.205, 0.84, 0.045));
    mesh(group, new THREE.BoxGeometry(0.055, 0.12, 0.045), dark,
      'Magazine_Pouch', new THREE.Vector3(side * 0.12, 0.88, 0.145));
  }
  mesh(group, new THREE.BoxGeometry(0.065, 0.12, 0.045), dark,
    'Radio', new THREE.Vector3(-0.21, 1.19, 0.075));
  capsule(group, 'Radio_Antenna', metal, 0.006, 0.09, [-0.22, 1.30, 0.075]);

  // Backpack with padded body, lid, side pockets, straps and buckles
  mesh(group, new THREE.BoxGeometry(0.31, 0.39, 0.17), webbing,
    'Field_Backpack', new THREE.Vector3(0, 1.20, -0.19));
  mesh(group, new THREE.BoxGeometry(0.28, 0.105, 0.18), vest,
    'Backpack_Lid', new THREE.Vector3(0, 1.405, -0.19));
  for (const side of [-1, 1]) {
    mesh(group, new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12), dark,
      'Backpack_Side_Pocket', new THREE.Vector3(side * 0.17, 1.16, -0.19));
    capsule(group, 'Backpack_Strap', webbing, 0.022, 0.34,
      [side * 0.105, 1.20, 0.09], side * -0.18);
    mesh(group, new THREE.BoxGeometry(0.035, 0.028, 0.018), metal,
      'Strap_Buckle', new THREE.Vector3(side * 0.105, 1.12, 0.115));
  }

  // Articulated arms, elbow pads, forearms and detailed hands
  const makeArm = (side: number) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = side < 0 ? 'Left_Shoulder' : 'Right_Shoulder';
    shoulderPivot.position.set(side * shoulder * 0.91, 1.36, 0);
    group.add(shoulderPivot);
    capsule(shoulderPivot, 'Upper_Arm', shirt, 0.067, 0.245, [0, -0.16, 0], side * 0.06);
    const elbowPivot = new THREE.Group();
    elbowPivot.name = side < 0 ? 'Left_Elbow' : 'Right_Elbow';
    elbowPivot.position.set(0, -0.315, 0.008);
    shoulderPivot.add(elbowPivot);
    ellipsoid(elbowPivot, 'Elbow_Pad', vest, [0, 0, 0], [0.062, 0.065, 0.07], 18);
    capsule(elbowPivot, 'Forearm', shirt, 0.052, 0.235, [0, -0.115, 0], side * -0.04);
    capsule(elbowPivot, 'Wrist_Glove_Cuff', dark, 0.052, 0.045, [0, -0.25, 0]);
    const hand = makeHand(elbowPivot, 'Gloved_Hand', skin, 0.042);
    hand.position.set(0, -0.285, 0.012);
    return { shoulder: shoulderPivot, elbow: elbowPivot, hand };
  };
  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);
  const leftArm = leftArmRig.shoulder;
  const rightArm = rightArmRig.shoulder;

  // Compact survivor rifle: stock, receiver, handguard, barrel, sights and magazine.
  const rifle = new THREE.Group();
  rifle.name = 'Survivor_Rifle';
  rifle.position.set(0, 0, 0);
  const weaponGrip = new THREE.Group();
  weaponGrip.name = 'Weapon_Grip_Socket';
  weaponGrip.position.set(0.015, 1.055, 0.205);
  group.add(weaponGrip);
  weaponGrip.add(rifle);
  mesh(rifle, new THREE.BoxGeometry(0.085, 0.085, 0.34), dark,
    'Rifle_Receiver', new THREE.Vector3(0, 0, 0.015));
  mesh(rifle, new THREE.BoxGeometry(0.075, 0.07, 0.18), webbing,
    'Rifle_Handguard', new THREE.Vector3(0, 0.005, 0.205));
  mesh(rifle, new THREE.BoxGeometry(0.075, 0.10, 0.12), dark,
    'Rifle_Stock', new THREE.Vector3(0, -0.01, -0.205));
  mesh(rifle, new THREE.CylinderGeometry(0.014, 0.014, 0.30, 10), metal,
    'Rifle_Barrel', new THREE.Vector3(0, 0.012, 0.405)).rotation.x = Math.PI / 2;
  mesh(rifle, new THREE.BoxGeometry(0.055, 0.14, 0.065), dark,
    'Rifle_Magazine', new THREE.Vector3(0, -0.105, 0.035)).rotation.x = -0.12;
  mesh(rifle, new THREE.BoxGeometry(0.045, 0.025, 0.055), metal,
    'Rifle_Front_Sight', new THREE.Vector3(0, 0.052, 0.34));
  mesh(rifle, new THREE.BoxGeometry(0.05, 0.03, 0.075), metal,
    'Rifle_Optic', new THREE.Vector3(0, 0.065, 0.015));
  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd36b }),
  );
  muzzleFlash.name = 'Rifle_Muzzle_Flash';
  muzzleFlash.position.set(0, 0.012, 0.56);
  muzzleFlash.visible = false;
  rifle.add(muzzleFlash);

  // Articulated legs with shaped thighs, knees, shins and rugged boots
  const makeLeg = (side: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = side < 0 ? 'Left_Hip' : 'Right_Hip';
    hipPivot.position.set(side * (female ? 0.105 : 0.115), 0.86, 0);
    group.add(hipPivot);
    capsule(hipPivot, 'Thigh', pants, female ? 0.082 : 0.091, 0.30, [0, -0.19, 0]);
    const kneePivot = new THREE.Group();
    kneePivot.name = side < 0 ? 'Left_Knee' : 'Right_Knee';
    kneePivot.position.set(0, -0.365, 0.005);
    hipPivot.add(kneePivot);
    ellipsoid(kneePivot, 'Knee_Pad', dark, [0, 0, 0.05], [0.072, 0.075, 0.045], 18);
    capsule(kneePivot, 'Shin', pants, 0.064, 0.285, [0, -0.175, 0]);
    capsule(kneePivot, 'Boot_Upper', boots, 0.075, 0.105, [0, -0.39, 0.025]);
    ellipsoid(kneePivot, 'Boot_Toe', boots, [0, -0.445, 0.095], [0.078, 0.055, 0.145], 20);
    mesh(kneePivot, new THREE.BoxGeometry(0.145, 0.025, 0.24), dark,
      'Boot_Sole', new THREE.Vector3(0, -0.495, 0.075));
    for (let i = 0; i < 4; i++) {
      capsule(kneePivot, 'Boot_Lace', accent, 0.004, 0.045,
        [0, -0.37 - i * 0.022, 0.103]);
    }
    return { hip: hipPivot, knee: kneePivot };
  };
  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);
  const leftLeg = leftLegRig.hip;
  const rightLeg = rightLegRig.hip;

  // Face and hair
  const head = makeHead(group, palette, sex, mats);

  // Small stitched seams and fabric reinforcement panels
  for (const [side, legRig] of [[-1, leftLegRig], [1, rightLegRig]] as const) {
    capsule(legRig.hip, 'Trouser_Seam', webbing, 0.004, 0.30, [side * 0.075, -0.19, 0.055]);
    ellipsoid(legRig.knee, 'Knee_Reinforcement', webbing,
      [side * 0.012, 0, 0.078], [0.062, 0.085, 0.018], 16);
  }

  // Character-specific silhouette details
  if (female) {
    ellipsoid(group, 'Female_Shirt_Hem', shirt, [0, 0.99, 0], [0.17, 0.06, 0.12], 24);
    mesh(group, new THREE.BoxGeometry(0.08, 0.08, 0.035), accent,
      'Chest_Unit_Patch', new THREE.Vector3(0.10, 1.30, 0.169));
  } else {
    ellipsoid(group, 'Male_Shirt_Hem', shirt, [0, 0.99, 0], [0.19, 0.06, 0.12], 24);
    ellipsoid(head, 'Beard_Shadow', getMat(palette.hair), [0, -0.105, 0.092], [0.078, 0.026, 0.035], 18);
  }

  // A subtle neck scarf / collar tab
  mesh(group, new THREE.BoxGeometry(0.10, 0.035, 0.025), accent,
    'Collar_Tab', new THREE.Vector3(0, 1.385, 0.12));

  let elapsed = 0;
  let pose: 'idle' | 'walk' | 'run' | 'aim' | 'jump' | 'fall' | 'land' | 'swim' | 'climb' = 'idle';

  const update = (deltaSeconds: number, locomotion: number) => {
    const dt = Math.min(Math.max(deltaSeconds, 0), 0.05);
    elapsed += dt;
    const amount = THREE.MathUtils.clamp(locomotion, 0, 1);
    const moving = amount > 0.035 && (pose === 'walk' || pose === 'run' || pose === 'swim' || pose === 'climb');
    const frequency = pose === 'run' ? 11.5 : pose === 'swim' ? 3.8 : 7.2;
    const swing = moving ? Math.sin(elapsed * frequency) * amount : 0;

    // Reset each frame first so transitions never accumulate rotation drift.
    leftLeg.rotation.set(0, 0, 0);
    rightLeg.rotation.set(0, 0, 0);
    leftArm.rotation.set(0, 0, 0);
    rightArm.rotation.set(0, 0, 0);
    leftArmRig.elbow.rotation.set(0, 0, 0);
    rightArmRig.elbow.rotation.set(0, 0, 0);
    leftLegRig.knee.rotation.set(0, 0, 0);
    rightLegRig.knee.rotation.set(0, 0, 0);

    if (pose === 'aim') {
      leftArm.rotation.x = -0.88;
      rightArm.rotation.x = -1.18;
      leftArm.rotation.z = 0.22;
      rightArm.rotation.z = -0.12;
      leftArmRig.elbow.rotation.x = -0.28;
      rightArmRig.elbow.rotation.x = -0.18;
    } else if (pose === 'jump') {
      leftLeg.rotation.x = -0.28;
      rightLeg.rotation.x = -0.28;
      leftArm.rotation.x = -0.72;
      rightArm.rotation.x = -0.72;
    } else if (pose === 'fall') {
      leftLeg.rotation.x = 0.18;
      rightLeg.rotation.x = -0.18;
      leftArm.rotation.z = 0.62;
      rightArm.rotation.z = -0.62;
      leftArm.rotation.x = -0.18;
      rightArm.rotation.x = -0.18;
    } else if (pose === 'land') {
      leftLeg.rotation.x = 0.22;
      rightLeg.rotation.x = 0.22;
      leftArm.rotation.x = -0.32;
      rightArm.rotation.x = -0.32;
    } else if (pose === 'swim') {
      leftArm.rotation.x = swing * 0.9 - 0.25;
      rightArm.rotation.x = -swing * 0.9 - 0.25;
      leftLeg.rotation.x = -swing * 0.42;
      rightLeg.rotation.x = swing * 0.42;
    } else if (pose === 'climb') {
      leftArm.rotation.x = swing * 0.8 - 0.7;
      rightArm.rotation.x = -swing * 0.8 - 0.7;
      leftLeg.rotation.x = -swing * 0.5;
      rightLeg.rotation.x = swing * 0.5;
    } else {
      leftLeg.rotation.x = swing * (pose === 'run' ? 0.82 : 0.58);
      rightLeg.rotation.x = -swing * (pose === 'run' ? 0.82 : 0.58);
      leftLegRig.knee.rotation.x = Math.max(0, -swing) * (pose === 'run' ? 0.72 : 0.34);
      rightLegRig.knee.rotation.x = Math.max(0, swing) * (pose === 'run' ? 0.72 : 0.34);
      leftArm.rotation.x = -swing * 0.42;
      rightArm.rotation.x = swing * 0.42;
    }
    head.rotation.y = Math.sin(elapsed * 0.65) * 0.018;
  };

  const dispose = () => {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    (muzzleFlash.material as THREE.Material).dispose();
    for (const material of mats.values()) material.dispose();
  };

  return {
    group,
    update,
    setPose(nextPose) { pose = nextPose; },
    setAppearance(suitHex, accentHex, scale) {
      shirt.color.setHex(suitHex);
      accent.color.setHex(accentHex);
      group.scale.setScalar(THREE.MathUtils.clamp(scale, 0.94, 1.06));
    },
    setMuzzleFlash(visible) { muzzleFlash.visible = visible; },
    getAttachment(name) {
      if (name === 'rightHand') return rightArmRig.hand;
      if (name === 'leftHand') return leftArmRig.hand;
      if (name === 'weaponGrip') return weaponGrip;
      if (name === 'backpack') return group.getObjectByName('Field_Backpack') ?? null;
      return null;
    },
    dispose,
  };
}
