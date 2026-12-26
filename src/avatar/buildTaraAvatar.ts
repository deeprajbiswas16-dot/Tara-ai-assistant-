import * as THREE from 'three';
import type { AvatarExpression } from '../types';

export interface LipSyncState {
  open: number; // 0..1 jaw/lip aperture
  width: number; // -0.3..0.6 smile/spread factor
  round: number; // 0..1 'O'/'U' rounding
  energy: number; // overall audio amplitude
}

export interface TaraAvatarRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  neckGroup: THREE.Group;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftEyelidUpper: THREE.Mesh;
  rightEyelidUpper: THREE.Mesh;
  leftEyelidLower: THREE.Mesh;
  rightEyelidLower: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  upperLipGroup: THREE.Group;
  lowerLipGroup: THREE.Group;
  mouthCavity: THREE.Mesh;
  teethBar: THREE.Mesh;
  leftHairLocks: THREE.Group;
  rightHairLocks: THREE.Group;
  backHairGroup: THREE.Group;
  torsoGroup: THREE.Group;
  thinkingHandGroup: THREE.Group;
  blushMaterial: THREE.MeshBasicMaterial;
  studioArchMat: THREE.MeshStandardMaterial;
  backdropRingMat: THREE.MeshStandardMaterial;
  dispose: () => void;
  update: (
    delta: number,
    elapsed: number,
    expression: AvatarExpression,
    lipSync: LipSyncState,
    pointerX: number,
    pointerY: number,
    isSpeaking: boolean,
    isSleeping?: boolean
  ) => void;
}

function createSkinTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base warm golden-wheat complexion
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, '#EDC3A3');
  baseGrad.addColorStop(0.45, '#E7B693');
  baseGrad.addColorStop(0.85, '#DDAA86');
  baseGrad.addColorStop(1, '#CFA07D');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle forehead and nose-bridge soft glow
  const centerGlow = ctx.createRadialGradient(256, 220, 10, 256, 240, 190);
  centerGlow.addColorStop(0, 'rgba(255, 232, 214, 0.35)');
  centerGlow.addColorStop(0.6, 'rgba(255, 220, 196, 0.08)');
  centerGlow.addColorStop(1, 'rgba(200, 140, 110, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, 512, 512);

  // Soft warm temple & jawline contour
  const leftContour = ctx.createRadialGradient(60, 270, 20, 60, 270, 150);
  leftContour.addColorStop(0, 'rgba(176, 112, 84, 0.16)');
  leftContour.addColorStop(1, 'rgba(176, 112, 84, 0)');
  ctx.fillStyle = leftContour;
  ctx.fillRect(0, 0, 512, 512);

  const rightContour = ctx.createRadialGradient(452, 270, 20, 452, 270, 150);
  rightContour.addColorStop(0, 'rgba(176, 112, 84, 0.16)');
  rightContour.addColorStop(1, 'rgba(176, 112, 84, 0)');
  ctx.fillStyle = rightContour;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createIrisTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Crisp sclera backing edge
  ctx.fillStyle = '#F7F3EF';
  ctx.fillRect(0, 0, 256, 256);

  // Outer dark limbal ring
  const outer = ctx.createRadialGradient(cx, cy, 42, cx, cy, 118);
  outer.addColorStop(0, '#5A3420');
  outer.addColorStop(0.55, '#3E2215');
  outer.addColorStop(0.84, '#24120B');
  outer.addColorStop(0.96, '#1B0E08');
  outer.addColorStop(1, '#F7F3EF');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Warm honey-hazel radial iris fibers
  for (let i = 0; i < 84; i++) {
    const angle = (i / 84) * Math.PI * 2;
    const len = 56 + (i % 5) * 8;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(182, 122, 68, 0.36)' : 'rgba(120, 68, 36, 0.35)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 32, cy + Math.sin(angle) * 32);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Deep espresso pupil
  ctx.fillStyle = '#120A07';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio catchlight reflections
  ctx.fillStyle = 'rgba(255, 252, 248, 0.96)';
  ctx.beginPath();
  ctx.arc(cx + 32, cy - 34, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 246, 238, 0.72)';
  ctx.beginPath();
  ctx.arc(cx - 28, cy + 28, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Soft lower iris bounce light
  const bounce = ctx.createRadialGradient(cx, cy + 48, 4, cx, cy + 48, 48);
  bounce.addColorStop(0, 'rgba(235, 178, 118, 0.36)');
  bounce.addColorStop(1, 'rgba(235, 178, 118, 0)');
  ctx.fillStyle = bounce;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBlushTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(226, 118, 118, 0.58)');
  grad.addColorStop(0.55, 'rgba(226, 128, 122, 0.22)');
  grad.addColorStop(1, 'rgba(226, 128, 122, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFabricTexture(baseHex: string, lineHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  for (let i = 0; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.62, 56, 48);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slightly elongate vertically into a refined oval
    y *= 1.16;

    // Gentle flattening of back side and slight forward shaping of cheeks
    if (y < 0) {
      const t = Math.min(1, Math.abs(y) / 0.72);
      // Graceful jawline taper toward chin
      const jawTaper = 1 - Math.pow(t, 1.45) * 0.34;
      x *= jawTaper;
      if (z > 0) {
        z *= 1 - t * 0.14;
      } else {
        z *= 1 - t * 0.24;
      }
      // Subtle chin tip forward projection
      if (y < -0.42 && z > 0.1) {
        const chinFactor = Math.exp(-Math.pow(x / 0.22, 2)) * Math.min(1, (-y - 0.42) / 0.26);
        z += chinFactor * 0.045;
      }
    } else {
      // Softly rounded temple width
      const t = Math.min(1, y / 0.72);
      x *= 1 - t * 0.06;
    }

    // Gentle cheekbone contour
    if (y > -0.22 && y < 0.06 && z > 0.15) {
      const cheekBump =
        Math.exp(-Math.pow((Math.abs(x) - 0.29) / 0.16, 2)) *
        Math.exp(-Math.pow((y + 0.08) / 0.14, 2));
      z += cheekBump * 0.048;
      x += Math.sign(x) * cheekBump * 0.02;
    }

    // Gentle nose/eye-socket plane indentation
    if (y > 0.02 && y < 0.22 && z > 0.25) {
      const eyeRecess =
        Math.exp(-Math.pow((Math.abs(x) - 0.205) / 0.11, 2)) *
        Math.exp(-Math.pow((y - 0.11) / 0.085, 2));
      z -= eyeRecess * 0.055;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createHairStrand(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  material: THREE.Material,
  tubularSegments = 24
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, 10, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, center);
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(t, 0.85));
    // Flatten slightly front-to-back like real silky hair ribbons
    for (let j = 0; j <= 10; j++) {
      const idx = i * 11 + j;
      v.fromBufferAttribute(pos, idx).sub(center);
      v.multiplyScalar(radius);
      v.z *= 0.65;
      v.add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createLipTube(
  points: THREE.Vector3[],
  thickness: number,
  material: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 24, 1, 10, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    curve.getPointAt(t, center);
    // Taper nicely toward mouth corners
    const taper = Math.sin(t * Math.PI);
    const r = thickness * (0.28 + 0.72 * taper);
    for (let j = 0; j <= 10; j++) {
      const idx = i * 11 + j;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r);
      v.z *= 0.78;
      v.add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

export function buildTaraAvatar(maxAnisotropy: number): TaraAvatarRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Textures
  const skinTex = track(createSkinTexture(maxAnisotropy));
  const irisTex = track(createIrisTexture(maxAnisotropy));
  const blushTex = track(createBlushTexture());
  const ivoryFabricTex = track(createFabricTexture('#F4EFE9', 'rgba(180,165,150,0.22)', maxAnisotropy));
  const roseFabricTex = track(createFabricTexture('#B45669', 'rgba(120,40,56,0.18)', maxAnisotropy));

  // Shared PBR Materials
  const skinMat = track(
    new THREE.MeshPhysicalMaterial({
      map: skinTex,
      roughness: 0.56,
      metalness: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFD9C8'),
    })
  );

  const eyelidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#DFA886'),
      roughness: 0.54,
      metalness: 0.0,
      sheen: 0.2,
      sheenColor: new THREE.Color('#FFCBB8'),
    })
  );

  const hairMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#231614'),
      roughness: 0.42,
      metalness: 0.06,
      sheen: 0.65,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#7C4E3C'),
    })
  );

  const lipMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#C45A62'),
      roughness: 0.34,
      metalness: 0.0,
      clearcoat: 0.38,
      clearcoatRoughness: 0.35,
      sheen: 0.3,
      sheenColor: new THREE.Color('#F29AA0'),
    })
  );

  const lashMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#19100E'),
      roughness: 0.7,
      metalness: 0.0,
    })
  );

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D4AE7A'),
      metalness: 0.92,
      roughness: 0.2,
    })
  );

  const ivoryTopMat = track(
    new THREE.MeshPhysicalMaterial({
      map: ivoryFabricTex,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFFFFF'),
    })
  );

  const roseWrapMat = track(
    new THREE.MeshPhysicalMaterial({
      map: roseFabricTex,
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.72,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color('#E8A0B0'),
    })
  );

  // Subtle architectural studio backdrop ring/arch
  const studioArchMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#EAE3DA'),
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const backdropRingMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C9A882'),
      metalness: 0.78,
      roughness: 0.32,
    })
  );

  // Studio curved pedestal arch behind Tara
  const archGeo = track(new THREE.CylinderGeometry(1.9, 1.9, 0.14, 64, 1, false, 0, Math.PI * 2));
  const archMesh = new THREE.Mesh(archGeo, studioArchMat);
  archMesh.rotation.x = Math.PI / 2;
  archMesh.position.set(0, 1.25, -1.65);
  archMesh.receiveShadow = true;
  root.add(archMesh);

  const archRingGeo = track(new THREE.TorusGeometry(1.93, 0.025, 16, 80));
  const archRing = new THREE.Mesh(archRingGeo, backdropRingMat);
  archRing.position.set(0, 1.25, -1.58);
  root.add(archRing);

  // Ground contact shadow plane under studio bust
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sg = sCtx.createRadialGradient(128, 128, 10, 128, 128, 118);
  sg.addColorStop(0, 'rgba(42, 28, 22, 0.30)');
  sg.addColorStop(0.55, 'rgba(42, 28, 22, 0.10)');
  sg.addColorStop(1, 'rgba(42, 28, 22, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
  const shadowGeo = track(new THREE.PlaneGeometry(3.2, 3.2));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, -0.02, 0);
  root.add(contactShadow);

  // --- TORSO, SHOULDERS & ATTIRE ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.18, 0);
  root.add(torsoGroup);

  // Sculpted upper torso/waist silhouette via LatheGeometry
  const torsoProfile = [
    new THREE.Vector2(0.0, -0.2),
    new THREE.Vector2(0.68, -0.2),
    new THREE.Vector2(0.56, 0.1),
    new THREE.Vector2(0.52, 0.42),
    new THREE.Vector2(0.62, 0.72),
    new THREE.Vector2(0.52, 0.88),
    new THREE.Vector2(0.24, 0.94),
    new THREE.Vector2(0.0, 0.94),
  ];
  const torsoGeo = track(new THREE.LatheGeometry(torsoProfile, 40));
  const torsoMesh = new THREE.Mesh(torsoGeo, ivoryTopMat);
  torsoMesh.scale.set(1.16, 1.0, 0.72);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Draped rose-terracotta cardigan / shawl shoulders
  const wrapLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.92, -0.14),
    new THREE.Vector3(-0.68, 0.80, 0.02),
    new THREE.Vector3(-0.74, 0.42, 0.16),
    new THREE.Vector3(-0.62, -0.15, 0.24),
  ]);
  torsoGroup.add(createHairStrand(wrapLeftCurve.points, 0.21, 0.26, roseWrapMat, 22));

  const wrapRightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.34, 0.92, -0.14),
    new THREE.Vector3(0.68, 0.80, 0.02),
    new THREE.Vector3(0.74, 0.42, 0.16),
    new THREE.Vector3(0.62, -0.15, 0.24),
  ]);
  torsoGroup.add(createHairStrand(wrapRightCurve.points, 0.21, 0.26, roseWrapMat, 22));

  // Upper arms blending softly into cardigan
  const armGeo = track(new THREE.CapsuleGeometry(0.18, 0.75, 10, 20));
  const leftArm = new THREE.Mesh(armGeo, roseWrapMat);
  leftArm.position.set(-0.78, 0.34, -0.02);
  leftArm.rotation.z = 0.12;
  leftArm.castShadow = true;
  torsoGroup.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, roseWrapMat);
  rightArm.position.set(0.78, 0.34, -0.02);
  rightArm.rotation.z = -0.12;
  rightArm.castShadow = true;
  torsoGroup.add(rightArm);

  // Exposed warm collarbone/chest V-neckline
  const collarGeo = track(new THREE.SphereGeometry(0.34, 28, 20));
  const collarMesh = new THREE.Mesh(collarGeo, skinMat);
  collarMesh.position.set(0, 0.89, 0.10);
  collarMesh.scale.set(1.22, 0.48, 0.76);
  torsoGroup.add(collarMesh);

  // Delicate gold chain necklace & teardrop pendant
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.96, -0.04),
    new THREE.Vector3(-0.18, 0.87, 0.23),
    new THREE.Vector3(0, 0.78, 0.36),
    new THREE.Vector3(0.18, 0.87, 0.23),
    new THREE.Vector3(0.22, 0.96, -0.04),
  ]);
  const chainGeo = track(new THREE.TubeGeometry(chainCurve, 32, 0.011, 8, false));
  const chainMesh = new THREE.Mesh(chainGeo, goldMat);
  torsoGroup.add(chainMesh);

  const pendantGeo = track(new THREE.OctahedronGeometry(0.044, 1));
  const pendantMesh = new THREE.Mesh(pendantGeo, goldMat);
  pendantMesh.position.set(0, 0.74, 0.375);
  pendantMesh.scale.set(0.78, 1.35, 0.55);
  torsoGroup.add(pendantMesh);

  // Helper to build a graceful forearm + wrist + palm + 4 fingers + thumb
  function buildHandRig(side: -1 | 1) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.72, 0.34, 0.24);
    const forearm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.115, 0.42, 8, 16)), roseWrapMat);
    forearm.position.set(0, 0.20, 0.08);
    forearm.rotation.x = -0.35;
    forearm.rotation.z = side * 0.22;
    forearm.castShadow = true;
    armPivot.add(forearm);

    const wrist = new THREE.Group();
    wrist.position.set(-side * 0.07, 0.48, 0.20);
    armPivot.add(wrist);

    const palm = new THREE.Mesh(track(new THREE.SphereGeometry(0.105, 16, 14)), skinMat);
    palm.scale.set(0.84, 1.05, 0.46);
    wrist.add(palm);

    // Thumb
    const thumb = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.022, 0.072, 6, 10)), skinMat);
    thumb.position.set(-side * 0.088, 0.015, 0.02);
    thumb.rotation.z = side * 0.65;
    wrist.add(thumb);

    // 4 fingers
    const fingerLengths = [0.095, 0.115, 0.105, 0.082];
    for (let f = 0; f < 4; f++) {
      const fg = track(new THREE.CapsuleGeometry(0.019, fingerLengths[f], 6, 10));
      const finger = new THREE.Mesh(fg, skinMat);
      const spread = (f - 1.5) * 0.036 * side;
      finger.position.set(spread, 0.125 + (f === 1 || f === 2 ? 0.012 : 0), 0.012);
      finger.rotation.z = -spread * 1.4;
      finger.rotation.x = -0.18;
      wrist.add(finger);
    }

    return { armPivot, wrist };
  }

  const leftHandRig = buildHandRig(-1);
  const rightHandRig = buildHandRig(1);
  root.add(leftHandRig.armPivot);
  root.add(rightHandRig.armPivot);

  // Subtle thinking hand group (slides up softly near chin in 'thinking' expression)
  const thinkingHandGroup = new THREE.Group();
  thinkingHandGroup.position.set(0.45, 0.55, 0.55);
  const palmGeo = track(new THREE.SphereGeometry(0.11, 18, 16));
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.scale.set(0.82, 1.05, 0.52);
  thinkingHandGroup.add(palm);
  for (let f = 0; f < 4; f++) {
    const fg = track(new THREE.CapsuleGeometry(0.021, 0.09, 6, 10));
    const finger = new THREE.Mesh(fg, skinMat);
    finger.position.set(-0.04 + f * 0.028, 0.11 - (f === 3 ? 0.02 : 0), 0.01);
    finger.rotation.z = 0.08 - f * 0.05;
    thinkingHandGroup.add(finger);
  }
  thinkingHandGroup.visible = false;
  root.add(thinkingHandGroup);

  // --- NECK ---
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.04, 0);
  root.add(neckGroup);

  const neckProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.20, 0.0),
    new THREE.Vector2(0.165, 0.14),
    new THREE.Vector2(0.155, 0.34),
    new THREE.Vector2(0.175, 0.44),
  ];
  const neckGeo = track(new THREE.LatheGeometry(neckProfile, 28));
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.y = -0.04;
  neckMesh.castShadow = true;
  neckGroup.add(neckMesh);

  // --- HEAD PIVOT ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.48, 0.03);
  neckGroup.add(headPivot);

  const headGeo = track(createSculptedHeadGeometry());
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.set(0, 0.24, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // Soft cheek blush decals (boosted on 'flirty' & 'happy')
  const blushMaterial = track(
    new THREE.MeshBasicMaterial({
      map: blushTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const blushGeo = track(new THREE.PlaneGeometry(0.28, 0.18));
  const leftBlush = new THREE.Mesh(blushGeo, blushMaterial);
  leftBlush.position.set(-0.29, 0.13, 0.50);
  leftBlush.rotation.y = -0.46;
  headPivot.add(leftBlush);

  const rightBlush = new THREE.Mesh(blushGeo, blushMaterial);
  rightBlush.position.set(0.29, 0.13, 0.50);
  rightBlush.rotation.y = 0.46;
  headPivot.add(rightBlush);

  // Delicate tiny golden bindi between eyebrows
  const bindiGeo = track(new THREE.SphereGeometry(0.017, 16, 12));
  const bindiMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#B53B4E'),
      emissive: new THREE.Color('#641925'),
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.25,
    })
  );
  const bindi = new THREE.Mesh(bindiGeo, bindiMat);
  bindi.position.set(0, 0.42, 0.585);
  bindi.scale.set(1, 1.15, 0.4);
  headPivot.add(bindi);

  // Delicate sculpted nose
  const noseBridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.30, 0.56),
    new THREE.Vector3(0, 0.21, 0.618),
    new THREE.Vector3(0, 0.135, 0.652),
  ]);
  const noseBridge = new THREE.Mesh(
    track(new THREE.TubeGeometry(noseBridgeCurve, 14, 0.036, 10, false)),
    skinMat
  );
  noseBridge.scale.set(0.92, 1, 1.1);
  headPivot.add(noseBridge);

  const noseTipGeo = track(new THREE.SphereGeometry(0.048, 18, 16));
  const noseTip = new THREE.Mesh(noseTipGeo, skinMat);
  noseTip.position.set(0, 0.13, 0.642);
  noseTip.scale.set(1.18, 0.85, 0.92);
  headPivot.add(noseTip);

  // Tiny sculpted ears + rose-gold jhumka earrings
  const earGeo = track(new THREE.SphereGeometry(0.11, 18, 16));
  const earringBellProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.052, 0.0),
    new THREE.Vector2(0.046, 0.04),
    new THREE.Vector2(0.022, 0.085),
    new THREE.Vector2(0.0, 0.105),
  ];
  const jhumkaGeo = track(new THREE.LatheGeometry(earringBellProfile, 20));
  const pearlGeo = track(new THREE.SphereGeometry(0.022, 12, 12));
  const pearlMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FAF3EC'),
      roughness: 0.18,
      clearcoat: 1.0,
    })
  );

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.57, 0.21, -0.02);
    ear.scale.set(0.42, 1.12, 0.72);
    headPivot.add(ear);

    const earringGroup = new THREE.Group();
    earringGroup.position.set(side * 0.59, 0.06, -0.01);
    const bell = new THREE.Mesh(jhumkaGeo, goldMat);
    bell.position.y = -0.11;
    earringGroup.add(bell);
    const pearl = new THREE.Mesh(pearlGeo, pearlMat);
    pearl.position.y = -0.135;
    earringGroup.add(pearl);
    const stud = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 12, 12)), goldMat);
    stud.position.y = 0.01;
    earringGroup.add(stud);
    headPivot.add(earringGroup);
  }

  // --- EXPRESSIVE EYES & BROWS ---
  const eyeballGeo = track(new THREE.SphereGeometry(0.108, 28, 24));
  const eyeMat = track(
    new THREE.MeshPhysicalMaterial({
      map: irisTex,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );

  const eyelidUpperGeo = track(
    new THREE.SphereGeometry(0.115, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)
  );
  const eyelidLowerGeo = track(
    new THREE.SphereGeometry(0.113, 24, 16, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42)
  );

  function buildEye(side: number) {
    const anchor = new THREE.Group();
    anchor.position.set(side * 0.205, 0.305, 0.485);
    anchor.rotation.y = side * 0.14;
    headPivot.add(anchor);

    const eyePivot = new THREE.Group();
    const eyeball = new THREE.Mesh(eyeballGeo, eyeMat);
    // Align texture center (+Z)
    eyeball.rotation.y = -Math.PI / 2;
    eyePivot.add(eyeball);
    anchor.add(eyePivot);

    const upperLid = new THREE.Mesh(eyelidUpperGeo, eyelidMat);
    upperLid.rotation.x = -0.78;
    anchor.add(upperLid);

    const lowerLid = new THREE.Mesh(eyelidLowerGeo, eyelidMat);
    lowerLid.rotation.x = 0.72;
    anchor.add(lowerLid);

    // Curved dark winged eyeliner / upper lash
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.095, 0.015, 0.062),
      new THREE.Vector3(0, 0.072, 0.098),
      new THREE.Vector3(side * 0.105, 0.036, 0.058),
      new THREE.Vector3(side * 0.132, 0.054, 0.036),
    ]);
    const lash = new THREE.Mesh(
      track(new THREE.TubeGeometry(lashCurve, 18, 0.0135, 8, false)),
      lashMat
    );
    anchor.add(lash);

    // Soft arched eyebrow
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.095, 0.0, 0.025),
      new THREE.Vector3(side * 0.01, 0.032, 0.045),
      new THREE.Vector3(side * 0.125, -0.008, -0.012),
    ]);
    const brow = new THREE.Mesh(
      track(new THREE.TubeGeometry(browCurve, 16, 0.0155, 8, false)),
      lashMat
    );
    brow.position.set(side * 0.21, 0.455, 0.525);
    brow.rotation.y = side * 0.14;
    headPivot.add(brow);

    return { eyePivot, upperLid, lowerLid, brow };
  }

  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // --- ARTICULATED LIP-SYNC MOUTH ---
  const mouthAnchor = new THREE.Group();
  mouthAnchor.position.set(0, 0.015, 0.558);
  headPivot.add(mouthAnchor);

  // Dark inner mouth cavity behind lips
  const cavityMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3B1318'),
      roughness: 0.9,
    })
  );
  const mouthCavity = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 18, 12)), cavityMat);
  mouthCavity.scale.set(1.15, 0.12, 0.35);
  mouthCavity.position.set(0, 0.0, -0.012);
  mouthAnchor.add(mouthCavity);

  // Soft upper teeth gleam (visible subtly when smiling or speaking)
  const teethMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FBF5F0'),
      roughness: 0.35,
    })
  );
  const teethBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.03, 0.025)), teethMat);
  teethBar.position.set(0, 0.014, 0.015);
  teethBar.scale.set(1, 0.1, 1);
  mouthAnchor.add(teethBar);

  // Upper lip with Cupid's bow
  const upperLipGroup = new THREE.Group();
  const upperLipMesh = createLipTube(
    [
      new THREE.Vector3(-0.128, -0.004, -0.012),
      new THREE.Vector3(-0.055, 0.026, 0.044),
      new THREE.Vector3(0, 0.015, 0.050),
      new THREE.Vector3(0.055, 0.026, 0.044),
      new THREE.Vector3(0.128, -0.004, -0.012),
    ],
    0.028,
    lipMat
  );
  track(upperLipMesh.geometry);
  upperLipGroup.add(upperLipMesh);
  mouthAnchor.add(upperLipGroup);

  // Fuller lower lip
  const lowerLipGroup = new THREE.Group();
  const lowerLipMesh = createLipTube(
    [
      new THREE.Vector3(-0.122, -0.004, -0.010),
      new THREE.Vector3(-0.055, -0.030, 0.040),
      new THREE.Vector3(0, -0.035, 0.046),
      new THREE.Vector3(0.055, -0.030, 0.040),
      new THREE.Vector3(0.122, -0.004, -0.010),
    ],
    0.033,
    lipMat
  );
  track(lowerLipMesh.geometry);
  lowerLipGroup.add(lowerLipMesh);
  mouthAnchor.add(lowerLipGroup);

  // --- LUSH FLOWING HAIR ---
  const hairCrownGeo = track(new THREE.SphereGeometry(0.655, 42, 32));
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.31, -0.045);
  hairCrown.scale.set(1.04, 1.13, 1.04);
  hairCrown.castShadow = true;
  headPivot.add(hairCrown);

  // Swept front bangs framing forehead gently
  const bang1 = createHairStrand(
    [
      new THREE.Vector3(-0.08, 0.90, 0.24),
      new THREE.Vector3(-0.28, 0.72, 0.50),
      new THREE.Vector3(-0.46, 0.44, 0.50),
      new THREE.Vector3(-0.56, 0.14, 0.38),
    ],
    0.16,
    0.065,
    hairMat
  );
  track(bang1.geometry);
  headPivot.add(bang1);

  const bang2 = createHairStrand(
    [
      new THREE.Vector3(-0.02, 0.91, 0.28),
      new THREE.Vector3(0.24, 0.74, 0.50),
      new THREE.Vector3(0.45, 0.46, 0.50),
      new THREE.Vector3(0.56, 0.16, 0.38),
    ],
    0.17,
    0.065,
    hairMat
  );
  track(bang2.geometry);
  headPivot.add(bang2);

  // Delicate champagne-gold hair clip on left temple
  const clipGeo = track(new THREE.BoxGeometry(0.14, 0.024, 0.028));
  const clip = new THREE.Mesh(clipGeo, goldMat);
  clip.position.set(-0.40, 0.57, 0.52);
  clip.rotation.set(0.12, -0.62, 0.38);
  headPivot.add(clip);

  // Left flowing shoulder locks
  const leftHairLocks = new THREE.Group();
  headPivot.add(leftHairLocks);
  for (let i = 0; i < 4; i++) {
    const zOff = 0.28 - i * 0.16;
    const xOff = -0.50 - (i % 2) * 0.07;
    const strand = createHairStrand(
      [
        new THREE.Vector3(xOff * 0.72, 0.72, zOff * 0.55),
        new THREE.Vector3(xOff * 1.12, 0.32, zOff),
        new THREE.Vector3(xOff * 1.24, -0.18, zOff - 0.04),
        new THREE.Vector3(xOff * 1.08, -0.68, zOff + 0.04),
      ],
      0.165,
      0.09,
      hairMat
    );
    track(strand.geometry);
    leftHairLocks.add(strand);
  }

  // Right flowing shoulder locks
  const rightHairLocks = new THREE.Group();
  headPivot.add(rightHairLocks);
  for (let i = 0; i < 4; i++) {
    const zOff = 0.28 - i * 0.16;
    const xOff = 0.50 + (i % 2) * 0.07;
    const strand = createHairStrand(
      [
        new THREE.Vector3(xOff * 0.72, 0.72, zOff * 0.55),
        new THREE.Vector3(xOff * 1.12, 0.32, zOff),
        new THREE.Vector3(xOff * 1.24, -0.18, zOff - 0.04),
        new THREE.Vector3(xOff * 1.08, -0.68, zOff + 0.04),
      ],
      0.165,
      0.09,
      hairMat
    );
    track(strand.geometry);
    rightHairLocks.add(strand);
  }

  // Full silky back hair cascading over shoulders
  const backHairGroup = new THREE.Group();
  headPivot.add(backHairGroup);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.165;
    const strand = createHairStrand(
      [
        new THREE.Vector3(x * 0.65, 0.78, -0.34),
        new THREE.Vector3(x * 1.05, 0.30, -0.58 - Math.abs(i) * 0.015),
        new THREE.Vector3(x * 1.18, -0.30, -0.55),
        new THREE.Vector3(x * 1.04, -0.88, -0.44),
      ],
      0.20,
      0.12,
      hairMat
    );
    track(strand.geometry);
    backHairGroup.add(strand);
  }

  // Animation state (zero GC in loop)
  let blinkTimer = 2.6;
  let blinkPhase = 0;
  let curHeadX = 0;
  let curHeadY = 0;
  let curHeadZ = 0;
  let curLeftLid = -0.84;
  let curRightLid = -0.84;
  let curBrowY = 0.455;
  let curLeftBrowZ = 0;
  let curRightBrowZ = 0;
  let curSmile = 0.18;
  let curMouthOpen = 0;
  let curMouthWidth = 1.0;
  let curBlush = 0.42;
  let curEyeX = 0;
  let curEyeY = 0;
  let curHandY = 0.55;

  let curLeftHandY = 0.18;
  let curRightHandY = 0.18;

  const update = (
    delta: number,
    elapsed: number,
    expression: AvatarExpression,
    lipSync: LipSyncState,
    pointerX: number,
    pointerY: number,
    isSpeaking: boolean,
    isSleeping = false
  ) => {
    const dt = Math.min(delta, 0.05);

    // Subtle organic breathing on torso & neck
    const breath = Math.sin(elapsed * 1.7);
    torsoGroup.position.y = 0.18 + breath * 0.014;
    torsoGroup.scale.set(1 + breath * 0.008, 1 + breath * 0.006, 1 + breath * 0.012);
    neckGroup.position.y = 1.04 + breath * 0.014;

    // Expression target poses
    let targetHeadX = -pointerY * 0.13 + Math.sin(elapsed * 0.8) * 0.025;
    let targetHeadY = pointerX * 0.22 + Math.sin(elapsed * 0.55) * 0.03;
    let targetHeadZ = Math.sin(elapsed * 0.65) * 0.022;
    let targetLeftLid = -0.84;
    let targetRightLid = -0.84;
    let targetBrowY = 0.455;
    let targetLeftBrowZ = -0.04;
    let targetRightBrowZ = 0.04;
    let targetSmile = 0.20;
    let targetBlush = 0.42;
    let targetHandVisible = false;
    let targetHandY = 0.42;

    if (expression === 'happy') {
      targetHeadZ += 0.05;
      targetHeadX -= 0.03;
      targetSmile = 0.58;
      targetBrowY = 0.482;
      targetLeftLid = -0.78;
      targetRightLid = -0.78;
      targetBlush = 0.62;
    } else if (expression === 'flirty') {
      targetHeadZ -= 0.11;
      targetHeadY += 0.09;
      targetSmile = 0.46;
      targetBrowY = 0.478;
      targetLeftBrowZ = -0.14;
      targetRightBrowZ = 0.09;
      targetBlush = 0.82;
      // Charming periodic wink on right eye
      const winkCycle = elapsed % 3.8;
      if (winkCycle > 1.2 && winkCycle < 1.58) {
        targetRightLid = -0.12;
      }
    } else if (expression === 'caring') {
      targetHeadZ += 0.10;
      targetHeadX += 0.05;
      targetSmile = 0.32;
      targetBrowY = 0.468;
      targetLeftBrowZ = 0.11;
      targetRightBrowZ = -0.11;
      targetBlush = 0.54;
    } else if (expression === 'thinking') {
      targetHeadY -= 0.12;
      targetHeadX -= 0.06;
      targetHeadZ += 0.07;
      targetSmile = 0.0;
      targetBrowY = 0.47;
      targetLeftBrowZ = -0.09;
      targetRightBrowZ = 0.05;
      targetHandVisible = true;
      targetHandY = 1.38;
    } else if (expression === 'listening') {
      targetHeadX += 0.04;
      targetHeadZ += Math.sin(elapsed * 1.4) * 0.04;
      targetSmile = 0.24;
      targetBrowY = 0.48;
      targetLeftLid = -0.92;
      targetRightLid = -0.92;
    } else if (expression === 'surprised') {
      targetHeadX -= 0.08;
      targetBrowY = 0.515;
      targetLeftLid = -1.04;
      targetRightLid = -1.04;
      targetSmile = 0.08;
      targetBlush = 0.52;
    }

    // Peaceful standby sleep mode before "Hey Tara" wakes her up
    if (isSleeping) {
      targetHeadX = 0.14 + Math.sin(elapsed * 0.65) * 0.02;
      targetHeadY = 0;
      targetHeadZ = -0.09 + Math.sin(elapsed * 0.5) * 0.015;
      targetLeftLid = -0.05;
      targetRightLid = -0.05;
      targetSmile = 0.08;
      targetHandVisible = false;
    } else if (isSpeaking) {
      // Natural head cadence when speaking
      targetHeadX += Math.sin(elapsed * 4.4) * 0.032 + lipSync.open * 0.05;
      targetHeadZ += Math.sin(elapsed * 2.1) * 0.038;
    }

    // Automatic soft eye blink
    blinkTimer -= dt;
    if (blinkTimer <= 0 && blinkPhase <= 0) {
      blinkPhase = 0.18;
      blinkTimer = 2.6 + Math.random() * 2.8;
    }
    let blinkOffset = 0;
    if (blinkPhase > 0) {
      blinkPhase -= dt;
      const p = 1 - Math.abs(blinkPhase - 0.09) / 0.09;
      blinkOffset = Math.max(0, p) * 0.85;
    }

    // Smooth exponential damping
    curHeadX = THREE.MathUtils.damp(curHeadX, targetHeadX, 5.5, dt);
    curHeadY = THREE.MathUtils.damp(curHeadY, targetHeadY, 5.0, dt);
    curHeadZ = THREE.MathUtils.damp(curHeadZ, targetHeadZ, 4.5, dt);

    headPivot.rotation.set(curHeadX, curHeadY, curHeadZ);

    curLeftLid = THREE.MathUtils.damp(curLeftLid, targetLeftLid + blinkOffset, 18, dt);
    curRightLid = THREE.MathUtils.damp(curRightLid, targetRightLid + blinkOffset, 18, dt);
    leftEye.upperLid.rotation.x = curLeftLid;
    rightEye.upperLid.rotation.x = curRightLid;

    // Eye gaze tracking cursor (looks slightly upward in thinking)
    const gx = expression === 'thinking' ? 0.14 : pointerX * 0.16;
    const gy = expression === 'thinking' ? -0.14 : -pointerY * 0.12;
    curEyeX = THREE.MathUtils.damp(curEyeX, gy, 10, dt);
    curEyeY = THREE.MathUtils.damp(curEyeY, gx, 10, dt);
    leftEye.eyePivot.rotation.set(curEyeX, curEyeY, 0);
    rightEye.eyePivot.rotation.set(curEyeX, curEyeY, 0);

    // Lower lid subtle smile squint
    const squint = Math.max(0, targetSmile * 0.45);
    leftEye.lowerLid.rotation.x = 0.72 - squint;
    rightEye.lowerLid.rotation.x = 0.72 - squint;

    // Brows
    curBrowY = THREE.MathUtils.damp(curBrowY, targetBrowY, 8, dt);
    curLeftBrowZ = THREE.MathUtils.damp(curLeftBrowZ, targetLeftBrowZ, 8, dt);
    curRightBrowZ = THREE.MathUtils.damp(curRightBrowZ, targetRightBrowZ, 8, dt);
    leftEye.brow.position.y = curBrowY;
    rightEye.brow.position.y = curBrowY;
    leftEye.brow.rotation.z = curLeftBrowZ;
    rightEye.brow.rotation.z = curRightBrowZ;

    // Lip-sync driven mouth
    const desiredOpen =
      expression === 'surprised' && !isSpeaking
        ? 0.48
        : isSpeaking
          ? Math.max(0.06, lipSync.open)
          : 0.0;
    const desiredWidth = isSpeaking
      ? 0.94 + lipSync.width * 0.24 - lipSync.round * 0.22
      : 0.96 + targetSmile * 0.24;

    curMouthOpen = THREE.MathUtils.damp(curMouthOpen, desiredOpen, 22, dt);
    curMouthWidth = THREE.MathUtils.damp(curMouthWidth, desiredWidth, 14, dt);
    curSmile = THREE.MathUtils.damp(curSmile, targetSmile, 8, dt);

    upperLipGroup.position.y = curMouthOpen * 0.022 + curSmile * 0.008;
    upperLipGroup.scale.set(curMouthWidth, 1 + curMouthOpen * 0.14, 1);
    lowerLipGroup.position.y = -curMouthOpen * 0.062 - curSmile * 0.004;
    lowerLipGroup.scale.set(curMouthWidth, 1 + curMouthOpen * 0.18, 1);
    // Gentle smile arc corner lift
    upperLipGroup.rotation.z = 0;
    lowerLipGroup.rotation.x = curMouthOpen * 0.14;

    mouthCavity.scale.set(
      1.05 * curMouthWidth,
      0.08 + curMouthOpen * 0.56,
      0.32
    );
    mouthCavity.position.y = -curMouthOpen * 0.02;
    mouthCavity.visible = curMouthOpen > 0.04 || curSmile > 0.35;

    teethBar.scale.set(curMouthWidth * 0.95, curMouthOpen > 0.08 ? 0.92 : curSmile > 0.4 ? 0.55 : 0.05, 1);
    teethBar.position.y = 0.012 + curMouthOpen * 0.006;

    // Blush intensity
    curBlush = THREE.MathUtils.damp(curBlush, targetBlush, 4, dt);
    blushMaterial.opacity = curBlush;

    // Subtle secondary sway on hair locks
    leftHairLocks.rotation.z = -curHeadZ * 0.45 + Math.sin(elapsed * 1.1) * 0.015;
    rightHairLocks.rotation.z = -curHeadZ * 0.45 - Math.sin(elapsed * 1.1 + 0.6) * 0.015;
    backHairGroup.rotation.x = -curHeadX * 0.32 + breath * 0.008;

    // Expressive dual talking hand gestures synchronized with speech energy
    const tLeftY = isSleeping
      ? 0.02
      : isSpeaking
        ? 0.42 + Math.sin(elapsed * 3.8) * 0.11 + lipSync.energy * 0.18
        : expression === 'happy' || expression === 'flirty'
          ? 0.34 + Math.sin(elapsed * 2.2) * 0.05
          : 0.14 + breath * 0.02;
    const tRightY = isSleeping
      ? 0.02
      : expression === 'thinking'
        ? 0.06
        : isSpeaking
          ? 0.46 + Math.cos(elapsed * 4.3) * 0.12 + lipSync.energy * 0.22
          : expression === 'happy'
            ? 0.52 + Math.sin(elapsed * 5.0) * 0.08
            : 0.14 - breath * 0.02;

    curLeftHandY = THREE.MathUtils.damp(curLeftHandY, tLeftY, 6.5, dt);
    curRightHandY = THREE.MathUtils.damp(curRightHandY, tRightY, 6.5, dt);

    leftHandRig.armPivot.position.y = curLeftHandY;
    leftHandRig.armPivot.rotation.z = isSpeaking ? 0.12 + Math.sin(elapsed * 3.1) * 0.14 : 0.06;
    leftHandRig.wrist.rotation.x = isSpeaking ? Math.sin(elapsed * 5.2) * 0.28 : 0.05;

    rightHandRig.armPivot.position.y = curRightHandY;
    rightHandRig.armPivot.rotation.z = isSpeaking
      ? -0.12 - Math.cos(elapsed * 3.5) * 0.15
      : expression === 'happy'
        ? -0.22 + Math.sin(elapsed * 6.2) * 0.16
        : -0.06;
    rightHandRig.wrist.rotation.z = expression === 'happy' ? Math.sin(elapsed * 6.8) * 0.28 : 0;
    rightHandRig.wrist.rotation.x = isSpeaking ? Math.cos(elapsed * 4.8) * 0.28 : 0.05;

    // Thinking hand smooth slide
    curHandY = THREE.MathUtils.damp(curHandY, targetHandY, 6, dt);
    thinkingHandGroup.position.y = curHandY;
    thinkingHandGroup.visible = targetHandVisible || curHandY > 0.85;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    root,
    headPivot,
    neckGroup,
    leftEyePivot: leftEye.eyePivot,
    rightEyePivot: rightEye.eyePivot,
    leftEyelidUpper: leftEye.upperLid,
    rightEyelidUpper: rightEye.upperLid,
    leftEyelidLower: leftEye.lowerLid,
    rightEyelidLower: rightEye.lowerLid,
    leftBrow: leftEye.brow,
    rightBrow: rightEye.brow,
    upperLipGroup,
    lowerLipGroup,
    mouthCavity,
    teethBar,
    leftHairLocks,
    rightHairLocks,
    backHairGroup,
    torsoGroup,
    thinkingHandGroup,
    blushMaterial,
    studioArchMat,
    backdropRingMat,
    dispose,
    update,
  };
}
