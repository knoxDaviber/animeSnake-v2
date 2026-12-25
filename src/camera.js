// camera.js: the scrolling camera and the view size.
// The world is COLS x ROWS tiles. It is drawn on its own canvas (#w) that fills the window; the HUD and menus live
// on a second canvas (#c) on top, which also fills the window. S.view says how much of the world fits the window on this device:
// the short side shows VIEW_SHORT_TILES tiles, the long side at most VIEW_LONG_MAX_TILES.
// S.cam = { x, y } is the top-left of the view in world pixels (null = snap on the next frame).

function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Sizes the world canvas to the window and works out the zoom. Runs at start-up and on resize / rotate.
function resizeView() {
  const cssW = innerWidth, cssH = innerHeight, short = Math.min(cssW, cssH), long = Math.max(cssW, cssH);
  const scale = Math.max(short / ((short < 600 ? VIEW_PHONE_TILES : VIEW_SHORT_TILES) * CELL), long / (VIEW_LONG_MAX_TILES * CELL)); // css px per world px
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  wcv.width = Math.round(cssW * dpr); wcv.height = Math.round(cssH * dpr);
  wcv.style.width = cssW + 'px'; wcv.style.height = cssH + 'px';
  wctx.imageSmoothingEnabled = false;
  S.view = { cssW, cssH, dpr, scale, w: cssW / scale, h: cssH / scale }; // w / h = world pixels visible
  // The UI canvas: 440 units wide on a tall screen, 640 units high on a wide one, so menus fill the window.
  const tall = cssW < cssH * 0.8, u = tall ? cssW / 440 : cssH / 640;
  SCREEN_W = Math.round(cssW / u); SCREEN_H = Math.round(cssH / u);
  SHOP_BOTTOM = SCREEN_H - 36; HELP_BOTTOM = SCREEN_H - 44; SHOP_ROW_H = tall ? 100 : 74;
  cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
  uiCtx.setTransform(u * dpr, 0, 0, u * dpr, 0, 0);
}
addEventListener('resize', resizeView);
addEventListener('orientationchange', () => setTimeout(resizeView, 200));

function openBounds() { // the box around every open room, in world pixels
  const xs = S.openRooms.map(ri => ri % GRID), ys = S.openRooms.map(ri => Math.floor(ri / GRID)), R = ROOM * CELL;
  return { x0: Math.min(...xs) * R, x1: (Math.max(...xs) + 1) * R, y0: Math.min(...ys) * R, y1: (Math.max(...ys) + 1) * R };
}
// Where the camera wants to be: centred on the hero, but it does not show more of the unopened dark than it has to.
function camTarget() {
  const h = S.snake[0], v = S.view;
  const p = S.prev && S.prev.length ? lerpPos(S.prev, 0, h, S.heroAlpha) : { x: h.x * CELL, y: h.y * CELL };
  const b = openBounds(), m = CELL;             // never look further than a little past the open rooms
  const fit = (c, lo, hi, size) => hi - lo + 2 * m <= size ? (lo + hi - size) / 2 : clampNum(c - size / 2, lo - m, hi + m - size);
  return { x: fit(p.x + CELL / 2, b.x0, b.x1, v.w), y: fit(p.y + CELL / 2, b.y0, b.y1, v.h) };
}

// Called every frame from loop() in main.js, before draw().
function updateCamera(t) {
  const goal = camTarget(), c = S.cam, v = S.view;
  if (!c || Math.hypot(goal.x - c.x, goal.y - c.y) > Math.min(v.w, v.h) * 0.75) { S.cam = goal; S.camT = t; return; } // first frame, revive, portal: snap
  const dt = clampNum(t - S.camT, 0, 100); S.camT = t;
  const k = 1 - Math.exp(-dt / CAM_SMOOTH_MS);
  c.x += (goal.x - c.x) * k; c.y += (goal.y - c.y) * k;
}

// The tiles currently in view (x1 / y1 include the partly visible last column / row).
function viewTiles() {
  const v = S.view, c = S.cam || camTarget(), x0 = Math.floor(c.x / CELL), y0 = Math.floor(c.y / CELL);
  return { x0, y0, x1: Math.ceil((c.x + v.w) / CELL), y1: Math.ceil((c.y + v.h) / CELL) };
}
// True if the tile is inside the camera view (partly visible edge tiles count). Pass viewTiles() as v when checking many tiles.
function onScreen(x, y, v = viewTiles()) { return x >= v.x0 && x <= v.x1 && y >= v.y0 && y <= v.y1; }
function worldToUi(wx, wy) { // a world pixel -> a point on the UI canvas
  const v = S.view, c = S.cam || camTarget(), r = cv.getBoundingClientRect();
  return { x: ((wx - c.x) * v.scale - r.left) * SCREEN_W / r.width, y: ((wy - c.y) * v.scale - r.top) * SCREEN_H / r.height };
}