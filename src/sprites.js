// sprites.js: loads the sprite sheets. Drawing lives in render.js. The art is made by tools/make_sprites.py.
//  * Directional sheets (heroes, followers, snakes): 4 frames x 4 rows (down, right, up, spare), square frames of any size.
//  * Item sheets (food, hazard, mine, recruit): one row of square frames.
// Each sheet is prepared once: sh.big = enlarged with hard pixels (so it stays crisp at any zoom), sh.white = its silhouette
// (hit flashes). Heroes also get a pale rim, so you can always find yourself.

const SHEET_PX = 64;                               // every frame is enlarged to at least this size
function bakeSheet(sh, rows, rim) {
  const f = Math.round(sh.img.height / rows), cols = Math.floor(sh.img.width / f), k = Math.max(1, Math.round(SHEET_PX / f)), F = f * k;
  const make = fn => { const c = document.createElement('canvas'); c.width = cols * F; c.height = rows * F; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; fn(g, c); return c; };
  const plain = make(g => g.drawImage(sh.img, 0, 0, cols * f, rows * f, 0, 0, cols * F, rows * F));
  const tint = col => make((g, c) => { g.drawImage(plain, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); });
  sh.white = tint('#ffffff'); sh.plain = plain;
  sh.big = !rim ? plain : make(g => {
    const edge = tint(rim), d = 2;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      g.save(); g.beginPath(); g.rect(c * F, r * F, F, F); g.clip();
      for (const [x, y] of [[-d, 0], [d, 0], [0, -d], [0, d], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(edge, x, y);
      g.restore();
    }
    g.drawImage(plain, 0, 0);
  });
  sh.f = F; sh.frames = cols; sh.ready = true;
}
function loadSheet(src, rows = 1, rim) {
  const sh = { img: new Image(), ready: false };
  sh.img.onload = () => bakeSheet(sh, rows, rim);
  sh.img.onerror = () => console.warn('Missing sprite sheet:', src);
  sh.img.src = src;
  return sh;
}

const DIR_ROW = { down: 0, right: 1, up: 2 };
const IMG = '../assets/images/';
const dirSheet = (path, rim) => loadSheet(path, 4, rim);
const snakeSheets = id => ({ head: dirSheet(`${IMG}enemies/${id}_head.png`), body: dirSheet(`${IMG}enemies/${id}_body.png`), tail: dirSheet(`${IMG}enemies/${id}_tail.png`) });

const SPRITES = {
  food: loadSheet(IMG + 'food.png'),
  hazard: loadSheet(IMG + 'hazard.png'),
  mine: loadSheet(IMG + 'mine.png'),
  recruit: loadSheet(IMG + 'recruit.png'),
  wizard: loadSheet(IMG + 'enemies/wizard.png', 2),   // row 0 calm, row 1 charging
  snakes: Object.fromEntries([...Object.keys(ENEMY_TYPES), 'serpent'].map(id => [id, snakeSheets(id)])),
};

// The playable heroes: slot 0 of the chain. Same order as HEAD_DEFS in heads.js (Swordsman, Magician, Gunman, Goliath, Summoner).
const HEADS = ['character1', 'magician', 'gunman', 'goliath', 'summoner'].map(name => Object.assign(dirSheet(`${IMG}characters/${name}.png`, '#e9fbff'), { name }));
