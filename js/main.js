import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BOARD_TOP_Y,
  DICE_POSITION,
  LADDER_MAP,
  LADDERS,
  PLAYER_PRESETS,
  SNAKE_MAP,
  SNAKES,
  TILE_COUNT,
  getPawnTileOffset,
  tileToWorld,
} from './constants.js';
import { SoundEngine } from './audio.js';
import { buildBoardEnvironment } from './board.js';
import {
  DICE_FACE_ROTATIONS,
  createDice,
  createEffectsSystem,
  createLadders,
  createPawn,
  createSnakes,
} from './entities.js';

// ---------- DOM References ----------
const container = document.getElementById('canvas-container');
const startOverlay = document.getElementById('start-overlay');
const victoryOverlay = document.getElementById('victory-overlay');
const hud = document.getElementById('hud');
const turnSwatch = document.getElementById('turn-swatch');
const turnText = document.getElementById('turn-text');
const playerListEl = document.getElementById('player-list');
const btnRoll = document.getElementById('btn-roll');
const diceFaceMini = document.getElementById('dice-face-mini');
const rollStatusText = document.getElementById('roll-status-text');
const toastEl = document.getElementById('toast');
const btnCam = document.getElementById('btn-cam');
const camLabel = document.getElementById('cam-label');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnLegend = document.getElementById('btn-legend');
const btnCloseLegend = document.getElementById('btn-close-legend');
const legendPanel = document.getElementById('legend-panel');
const legendLadders = document.getElementById('legend-ladders');
const legendSnakes = document.getElementById('legend-snakes');
const btnMenu = document.getElementById('btn-menu');
const btnPlay = document.getElementById('btn-play');
const btnRematch = document.getElementById('btn-rematch');
const btnNewSetup = document.getElementById('btn-new-setup');
const winnerNameEl = document.getElementById('winner-name');
const winnerStatsEl = document.getElementById('winner-stats');
const countChips = document.getElementById('count-chips');
const modeChips = document.getElementById('mode-chips');
const setupPlayersEl = document.getElementById('setup-players');
const errorBanner = document.getElementById('error-banner');
const errorText = document.getElementById('error-text');

function showFatalError(msg) {
  errorText.textContent = msg;
  errorBanner.classList.remove('hidden');
}

// ---------- Game State ----------
const sound = new SoundEngine();

const setupState = {
  playerCount: 2,
  mode: 'ai', // 'ai' | 'pvp'
  names: PLAYER_PRESETS.map((p) => p.name),
};

const state = {
  phase: 'menu', // 'menu' | 'idle' | 'rolling' | 'moving' | 'won'
  players: [],
  currentIndex: 0,
  lastRoll: null,
  diceHover: false,
  cameraPreset: 0,
  shakeIntensity: 0,
  aiTimer: null,
  toastTimer: null,
  camTween: null,
};

const CAMERA_PRESETS = [
  { name: '3D', pos: new THREE.Vector3(1.1, 12.2, 13.4), target: new THREE.Vector3(0.75, 0.25, 0.35) },
  { name: 'Top', pos: new THREE.Vector3(0.7, 17.8, 2.2), target: new THREE.Vector3(0.7, 0.0, 0.1) },
  { name: 'Side', pos: new THREE.Vector3(10.8, 9.6, 10.6), target: new THREE.Vector3(0.9, 0.25, 0.4) },
];

// ---------- Three.js Scene Setup ----------
let scene, camera, renderer, controls;
let boardEnv, snakeBundle, ladderBundle, diceObj, effects;
const pawnGroup = new THREE.Group();
const snakeCurveMap = new Map();
const ladderCurveMap = new Map();
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const clock = new THREE.Clock();

try {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x9bd7ee, 0.0115);

  camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.copy(CAMERA_PRESETS[0].pos);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.copy(CAMERA_PRESETS[0].target);
  controls.minDistance = 7.5;
  controls.maxDistance = 27;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minPolarAngle = 0.08;
  controls.update();

  // Warm sunlit lighting rig
  const hemi = new THREE.HemisphereLight(0xdff5ff, 0xffe4b5, 0.88);
  hemi.position.set(0, 22, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5dc, 1.55);
  sun.position.set(11, 18, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 48;
  const sBound = 12.5;
  sun.shadow.camera.left = -sBound;
  sun.shadow.camera.right = sBound;
  sun.shadow.camera.top = sBound;
  sun.shadow.camera.bottom = -sBound;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);

  // Cool sky rim light to separate snakes & pawns crisply
  const rim = new THREE.DirectionalLight(0x7fd8ff, 0.45);
  rim.position.set(-14, 10, -10);
  scene.add(rim);

  // Build board world
  boardEnv = buildBoardEnvironment(scene);
  snakeBundle = createSnakes(scene);
  ladderBundle = createLadders(scene);
  diceObj = createDice(scene);
  effects = createEffectsSystem(scene);
  scene.add(pawnGroup);

  snakeBundle.snakeData.forEach((s) => snakeCurveMap.set(s.def.start, s.curve));
  ladderBundle.ladderData.forEach((l) => ladderCurveMap.set(l.def.start, l.curve));

  // Spawn preview pawns on Tile 1 behind the menu so the board looks vibrant immediately
  spawnPreviewPawns();
  populateLegend();
  renderSetupPlayers();
} catch (err) {
  console.error(err);
  showFatalError(err.message || 'WebGL failed to initialize.');
}

// ---------- Helpers ----------
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function showToast(message, kind = 'info', duration = 2200) {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  toastEl.textContent = message;
  toastEl.className = `toast ${kind}`;
  state.toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, duration);
}

function clearPawns() {
  while (pawnGroup.children.length > 0) {
    pawnGroup.remove(pawnGroup.children[0]);
  }
}

function spawnPreviewPawns() {
  clearPawns();
  const base = tileToWorld(1);
  for (let i = 0; i < 2; i++) {
    const p = createPawn(PLAYER_PRESETS[i].hex);
    const off = getPawnTileOffset(i, 2);
    p.position.set(base.x + off.x, BOARD_TOP_Y, base.z + off.z);
    pawnGroup.add(p);
  }
}

function populateLegend() {
  legendLadders.innerHTML = LADDERS.map((l) => `<li>Tile ${l.start} → ${l.end}</li>`).join('');
  legendSnakes.innerHTML = SNAKES.map((s) => `<li>Tile ${s.start} → ${s.end}</li>`).join('');
}

function renderSetupPlayers() {
  setupPlayersEl.innerHTML = '';
  for (let i = 0; i < setupState.playerCount; i++) {
    const preset = PLAYER_PRESETS[i];
    const isBot = setupState.mode === 'ai' && i > 0;
    const defaultLabel = i === 0 ? 'You' : isBot ? `Bot ${i}` : `Player ${i + 1}`;
    const value = setupState.names[i] && setupState.names[i] !== PLAYER_PRESETS[i].name
      ? setupState.names[i]
      : defaultLabel;

    const row = document.createElement('div');
    row.className = 'setup-player-row';

    const dot = document.createElement('span');
    dot.className = 'swatch';
    dot.style.background = preset.color;

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 12;
    input.value = value;
    input.ariaLabel = `Player ${i + 1} name`;
    input.addEventListener('input', (e) => {
      setupState.names[i] = e.target.value.trim() || defaultLabel;
    });

    const badge = document.createElement('span');
    badge.className = 'setup-player-badge';
    badge.textContent = isBot ? 'AI' : 'P' + (i + 1);

    row.appendChild(dot);
    row.appendChild(input);
    row.appendChild(badge);
    setupPlayersEl.appendChild(row);
  }
}

function arrangeTilePawns(instant = false) {
  const byTile = new Map();
  state.players.forEach((p, idx) => {
    const list = byTile.get(p.tile) || [];
    list.push({ p, idx });
    byTile.set(p.tile, list);
  });

  byTile.forEach((entries, tileNum) => {
    const base = tileToWorld(tileNum);
    entries.forEach((entry, slot) => {
      const off = getPawnTileOffset(slot, entries.length);
      const targetX = base.x + off.x;
      const targetZ = base.z + off.z;
      if (instant) {
        entry.p.mesh.position.set(targetX, BOARD_TOP_Y, targetZ);
      } else {
        entry.p.targetSlot = { x: targetX, z: targetZ };
      }
    });
  });
}

function updateHUD() {
  if (state.phase === 'menu' || !state.players.length) return;
  const active = state.players[state.currentIndex];
  turnSwatch.style.background = active.color;
  turnText.textContent = active.isBot ? `${active.name} (AI)...` : `${active.name}'s Turn`;

  const canRoll = state.phase === 'idle' && !active.isBot;
  btnRoll.disabled = !canRoll;
  btnRoll.classList.toggle('pulse', canRoll);

  if (state.lastRoll !== null) {
    diceFaceMini.textContent = String(state.lastRoll);
    diceFaceMini.style.color = state.lastRoll === 1 || state.lastRoll === 6 ? '#e63946' : '#1d3557';
  } else {
    diceFaceMini.textContent = '?';
    diceFaceMini.style.color = '#475569';
  }

  playerListEl.innerHTML = state.players
    .map((p, idx) => {
      const isAct = idx === state.currentIndex && state.phase !== 'won';
      const pct = Math.max(2, (p.tile / TILE_COUNT) * 100);
      const borderStyle = isAct ? `border-color:${p.color};` : '';
      return `
        <div class="player-card ${isAct ? 'active' : ''}" style="${borderStyle}">
          <div class="player-card-top">
            <div class="player-identity">
              <span class="swatch" style="background:${p.color}"></span>
              <span class="player-name">${escapeHTML(p.name)}</span>
              ${p.isBot ? '<span class="player-tag">AI</span>' : ''}
            </div>
            <span class="player-tile">${p.tile}</span>
          </div>
          <div class="player-progress">
            <div class="player-progress-fill" style="width:${pct}%;background:${p.color}"></div>
          </div>
        </div>
      `;
    })
    .join('');

  state.players.forEach((p, idx) => {
    const isAct = idx === state.currentIndex && state.phase !== 'won';
    p.mesh.userData.halo.visible = isAct;
  });
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));
}

function tweenCameraTo(presetIndex) {
  const preset = CAMERA_PRESETS[presetIndex];
  camLabel.textContent = preset.name;
  state.camTween = {
    startPos: camera.position.clone(),
    endPos: preset.pos.clone(),
    startTarget: controls.target.clone(),
    endTarget: preset.target.clone(),
    elapsed: 0,
    duration: 0.65,
  };
}

// ---------- Match Lifecycle ----------
function startGame() {
  sound.unlock();
  if (state.aiTimer) {
    clearTimeout(state.aiTimer);
    state.aiTimer = null;
  }

  clearPawns();
  state.players = [];
  state.currentIndex = 0;
  state.lastRoll = null;
  state.phase = 'idle';

  const inputs = setupPlayersEl.querySelectorAll('input');
  for (let i = 0; i < setupState.playerCount; i++) {
    const preset = PLAYER_PRESETS[i];
    const isBot = setupState.mode === 'ai' && i > 0;
    const fallbackName = i === 0 ? 'You' : isBot ? `Bot ${i}` : `Player ${i + 1}`;
    const name = inputs[i]?.value.trim() || fallbackName;
    const mesh = createPawn(preset.hex);
    pawnGroup.add(mesh);

    state.players.push({
      name,
      color: preset.color,
      hex: preset.hex,
      isBot,
      tile: 1,
      turns: 0,
      ladders: 0,
      snakes: 0,
      mesh,
      targetSlot: null,
    });
  }

  arrangeTilePawns(true);
  diceObj.mesh.position.set(DICE_POSITION.x, DICE_POSITION.y + 0.03, DICE_POSITION.z);
  diceObj.mesh.rotation.set(0, 0, 0);

  startOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
  legendPanel.classList.add('hidden');
  rollStatusText.textContent = 'Ready to roll!';
  tweenCameraTo(state.cameraPreset);
  updateHUD();
  showToast('Let the climb begin!', 'bonus', 1800);
}

// ---------- Animations ----------
function animateDiceRoll(result) {
  return new Promise((resolve) => {
    sound.playDiceRoll();
    const targetRot = DICE_FACE_ROTATIONS[result];
    const startRot = {
      x: diceObj.mesh.rotation.x,
      y: diceObj.mesh.rotation.y,
      z: diceObj.mesh.rotation.z,
    };
    const spinsX = (2 + Math.floor(Math.random() * 2)) * Math.PI * 2;
    const spinsZ = (1 + Math.floor(Math.random() * 2)) * Math.PI * 2;
    const endX = targetRot.x + spinsX;
    const endY = targetRot.y + (Math.random() < 0.5 ? 0 : Math.PI * 2);
    const endZ = targetRot.z + spinsZ;

    const baseX = DICE_POSITION.x;
    const baseY = DICE_POSITION.y + 0.03;
    const baseZ = DICE_POSITION.z;
    const duration = 0.88;
    let elapsed = 0;
    let bouncedSound = false;

    function tick() {
      elapsed += Math.min(clock.getDelta() || 0.016, 0.05);
      // Use direct performance timing so we don't fight the main loop's clock
    }
    void tick;

    const startTime = performance.now();
    function step(now) {
      elapsed = (now - startTime) / 1000;
      const t = Math.min(1, elapsed / duration);
      const e = easeOutCubic(t);

      // Multi-bounce vertical arc
      let lift = 0;
      if (t < 0.65) {
        const k = t / 0.65;
        lift = Math.sin(k * Math.PI) * 2.15;
      } else {
        if (!bouncedSound) {
          bouncedSound = true;
          sound.playDiceLand();
        }
        const k = (t - 0.65) / 0.35;
        lift = Math.sin(k * Math.PI) * 0.42;
      }

      const wobble = (1 - e) * 0.32;
      diceObj.mesh.position.set(
        baseX + Math.sin(t * 14) * wobble,
        baseY + lift,
        baseZ + Math.cos(t * 11) * wobble
      );

      diceObj.mesh.rotation.x = startRot.x + (endX - startRot.x) * e;
      diceObj.mesh.rotation.y = startRot.y + (endY - startRot.y) * e;
      diceObj.mesh.rotation.z = startRot.z + (endZ - startRot.z) * e;

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        diceObj.mesh.position.set(baseX, baseY, baseZ);
        diceObj.mesh.rotation.set(targetRot.x, targetRot.y, targetRot.z);
        effects.spawnBurst(new THREE.Vector3(baseX, baseY - 0.2, baseZ), 0xffd166, 10, 1.5, 1.4);
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

function animateHop(player, fromTile, toTile) {
  return new Promise((resolve) => {
    const start = tileToWorld(fromTile);
    const end = tileToWorld(toTile);
    const startPos = player.mesh.position.clone();
    const endX = end.x;
    const endZ = end.z;
    const duration = 0.27;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / 1000 / duration);
      const e = easeInOutQuad(t);
      const arc = Math.sin(t * Math.PI) * 0.62;
      player.mesh.position.set(
        startPos.x + (endX - startPos.x) * e,
        BOARD_TOP_Y + arc,
        startPos.z + (endZ - startPos.z) * e
      );

      // Squash & stretch feel
      const sy = 1 + Math.sin(t * Math.PI) * 0.16;
      const sxz = 1 / Math.sqrt(sy);
      player.mesh.scale.set(sxz, sy, sxz);

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        player.mesh.scale.set(1, 1, 1);
        player.mesh.position.set(endX, BOARD_TOP_Y, endZ);
        sound.playStep(toTile);
        effects.spawnBurst(
          new THREE.Vector3(end.x, BOARD_TOP_Y + 0.08, end.z),
          player.hex,
          5,
          0.9,
          1.2
        );
        void start;
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

function animateCurveRide(player, curve, duration, isSnake) {
  return new Promise((resolve) => {
    const startTime = performance.now();
    let sparkTick = 0;

    function step(now) {
      const t = Math.min(1, (now - startTime) / 1000 / duration);
      const e = easeInOutQuad(t);
      const pt = curve.getPointAt(e);
      player.mesh.position.set(pt.x, pt.y + (isSnake ? 0.14 : 0.08), pt.z);

      if (isSnake) {
        player.mesh.rotation.z = Math.sin(t * Math.PI * 10) * 0.34;
        player.mesh.rotation.x = Math.cos(t * Math.PI * 8) * 0.2;
      } else {
        player.mesh.rotation.y += 0.16;
      }

      sparkTick += 1;
      if (sparkTick % 3 === 0) {
        effects.spawnBurst(
          player.mesh.position.clone(),
          isSnake ? 0xff4d6d : 0x34d399,
          2,
          0.7,
          0.8
        );
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        player.mesh.rotation.set(0, 0, 0);
        const endPt = curve.getPointAt(1);
        effects.spawnBurst(
          new THREE.Vector3(endPt.x, BOARD_TOP_Y + 0.12, endPt.z),
          isSnake ? 0xef4444 : 0x10b981,
          16,
          2.2,
          2.1
        );
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

function animateBump(player) {
  return new Promise((resolve) => {
    const startX = player.mesh.position.x;
    const startTime = performance.now();
    const duration = 0.36;
    function step(now) {
      const t = Math.min(1, (now - startTime) / 1000 / duration);
      player.mesh.position.x = startX + Math.sin(t * Math.PI * 5) * 0.12 * (1 - t);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        player.mesh.position.x = startX;
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

// ---------- Turn Execution ----------
async function performRoll() {
  if (state.phase !== 'idle') return;
  sound.unlock();

  const player = state.players[state.currentIndex];
  if (!player) return;

  state.phase = 'rolling';
  btnRoll.disabled = true;
  btnRoll.classList.remove('pulse');
  rollStatusText.textContent = `${player.name} is rolling...`;

  const roll = 1 + Math.floor(Math.random() * 6);
  state.lastRoll = roll;
  player.turns += 1;

  await animateDiceRoll(roll);
  updateHUD();
  rollStatusText.textContent = `${player.name} rolled a ${roll}!`;

  state.phase = 'moving';
  const targetTile = player.tile + roll;
  let bonusTurn = false;

  if (targetTile > TILE_COUNT) {
    const need = TILE_COUNT - player.tile;
    sound.playBump();
    showToast(`Need exact ${need} to finish!`, 'info', 1900);
    await animateBump(player);
  } else {
    // Hop tile by tile
    for (let stepTile = player.tile + 1; stepTile <= targetTile; stepTile++) {
      await animateHop(player, stepTile - 1, stepTile);
      player.tile = stepTile;
      updateHUD();
    }

    // Check Ladder
    const ladder = LADDER_MAP.get(player.tile);
    if (ladder) {
      await wait(180);
      sound.playLadderClimb();
      showToast(`LADDER BOOST! ${ladder.start} → ${ladder.end}`, 'ladder', 2400);
      player.ladders += 1;
      const curve = ladderCurveMap.get(ladder.start);
      await animateCurveRide(player, curve, 0.85, false);
      player.tile = ladder.end;
      updateHUD();
    }

    // Check Snake
    const snake = SNAKE_MAP.get(player.tile);
    if (snake) {
      await wait(200);
      sound.playSnakeBite();
      state.shakeIntensity = 0.28;
      showToast(`SNAKE BITE! ${snake.start} → ${snake.end}`, 'snake', 2500);
      player.snakes += 1;
      const curve = snakeCurveMap.get(snake.start);
      await animateCurveRide(player, curve, 1.05, true);
      player.tile = snake.end;
      updateHUD();
    }

    arrangeTilePawns(false);
  }

  // Check Victory
  if (player.tile === TILE_COUNT) {
    state.phase = 'won';
    sound.playVictory();
    const winPos = tileToWorld(100);
    effects.spawnConfetti(new THREE.Vector3(winPos.x, BOARD_TOP_Y + 0.4, winPos.z), 120);
    setTimeout(() => {
      effects.spawnConfetti(new THREE.Vector3(0, BOARD_TOP_Y + 1.2, 0), 80);
    }, 550);

    winnerNameEl.textContent = `${player.name} Wins!`;
    winnerNameEl.style.color = player.color;
    winnerStatsEl.innerHTML = `
      <div class="stat-box"><div class="stat-value">${player.turns}</div><div class="stat-label">Rolls</div></div>
      <div class="stat-box"><div class="stat-value">${player.ladders}</div><div class="stat-label">Ladders</div></div>
      <div class="stat-box"><div class="stat-value">${player.snakes}</div><div class="stat-label">Snakes</div></div>
    `;
    updateHUD();
    setTimeout(() => {
      victoryOverlay.classList.remove('hidden');
    }, 900);
    return;
  }

  // Bonus turn on 6
  if (roll === 6) {
    bonusTurn = true;
    sound.playBonusSix();
    showToast(`ROLLED 6! Bonus turn for ${player.name}!`, 'bonus', 2000);
  } else {
    state.currentIndex = (state.currentIndex + 1) % state.players.length;
  }

  state.phase = 'idle';
  updateHUD();

  const nextPlayer = state.players[state.currentIndex];
  rollStatusText.textContent = bonusTurn
    ? `${nextPlayer.name} gets a bonus roll!`
    : `${nextPlayer.name}'s turn`;

  if (nextPlayer.isBot) {
    state.aiTimer = setTimeout(() => {
      if (state.phase === 'idle') performRoll();
    }, 850);
  }
}

// ---------- Event Listeners ----------
btnRoll.addEventListener('click', performRoll);

btnPlay.addEventListener('click', startGame);
btnRematch.addEventListener('click', startGame);
btnNewSetup.addEventListener('click', () => {
  victoryOverlay.classList.add('hidden');
  hud.classList.add('hidden');
  startOverlay.classList.remove('hidden');
  state.phase = 'menu';
});

btnMenu.addEventListener('click', () => {
  if (state.aiTimer) {
    clearTimeout(state.aiTimer);
    state.aiTimer = null;
  }
  hud.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  startOverlay.classList.remove('hidden');
  state.phase = 'menu';
});

btnCam.addEventListener('click', () => {
  state.cameraPreset = (state.cameraPreset + 1) % CAMERA_PRESETS.length;
  tweenCameraTo(state.cameraPreset);
});

btnSound.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  iconSoundOn.classList.toggle('hidden', muted);
  iconSoundOff.classList.toggle('hidden', !muted);
});

btnLegend.addEventListener('click', () => {
  legendPanel.classList.toggle('hidden');
});

btnCloseLegend.addEventListener('click', () => {
  legendPanel.classList.add('hidden');
});

countChips.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-count]');
  if (!btn) return;
  setupState.playerCount = Number(btn.dataset.count);
  countChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === btn));
  renderSetupPlayers();
});

modeChips.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mode]');
  if (!btn) return;
  setupState.mode = btn.dataset.mode;
  modeChips.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === btn));
  renderSetupPlayers();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat && document.activeElement?.tagName !== 'INPUT') {
    if (state.phase === 'idle' && !state.players[state.currentIndex]?.isBot) {
      e.preventDefault();
      performRoll();
    }
  }
});

// Direct 3D die hover & click raycasting
renderer.domElement.addEventListener('pointermove', (e) => {
  if (state.phase !== 'idle' || state.players[state.currentIndex]?.isBot) {
    state.diceHover = false;
    renderer.domElement.style.cursor = 'grab';
    return;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObject(diceObj.mesh, false);
  state.diceHover = hits.length > 0;
  renderer.domElement.style.cursor = state.diceHover ? 'pointer' : 'grab';
});

renderer.domElement.addEventListener('click', (e) => {
  if (state.phase !== 'idle' || state.players[state.currentIndex]?.isBot) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  if (raycaster.intersectObject(diceObj.mesh, false).length > 0) {
    performRoll();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Main Render Loop ----------
let elapsedTotal = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsedTotal += dt;

  // Floating clouds drift softly
  boardEnv.clouds.forEach((c) => {
    c.position.y = c.userData.baseY + Math.sin(elapsedTotal * 0.45 + c.userData.phase) * 0.25;
    c.position.x = c.userData.baseX + Math.sin(elapsedTotal * 0.14 + c.userData.phase) * 0.45;
  });

  // Spinning golden crown on Tile 100
  boardEnv.crownGroup.rotation.y = elapsedTotal * 1.1;
  boardEnv.crownGroup.position.y = BOARD_TOP_Y + 0.96 + Math.sin(elapsedTotal * 2.2) * 0.09;

  // Gentle breathing bob, playful face-towards-camera tilt & tongue flick on every 3D snake
  snakeBundle.snakeData.forEach((s) => {
    s.headGroup.position.y = s.headBaseY + Math.sin(elapsedTotal * 2.3 + s.phase) * 0.04;
    s.headGroup.lookAt(camera.position);
    s.headGroup.rotateZ(Math.sin(elapsedTotal * 1.8 + s.phase) * 0.075);
    const flick = Math.sin(elapsedTotal * 5.2 + s.phase * 2.7);
    const out = flick > 0.72 ? (flick - 0.72) / 0.28 : 0;
    s.tongueGroup.scale.z = 0.05 + out * 1.05;
    s.tongueGroup.visible = out > 0.04;
  });

  // Dice hover ring glow
  const targetOpacity = state.diceHover ? 0.9 : state.phase === 'idle' && !state.players[state.currentIndex]?.isBot ? 0.28 + Math.sin(elapsedTotal * 4) * 0.12 : 0;
  diceObj.hoverRing.material.opacity += (targetOpacity - diceObj.hoverRing.material.opacity) * 0.14;

  // Smoothly settle shared-tile pawn offsets
  state.players.forEach((p) => {
    if (p.targetSlot && state.phase === 'idle') {
      p.mesh.position.x += (p.targetSlot.x - p.mesh.position.x) * 0.18;
      p.mesh.position.z += (p.targetSlot.z - p.mesh.position.z) * 0.18;
    }
    if (p.mesh.userData.halo.visible) {
      const pulse = 1 + Math.sin(elapsedTotal * 5) * 0.1;
      p.mesh.userData.halo.scale.set(pulse, pulse, 1);
    }
  });

  // Subtle camera orbit on the title screen
  if (state.phase === 'menu') {
    const angle = Math.sin(elapsedTotal * 0.18) * 0.26;
    const r = 13.6;
    camera.position.x = 0.7 + Math.sin(angle) * r;
    camera.position.z = 0.4 + Math.cos(angle) * r;
    camera.position.y = 11.4 + Math.sin(elapsedTotal * 0.25) * 0.4;
    controls.target.set(0.6, 0.2, 0.2);
  }

  // Camera preset tweening
  if (state.camTween) {
    state.camTween.elapsed += dt;
    const t = Math.min(1, state.camTween.elapsed / state.camTween.duration);
    const e = easeOutCubic(t);
    camera.position.lerpVectors(state.camTween.startPos, state.camTween.endPos, e);
    controls.target.lerpVectors(state.camTween.startTarget, state.camTween.endTarget, e);
    if (t >= 1) state.camTween = null;
  }

  // Brief snake-bite camera shake
  if (state.shakeIntensity > 0.004) {
    camera.position.x += (Math.random() - 0.5) * state.shakeIntensity;
    camera.position.y += (Math.random() - 0.5) * state.shakeIntensity;
    state.shakeIntensity *= 0.86;
  } else {
    state.shakeIntensity = 0;
  }

  effects.update(dt);
  controls.update();
  renderer.render(scene, camera);
}

animate();
