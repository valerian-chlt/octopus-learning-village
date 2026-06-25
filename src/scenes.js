// Scene definitions — village + 3 interiors with collision rects
import { WORLD_W, WORLD_H } from './constants.js?v=20260612-1346';

// Helper: define a blocked rectangle
const R = (x, y, w, h) => ({ x, y, w, h });

const HOUSE_TYPES = {
  coral: {
    sprite: 'assets/houses/house-coral.png',
    doorLeftRatio: 0.242,
    doorTopRatio: 0.889,
    doorWidthRatio: 0.452,
    doorHeightRatio: 0.167,
  },
  teal: {
    sprite: 'assets/houses/house-teal.png',
    doorLeftRatio: 0.283,
    doorTopRatio: 0.9,
    doorWidthRatio: 0.433,
    doorHeightRatio: 0.15,
  },
  purple: {
    sprite: 'assets/houses/house-purple.png',
    doorLeftRatio: 0.31,
    doorTopRatio: 0.851,
    doorWidthRatio: 0.448,
    doorHeightRatio: 0.255,
  },
};

// Keep houses readable without letting neighboring collision bodies overlap.
const HOUSE_SCALE = 1.8;

const HOUSE_CATEGORIES = [
  // Row 1
  { id: 'agents-ia', label: 'Agents IA', type: 'coral', x: 155, y: 180, w: 162, h: 140, interiorId: 'interior1', spawnInside: { x: 627, y: 820 } },
  { id: 'prompts-context', label: 'Prompts / Context', type: 'teal', x: 515, y: 180, w: 150, h: 150, interiorId: 'interior2', spawnInside: { x: 627, y: 820 } },
  { id: 'coding-build', label: 'Coding / Build', type: 'purple', x: 875, y: 180, w: 168, h: 135, interiorId: 'interior3', spawnInside: { x: 665, y: 780 } },
  // Row 2
  { id: 'vibe-coding', label: 'Vibe Coding / AI Apps', type: 'coral', x: 155, y: 520, w: 162, h: 140, interiorId: 'interior1', spawnInside: { x: 627, y: 820 } },
  { id: 'ai-tools-models', label: 'AI Tools / Models', type: 'teal', x: 875, y: 520, w: 150, h: 150, interiorId: 'interior2', spawnInside: { x: 627, y: 820 } },
  // Row 3
  { id: 'self-learn', label: 'Self-Learn / Systems', type: 'purple', x: 155, y: 860, w: 164, h: 132, interiorId: 'interior3', spawnInside: { x: 665, y: 780 } },
  { id: 'career-opportunities', label: 'Career / Opportunities', type: 'coral', x: 515, y: 860, w: 160, h: 138, interiorId: 'interior1', spawnInside: { x: 627, y: 820 } },
  { id: 'finance', label: 'Finance', type: 'teal', x: 875, y: 860, w: 148, h: 148, interiorId: 'interior2', spawnInside: { x: 627, y: 820 } },
];

function makeHouse(config) {
  const template = HOUSE_TYPES[config.type];
  const scaledW = Math.round(config.w * HOUSE_SCALE);
  const scaledH = Math.round(config.h * HOUSE_SCALE);
  const scaledX = Math.round(config.x - (scaledW - config.w) / 2);
  const scaledY = Math.round(config.y - (scaledH - config.h) / 2);
  const door = {
    x: Math.round(scaledX + scaledW * template.doorLeftRatio),
    y: Math.round(scaledY + scaledH * template.doorTopRatio),
    w: Math.max(24, Math.round(scaledW * template.doorWidthRatio)),
    h: Math.max(16, Math.round(scaledH * template.doorHeightRatio)),
  };

  return {
    id: config.id,
    label: config.label,
    sprite: template.sprite,
    x: scaledX,
    y: scaledY,
    w: scaledW,
    h: scaledH,
    door,
    interiorId: config.interiorId,
    spawnOutside: {
      x: Math.round(door.x + door.w / 2 - 20),
      y: Math.round(Math.min(WORLD_H - 176, scaledY + scaledH + 34)),
    },
    spawnInside: config.spawnInside,
  };
}

// Houses placed on the village map
const villageHouses = HOUSE_CATEGORIES.map(makeHouse);

function getHouseBlockedRects(house) {
  const bottomY = house.y + house.h;
  const topHeight = Math.max(0, house.door.y - house.y);
  const leftWidth = Math.max(0, house.door.x - house.x);
  const rightX = house.door.x + house.door.w;
  const rightWidth = Math.max(0, (house.x + house.w) - rightX);
  const lowerHeight = Math.max(0, bottomY - house.door.y);

  return [
    R(house.x, house.y, house.w, topHeight),
    R(house.x, house.door.y, leftWidth, lowerHeight),
    R(rightX, house.door.y, rightWidth, lowerHeight),
  ].filter(rect => rect.w > 0 && rect.h > 0);
}

// --- VILLAGE SCENE ---
const villageBlocked = [
  // Outer borders
  R(0, 0, WORLD_W, 130),            // top cliff / forest wall
  R(0, 1130, WORLD_W, 124),         // bottom ocean / cliff
  R(0, 0, 70, WORLD_H),             // left thick forest
  R(1180, 0, 74, WORLD_H),          // right thick forest

  // Center pond (leave gap at 577-673 for the bridge)
  R(490, 500, 87, 210),             // Left pond half
  R(673, 500, 87, 210),             // Right pond half

  // House bodies only, leaving the door opening walkable
  ...villageHouses.flatMap(getHouseBlockedRects),
];

// --- INTERIOR SCENES ---
const IW = WORLD_W;  // 1254
const IH = WORLD_H;  // 1254

const interiorBlockedCommon = [
  R(0, 0, IW, 50),           // top wall
  R(0, 0, 50, IH),           // left wall
  R(IW - 50, 0, 50, IH),     // right wall
];

const interior1Blocked = [
  ...interiorBlockedCommon,
  R(50, 1140, IW - 100, 114),    // bottom wall (below exit door)
];

const interior2Blocked = [
  ...interiorBlockedCommon,
  R(50, 1140, IW - 100, 114),    // bottom wall
];

const I3W = 1330;
const I3H = 1182;
const interior3Blocked = [
  R(0, 0, I3W, 50),              // top wall
  R(0, 0, 50, I3H),              // left wall
  R(I3W - 50, 0, 50, I3H),       // right wall
  R(50, I3H - 42, I3W - 100, 42), // bottom wall
];

function makeVideoSpot(cx, cy) {
  return {
    pedestal: { x: cx - 72, y: cy - 112, w: 144, h: 96 },
    trigger: { x: cx - 72, y: cy + 6, w: 144, h: 56 },
    light: { x: cx, y: cy + 34, r: 68 },
  };
}

// --- EXPORTED SCENE REGISTRY ---
export const SCENES = {
  village: {
    id: 'village',
    background: 'assets/tiles/village-map.png',
    proceduralBackground: true,
    bgW: WORLD_W,
    bgH: WORLD_H,
    playerSize: 48,
    playerSpeed: 3,
    spawn: { x: 985, y: 1090 },
    blocked: villageBlocked,
    houses: villageHouses,
    exitDoor: null,
  },
  interior1: {
    id: 'interior1',
    background: 'assets/interiors/house-interior-1.png',
    bgW: 1254,
    bgH: 1254,
    playerSize: 96,
    playerSpeed: 4,
    spawn: { x: 627, y: 820 },
    blocked: interior1Blocked,
    houses: [],
    videoSpot: makeVideoSpot(627, 510),
    exitDoor: { x: 540, y: 1080, w: 174, h: 60 },
  },
  interior2: {
    id: 'interior2',
    background: 'assets/interiors/house-interior-2.png',
    bgW: 1254,
    bgH: 1254,
    playerSize: 96,
    playerSpeed: 4,
    spawn: { x: 627, y: 820 },
    blocked: interior2Blocked,
    houses: [],
    videoSpot: makeVideoSpot(627, 510),
    exitDoor: { x: 540, y: 1080, w: 174, h: 60 },
  },
  interior3: {
    id: 'interior3',
    background: 'assets/interiors/house-interior-3.png',
    bgW: 1330,
    bgH: 1182,
    playerSize: 96,
    playerSpeed: 4,
    spawn: { x: 665, y: 780 },
    blocked: interior3Blocked,
    houses: [],
    videoSpot: makeVideoSpot(665, 476),
    exitDoor: { x: 570, y: 1020, w: 190, h: 60 },
  },
};
