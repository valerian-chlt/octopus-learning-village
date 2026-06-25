// Main game loop — bootstrap, init, and run
import { initInput, getInputIntent } from './input.js?v=20260612-1346';
import { updatePlayer, getScene, canAcceptInput, applySceneTransition } from './player.js?v=20260612-1346';
import { initRenderer, renderFrame, getLogicalXY, preloadAssets, handleUiPointer, loadVideoIndex } from './renderer.js?v=20260612-1346';
import { TRANSITION_TOTAL_FRAMES, TRANSITION_SWITCH_FRAME } from './constants.js?v=20260612-1346';

const canvas = document.getElementById('game-canvas');
const introOverlay = document.getElementById('intro-overlay');
const introStartButton = document.getElementById('intro-start');

// Initial canvas size (before game starts)
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// Show loading state
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#1a1a2e';
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = '#e0e0e0';
ctx.font = '16px monospace';
ctx.textAlign = 'center';
ctx.fillText('Loading assets…', canvas.width / 2, canvas.height / 2);

// Preload assets then start
const { promises } = preloadAssets();
promises.push(loadVideoIndex());

Promise.all(promises).then(() => {
  startGame();
}).catch(() => {
  startGame();
});

function startGame() {
  const scene = getScene();
  initRenderer(canvas, scene.bgW, scene.bgH);

  initInput(canvas, (cx, cy) => getLogicalXY(cx, cy), (cx, cy) => handleUiPointer(cx, cy));
  let hasStarted = !introOverlay;

  const beginDemo = () => {
    if (hasStarted) return;
    hasStarted = true;
    introOverlay.classList.add('hidden');
  };

  introStartButton?.addEventListener('click', beginDemo);
  window.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && !hasStarted) {
      event.preventDefault();
      beginDemo();
    }
  });

  // Handle window resize
  window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  });

  // Control hints show for ~5 sec, then fade; reappear on scene transition
  let showHints = true;
  let hintTimer = 0;
  const HINT_DURATION = 300; // frames
  let transitionState = null;

  function getTransitionProgress(state) {
    if (!state) return 0;
    if (state.frame <= TRANSITION_SWITCH_FRAME) {
      return state.frame / TRANSITION_SWITCH_FRAME;
    }
    return 1 - ((state.frame - TRANSITION_SWITCH_FRAME) / (TRANSITION_TOTAL_FRAMES - TRANSITION_SWITCH_FRAME));
  }

  function loop() {
    let result = { transition: false };

    if (transitionState) {
      transitionState.frame++;
      if (!transitionState.switched && transitionState.frame >= TRANSITION_SWITCH_FRAME) {
        applySceneTransition(transitionState.request);
        transitionState.switched = true;
      }
      if (transitionState.frame >= TRANSITION_TOTAL_FRAMES) {
        transitionState = null;
      }
    } else if (!hasStarted) {
      result = { transition: false };
    } else {
      const intent = canAcceptInput() ? getInputIntent() : { dir: { x: 0, y: 0 }, target: null };
      result = updatePlayer(intent);
      if (result.transitionRequest) {
        transitionState = {
          frame: 0,
          switched: false,
          request: result.transitionRequest,
        };
      }
    }

    if (showHints) {
      hintTimer++;
      if (hintTimer > HINT_DURATION) showHints = false;
    }
    if (result.transition || transitionState) {
      hintTimer = 0;
      showHints = true;
    }

    renderFrame({
      showHints,
      transitionProgress: getTransitionProgress(transitionState),
    });
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}
