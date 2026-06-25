// Canvas renderer — draws the scene, houses, player, and UI overlay
import { SCENES } from './scenes.js?v=20260612-1346';
import {
  player,
  getScene,
  getPlayerWorldCenter,
  getEnteredHouse,
  isVideoSpotActive,
  getVisitedHouseCount,
  getTotalHouseCount,
} from './player.js?v=20260612-1346';
import {
  SPRITE_OX,
  SPRITE_OY,
  SPRITE_FW,
  SPRITE_FH,
  OUTDOOR_CAMERA_ZOOM,
  INDOOR_CAMERA_ZOOM,
} from './constants.js?v=20260612-1346';

// --- Image cache ---
const imgCache = {};
function loadImg(src) {
  if (!imgCache[src]) {
    const img = new Image();
    img.src = src;
    imgCache[src] = img;
  }
  return imgCache[src];
}

// Preload all assets
export function preloadAssets() {
  const urls = new Set();
  for (const s of Object.values(SCENES)) {
    if (!s.proceduralBackground) urls.add(s.background);
    for (const h of (s.houses || [])) urls.add(h.sprite);
  }
  urls.add('assets/sprites/octopus-sheet.png');
  urls.add('assets/tiles/bridge_transparent.png');
  let loaded = 0;
  const total = urls.size;
  const promises = [...urls].map(url => new Promise(resolve => {
    const img = loadImg(url);
    if (img.complete) { loaded++; resolve(); return; }
    img.onload = () => { loaded++; resolve(); };
    img.onerror = () => { loaded++; resolve(); };
  }));
  return { promises, total };
}

// --- State ---
let canvas, ctx;
let scale = 1;
let offsetX = 0, offsetY = 0;
let camera = { x: 0, y: 0, w: 0, h: 0 };
let videoIndex = {};
let uiHitAreas = [];
let videoOverlay, videoOverlayTitle, videoOverlaySubtitle, videoOverlayList, videoOverlayClose;
let lastVideoActivationAt = 0;
let currentVideoOverlayKey = '';
let videoOverlayDismissed = false;

function openVideoUrl(url) {
  if (!url) return false;

  const popup = window.open(url, '_blank');
  if (popup) popup.opener = null;
  return true;
}

function activateVideoCard(event) {
  const card = event.target.closest('.video-card');
  if (!card) return false;

  const now = Date.now();
  if (now - lastVideoActivationAt < 450) {
    event.preventDefault();
    return true;
  }

  lastVideoActivationAt = now;
  event.preventDefault();
  event.stopPropagation();
  return openVideoUrl(card.getAttribute('data-url') || card.getAttribute('href'));
}

function initVideoOverlay() {
  if (videoOverlay) return;
  videoOverlay = document.getElementById('video-overlay');
  videoOverlayTitle = document.getElementById('video-overlay-title');
  videoOverlaySubtitle = document.getElementById('video-overlay-subtitle');
  videoOverlayList = document.getElementById('video-overlay-list');
  videoOverlayClose = document.getElementById('video-overlay-close');
  if (!videoOverlayList) return;

  ['click', 'pointerup', 'touchend'].forEach((eventName) => {
    videoOverlayList.addEventListener(eventName, activateVideoCard, { passive: false });
  });
  videoOverlayClose?.addEventListener('click', () => {
    videoOverlayDismissed = true;
    videoOverlay.classList.add('hidden');
    videoOverlay.setAttribute('aria-hidden', 'true');
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !videoOverlay.classList.contains('hidden')) {
      videoOverlayDismissed = true;
      videoOverlay.classList.add('hidden');
      videoOverlay.setAttribute('aria-hidden', 'true');
    }
  });
}

export async function loadVideoIndex() {
  try {
    const res = await fetch('data/videos-by-house.json');
    if (res.ok) {
      videoIndex = await res.json();
      return;
    }
  } catch {
    videoIndex = {};
  }
}

export function handleUiPointer(canvasX, canvasY) {
  for (const hit of uiHitAreas) {
    if (
      canvasX >= hit.x &&
      canvasX <= hit.x + hit.w &&
      canvasY >= hit.y &&
      canvasY <= hit.y + hit.h
    ) {
      return openVideoUrl(hit.url);
    }
  }
  return false;
}

export function initRenderer(c, logicalW, logicalH) {
  canvas = c;
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  initVideoOverlay();
  computeScale(logicalW, logicalH);
}

function computeScale(logicalW, logicalH) {
  const vw = canvas.clientWidth || canvas.width || 800;
  const vh = canvas.clientHeight || canvas.height || 600;
  scale = Math.max(0.01, Math.min(vw / logicalW, vh / logicalH));
  offsetX = (vw - logicalW * scale) / 2;
  offsetY = (vh - logicalH * scale) / 2;
}

function updateCamera(scene) {
  const vw = canvas.clientWidth || canvas.width || 800;
  const vh = canvas.clientHeight || canvas.height || 600;
  const zoom = scene.id === 'village' ? OUTDOOR_CAMERA_ZOOM : INDOOR_CAMERA_ZOOM;

  camera.w = Math.min(scene.bgW, vw / zoom);
  camera.h = Math.min(scene.bgH, vh / zoom);

  const center = getPlayerWorldCenter();
  const maxX = Math.max(0, scene.bgW - camera.w);
  const maxY = Math.max(0, scene.bgH - camera.h);

  camera.x = Math.max(0, Math.min(center.x - camera.w / 2, maxX));
  camera.y = Math.max(0, Math.min(center.y - camera.h / 2, maxY));

  computeScale(camera.w, camera.h);
}

export function getLogicalXY(canvasX, canvasY) {
  return {
    x: ((canvasX - offsetX) / scale) + camera.x,
    y: ((canvasY - offsetY) / scale) + camera.y,
  };
}

// --- Draw helpers ---
function drawImage(img, x, y, w, h) {
  const dx = (x - camera.x) * scale + offsetX;
  const dy = (y - camera.y) * scale + offsetY;
  ctx.drawImage(img, dx, dy, w * scale, h * scale);
}

function drawImageCropped(img, sx, sy, sw, sh, dx, dy, dw, dh) {
  ctx.drawImage(img, sx, sy, sw, sh,
    (dx - camera.x) * scale + offsetX, (dy - camera.y) * scale + offsetY,
    dw * scale, dh * scale);
}

function drawRect(x, y, w, h, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x * scale + offsetX, y * scale + offsetY, w * scale, h * scale);
  ctx.globalAlpha = 1;
}

function drawWorldRect(x, y, w, h, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(
    (x - camera.x) * scale + offsetX,
    (y - camera.y) * scale + offsetY,
    w * scale,
    h * scale,
  );
  ctx.globalAlpha = 1;
}

function drawWorldCircle(x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc((x - camera.x) * scale + offsetX, (y - camera.y) * scale + offsetY, r * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWorldRoundedRect(x, y, w, h, r, color, alpha = 1) {
  const sx = (x - camera.x) * scale + offsetX;
  const sy = (y - camera.y) * scale + offsetY;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(sx, sy, w * scale, h * scale, r * scale);
  ctx.fill();
  ctx.restore();
}

function getNearestHouse(scene) {
  if (!scene.houses || scene.houses.length === 0) return null;

  const center = getPlayerWorldCenter();
  let nearest = null;
  let nearestDist = Infinity;

  for (const house of scene.houses) {
    const doorCenterX = house.door.x + house.door.w / 2;
    const doorCenterY = house.door.y + house.door.h / 2;
    const dist = Math.hypot(center.x - doorCenterX, center.y - doorCenterY);
    if (dist < 118 && dist < nearestDist) {
      nearest = house;
      nearestDist = dist;
    }
  }

  return nearest;
}

function getSortedVideosForHouse(house) {
  const videos = [...(videoIndex[house.id] || [])];
  const labelTerms = house.label.toLowerCase().split(/[^a-z0-9]+/i).filter(Boolean);
  const categoryTerms = house.id.toLowerCase().split(/[^a-z0-9]+/i).filter(Boolean);

  videos.sort((a, b) => {
    const aTitle = String(a.title || '').toLowerCase();
    const bTitle = String(b.title || '').toLowerCase();
    const aSummary = String(a.mini_summary_fr || '').toLowerCase();
    const bSummary = String(b.mini_summary_fr || '').toLowerCase();

    const aScore = [...labelTerms, ...categoryTerms].reduce((score, term) => (
      score + (aTitle.includes(term) ? 3 : 0) + (aSummary.includes(term) ? 1 : 0)
    ), 0);
    const bScore = [...labelTerms, ...categoryTerms].reduce((score, term) => (
      score + (bTitle.includes(term) ? 3 : 0) + (bSummary.includes(term) ? 1 : 0)
    ), 0);

    if (bScore !== aScore) return bScore - aScore;

    const aDate = Date.parse(a.upload_date || '') || 0;
    const bDate = Date.parse(b.upload_date || '') || 0;
    return bDate - aDate;
  });

  return videos;
}

function formatVideoDate(value) {
  const ts = Date.parse(value || '');
  if (!ts) return 'Unknown date';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function syncVideoOverlay(scene) {
  if (!videoOverlay) return;
  if (scene.id === 'village' || !isVideoSpotActive()) {
    videoOverlay.classList.add('hidden');
    videoOverlay.setAttribute('aria-hidden', 'true');
    currentVideoOverlayKey = '';
    videoOverlayDismissed = false;
    return;
  }

  if (videoOverlayDismissed) return;

  const house = getEnteredHouse();
  if (!house) return;

  const videos = getSortedVideosForHouse(house);
  const overlayKey = JSON.stringify({
    houseId: house.id,
    videoUrls: videos.map(video => video.url),
  });

  if (overlayKey !== currentVideoOverlayKey) {
    currentVideoOverlayKey = overlayKey;
    videoOverlayTitle.textContent = house.label;
    videoOverlaySubtitle.textContent = `${videos.length} curated videos for this theme`;
    videoOverlayList.innerHTML = videos.map(video => `
    <a class="video-card" href="${escapeHtml(video.url)}" data-url="${escapeHtml(video.url)}" target="_blank" rel="noopener noreferrer">
      <div>
        <div class="video-card__meta">
          <span>${escapeHtml(formatVideoDate(video.upload_date))}</span>
          <span>${escapeHtml(house.label)}</span>
        </div>
        <h3 class="video-card__title">${escapeHtml(video.title || 'Untitled video')}</h3>
        <p class="video-card__summary">A curated Tina Huang video connected to this house's theme.</p>
      </div>
      <span class="video-card__cta">Watch</span>
    </a>
    `).join('');

    if (videos.length === 0) {
      videoOverlayList.innerHTML = `
        <div class="video-card">
          <div>
            <h3 class="video-card__title">No videos loaded</h3>
            <p class="video-card__summary">This house does not have a video collection yet.</p>
          </div>
        </div>
      `;
    }
  }

  videoOverlay.classList.remove('hidden');
  videoOverlay.setAttribute('aria-hidden', 'false');
}

// --- Scene render ---

export function renderFrame({ showHints, transitionProgress = 0 }) {
  const scene = getScene();
  uiHitAreas = [];

  // Canvas pixel size — use viewport dimensions, fallback to 800×600
  const vw = canvas.clientWidth || window.innerWidth || 800;
  const vh = canvas.clientHeight || window.innerHeight || 600;
  canvas.width = vw;
  canvas.height = vh;
  updateCamera(scene);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  // Background
  if (scene.proceduralBackground) {
    drawVillageBackground(scene);
  } else {
    const bgImg = loadImg(scene.background);
    ctx.drawImage(
      bgImg,
      camera.x,
      camera.y,
      camera.w,
      camera.h,
      offsetX,
      offsetY,
      camera.w * scale,
      camera.h * scale,
    );
  }

  // Houses (village only)
  if (scene.houses) {
    for (const h of scene.houses) {
      const hImg = loadImg(h.sprite);
      drawImage(hImg, h.x, h.y, h.w, h.h);
    }
  }

  drawNearbyHouseLabel(scene);

  // Player
  drawPlayer();

  // Control hint overlay
  if (showHints) {
    drawHints();
  }
  drawPortfolioStatus(scene);

  drawInteriorHotspot(scene);
  syncVideoOverlay(scene);

  if (transitionProgress > 0) {
    drawTransitionOverlay(transitionProgress);
  }
}

function drawVillageBackground(scene) {
  drawWorldRect(0, 0, scene.bgW, scene.bgH, '#73b94b');

  const grassDots = [
    [128, 160], [235, 122], [392, 190], [742, 146], [1058, 154], [1168, 240],
    [128, 535], [506, 514], [1018, 546], [1132, 642], [146, 902], [468, 960],
    [790, 1034], [1084, 932], [360, 402], [704, 444], [930, 410],
  ];
  for (const [x, y] of grassDots) {
    drawWorldCircle(x, y, 18, '#559c3f', 0.38);
    drawWorldCircle(x + 14, y + 7, 10, '#3f8736', 0.25);
  }

  // Horizontal Roads
  drawPath(60, 410, 1130, 60);
  drawPath(60, 750, 1130, 60);
  drawPath(60, 1090, 1130, 60);

  // Vertical Roads (between houses)
  drawPath(90, 150, 60, 970);
  drawPath(445, 150, 60, 970);
  drawPath(805, 150, 60, 970);
  drawPath(1160, 150, 60, 970);

  // Small paths connecting to bridge over pond
  drawPath(625, 440, 60, 40);
  drawPath(625, 720, 60, 10);

  renderPaths();

  drawWorldRoundedRect(490, 500, 270, 210, 78, '#2f8cc7');
  drawWorldRoundedRect(510, 520, 230, 170, 58, '#47b3df', 0.72);
  drawWorldCircle(560, 580, 10, '#6bbf5e', 0.95);
  drawWorldCircle(680, 640, 13, '#6bbf5e', 0.95);

  const bridgeImg = loadImg('assets/tiles/bridge_transparent.png');
  drawImage(bridgeImg, 595, 480, 60, 250);

  drawTreeLine();
  drawDecorations();
}

const pathsToDraw = [];

function drawPath(x, y, w, h) {
  pathsToDraw.push({x, y, w, h});
}

function renderPaths() {
  for (const p of pathsToDraw) {
    if (Math.abs(p.w) < 140) {
      drawWorldRoundedRect(p.x - p.w / 2, p.y, p.w, p.h, 42, '#d8b765', 1);
    } else {
      const left = p.w > 0 ? p.x : p.x + p.w;
      drawWorldRoundedRect(left, p.y - p.h / 2, Math.abs(p.w), p.h, 42, '#d8b765', 1);
    }
  }
  for (const p of pathsToDraw) {
    if (Math.abs(p.w) < 140) {
      drawWorldRoundedRect(p.x - p.w / 2 + 10, p.y + 8, p.w - 20, p.h - 16, 30, '#dfc070', 1);
    } else {
      const left = p.w > 0 ? p.x : p.x + p.w;
      drawWorldRoundedRect(left + 8, p.y - p.h / 2 + 10, Math.abs(p.w) - 16, p.h - 20, 28, '#dfc070', 1);
    }
  }
  pathsToDraw.length = 0;
}

function drawTreeLine() {
  const trees = [
    [46, 70], [122, 78], [212, 58], [308, 78], [410, 62], [514, 74], [840, 66], [938, 78], [1044, 56], [1146, 82],
    [38, 226], [42, 392], [48, 748], [72, 1030], [1184, 224], [1180, 392], [1172, 714], [1160, 1000],
  ];
  for (const [x, y] of trees) drawTree(x, y, 42);
}

function drawTree(x, y, r) {
  drawWorldRect(x - 8, y + r * 0.55, 16, 26, '#6f4728');
  drawWorldCircle(x, y, r, '#2f7f3a');
  drawWorldCircle(x - r * 0.42, y + r * 0.14, r * 0.7, '#3f9d45');
  drawWorldCircle(x + r * 0.4, y + r * 0.08, r * 0.72, '#4da94a');
  drawWorldCircle(x, y - r * 0.36, r * 0.7, '#62b74f');
}

function drawDecorations() {
  const bushes = [
    [445, 250], [805, 250],
    [445, 600], [805, 600],
    [445, 950], [805, 950],
    [120, 450], [840, 450],
    [120, 790], [840, 790]
  ];
  for (const [x, y] of bushes) {
    drawWorldCircle(x, y, 18, '#438d39');
    drawWorldCircle(x + 18, y + 4, 14, '#56a545');
    drawWorldCircle(x - 15, y + 7, 12, '#68b653');
  }

  const flowers = [
    [445, 280, '#e46c8d'], [805, 280, '#f5d25c'],
    [445, 630, '#e46c8d'], [805, 630, '#f1a34f'],
    [445, 980, '#f5d25c'], [805, 980, '#9f86db'],
  ];
  for (const [x, y, color] of flowers) {
    drawWorldCircle(x - 7, y, 5, color);
    drawWorldCircle(x + 7, y, 5, color);
    drawWorldCircle(x, y - 7, 5, color);
    drawWorldCircle(x, y + 7, 5, color);
    drawWorldCircle(x, y, 4, '#fff2a8');
  }
}

function drawPlayer() {
  const scene = getScene();
  const pSize = scene.playerSize;
  const sx = SPRITE_OX[player.frame];
  const sy = SPRITE_OY[player.dir];

  drawImageCropped(
    loadImg('assets/sprites/octopus-sheet.png'),
    sx, sy, SPRITE_FW, SPRITE_FH,
    player.x, player.y, pSize, pSize,
  );
}

function drawNearbyHouseLabel(scene) {
  const house = getNearestHouse(scene);
  if (!house) return;

  const label = house.label;
  const fontSize = 12;
  const paddingX = 10;
  const paddingY = 7;
  const doorCenterX = house.door.x + house.door.w / 2;
  const textY = house.door.y - 18;
  const screenX = (doorCenterX - camera.x) * scale + offsetX;
  const screenY = (textY - camera.y) * scale + offsetY;

  ctx.save();
  ctx.font = `${fontSize}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textWidth = ctx.measureText(label).width;
  const boxWidth = textWidth + paddingX * 2;
  const boxHeight = fontSize + paddingY * 2;
  const boxX = screenX - boxWidth / 2;
  const boxY = screenY - boxHeight / 2;

  ctx.globalAlpha = 0.92;
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
  ctx.fillRect(screenX - 7, boxY + boxHeight - 1, 14, 8);

  ctx.fillStyle = '#f5efcf';
  ctx.fillText(label, screenX, boxY + boxHeight / 2);
  ctx.restore();
}

function drawHints() {
  const w = canvas.width;
  const h = canvas.height;
  const padding = 16;

  ctx.save();
  ctx.globalAlpha = 0.85;

  // Bottom-center pill
  const text = w < 520 ? 'WASD / tap / D-pad' : 'Arrows / WASD to move  |  Tap / Click / D-pad to move';
  ctx.font = '14px monospace';
  const tm = ctx.measureText(text);
  const tw = Math.min(tm.width, w - padding * 4);
  const th = 24;
  const bx = (w - tw) / 2 - padding;
  const by = h - th - padding * 3;
  const bw = tw + padding * 2;
  const bh = th + padding;

  // Hint background
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(bx, by, bw, bh);

  ctx.fillStyle = '#e0e0e0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, by + bh / 2);

  // Scene label (top-left)
  const scene = getScene();
  let label = 'Village';
  if (scene.id !== 'village') {
    const enteredHouse = getEnteredHouse();
    if (enteredHouse?.label) label = enteredHouse.label;
  }

  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  const lx = padding, ly = padding;
  const lm = ctx.measureText(label);
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(lx - 4, ly - 2, lm.width + 12, 22);
  ctx.fillStyle = '#f0f0f0';
  ctx.fillText(label, lx + 2, ly + 12);

  ctx.restore();
}

function drawPortfolioStatus(scene) {
  const visited = getVisitedHouseCount();
  const total = getTotalHouseCount();
  const isInterior = scene.id !== 'village';
  const headline = isInterior
    ? 'Open the spotlight terminal to sample the content'
    : visited === total
      ? 'All houses visited. This build is ready for a quick portfolio review.'
      : 'Visit the themed houses to show range across AI topics';
  const progress = `${visited}/${total} houses visited`;

  ctx.save();
  ctx.globalAlpha = 0.94;
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const panelWidth = Math.min(390, canvas.width - 24);
  const x = canvas.width - panelWidth - 12;
  const y = 12;
  const lineHeight = 18;
  const lines = wrapText(headline, panelWidth - 24);
  const panelHeight = 40 + (lines.length * lineHeight);

  ctx.fillStyle = '#101727';
  ctx.fillRect(x, y, panelWidth, panelHeight);

  ctx.fillStyle = '#f8d785';
  ctx.fillText(progress, x + 12, y + 10);

  ctx.fillStyle = '#eef3ff';
  lines.forEach((line, index) => {
    ctx.fillText(line, x + 12, y + 30 + (index * lineHeight));
  });
  ctx.restore();
}

function drawInteriorHotspot(scene) {
  if (scene.id === 'village' || !scene.videoSpot) return;

  const { pedestal, trigger, light } = scene.videoSpot;
  const active = isVideoSpotActive();

  drawWorldCircle(light.x, light.y, light.r, '#ffe89f', active ? 0.42 : 0.24);
  drawWorldCircle(light.x, light.y, light.r * 0.66, '#fff6cb', active ? 0.52 : 0.28);
  drawWorldCircle(light.x, light.y, light.r * 0.36, '#fffdf1', active ? 0.66 : 0.34);

  drawWorldRoundedRect(pedestal.x, pedestal.y, pedestal.w, pedestal.h, 24, '#f4d06a', 0.98);
  drawWorldRoundedRect(pedestal.x + 8, pedestal.y + 10, pedestal.w - 16, pedestal.h - 18, 18, '#f8e7a4', 0.98);
  drawWorldRoundedRect(pedestal.x + 26, pedestal.y + 18, pedestal.w - 52, pedestal.h - 38, 16, '#d52e2e', 1);

  const playLeft = pedestal.x + pedestal.w / 2 - 16;
  const playTop = pedestal.y + pedestal.h / 2 - 18;
  ctx.save();
  ctx.fillStyle = '#fff7db';
  ctx.beginPath();
  ctx.moveTo((playLeft - camera.x) * scale + offsetX, (playTop - camera.y) * scale + offsetY);
  ctx.lineTo((playLeft - camera.x) * scale + offsetX, (playTop + 36 - camera.y) * scale + offsetY);
  ctx.lineTo((playLeft + 34 - camera.x) * scale + offsetX, (playTop + 18 - camera.y) * scale + offsetY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (!active) {
    const prompt = 'Step onto the glow';
    const fontSize = 12;
    const screenX = (trigger.x + trigger.w / 2 - camera.x) * scale + offsetX;
    const screenY = (trigger.y - 20 - camera.y) * scale + offsetY;
    ctx.save();
    ctx.font = `${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const width = ctx.measureText(prompt).width + 16;
    ctx.fillStyle = '#1a1a2e';
    ctx.globalAlpha = 0.9;
    ctx.fillRect(screenX - width / 2, screenY - 12, width, 24);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff4cd';
    ctx.fillText(prompt, screenX, screenY);
    ctx.restore();
  }
}

function wrapText(text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function drawTransitionOverlay(progress) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(progress, 1));
  ctx.fillStyle = '#05040b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}
