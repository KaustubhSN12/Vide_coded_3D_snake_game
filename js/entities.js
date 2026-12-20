import * as THREE from 'three';
import {
  BOARD_TOP_Y,
  DICE_POSITION,
  LADDERS,
  SNAKES,
  tileToWorld,
} from './constants.js';
import { createDiceFaceTexture, createFaceTexture, createSnakeSkinTexture } from './textures.js';

/**
 * Builds a tapered organic TubeGeometry along a CatmullRomCurve3.
 * Radius is thick near the neck/mid-body and tapers sleekly toward the tail.
 */
function buildTaperedSnakeGeometry(curve, tubularSegments = 72, radialSegments = 14, maxRadius = 0.19) {
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1.0, radialSegments, false);
  const posAttr = geo.attributes.position;
  const ringVerts = radialSegments + 1;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments; // 0 = head, 1 = tail
    curve.getPointAt(t, center);

    // Sculpted silhouette: slender neck, plump mid-body, gracefully tapered tail
    let r;
    if (t < 0.08) {
      r = maxRadius * (0.76 + (t / 0.08) * 0.24);
    } else if (t < 0.55) {
      r = maxRadius * (1.0 - (t - 0.08) * 0.18);
    } else {
      const k = (t - 0.55) / 0.45;
      r = maxRadius * (0.915 * Math.pow(1 - k, 1.05) + 0.075);
    }

    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      v.fromBufferAttribute(posAttr, idx).sub(center).multiplyScalar(r).add(center);
      posAttr.setXYZ(idx, v.x, v.y, v.z);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates all 8 stylized 3D snakes with winding arches, patterned skin,
 * sculpted heads, slit-pupil eyes, and animated forked tongues.
 */
export function createSnakes(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const snakeData = [];

  SNAKES.forEach((def, idx) => {
    const head = tileToWorld(def.start);
    const tail = tileToWorld(def.end);
    const startV = new THREE.Vector3(head.x, BOARD_TOP_Y + 0.28, head.z);
    const endV = new THREE.Vector3(tail.x, BOARD_TOP_Y + 0.1, tail.z);

    const delta = new THREE.Vector3().subVectors(endV, startV);
    const horizDist = Math.hypot(delta.x, delta.z);
    const dir = new THREE.Vector3(delta.x, 0, delta.z).normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x);
    const sideSign = idx % 2 === 0 ? 1 : -1;

    // Create playful sinuous S-curve points arching above the board tiles
    const pts = [];
    const numWaves = Math.min(4, Math.max(2, Math.round(horizDist / 2.2)));
    const amp = Math.min(0.85, 0.42 + horizDist * 0.075);
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const base = new THREE.Vector3().lerpVectors(startV, endV, t);
      const env = Math.sin(t * Math.PI);
      const sway = Math.sin(t * Math.PI * numWaves) * amp * sideSign * (0.35 + 0.65 * env);
      const lift = 0.08 + Math.sin(t * Math.PI) * (0.28 + (idx % 3) * 0.06);
      base.addScaledVector(perp, sway);
      base.y = BOARD_TOP_Y + (s === 0 ? 0.34 : s === steps ? 0.11 : 0.19 + lift * 0.65);
      pts.push(base);
    }

    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    const skinTex = createSnakeSkinTexture(def.primary, def.secondary, def.pattern);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      roughness: 0.3,
      metalness: 0.08,
    });

    const maxRadius = def.start === 99 ? 0.21 : 0.17;
    const bodyGeo = buildTaperedSnakeGeometry(curve, 68, 14, maxRadius);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Sculpted cobra-hood medallion head showcasing the custom face portrait
    const headGroup = new THREE.Group();
    const headPos = curve.getPointAt(0);
    const faceRadius = def.start === 99 ? 0.56 : 0.46;
    const headCenterY = headPos.y + faceRadius * 0.62;
    headGroup.position.set(headPos.x, headCenterY, headPos.z);

    // Chunky colored 3D cobra-hood backing disc
    const hoodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.primary),
      roughness: 0.28,
      metalness: 0.14,
    });
    const hoodRimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.secondary),
      roughness: 0.25,
      metalness: 0.22,
    });

    const backing = new THREE.Mesh(
      new THREE.CylinderGeometry(faceRadius * 1.07, faceRadius * 1.07, 0.16, 32),
      hoodMat
    );
    backing.rotation.x = Math.PI / 2;
    backing.castShadow = true;
    backing.receiveShadow = true;
    headGroup.add(backing);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(faceRadius * 1.03, 0.052, 12, 32),
      hoodRimMat
    );
    rim.position.z = 0.05;
    headGroup.add(rim);

    // High-contrast circular face portrait on the front (and back for rear orbits)
    const faceTex = createFaceTexture(def.secondary);
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });

    const frontFace = new THREE.Mesh(new THREE.CircleGeometry(faceRadius * 0.99, 32), faceMat);
    frontFace.position.z = 0.095;
    headGroup.add(frontFace);

    const backFace = new THREE.Mesh(new THREE.CircleGeometry(faceRadius * 0.99, 32), faceMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -0.095;
    headGroup.add(backFace);

    // Playful flickering forked crimson tongue darting from beneath the chin
    const tongueGroup = new THREE.Group();
    const tongueMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018, 0.28), tongueMat);
    stem.position.z = 0.14;
    tongueGroup.add(stem);

    for (const fx of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.15), tongueMat);
      fork.position.set(fx * 0.048, 0, 0.31);
      fork.rotation.y = fx * 0.48;
      tongueGroup.add(fork);
    }
    tongueGroup.position.set(0, -faceRadius * 0.72, 0.12);
    tongueGroup.rotation.x = 0.38;
    headGroup.add(tongueGroup);

    group.add(headGroup);

    // Subtle colored warning ring under the snake's head tile
    const badgeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.44, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(def.primary),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    badgeRing.rotation.x = -Math.PI / 2;
    badgeRing.position.set(head.x, BOARD_TOP_Y + 0.012, head.z);
    group.add(badgeRing);

    snakeData.push({
      def,
      curve,
      headGroup,
      headBaseY: headCenterY,
      tongueGroup,
      phase: idx * 0.9,
    });
  });

  return { group, snakeData };
}

/**
 * Creates all 8 brightly painted 3D ladders with twin curved rails,
 * beveled cylindrical rungs, and brass tile mounting caps.
 */
export function createLadders(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const ladderData = [];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.28,
    metalness: 0.8,
  });

  LADDERS.forEach((def, idx) => {
    const startP = tileToWorld(def.start);
    const endP = tileToWorld(def.end);
    const p0 = new THREE.Vector3(startP.x, BOARD_TOP_Y + 0.06, startP.z);
    const p1 = new THREE.Vector3(endP.x, BOARD_TOP_Y + 0.06, endP.z);
    const mid = new THREE.Vector3().lerpVectors(p0, p1, 0.5);
    const dist = p0.distanceTo(p1);
    mid.y = BOARD_TOP_Y + 0.34 + Math.min(0.45, dist * 0.08);

    const centerCurve = new THREE.CatmullRomCurve3([p0, mid, p1]);
    const horiz = new THREE.Vector3().subVectors(p1, p0);
    horiz.y = 0;
    horiz.normalize();
    const perp = new THREE.Vector3(-horiz.z, 0, horiz.x);
    const halfWidth = 0.23;

    const railMat = new THREE.MeshStandardMaterial({
      color: def.railColor,
      roughness: 0.28,
      metalness: 0.14,
    });
    const rungMat = new THREE.MeshStandardMaterial({
      color: def.rungColor,
      roughness: 0.35,
      metalness: 0.08,
    });

    // Twin side rails
    for (const side of [-1, 1]) {
      const rPts = [
        p0.clone().addScaledVector(perp, side * halfWidth),
        mid.clone().addScaledVector(perp, side * halfWidth),
        p1.clone().addScaledVector(perp, side * halfWidth),
      ];
      const railCurve = new THREE.CatmullRomCurve3(rPts);
      const railGeo = new THREE.TubeGeometry(railCurve, 28, 0.052, 10, false);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);

      // Brass anchor caps at top and bottom of rails
      for (const anchorPt of [rPts[0], rPts[2]]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), brassMat);
        cap.position.copy(anchorPt);
        cap.castShadow = true;
        group.add(cap);
      }
    }

    // Evenly spaced rungs oriented cleanly between both rails
    const rungCount = Math.max(4, Math.round(dist / 0.56));
    const rungGeo = new THREE.CylinderGeometry(0.036, 0.036, halfWidth * 2, 10);
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 1; i <= rungCount; i++) {
      const t = i / (rungCount + 1);
      const center = centerCurve.getPointAt(t);
      const rung = new THREE.Mesh(rungGeo, rungMat);
      rung.position.copy(center);
      rung.quaternion.setFromUnitVectors(up, perp);
      rung.castShadow = true;
      rung.receiveShadow = true;
      group.add(rung);
    }

    // Glowing emerald ring under ladder base tile
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.44, 24),
      new THREE.MeshBasicMaterial({
        color: def.railColor,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.set(startP.x, BOARD_TOP_Y + 0.012, startP.z);
    group.add(baseRing);

    ladderData.push({ def, curve: centerCurve, index: idx });
  });

  return { group, ladderData };
}

/**
 * Creates a chunky, glossy sculpted 3D pawn figurine using LatheGeometry.
 */
export function createPawn(colorHex) {
  const group = new THREE.Group();

  const points = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.25, 0.06),
    new THREE.Vector2(0.2, 0.14),
    new THREE.Vector2(0.14, 0.24),
    new THREE.Vector2(0.11, 0.42),
    new THREE.Vector2(0.16, 0.48),
    new THREE.Vector2(0.09, 0.53),
    new THREE.Vector2(0.01, 0.55),
  ];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.2,
    metalness: 0.12,
  });

  const body = new THREE.Mesh(new THREE.LatheGeometry(points, 24), bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), bodyMat);
  head.position.y = 0.64;
  head.castShadow = true;
  group.add(head);

  // Gleaming golden collar trim
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    roughness: 0.25,
    metalness: 0.78,
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.024, 8, 20), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.48;
  group.add(collar);

  // Active turn floating halo ring underneath the pawn
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.34, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.025;
  halo.visible = false;
  group.add(halo);

  group.userData.halo = halo;
  group.userData.bodyMat = bodyMat;
  return group;
}

/**
 * Face rotations that bring pip value 1..6 straight to the top (+Y).
 */
export const DICE_FACE_ROTATIONS = {
  1: { x: 0, y: 0, z: 0 },
  2: { x: -Math.PI / 2, y: 0, z: 0 },
  3: { x: 0, y: 0, z: Math.PI / 2 },
  4: { x: 0, y: 0, z: -Math.PI / 2 },
  5: { x: Math.PI / 2, y: 0, z: 0 },
  6: { x: Math.PI, y: 0, z: 0 },
};

/**
 * Creates the interactive tactile 3D die resting in the side dice tray.
 */
export function createDice(scene) {
  const faceOrder = [3, 4, 1, 6, 2, 5]; // +X, -X, +Y, -Y, +Z, -Z
  const mats = faceOrder.map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: createDiceFaceTexture(v),
        roughness: 0.22,
        metalness: 0.06,
      })
  );

  const size = 0.84;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats);
  mesh.position.set(DICE_POSITION.x, DICE_POSITION.y + 0.03, DICE_POSITION.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'TbonesaapDice';

  // Soft hover ring inside the felt tray
  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.82, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    })
  );
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.set(DICE_POSITION.x, 0.04, DICE_POSITION.z);
  scene.add(hoverRing);

  scene.add(mesh);
  return { mesh, hoverRing };
}

/**
 * Lightweight 3D particle burst & confetti system for juicy tactile feedback.
 */
export function createEffectsSystem(scene) {
  const particles = [];
  const geo = new THREE.BoxGeometry(0.11, 0.11, 0.04);
  const dotGeo = new THREE.SphereGeometry(0.06, 8, 8);

  function spawnBurst(position, color = 0xffd166, count = 14, speed = 2.6, upBias = 2.4) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(dotGeo, mat);
      m.position.copy(position);
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * speed;
      particles.push({
        mesh: m,
        vx: Math.cos(a) * r,
        vy: upBias + Math.random() * 2.2,
        vz: Math.sin(a) * r,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: 9.2,
      });
      scene.add(m);
    }
  }

  function spawnConfetti(origin, count = 90) {
    const colors = [0xff4d6d, 0xffbe0b, 0x2ec4b6, 0x3a86ff, 0x8338ec, 0x22c55e, 0xffffff];
    for (let i = 0; i < count; i++) {
      const c = colors[i % colors.length];
      const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(origin.x + (Math.random() - 0.5) * 0.8, origin.y + 0.5, origin.z + (Math.random() - 0.5) * 0.8);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.5;
      particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 4.5 + Math.random() * 4.8,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
        gravity: 5.2,
      });
      scene.add(m);
    }
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      const progress = p.life / p.maxLife;
      p.mesh.material.opacity = Math.max(0, 1 - progress * progress);
      if (progress > 0.7) {
        const s = 1 - (progress - 0.7) / 0.3;
        p.mesh.scale.setScalar(Math.max(0.01, s));
      }
    }
  }

  return { spawnBurst, spawnConfetti, update };
}
