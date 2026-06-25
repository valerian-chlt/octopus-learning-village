// Input manager — keyboard + touch/click, emits intent each frame
const keys = {};
const touchDirState = { up: false, down: false, left: false, right: false };
let clickTarget = null; // { x, y } in logical coords, or null

export function initInput(canvas, getLogicalXY, handleUiPointer = null) {
  // Keyboard
  window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
  });

  // Click / tap on canvas
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    if (handleUiPointer?.(cx, cy)) return;
    const logical = getLogicalXY(cx, cy);
    if (logical) clickTarget = logical;
  });

  // Touch (mobile)
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    if (!touch) return;
    const cx = touch.clientX - rect.left;
    const cy = touch.clientY - rect.top;
    if (handleUiPointer?.(cx, cy)) return;
    const logical = getLogicalXY(cx, cy);
    if (logical) clickTarget = logical;
  }, { passive: false });

  bindTouchControls();
}

export function getInputIntent() {
  const dir = { x: 0, y: 0 };

  if (keys['ArrowUp'] || keys['w'] || keys['W']) dir.y = -1;
  if (keys['ArrowDown'] || keys['s'] || keys['S']) dir.y = 1;
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) dir.x = -1;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) dir.x = 1;
  if (touchDirState.up) dir.y -= 1;
  if (touchDirState.down) dir.y += 1;
  if (touchDirState.left) dir.x -= 1;
  if (touchDirState.right) dir.x += 1;

  const target = clickTarget;
  clickTarget = null; // consume each frame

  return { dir, target };
}

function bindTouchControls() {
  const buttons = document.querySelectorAll('[data-dir]');
  if (!buttons.length) return;

  const releaseAll = () => {
    Object.keys(touchDirState).forEach((dir) => {
      touchDirState[dir] = false;
    });
    buttons.forEach((button) => button.classList.remove('is-active'));
  };

  const press = (button) => {
    const dir = button.dataset.dir;
    if (!dir || !(dir in touchDirState)) return;
    releaseAll();
    touchDirState[dir] = true;
    button.classList.add('is-active');
  };

  buttons.forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      press(button);
    });
    button.addEventListener('pointerup', releaseAll);
    button.addEventListener('pointercancel', releaseAll);
    button.addEventListener('pointerleave', releaseAll);
  });

  window.addEventListener('pointerup', releaseAll);
  window.addEventListener('blur', releaseAll);
}
