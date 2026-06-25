// Player state, movement, animation, and scene transitions
import { DIR, FRAME, ANIM_TICK, CLICK_ARRIVE_DIST, EXIT_COOLDOWN } from './constants.js?v=20260612-1346';
import { SCENES } from './scenes.js?v=20260612-1346';

// --- Player state ---
export const player = {
  x: SCENES.village.spawn.x, y: SCENES.village.spawn.y,
  dir: DIR.DOWN,
  frame: FRAME.IDLE,
  moving: false,
  animTimer: 0,
  walkToggle: false,
};

let currentSceneId = 'village';
let exitCooldown = 0;
let enteredHouseId = null;
let clickMoveTarget = null;
let videoSpotActive = false;
const visitedHouseIds = new Set();

export function getScene()    { return SCENES[currentSceneId]; }
export function getSceneId()  { return currentSceneId; }
export function getEnteredHouse() {
  return SCENES.village.houses.find(h => h.id === enteredHouseId) || null;
}
export function isVideoSpotActive() { return videoSpotActive; }
export function getVisitedHouseCount() { return visitedHouseIds.size; }
export function getTotalHouseCount() { return SCENES.village.houses.length; }

function getHitboxSize(scene) {
  return scene.id === 'village'
    ? { w: 30, h: 22, ox: 9, oy: scene.playerSize - 24 }
    : { w: 42, h: 26, ox: 27, oy: scene.playerSize - 30 };
}

function getPlayerCollisionRect(scene, x = player.x, y = player.y) {
  const hitbox = getHitboxSize(scene);
  return { x: x + hitbox.ox, y: y + hitbox.oy, w: hitbox.w, h: hitbox.h };
}

export function getPlayerDrawPosition() {
  return { x: player.x, y: player.y };
}

export function getPlayerWorldCenter() {
  const scene = getScene();
  const hitbox = getHitboxSize(scene);
  return {
    x: player.x + hitbox.ox + hitbox.w / 2,
    y: player.y + hitbox.oy + hitbox.h / 2,
  };
}

function getPlayerMoveAnchor(scene) {
  const hitbox = getHitboxSize(scene);
  return {
    x: player.x + hitbox.ox + hitbox.w / 2,
    y: player.y + hitbox.oy + hitbox.h / 2,
  };
}

export function canAcceptInput() {
  return exitCooldown <= 0;
}

// --- AABB overlap ---
function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

// --- Collision resolution: push player out of blocked rects ---
function resolve(px, py, pw, ph, blocked) {
  for (const b of blocked) {
    const pr = { x: px, y: py, w: pw, h: ph };
    if (overlaps(pr, b)) {
      const ol = (px + pw) - b.x;
      const or = (b.x + b.w) - px;
      const ot = (py + ph) - b.y;
      const ob = (b.y + b.h) - py;
      const minX = Math.min(ol, or);
      const minY = Math.min(ot, ob);
      if (minX < minY) {
        px = ol < or ? b.x - pw : b.x + b.w;
      } else {
        py = ot < ob ? b.y - ph : b.y + b.h;
      }
    }
  }
  return { x: px, y: py };
}

function clamp(px, py, pw, ph, scene) {
  return {
    x: Math.max(0, Math.min(px, scene.bgW - pw)),
    y: Math.max(0, Math.min(py, scene.bgH - ph)),
  };
}

function moveToScene(sceneId, spawn, dir, houseId = enteredHouseId) {
  currentSceneId = sceneId;
  enteredHouseId = houseId;
  player.x = spawn.x;
  player.y = spawn.y;
  player.dir = dir;
  player.frame = FRAME.IDLE;
  player.moving = false;
  player.animTimer = 0;
  player.walkToggle = false;
  clickMoveTarget = null;
  exitCooldown = EXIT_COOLDOWN;
  videoSpotActive = false;
}

export function applySceneTransition(transition) {
  if (!transition) return;

  if (transition.type === 'enter-house') {
    const interior = SCENES[transition.to];
    if (transition.houseId) visitedHouseIds.add(transition.houseId);
    moveToScene(transition.to, interior.spawn, DIR.DOWN, transition.houseId);
    return;
  }

  if (transition.type === 'exit-house') {
    const house = SCENES.village.houses.find(h => h.id === transition.houseId);
    moveToScene(
      'village',
      house ? house.spawnOutside : SCENES.village.spawn,
      DIR.UP,
      transition.houseId,
    );
  }
}

// --- Update each frame ---
export function updatePlayer(inputIntent) {
  if (exitCooldown > 0) { exitCooldown--; return { transition: false }; }

  const scene = getScene();
  const speed = scene.playerSpeed;
  const hitbox = getHitboxSize(scene);
  let dx = 0, dy = 0;
  let wantsMove = false;

  // Click/tap to move
  if (inputIntent.target) clickMoveTarget = inputIntent.target;
  if (clickMoveTarget) {
    const anchor = getPlayerMoveAnchor(scene);
    const dist = Math.hypot(clickMoveTarget.x - anchor.x, clickMoveTarget.y - anchor.y);
    if (dist <= Math.max(CLICK_ARRIVE_DIST, speed + 1)) { clickMoveTarget = null; }
    else {
      const a = Math.atan2(clickMoveTarget.y - anchor.y, clickMoveTarget.x - anchor.x);
      dx = Math.cos(a); dy = Math.sin(a);
      wantsMove = true;
    }
  }

  // Keyboard overrides click-to-move
  if (inputIntent.dir.x !== 0 || inputIntent.dir.y !== 0) {
    clickMoveTarget = null;
    dx = inputIntent.dir.x; dy = inputIntent.dir.y;
    wantsMove = true;
  }

  // Direction & animation
  if (wantsMove) {
    const len = Math.hypot(dx, dy);
    if (len > 0) { dx /= len; dy /= len; }
    player.dir = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? DIR.RIGHT : DIR.LEFT)
      : (dy > 0 ? DIR.DOWN : DIR.UP);
    player.moving = true;
    player.animTimer++;
    if (player.animTimer >= ANIM_TICK) {
      player.animTimer = 0;
      player.walkToggle = !player.walkToggle;
      player.frame = player.walkToggle ? FRAME.WALK1 : FRAME.WALK2;
    }
  } else {
    player.moving = false;
    player.frame = FRAME.IDLE;
    player.animTimer = 0;
  }

  // Movement + collision
  if (wantsMove) {
    const nx = player.x + dx * speed;
    const ny = player.y + dy * speed;

    let res = resolve(nx + hitbox.ox, ny + hitbox.oy, hitbox.w, hitbox.h, scene.blocked);
    // Slide along walls
    if (res.x === player.x + hitbox.ox && res.y === player.y + hitbox.oy) {
      const rx = resolve(nx + hitbox.ox, player.y + hitbox.oy, hitbox.w, hitbox.h, scene.blocked);
      const ry = resolve(player.x + hitbox.ox, ny + hitbox.oy, hitbox.w, hitbox.h, scene.blocked);
      if (rx.x !== player.x + hitbox.ox) res = rx;
      else if (ry.y !== player.y + hitbox.oy) res = ry;
    }

    const c = clamp(res.x, res.y, hitbox.w, hitbox.h, scene);
    player.x = c.x - hitbox.ox;
    player.y = c.y - hitbox.oy;
  }

  // --- Scene transitions ---
  const pr = getPlayerCollisionRect(scene);

  if (currentSceneId === 'village') {
    for (const h of scene.houses) {
      if (overlaps(pr, h.door)) {
        return {
          transition: true,
          transitionRequest: {
            type: 'enter-house',
            to: h.interiorId,
            houseId: h.id,
          },
        };
      }
    }
  }

  if (currentSceneId !== 'village' && scene.exitDoor && overlaps(pr, scene.exitDoor)) {
    return {
      transition: true,
      transitionRequest: {
        type: 'exit-house',
        to: 'village',
        houseId: enteredHouseId,
      },
    };
  }

  if (currentSceneId !== 'village' && scene.videoSpot) {
    videoSpotActive = overlaps(pr, scene.videoSpot.trigger);
  } else {
    videoSpotActive = false;
  }

  return { transition: false };
}
