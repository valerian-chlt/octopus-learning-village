// Game constants — shared across all modules
export const BUILD_VERSION = '20260612-1346';
export const WORLD_W = 1254;
export const WORLD_H = 1254;

// Octopus sprite sheet layout (4 rows × 3 cols, 256×256 px frames)
export const SPRITE_COLS = 3;
export const SPRITE_ROWS = 4;
export const SPRITE_FW = 256;
export const SPRITE_FH = 256;
// Frame origins inside the sheet (hand-tuned from image inspection)
export const SPRITE_OX = [176, 512, 848];
export const SPRITE_OY = [48, 336, 624, 912];
// Direction mapping: row → facing
export const DIR = { DOWN: 0, LEFT: 1, RIGHT: 2, UP: 3 };
// Column mapping: 0=walk-1, 1=idle, 2=walk-2
export const FRAME = { WALK1: 0, IDLE: 1, WALK2: 2 };

// Player sizes (logical pixels)
export const PLAYER_OUTDOOR = 48;
export const PLAYER_INDOOR = 96;

// Speeds (logical px per frame at 60 fps)
export const SPEED_OUTDOOR = 3;
export const SPEED_INDOOR = 4;

// Animation timing (frames between sprite switches)
export const ANIM_TICK = 8;

// Cooldown after scene transition (frames) to prevent instant re-trigger
export const EXIT_COOLDOWN = 30;

// Minimum distance for click-to-move arrival
export const CLICK_ARRIVE_DIST = 4;

// Camera zoom per scene type
export const OUTDOOR_CAMERA_ZOOM = 1.45;
export const INDOOR_CAMERA_ZOOM = 0.68;

// Scene transition fade timings
export const TRANSITION_TOTAL_FRAMES = 28;
export const TRANSITION_SWITCH_FRAME = 14;
