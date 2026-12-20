export const BOARD_SIZE = 10;
export const TILE_COUNT = 100;
export const TILE_SIZE = 1.0;
export const TILE_GAP = 0.055;
export const TILE_PITCH = TILE_SIZE + TILE_GAP;
export const TILE_HEIGHT = 0.24;
export const BOARD_SPAN = BOARD_SIZE * TILE_PITCH - TILE_GAP;
export const BOARD_TOP_Y = TILE_HEIGHT;

// Vibrant, sunlit toy-wood tile palette (harmonious warm & cool tones)
export const TILE_PALETTE = [
  { fill: '#fff5df', text: '#35495e', accent: '#f3d9a4' }, // Warm Cream
  { fill: '#2ec4b6', text: '#093836', accent: '#7ce5da' }, // Tropical Mint
  { fill: '#ff8a65', text: '#4a1b0d', accent: '#ffc0a8' }, // Coral Peach
  { fill: '#ffca3a', text: '#4f3700', accent: '#ffe794' }, // Sunny Marigold
  { fill: '#73b3ff', text: '#0d2e5c', accent: '#b8d9ff' }, // Sky Cerulean
];

export const PLAYER_PRESETS = [
  { name: 'You', color: '#ff4d6d', accent: '#ffccd5', hex: 0xff4d6d },
  { name: 'Alex', color: '#2b7fff', accent: '#cce0ff', hex: 0x2b7fff },
  { name: 'Maya', color: '#10b981', accent: '#bbf7d0', hex: 0x10b981 },
  { name: 'Leo', color: '#f59e0b', accent: '#fde68a', hex: 0xf59e0b },
];

// 8 Ladders — all unique endpoints, none on 1 or 100
export const LADDERS = [
  { start: 4, end: 25, railColor: 0xf59e0b, rungColor: 0xfff3c4 },
  { start: 13, end: 46, railColor: 0x06b6d4, rungColor: 0xcffafe },
  { start: 27, end: 53, railColor: 0x10b981, rungColor: 0xd1fae5 },
  { start: 33, end: 49, railColor: 0xec4899, rungColor: 0xfce7f3 },
  { start: 42, end: 63, railColor: 0x3b82f6, rungColor: 0xdbeafe },
  { start: 50, end: 69, railColor: 0xf97316, rungColor: 0xffedd5 },
  { start: 62, end: 81, railColor: 0x8b5cf6, rungColor: 0xede9fe },
  { start: 74, end: 92, railColor: 0xeab308, rungColor: 0xfef9c3 },
];

// 8 Snakes — vibrant distinct skins & scales, dramatic twists
export const SNAKES = [
  { start: 24, end: 5, primary: '#e63946', secondary: '#ffd166', eyeColor: '#fff799', pattern: 'diamond' },
  { start: 40, end: 19, primary: '#16a34a', secondary: '#bbf7d0', eyeColor: '#fff066', pattern: 'stripe' },
  { start: 54, end: 31, primary: '#7c3aed', secondary: '#f472b6', eyeColor: '#ffffff', pattern: 'chevron' },
  { start: 66, end: 45, primary: '#ea580c', secondary: '#ffedd5', eyeColor: '#fef08a', pattern: 'stripe' },
  { start: 76, end: 58, primary: '#0284c7', secondary: '#67e8f9', eyeColor: '#fef08a', pattern: 'spot' },
  { start: 89, end: 68, primary: '#0f766e', secondary: '#ff8a65', eyeColor: '#fff3b0', pattern: 'diamond' },
  { start: 95, end: 75, primary: '#db2777', secondary: '#fde047', eyeColor: '#ffffff', pattern: 'spot' },
  { start: 99, end: 41, primary: '#2d3748', secondary: '#fbbf24', eyeColor: '#ff4d6d', pattern: 'diamond' },
];

export const LADDER_MAP = new Map(LADDERS.map((l) => [l.start, l]));
export const SNAKE_MAP = new Map(SNAKES.map((s) => [s.start, s]));

/**
 * Converts a board tile number (1..100) into row (0 bottom..9 top)
 * and col (0 left..9 right) using classic boustrophedon layout.
 */
export function tileToGrid(tile) {
  const index = tile - 1;
  const row = Math.floor(index / BOARD_SIZE);
  const rawCol = index % BOARD_SIZE;
  const col = row % 2 === 0 ? rawCol : BOARD_SIZE - 1 - rawCol;
  return { row, col };
}

/**
 * Returns the world-space center (x, y, z) on top of the given tile.
 */
export function tileToWorld(tile) {
  const { row, col } = tileToGrid(tile);
  const half = BOARD_SPAN / 2 - TILE_SIZE / 2;
  const x = -half + col * TILE_PITCH;
  const z = half - row * TILE_PITCH;
  return { x, y: BOARD_TOP_Y, z };
}

/**
 * Small offset so up to 4 pawns sharing a tile remain clearly visible.
 */
export function getPawnTileOffset(slotIndex, totalOnTile) {
  if (totalOnTile <= 1) return { x: 0, z: 0 };
  const radius = totalOnTile === 2 ? 0.2 : 0.23;
  const angles =
    totalOnTile === 2
      ? [Math.PI * 0.25, Math.PI * 1.25]
      : totalOnTile === 3
        ? [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]
        : [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  const a = angles[slotIndex % angles.length];
  return {
    x: Math.cos(a) * radius,
    z: Math.sin(a) * radius,
  };
}

export const DICE_POSITION = {
  x: BOARD_SPAN / 2 + 2.35,
  y: 0.42,
  z: 1.55,
};
