import * as THREE from 'three';
import {
  BOARD_SPAN,
  BOARD_TOP_Y,
  DICE_POSITION,
  TILE_COUNT,
  TILE_HEIGHT,
  TILE_SIZE,
  tileToWorld,
} from './constants.js';
import {
  createNameplateTexture,
  createSkyTexture,
  createTileTexture,
  createWoodTexture,
} from './textures.js';

/**
 * Builds the 3D wooden game board, colorful tiles, golden nameplate,
 * victory trophy pedestal on tile 100, floating sky clouds, and dice tray.
 */
export function buildBoardEnvironment(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // Atmospheric gradient sky dome
  const skyGeo = new THREE.SphereGeometry(95, 24, 18);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(),
    side: THREE.BackSide,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Decorative floating clouds around the horizon
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    emissive: 0xfff7ed,
    emissiveIntensity: 0.22,
  });

  const cloudSpots = [
    [-16, 4.5, -18, 1.3],
    [18, 6.2, -16, 1.5],
    [-20, -2.5, 4, 1.1],
    [22, 1.5, 10, 1.2],
    [0, 8.5, -24, 1.8],
    [-10, -4.5, 18, 1.25],
    [12, -5.2, -12, 1.4],
  ];

  cloudSpots.forEach(([x, y, z, s], i) => {
    const cloud = new THREE.Group();
    const puffs = [
      [0, 0, 0, 1.15],
      [-1.1, -0.18, 0.15, 0.85],
      [1.15, -0.22, -0.1, 0.9],
      [0.35, 0.45, -0.15, 0.72],
    ];
    puffs.forEach(([px, py, pz, r]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(1.25, 0.78, 0.95);
      cloud.add(m);
    });
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(s);
    cloud.userData = { baseY: y, phase: i * 1.15, baseX: x };
    clouds.push(cloud);
    scene.add(cloud);
  });

  // Soft sunlit floating island pedestal underneath the wooden board
  const islandGeo = new THREE.CylinderGeometry(BOARD_SPAN * 0.79, BOARD_SPAN * 0.56, 1.35, 32);
  const islandMat = new THREE.MeshStandardMaterial({
    color: 0x38b27c,
    roughness: 0.78,
    metalness: 0.04,
  });
  const island = new THREE.Mesh(islandGeo, islandMat);
  island.position.y = -1.25;
  island.receiveShadow = true;
  root.add(island);

  // Earthy tapered underside rock for floating-island depth
  const rockGeo = new THREE.CylinderGeometry(BOARD_SPAN * 0.55, 2.2, 2.3, 20);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x9c6644,
    roughness: 0.92,
  });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.position.y = -3.05;
  root.add(rock);

  // Decorative miniature stylized trees & shrubs on the island rim
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7f4f24, roughness: 0.85 });
  const leafPalette = [0x16a34a, 0x22c55e, 0x10b981, 0x84cc16];
  const decoPositions = [
    [-7.1, -0.58, -5.8, 0.95],
    [-7.4, -0.58, -4.3, 0.65],
    [7.2, -0.58, -5.4, 1.05],
    [7.6, -0.58, -3.7, 0.7],
    [-7.3, -0.58, 4.9, 0.85],
    [7.4, -0.58, 5.2, 0.9],
  ];
  decoPositions.forEach(([x, y, z, s], idx) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.65, 8), trunkMat);
    trunk.position.y = 0.32;
    trunk.castShadow = true;
    tree.add(trunk);
    const leafMat = new THREE.MeshStandardMaterial({
      color: leafPalette[idx % leafPalette.length],
      roughness: 0.65,
    });
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), leafMat);
    canopy.position.y = 0.85;
    canopy.castShadow = true;
    tree.add(canopy);
    tree.position.set(x, y, z);
    tree.scale.setScalar(s);
    root.add(tree);
  });

  // Main wooden recessed tray holding the 100 tiles
  const woodTex = createWoodTexture();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.45,
    metalness: 0.08,
  });
  const frameDarkMat = new THREE.MeshStandardMaterial({
    color: 0x5c2e14,
    roughness: 0.42,
    metalness: 0.1,
  });

  const baseSize = BOARD_SPAN + 0.92;
  const boardBase = new THREE.Mesh(new THREE.BoxGeometry(baseSize, 0.62, baseSize), woodMat);
  boardBase.position.y = -0.31;
  boardBase.receiveShadow = true;
  boardBase.castShadow = true;
  root.add(boardBase);

  // Raised wooden border rails around the tile field
  const rimThickness = 0.46;
  const rimHeight = 0.34;
  const rimY = rimHeight / 2;
  const halfInner = BOARD_SPAN / 2 + rimThickness / 2 + 0.04;

  const hRimGeo = new THREE.BoxGeometry(BOARD_SPAN + rimThickness * 2 + 0.08, rimHeight, rimThickness);
  const vRimGeo = new THREE.BoxGeometry(rimThickness, rimHeight, BOARD_SPAN + 0.08);

  const northRim = new THREE.Mesh(hRimGeo, frameDarkMat);
  northRim.position.set(0, rimY, -halfInner);
  northRim.castShadow = true;
  northRim.receiveShadow = true;
  root.add(northRim);

  const southRim = new THREE.Mesh(hRimGeo, frameDarkMat);
  southRim.position.set(0, rimY, halfInner);
  southRim.castShadow = true;
  southRim.receiveShadow = true;
  root.add(southRim);

  const westRim = new THREE.Mesh(vRimGeo, frameDarkMat);
  westRim.position.set(-halfInner, rimY, 0);
  westRim.castShadow = true;
  westRim.receiveShadow = true;
  root.add(westRim);

  const eastRim = new THREE.Mesh(vRimGeo, frameDarkMat);
  eastRim.position.set(halfInner, rimY, 0);
  eastRim.castShadow = true;
  eastRim.receiveShadow = true;
  root.add(eastRim);

  // Brass corner studs
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.82,
  });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 16), brassMat);
      stud.position.set(sx * halfInner, rimHeight + 0.05, sz * halfInner);
      stud.castShadow = true;
      root.add(stud);
    }
  }

  // Golden embossed TBONESAAP nameplate mounted on the front face
  const plateMat = new THREE.MeshStandardMaterial({
    map: createNameplateTexture(),
    roughness: 0.3,
    metalness: 0.55,
  });
  const nameplate = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.58, 0.08), plateMat);
  nameplate.position.set(0, 0.02, halfInner + rimThickness / 2 + 0.03);
  nameplate.castShadow = true;
  root.add(nameplate);

  // Create the 100 vibrant painted tiles
  const sideMat = new THREE.MeshStandardMaterial({
    color: 0xf5e6c8,
    roughness: 0.55,
    metalness: 0.04,
  });
  const tileGeo = new THREE.BoxGeometry(TILE_SIZE, TILE_HEIGHT, TILE_SIZE);

  for (let n = 1; n <= TILE_COUNT; n++) {
    const pos = tileToWorld(n);
    const topMat = new THREE.MeshStandardMaterial({
      map: createTileTexture(n),
      roughness: 0.34,
      metalness: 0.05,
    });
    const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
    const tile = new THREE.Mesh(tileGeo, mats);
    tile.position.set(pos.x, TILE_HEIGHT / 2, pos.z);
    tile.receiveShadow = true;
    root.add(tile);
  }

  // Floating miniature golden crown above Tile 100
  const crownPos = tileToWorld(100);
  const crownGroup = new THREE.Group();
  const crownBase = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 10, 20), brassMat);
  crownBase.rotation.x = Math.PI / 2;
  crownGroup.add(crownBase);

  const jewelMat = new THREE.MeshStandardMaterial({
    color: 0xff4d6d,
    emissive: 0xff2a55,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.4,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 8), brassMat);
    spike.position.set(Math.cos(a) * 0.27, 0.14, Math.sin(a) * 0.27);
    crownGroup.add(spike);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), jewelMat);
    tip.position.set(Math.cos(a) * 0.27, 0.29, Math.sin(a) * 0.27);
    crownGroup.add(tip);
  }
  crownGroup.position.set(crownPos.x, BOARD_TOP_Y + 0.95, crownPos.z);
  root.add(crownGroup);

  // Subtle glowing golden halo ring on Tile 1 START
  const startPos = tileToWorld(1);
  const startRing = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.48, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  startRing.rotation.x = -Math.PI / 2;
  startRing.position.set(startPos.x, BOARD_TOP_Y + 0.012, startPos.z);
  root.add(startRing);

  // Tactile side Dice Tray pedestal floating right next to the board
  const trayGroup = new THREE.Group();
  const trayOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.25, 0.56, 28), frameDarkMat);
  trayOuter.position.y = -0.28;
  trayOuter.castShadow = true;
  trayOuter.receiveShadow = true;
  trayGroup.add(trayOuter);

  const trayBrassRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.06, 12, 36), brassMat);
  trayBrassRing.rotation.x = Math.PI / 2;
  trayBrassRing.position.y = 0.01;
  trayGroup.add(trayBrassRing);

  const feltMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.9,
    metalness: 0.02,
  });
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.06, 28), feltMat);
  felt.position.y = 0.0;
  felt.receiveShadow = true;
  trayGroup.add(felt);

  trayGroup.position.set(DICE_POSITION.x, 0.0, DICE_POSITION.z);
  root.add(trayGroup);

  return {
    root,
    crownGroup,
    clouds,
    trayGroup,
    startRing,
  };
}
