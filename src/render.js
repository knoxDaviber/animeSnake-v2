// render.js: everything that draws. Reads S, never changes game state (hud() only touches the page text).

const cv = document.getElementById('c');
let ctx = cv.getContext('2d');   // the UI canvas. draw() points it at the world canvas while it draws the world layers
const uiCtx = ctx;
const wcv = document.getElementById('w'), wctx = wcv.getContext('2d');
let wOpacity = 1;                // what the world canvas is currently set to (see worldOpacity)
ctx.imageSmoothingEnabled = false;

function hud() {} // nothing to refresh: the HUD is drawn on the canvas every frame (drawHud). Many files still call this. // the numbers now live on the canvas (drawHud); this only refreshes the info bar

// Draws one frame of a directional sheet to fill one tile (k = scale around the tile's centre). Sprites face right; left is
// mirrored. white = draw the silhouette instead (hit flash).
function drawDirectional(sh, fx, fy, tick, px, py, k = 1, white = false, img = white ? sh.white : sh.big) {
  const row = fy < 0 ? DIR_ROW.up : fy > 0 ? DIR_ROW.down : DIR_ROW.right, F = sh.f, w = SPRITE * k;
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.translate(px + CELL / 2, py + CELL / 2);
  if (!fy && fx < 0) ctx.scale(-1, 1);
  ctx.drawImage(img, (tick % sh.frames) * F, row * F, F, F, -w / 2, -w / 2, w, w);
  ctx.restore();
}
// One row of square frames, looping with the animation clock.
function drawItem(sh, tick, px, py, size = SPRITE) {
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sh.big, (tick % sh.frames) * sh.f, 0, sh.f, sh.f, px, py, size, size);
  ctx.restore();
}
function drawShadow(px, py, w = 10) { ctx.fillStyle = 'rgba(4,2,12,.38)'; ctx.beginPath(); ctx.ellipse(px + CELL / 2, py + CELL - 3, w, 3.5, 0, 0, 6.3); ctx.fill(); }
// A soft round light, baked once per colour.
const GLOWS = {};
function drawGlow(cx, cy, r, color, alpha) {
  let g = GLOWS[color];
  if (!g) {
    g = GLOWS[color] = document.createElement('canvas'); g.width = g.height = 128;
    const c = g.getContext('2d'), q = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    q.addColorStop(0, color); q.addColorStop(0.35, color + '66'); q.addColorStop(1, color + '00'); c.fillStyle = q; c.fillRect(0, 0, 128, 128);
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha; ctx.drawImage(g, cx - r, cy - r, r * 2, r * 2); ctx.restore();
}

// ---- Objects -------------------------------------------------------------------
// Each draws its sprite, or a plain shape if the sheet is missing.
function drawSegment(r, px, py, isHead, white = false) { // a character in the chain: the head, or a follower
  const def = isHead ? null : FOLLOWERS[r.c];
  const ch = isHead ? HEADS[r.c % HEADS.length] : def.sheet;
  px = Math.round(px); py = Math.round(py);
  if (ch.ready) {
    drawDirectional(ch, r.fx, r.fy, S.tick, px, py - 2, isHead ? 1.28 : def.fusion ? 1.4 : 1.14, white);
  } else {
    ctx.fillStyle = isHead ? COLORS[r.c % COLORS.length] : def.color;
    ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
    if (isHead) { ctx.fillStyle = '#fff'; ctx.fillRect(px + 11, py + 11, 10, 10); }
    else {
      ctx.save();
      ctx.fillStyle = '#14101f'; ctx.font = '16px Boogaloo, system-ui'; ctx.textAlign = 'center';
      ctx.fillText(def.name[0], px + CELL / 2, py + 22);
      ctx.restore();
    }
  }
}
// One piece of an enemy snake. part = true (the head), false (body) or 'tail'. type picks the sheet.
function drawEnemySeg(part, fx, fy, px, py, type, k = 1, white = false) {
  const set = SPRITES.snakes[type] || SPRITES.snakes.normal, sh = part === true ? set.head : part === 'tail' ? set.tail : set.body;
  if (sh.ready) return drawDirectional(sh, fx, fy, S.tick, px, py, k, white);
  ctx.fillStyle = part === true ? '#e2304a' : '#a5163a';
  ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
}
function drawFood() { // the recruit keys (still the food sprite until it gets its own art)
  S.keys.forEach(k => {
    const ip = itemPos(k), x = ip.x, y = ip.y;
    drawGlow(x + 16, y + 16, 30, '#ffc83d', 0.34);
    if (SPRITES.food.ready) return drawItem(SPRITES.food, S.tick >> 1, x, y - 1 + Math.sin(performance.now() / 260 + k.x) * 2);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(x + 6, y + 6, CELL - 12, CELL - 12);
  });
}
function drawMines() {
  S.mines.forEach(m => {
    const ip = itemPos(m), x = ip.x, y = ip.y;
    drawGlow(x + 16, y + 16, 22, '#ff2f45', S.tick % 2 ? 0.2 : 0.45);
    if (SPRITES.mine.ready) return drawItem(SPRITES.mine, S.tick, x + 2, y + 2, 28);
    ctx.fillStyle = '#3a3a4a'; // fallback: dark disc with a blinking red light
    ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = S.tick % 2 ? '#ff4d4d' : '#7a1f1f';
    ctx.fillRect(x + 13, y + 13, 6, 6);
  });
}
function drawBlasts() { // explosion flash on every tile of the blast, fading out
  ctx.save();
  S.blasts.forEach(b => {
    ctx.globalAlpha = 0.85 * (1 - b.age / BLAST_TICKS);
    ctx.fillStyle = '#ff9a3c'; ctx.fillRect(b.x * CELL, b.y * CELL, CELL, CELL);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(b.x * CELL + 8, b.y * CELL + 8, CELL - 16, CELL - 16);
  });
  ctx.restore();
}
function drawZaps() { // bolt, gaze, shockwave and portal flashes, fading out
  ctx.save();
  S.zaps.forEach(z => {
    ctx.globalAlpha = 1;
    const fade = 1 - z.age / ZAP_TICKS;
    if (z.kind === 'gaze' || z.kind === 'wave') {          // a tinted patch on each tile
      ctx.fillStyle = `rgba(${z.kind === 'wave' ? '199,139,255' : '141,255,107'},${0.45 * fade})`;
      z.tiles.forEach(t => ctx.fillRect(t.x * CELL, t.y * CELL, CELL, CELL));
      return;
    }
    if (z.kind === 'portal') {                             // a ring on the entry and exit tile, growing as it fades
      ctx.globalAlpha = fade; ctx.strokeStyle = '#c78bff'; ctx.lineWidth = 3;
      [[z.x1, z.y1], [z.x2, z.y2]].forEach(([tx, ty]) => {
        ctx.beginPath(); ctx.arc(tx * CELL + CELL / 2, ty * CELL + CELL / 2, 6 + 10 * (1 - fade), 0, Math.PI * 2); ctx.stroke();
      });
      return;
    }
    const ax = z.x1 * CELL + CELL / 2, ay = z.y1 * CELL + CELL / 2, bx = z.x2 * CELL + CELL / 2, by = z.y2 * CELL + CELL / 2;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const pts = [[ax, ay], ...z.jig.map((j, k) => {
      const t = (k + 1) / (z.jig.length + 1);
      return [ax + dx * t + nx * j, ay + dy * t + ny * j];
    }), [bx, by]];
    ctx.globalAlpha = fade; ctx.lineJoin = 'round';
    [['#6bc5ff', 6], ['#ffffff', 2]].forEach(([c, w]) => {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
      pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.stroke();
    });
  });
  ctx.restore();
}
function drawBullets() { // the Gunman's bullets, interpolated between ticks
  S.bullets.forEach(b => {
    const x = Math.round((b.px + (b.x - b.px) * S.alpha) * CELL + CELL / 2);
    const y = Math.round((b.py + (b.y - b.py) * S.alpha) * CELL + CELL / 2);
    const w = b.dx ? 12 : 4, h = b.dx ? 4 : 12;
    ctx.fillStyle = b.col || '#ffd36b'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = '#fff6d0'; ctx.fillRect(x - w / 4, y - h / 4, w / 2, h / 2);
  });
}
function drawShield() { // Swordsman: a full ring while the block is ready, a filling one while it recharges
  if (!S.alive || S.picking || headId() !== 'swordsman') return;
  const p = lerpPos(S.prev, 0, S.snake[0], S.heroAlpha);
  ctx.save();
  const part = S.shield ? 1 : Math.max(0, 1 - S.shieldTimer / SHIELD_RECHARGE), r = CELL / 2 + 4;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(p.x + CELL / 2, p.y + CELL / 2, r, 0, 6.3); ctx.stroke();
  ctx.strokeStyle = '#9fe4ff'; ctx.lineWidth = 2.5; ctx.globalAlpha = S.shield ? 0.95 : 0.7;
  ctx.beginPath(); ctx.arc(p.x + CELL / 2, p.y + CELL / 2, r, -1.571, -1.571 + 6.284 * part); ctx.stroke();
  ctx.restore();
}
// ---- Hero select screen (the title screen) ------------------------------------------
function drawLock(cx, cy, s, color) { // a padlock about s px tall, centred on (cx, cy)
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, s / 8);
  const top = cy - s * 0.25;                                                     // top edge of the body
  ctx.beginPath(); ctx.arc(cx, top, s * 0.24, Math.PI, 0); ctx.stroke();        // shackle
  ctx.fillRect(cx - s * 0.4, top, s * 0.8, s * 0.7);                             // body
  ctx.fillStyle = '#14101f'; ctx.beginPath(); ctx.arc(cx, top + s * 0.33, s * 0.07, 0, Math.PI * 2); ctx.fill(); // keyhole
  ctx.restore();
}
function drawCoinIcon(x, y, r) {
  ctx.save();
  ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8892a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
const phone = () => SCREEN_W < 600;   // the tall layout: touch wording, no keys
function fitText(text, x, y, maxW, px, bold) { // one line of text, shrunk until it fits maxW
  let fs = px;
  do { ctx.font = `${fs}px ${bold ? 'Boogaloo, ' : ''}system-ui`; fs--; } while (fs >= 9 && ctx.measureText(text).width > maxW);
  ctx.fillText(text, x, y);
}
function drawSpeaker() { // hero select, top left: tap to mute or unmute (M does the same anywhere)
  const b = muteButtonRect(), cx = b.x + b.w / 2, cy = b.y + b.h / 2, col = S.muted ? '#8a8aa3' : '#ffd36b';
  ctx.save();
  ctx.fillStyle = '#211a3b'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.lineWidth = 2; ctx.strokeStyle = '#3a2d5c'; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = col; ctx.strokeStyle = col;
  ctx.beginPath(); ctx.moveTo(cx - 9, cy - 4); ctx.lineTo(cx - 4, cy - 4); ctx.lineTo(cx + 2, cy - 9);
  ctx.lineTo(cx + 2, cy + 9); ctx.lineTo(cx - 4, cy + 4); ctx.lineTo(cx - 9, cy + 4); ctx.closePath(); ctx.fill();
  if (S.muted) {
    ctx.beginPath(); ctx.moveTo(cx + 6, cy - 5); ctx.lineTo(cx + 14, cy + 5); ctx.moveTo(cx + 14, cy - 5); ctx.lineTo(cx + 6, cy + 5); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(cx + 2, cy, 7, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 2, cy, 12, -0.9, 0.9); ctx.stroke();
  }
  ctx.restore();
}
function drawDetailButton() { // hero select, next to the speaker: flavour text <-> stat details on the cards
  const b = detailButtonRect(), on = S.heroDetail;
  ctx.save();
  ctx.fillStyle = on ? '#2c2250' : '#211a3b'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.lineWidth = 2; ctx.strokeStyle = on ? '#ffd36b' : '#3a2d5c'; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = on ? '#ffd36b' : '#c9bde6'; ctx.font = '20px Boogaloo, system-ui'; ctx.textAlign = 'center';
  ctx.fillText('i', b.x + b.w / 2, b.y + b.h / 2 + 7);
  ctx.restore();
}
function drawTitle(mid, y, now) { // animeSnake 2, Electrical Boogaloo: gold letters, a live wire around the 2
  const px = SCREEN_W < 600 ? 46 : 60, bob = Math.sin(now / 700) * 3, seed = Math.floor(now / 90);
  ctx.save();
  ctx.font = `${px}px Boogaloo, system-ui`; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  const w1 = ctx.measureText(TITLE_MAIN + ' ').width, w2 = ctx.measureText('2').width, x = mid - (w1 + w2) / 2, x2 = x + w1;
  y += bob;
  drawGlow(x2 + w2 / 2, y - px * 0.35, px * 1.6, '#39b6ff', 0.55 + 0.2 * Math.sin(now / 130));
  ctx.lineWidth = px / 5; ctx.strokeStyle = '#2a1458'; ctx.strokeText(TITLE_MAIN, x, y + 3); ctx.strokeText('2', x2, y + 3);
  const gold = ctx.createLinearGradient(0, y - px * 0.7, 0, y); gold.addColorStop(0, '#fff6b0'); gold.addColorStop(0.5, '#ffd34d'); gold.addColorStop(1, '#ff8b1f');
  ctx.fillStyle = gold; ctx.fillText(TITLE_MAIN, x, y);
  ctx.fillStyle = '#d8fbff'; ctx.fillText('2', x2, y);
  const cx = x2 + w2 / 2, cy = y - px * 0.35, r = px * 0.55;
  for (let k = 0; k < 4; k++) { const a = k * 1.571 + seed * 0.4; drawArc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a + 1.2) * r, cy + Math.sin(a + 1.2) * r, seed + k * 5, 6); }
  ctx.textAlign = 'center'; ctx.font = `${Math.round(px * 0.46)}px Boogaloo, system-ui`;
  ctx.lineWidth = 6; ctx.strokeStyle = '#0d2a5c'; ctx.strokeText('Electrical Boogaloo', mid, y + px * 0.62);
  ctx.fillStyle = seed % 41 === 0 ? '#2f8dff' : '#7ae7ff'; ctx.fillText('Electrical Boogaloo', mid, y + px * 0.62);   // a rare flicker
  ctx.restore();
}
function drawParade(y, now) { // the chain runs along the bottom of the title screen with a snake behind it
  const t = S.tick, keep = Math.floor(now / 125), span = SCREEN_W + 620, x0 = (now / 9) % span - 60, gap = 38;
  S.tick = keep;                                          // the title screen has no running clock of its own
  ctx.save();
  const at = i => [x0 - i * gap, y + Math.sin(now / 180 + i) * 1.5];
  FOLLOWERS.filter(f => !f.fusion).forEach((f, i) => { const [x, yy] = at(i + 1); drawShadow(x, y); drawSegment({ c: followerIndex(f.id), fx: 1, fy: 0 }, x, yy, false); });
  drawShadow(x0, y); drawSegment({ c: 0, fx: 1, fy: 0 }, x0, y, true);
  for (let i = 7; i >= 0; i--) { const x = x0 - 9 * gap - i * 24; drawEnemySeg(i === 0 ? true : i === 7 ? 'tail' : false, 1, 0, x, y + Math.sin(now / 200 - i * 0.8) * 5, 'normal', i === 0 ? 1.3 : 1.05 - i * 0.04); }
  ctx.restore();
  S.tick = t;
}
function drawHeadPick() { // title screen = hero select: one card per hero. A locked hero shows its price; clicking buys it.
  const L = headLayout(), now = performance.now(), mid = SCREEN_W / 2, wide = SCREEN_W >= 600;
  ctx.save();
  const bg = ctx.createLinearGradient(0, 0, 0, SCREEN_H); bg.addColorStop(0, '#1a0f3a'); bg.addColorStop(0.55, '#150d2c'); bg.addColorStop(1, '#0b0816');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.fillStyle = '#2a1c55';                              // a dungeon floor under the parade
  const fy = L.top + L.rows * (L.h + L.gap) - 4, room = SCREEN_H - 104 - fy;
  if (room > 34) { ctx.fillRect(0, SCREEN_H - 112, SCREEN_W, 2); drawParade(SCREEN_H - 146, now); }
  drawTitle(mid, wide ? 96 : 112, now);
  ctx.save();                                             // the splash line, tilted and pulsing
  ctx.textAlign = 'center';
  if (wide) { ctx.translate(Math.min(mid + 330, SCREEN_W - 130), 132); ctx.rotate(-0.12); } else ctx.translate(mid, 168);
  const pulse = 1 + Math.sin(now / 250) * 0.04; ctx.scale(pulse, pulse);
  ctx.fillStyle = '#8dff6b'; fitText(S.splashText, 0, 0, wide ? 240 : SCREEN_W - 40, 16, true);
  ctx.restore();
  ctx.font = '18px Boogaloo, system-ui'; ctx.textAlign = 'right'; // your coins (top right), so you can see what you can afford
  const label = `${S.coins} coins`, lw = ctx.measureText(label).width;
  drawCoinIcon(SCREEN_W - 16 - lw - 12, 24, 7);
  ctx.fillStyle = '#f3e9ff'; ctx.fillText(label, SCREEN_W - 16, 30);
  if (S.coinMult !== 1) { ctx.fillStyle = '#9a8cc4'; ctx.font = '12px system-ui'; ctx.fillText(S.coinMult < 1 ? 'The dev seems a little sad...' : 'The dev seems oddly cheerful.', SCREEN_W - 16, 48); }
  ctx.textAlign = 'center';

  drawSpeaker();
  drawDetailButton();
  drawShopButton();
  drawHelpButton();      // help.js
  drawAdButtons();
  HEAD_DEFS.forEach((h, i) => {
    const c = headCardRect(i), sel = i === S.pickIndex, cx = c.x + c.w / 2;
    const price = heroPrice(h.id), locked = !isUnlocked('hero', h.id, price), afford = S.coins >= price;
    const note = S.cardNote && S.cardNote.i === i && now < S.cardNote.until ? S.cardNote : null;
    const art = L.small ? 74 : 112, py = c.y + (L.small ? 6 : 12), foot = c.y + c.h - (L.small ? 24 : 34);
    const fill = ctx.createLinearGradient(0, c.y, 0, c.y + c.h); fill.addColorStop(0, sel ? '#4a2f9c' : '#2a1f52'); fill.addColorStop(1, sel ? '#24164f' : '#17102f');
    ctx.fillStyle = fill; ctx.fillRect(c.x, c.y, c.w, c.h);
    drawGlow(cx, py + art * 0.55, art * 0.8, locked ? '#6a55b8' : '#39b6ff', sel ? 0.55 : 0.3);
    ctx.lineWidth = 3; ctx.strokeStyle = sel ? '#ffd36b' : '#3f2f70'; ctx.strokeRect(c.x, c.y, c.w, c.h);
    if (HEADS[i].ready) {                                 // the hero, large; the focused one walks
      ctx.save(); if (locked) ctx.globalAlpha = 0.72;
      drawShadow(cx - 16, py + art - 26, art * 0.28);
      drawDirectional(HEADS[i], 0, 1, sel ? Math.floor(now / 160) : 0, cx - 16, py + art / 2 - 16, art / SPRITE, false, HEADS[i].plain);
      ctx.restore();
    }
    if (locked) drawLock(c.x + c.w - 18, c.y + 18, 20, '#ffd36b');
    ctx.fillStyle = sel ? '#ffd36b' : '#efe6ff';
    fitText(h.name, cx, py + art + (L.small ? 12 : 22), c.w - 12, L.small ? 17 : 20, true);
    const dTop = py + art + (L.small ? 30 : 46);
    ctx.fillStyle = '#c9bde6';
    drawFitted(heroText(h), cx, dTop, c.w - 16, foot - dTop + 4, L.small ? 13 : 14);
    ctx.fillStyle = note ? 'rgba(0,0,0,.35)' : locked ? 'rgba(0,0,0,.3)' : sel ? '#ffd36b' : 'rgba(255,255,255,.08)';
    ctx.fillRect(c.x + 2, foot, c.w - 4, c.y + c.h - foot - 2);
    const ty = (foot + c.y + c.h) / 2 + 5;
    if (note) { ctx.fillStyle = note.ok ? '#8dff6b' : '#ff8a8a'; fitText(note.text, cx, ty, c.w - 10, 15, true); }
    else if (locked) {
      ctx.font = '16px Boogaloo, system-ui';
      const tw = ctx.measureText(String(price)).width, x0 = cx - (tw + 18) / 2;
      drawCoinIcon(x0 + 7, ty - 6, 6);
      ctx.fillStyle = afford ? '#ffd36b' : '#b3a6d6'; ctx.textAlign = 'left';
      ctx.fillText(String(price), x0 + 18, ty); ctx.textAlign = 'center';
    } else { ctx.fillStyle = sel ? '#1a0f3a' : '#efe6ff'; fitText('PLAY', cx, ty, c.w - 10, 16, true); }
  });
  ctx.fillStyle = '#a99bd0';
  fitText(wide ? 'Tap a hero to look, tap again to start. Steer with swipes, taps or arrow keys. Press I or tap i for details' : 'Tap a hero to look, tap again to start. Swipe to steer.', mid, SCREEN_H - 30, SCREEN_W - 20, 13, false);
  ctx.restore();
}
function drawAttack(a) {
  const d = a.def;
  if (d.draw) return d.draw(a);                             // code-drawn attacks (the Goliath swipe)
  if (!d.sheet.ready) return;
  const last = frameCount(d) - 1, f = Math.min(last, Math.floor(a.age / d.ticksPerFrame));   // lingers on its last frame
  const cols = Math.max(1, Math.floor(d.sheet.img.width / d.w));
  const sx = (f % cols) * d.w, sy = Math.floor(f / cols) * d.h;
  const s = d.fit ? Math.min(CELL / d.w, CELL / d.h) : d.scale || 1; // "contain" inside one tile
  const dw = Math.round(d.w * s), dh = Math.round(d.h * s);
  ctx.save();
  if (a.age >= (last + 1) * d.ticksPerFrame) ctx.globalAlpha = 0.55;   // lingering: a little faded
  ctx.translate(a.x * CELL + CELL / 2, a.y * CELL + CELL / 2);
  if (a.dir.x < 0) ctx.scale(-1, 1);                        // left: mirror
  else if (a.dir.y) ctx.rotate(a.dir.y * Math.PI / 2);      // up / down: rotate the FX
  ctx.drawImage(d.sheet.img, sx, sy, d.w, d.h, -Math.floor(dw / 2), -Math.floor(dh / 2), dw, dh);
  ctx.restore();
}
function drawSwipe(a) { // Goliath's swipe: a pale sweep over every tile it covers, fading while it lingers
  const fade = 1 - 0.8 * a.age / a.life;
  ctx.save();
  ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#e8e0ff';
  a.tiles.forEach(t => ctx.fillRect(t.x * CELL + 2, t.y * CELL + 2, CELL - 4, CELL - 4));
  ctx.globalAlpha = 0.9 * fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  a.tiles.forEach(t => ctx.strokeRect(t.x * CELL + 3, t.y * CELL + 3, CELL - 6, CELL - 6));
  ctx.restore();
}

// ---- Layers --------------------------------------------------------------------
// Positions are interpolated between ticks: draw at prev + (now - prev) * alpha.
function lerpPos(prevList, i, cur, a = S.alpha) {
  const p = prevList[Math.min(i, prevList.length - 1)];
  if (Math.abs(cur.x - p.x) > 1 || Math.abs(cur.y - p.y) > 1) return { x: cur.x * CELL, y: cur.y * CELL }; // teleported (portal)
  return { x: (p.x + (cur.x - p.x) * a) * CELL, y: (p.y + (cur.y - p.y) * a) * CELL };
}
function drawEnemies() {
  S.enemies.forEach(e => {
    if (e.wizard) return;                       // wizard.js draws him (drawWizard)
    if (e.boss) { drawBossSnake(e); return; }   // boss.js: smooth, gridless
    const T = e.type || 'normal', n = e.segs.length, base = T === 'fast' ? 0.8 : 1, white = e.stun > 0 && S.tick % 2 === 0;
    const P = e.segs.map((s, i) => lerpPos(e.prev, i, s, e.alpha)), size = i => base * (1.02 - 0.26 * i / Math.max(3, n - 1));
    P.forEach(p => drawShadow(p.x, p.y, 11 * base));
    for (let i = n - 1; i >= 0; i--) {          // tail first, so the head sits on top
      const p = P[i], f = faceOf(e, i), last = i === n - 1 && n > 1;
      drawEnemySeg(i === 0 ? true : last ? 'tail' : false, f.fx, f.fy, p.x, p.y, T, i === 0 ? base * 1.22 : size(i), white);
      if (i > 0 && Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y) < CELL * 1.6)          // a link halfway joins it to the next piece
        drawEnemySeg(false, f.fx, f.fy, (p.x + P[i - 1].x) / 2, (p.y + P[i - 1].y) / 2, T, size(i - 0.5) * 0.92, white);
    }
    if (isBigSnake(e)) drawEnemyMark(P[0].x, P[0].y);
  });
}
function drawEnemyMark(px, py) { // a red ring on the head of a big snake: it takes two followers
  ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = '#ff4d4d'; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(performance.now() / 160);
  ctx.beginPath(); ctx.arc(px + CELL / 2, py + CELL / 2, CELL * 0.7, 0, 6.3); ctx.stroke(); ctx.restore();
}
function drawSpits() { // spitter orbs, interpolated between ticks
  S.spits.forEach(b => {
    const x = Math.round((b.px + (b.x - b.px) * S.alpha) * CELL + CELL / 2), y = Math.round((b.py + (b.y - b.py) * S.alpha) * CELL + CELL / 2);
        ctx.fillStyle = b.col || '#5fd35f'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#d6ffb0'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 2.5, 0, 6.3); ctx.fill();
  });
}
function drawPlayer() {
  const flash = S.invuln > 0 && !S.quietHit && S.tick % 2 === 0;                          // hit: the chain flashes white, it never disappears
  const P = S.snake.map((s, i) => lerpPos(S.prev, i, s, S.heroAlpha));
  drawGlow(P[0].x + 16, P[0].y + 16, 64, S.boog > 0 ? '#39b6ff' : '#8fb4ff', S.boog > 0 ? 0.5 : 0.24);
  P.forEach(p => drawShadow(p.x, p.y));
  for (let i = P.length - 1; i >= 0; i--) {
    if (i === 0) drawBoogaloo(P);                                                          // boogaloo.js: under the hero, over his friends
    ctx.save();
    if (i > 0 && S.tb.ghost > 0) ctx.globalAlpha = 0.55;
    drawSegment(S.roster[i], P[i].x, P[i].y, i === 0, flash);
    ctx.restore();
  }
}
function drawDrops() { // dropped characters and dead enemies fade out and float up
  S.drops.forEach(d => {
    ctx.save();
    ctx.globalAlpha = 1 - d.age / DROP_TICKS;
    d.draw(d.x * CELL, d.y * CELL - d.age * 3);
    ctx.restore();
  });
}
function drawPopups() { // floating "+60 x3" text where points were scored. Where several overlap only the newest shows, so they never bury a fight
  if (S.paused || !S.alive) return;
  const shown = [];
  ctx.save();
  ctx.font = '13px Boogaloo, system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#14101f'; ctx.lineJoin = 'round';
  for (let i = S.popups.length - 1; i >= 0; i--) {
    const p = S.popups[i], x = p.x * CELL + CELL / 2, y = p.y * CELL - 6 - p.age * 3, w = ctx.measureText(p.text).width / 2 + 6;
    if (shown.some(q => Math.abs(q.x - x) < q.w + w + 30 && Math.abs(q.y - y) < 56)) continue;
    shown.push({ x, y, w });
    ctx.globalAlpha = Math.min(1, 2.2 * (1 - p.age / POPUP_TICKS));
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = /^\+\d/.test(p.text) ? '#ffd36b' : '#ffffff'; ctx.fillText(p.text, x, y);
  }
  ctx.restore();
}
function drawRecruits() { // characters summoned by keys: walking in, then jumping on the spot when ready
  S.recruits.forEach(r => {
    const x = (r.px + (r.x - r.px) * S.alpha) * CELL, y = (r.py + (r.y - r.py) * S.alpha) * CELL;
    if (!r.ready) {
      drawSegment({ c: r.c, fx: r.dx, fy: r.dy }, x, y, false); // walking: faces where it is heading
      return;
    }
    const jump = RECRUIT_JUMP[S.tick % RECRUIT_JUMP.length];
    drawGlow(x + 16, y + 18, 28, '#4dff8a', 0.28);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.3)';                           // shadow stays on the ground while it jumps
    ctx.beginPath(); ctx.ellipse(Math.round(x) + CELL / 2, Math.round(y) + CELL - 4, 9 - jump / 3, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawSegment({ c: r.c, fx: 0, fy: 1 }, x, y - jump, false);  // facing down = its portrait pose
    if (SPRITES.recruit.ready) {                                // small "recruit me" marker (recruit.png)
      drawItem(SPRITES.recruit, S.tick >> 1, Math.round(x) + 17, Math.round(y) - 12, 18);
    }
  });
}
function drawVolumeSlider() { // pause screen: drag to set the volume (volumeRect in audio.js, input in input.js)
  const r = volumeRect(), x = r.x + r.w * S.volume;
  ctx.save();
  ctx.textAlign = 'center'; ctx.fillStyle = '#c9bde6'; ctx.font = '16px system-ui';
  ctx.fillText(S.muted ? 'Volume (muted: press M)' : `Volume ${Math.round(S.volume * 100)}%  (- / +)`, SCREEN_W / 2, r.y - 10);
  ctx.fillStyle = '#3a2d5c'; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = S.muted ? '#8a8aa3' : '#ffd36b'; ctx.fillRect(r.x, r.y, Math.round(r.w * S.volume), r.h);
  ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2; ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x) - 3, r.y - 4, 6, r.h + 8);
  ctx.restore();
}
function drawOverlay() {
  if (S.alive && !S.paused && !S.holdStart) return;
  const ready = S.alive && !S.paused;
  ctx.fillStyle = ready ? 'rgba(8,5,20,.3)' : 'rgba(8,5,20,.5)'; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (ready) { ctx.fillStyle = 'rgba(8,5,20,.72)'; ctx.fillRect(Math.max(0, SCREEN_W / 2 - 270), SCREEN_H / 2 + 34, Math.min(540, SCREEN_W), S.ret.runs < NEWBIE_RUNS ? 256 : 104); }
  ctx.textAlign = 'center';
  if (S.alive) {
    const start = S.holdStart && !S.paused;         // the opening screen: the pause look, different words, no buttons
    if (start) { ctx.save(); ctx.translate(0, 100); }
    ctx.fillStyle = '#fff'; ctx.font = '36px Boogaloo, system-ui';
    ctx.fillText(start ? 'Ready?' : 'Paused', SCREEN_W / 2, SCREEN_H / 2 - 30);
    ctx.font = '20px Boogaloo, system-ui';
    if (start) {
      ctx.fillText(phone() ? 'Swipe or tap to move' : 'WASD, arrows or swipe to move', SCREEN_W / 2, SCREEN_H / 2 + 20);
      if (S.ret.runs < NEWBIE_RUNS) {                  // the first few runs: the one thing that is not obvious
        ctx.fillStyle = '#ffd36b'; ctx.font = '18px Boogaloo, system-ui';
        fitText('1. Eat a key', SCREEN_W / 2, SCREEN_H / 2 + 62, SCREEN_W - 24, 18, true);
        fitText('2. A friend walks in. Touch them to join your chain', SCREEN_W / 2, SCREEN_H / 2 + 90, SCREEN_W - 24, 18, true);
        ctx.fillStyle = '#c9bde6'; ctx.font = '15px system-ui';
        fitText('Walls, spikes and enemy snakes cost you a friend', SCREEN_W / 2, SCREEN_H / 2 + 124, SCREEN_W - 24, 15, false);
        fitText('Three of the same friend merge into something better', SCREEN_W / 2, SCREEN_H / 2 + 148, SCREEN_W - 24, 15, false);
        fitText('You cannot turn straight back on your own chain', SCREEN_W / 2, SCREEN_H / 2 + 172, SCREEN_W - 24, 15, false);
      }
      ctx.restore();
      return;
    }
    ctx.fillText(phone() ? 'Tap to resume' : 'Tap or press P to resume', SCREEN_W / 2, SCREEN_H / 2 + 20);
    const g = pauseGiveUpRect(), ask = performance.now() < S.giveAskUntil;   // Give up button
    ctx.fillStyle = '#211a3b'; ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.lineWidth = 2; ctx.strokeStyle = ask ? '#ff8a8a' : '#3a2d5c'; ctx.strokeRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = ask ? '#ff8a8a' : '#f3e9ff';
    fitText(ask ? (phone() ? 'Sure? Tap again' : 'Sure? Press Q again') : phone() ? 'Give up' : 'Give up (Q)', SCREEN_W / 2, g.y + 26, g.w - 12, 16, true);
    drawVolumeSlider();
  } else if (S.reviving) drawRevive();
  else drawGameOver();
}
function drawRevive() { // after dying: a countdown to revive (any key or tap) or give up (Q, Backspace or the button)
  const now = performance.now(), cx = SCREEN_W / 2, cy = SCREEN_H / 2;
  const left = Math.max(0, S.reviveEnd - now), live = now >= S.inputAfter;
  ctx.fillStyle = '#fff'; ctx.font = '32px Boogaloo, system-ui';
  ctx.fillText('Revive?', cx, cy - 115);
  ctx.fillStyle = '#ffd36b'; ctx.font = '84px Boogaloo, system-ui';
  ctx.fillText(String(Math.ceil(left / 1000)), cx, cy - 25);
  ctx.fillStyle = '#3a2d5c'; ctx.fillRect(cx - 120, cy, 240, 8);
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(cx - 120, cy, Math.round(240 * left / (REVIVE_SECONDS * 1000)), 8);
  ctx.fillStyle = live ? '#fff' : '#8a8aa3'; ctx.font = '20px Boogaloo, system-ui';
  const how = S.freeRevive || S.ret.runs < NO_AD_RUNS ? 'free revive' : dailyFreeLeft() > 0 ? `free revive (${dailyFreeLeft()} left today)` : ADS_ENABLED ? (adsActive() ? 'watch an ad to revive' : 'revive') : `revive for ${reviveCost()} coins`;
  fitText(`${phone() ? 'Tap' : 'Any key or tap'}: ${how} (+${Math.round(S.reviveBonus * 100)}% score)`, cx, cy + 45, SCREEN_W - 32, 20, true);
  ctx.fillStyle = '#9a8cc4'; ctx.font = '16px system-ui';
  ctx.fillText(`Score ${S.score}   Best ${S.best}   Coins ${S.coins}`, cx, cy + 75);
  const b = giveUpRect();
  ctx.fillStyle = '#211a3b'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.lineWidth = 2; ctx.strokeStyle = '#3a2d5c'; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = live ? '#f3e9ff' : '#8a8aa3';
  fitText(phone() ? 'Give up' : 'Give up (Q)', cx, b.y + 26, b.w - 12, 16, true);
}
function drawGameOver() {
  const cx = SCREEN_W / 2;
  ctx.fillStyle = '#fff'; ctx.font = '36px Boogaloo, system-ui';
  ctx.fillText(S.won ? 'Challenge complete!' : 'Game over', cx, 48);
  ctx.font = '20px Boogaloo, system-ui';
  ctx.fillText(`Score ${S.score}${S.newBest ? '  (new best!)' : ''}`, cx, 82);
  ctx.fillStyle = '#c9bde6';
  fitText(`Best ${S.best}   Best combo ${S.bestCombo}   Best wave ${S.bestWave}   Coins ${S.coins} (+${S.scoreCoins || 0} from score${S.richPaid ? `, +${S.richPaid} rich` : ''})`, cx, 108, Math.min(620, SCREEN_W - 20), 16, false);
  const gap = S.best - S.score;                         // boast hook
  ctx.fillStyle = '#ffd36b';
  if (S.won) fitText(`+${S.winCoins} coins for beating the Challenge!`, cx, 132, Math.min(620, SCREEN_W - 20), 16, true); else
  if (S.newBest && S.bestAtStart > 0) fitText(`Previous best was ${S.bestAtStart}. You smashed it!`, cx, 132, Math.min(620, SCREEN_W - 20), 16, true);
  else if (!S.newBest && S.score > 0 && gap > 0)
    fitText(`${gap <= S.best * 0.15 ? 'So close! ' : ''}${gap} short of your best`, cx, 132, Math.min(620, SCREEN_W - 20), 16, true);
  if (S.score === 0) fitText(ZERO_SCORE_LINES[S.runId % ZERO_SCORE_LINES.length], cx, 132, Math.min(620, SCREEN_W - 20), 16, true); // mock a zero score
  drawBoard();
  ctx.fillStyle = performance.now() >= S.restartAfter ? '#fff' : '#8a8aa3'; // greyed out during the short lockout
  ctx.font = '20px Boogaloo, system-ui';
  ctx.fillText(phone() ? 'Tap to restart' : 'Tap or press Space to restart', cx, SCREEN_H - 28);
}
function drawBoard() { // the shared top 10 (leaderboard.js fills S.lb). Nothing is drawn while the leaderboard is off.
  const lb = S.lb, cx = SCREEN_W / 2, top = 160, step = 25;
  if (!lb || lb.status === 'off' || lb.status === 'idle') return;
  ctx.fillStyle = '#ffd36b'; ctx.font = '18px Boogaloo, system-ui';
  ctx.fillText('TOP 10', cx, top);
  ctx.font = '16px system-ui';
  if (lb.status === 'loading') { ctx.fillStyle = '#9a8cc4'; ctx.fillText('Loading leaderboard...', cx, top + 40); return; }
  if (lb.status === 'error') { ctx.fillStyle = '#9a8cc4'; ctx.fillText('Leaderboard offline right now', cx, top + 40); return; }
  if (!lb.rows.length) { ctx.fillStyle = '#9a8cc4'; ctx.fillText('No scores yet. Be the first!', cx, top + 40); return; }
  lb.rows.forEach((r, i) => {
    const y = top + 30 + i * step, mine = i === lb.mine;
    if (mine) { ctx.fillStyle = 'rgba(255,211,107,.18)'; ctx.fillRect(cx - 130, y - 18, 260, 24); }
    ctx.fillStyle = mine ? '#ffd36b' : '#f3e9ff';
    ctx.textAlign = 'right'; ctx.fillText(`${i + 1}.`, cx - 80, y);
    ctx.textAlign = 'left';  ctx.fillText(r.name, cx - 66, y);
    ctx.textAlign = 'right'; ctx.fillText(String(r.score), cx + 120, y);
  });
  ctx.textAlign = 'center';
  if (lb.submitting) { ctx.fillStyle = '#9a8cc4'; ctx.fillText('Saving...', cx, 556); }
  else if (lb.submitted && lb.mine >= 0) { ctx.fillStyle = '#8dff6b'; ctx.fillText(`Saved! You are #${lb.mine + 1}`, cx, 556); }
  else if (lb.submitted) { ctx.fillStyle = '#8dff6b'; ctx.fillText('Score saved!', cx, 556); }
}
function wrapText(text, maxW) { // split text into lines that fit maxW pixels in the current font
  const lines = []; let line = '';
  text.split(' ').forEach(w => {
    if (line && ctx.measureText(line + ' ' + w).width > maxW) { lines.push(line); line = w; }
    else line = line ? line + ' ' + w : w;
  });
  if (line) lines.push(line);
  return lines;
}
function drawFitted(text, cx, y, maxW, maxH, px) { // wrapped, centred text that shrinks (down to 9px) until it fits the box
  let fs = px, lines;
  for (;; fs--) {
    ctx.font = `${fs}px system-ui`;
    lines = wrapText(text, maxW);
    if (fs <= 9 || lines.length * (fs + 4) <= maxH) break;
  }
  lines.slice(0, Math.max(1, Math.floor(maxH / (fs + 4)))).forEach((l, k) => ctx.fillText(l, cx, y + k * (fs + 4)));
}
function drawPick() { // 'Tap a card, press 1 / 2 / 3, or use the arrows and Enter'
  if (!S.picking) return;
  if (S.shopping) return drawShop();
  if (S.helping) return drawHelp();      // help.js
  if (S.headPicking) return drawHeadPick();
  const now = performance.now();
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,20,.85)'; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '28px Boogaloo, system-ui';
  ctx.fillText(S.doorPicking ? `Wave ${S.wave}: choose a door` : S.rewardPicking ? 'Boss defeated! Pick a reward' : S.branchPicking ? `Level ${S.level}: pick a weapon branch` : 'Pick a buff', SCREEN_W / 2, 150);
  ctx.font = '18px Boogaloo, system-ui'; ctx.textAlign = 'right';      // your coins, top right
  const label = `${S.coins} coins`, lw = ctx.measureText(label).width;
  drawCoinIcon(SCREEN_W - 16 - lw - 12, 24, 7);
  ctx.fillStyle = '#f3e9ff'; ctx.fillText(label, SCREEN_W - 16, 30);
  ctx.textAlign = 'center';
  S.pickChoices.forEach((k, i) => {
    const b = S.doorPicking ? doorCard(k) : S.branchPicking ? BRANCHES[k] : BUFFS[k], c = pickCardRect(i), sel = i === S.pickIndex, cx = c.x + c.w / 2;
    const locked = i === THIRD_CARD && thirdCardLocked();
    ctx.fillStyle = locked ? (sel ? '#251e3d' : '#1a1530') : (sel ? '#2c2250' : '#211a3b'); ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.lineWidth = 3; ctx.strokeStyle = sel ? '#ffd36b' : '#3a2d5c'; ctx.strokeRect(c.x, c.y, c.w, c.h);
    const low = c.h < 200;                                 // stacked cards on a tall screen
    if (locked) {
      drawLock(cx, c.y + (low ? 34 : 90), low ? 36 : 44, '#c9bde6');
      ctx.font = '18px Boogaloo, system-ui';
      const tw = ctx.measureText(String(THIRD_CARD_COST)).width, x0 = cx - (tw + 18) / 2, afford = S.coins >= THIRD_CARD_COST;
      drawCoinIcon(x0 + 7, c.y + (low ? 80 : 168), 6);
      ctx.fillStyle = afford ? '#ffd36b' : '#8a8aa3'; ctx.textAlign = 'left';
      ctx.fillText(String(THIRD_CARD_COST), x0 + 18, c.y + (low ? 86 : 174)); ctx.textAlign = 'center';
      ctx.fillStyle = '#9a8cc4'; ctx.font = '14px system-ui'; ctx.fillText('Tap to reveal', cx, c.y + (low ? 114 : 205));
      return;
    }
    ctx.fillStyle = '#ffd36b'; fitText(b.name, cx, c.y + (low ? 36 : 50), c.w - 16, 22, true);
    ctx.fillStyle = '#f3e9ff'; ctx.font = '16px system-ui';
    wrapText(b.desc, c.w - 30).forEach((line, n) => ctx.fillText(line, cx, c.y + (low ? 66 : 90) + n * 22));
  });
  if (S.branchPicking || S.rewardPicking || S.doorPicking) { ctx.restore(); return; }   // no mulligan here   // no mulligan on a weapon branch pick
  const m = mulliganRect(), afford = S.coins >= MULLIGAN_COST;      // the mulligan button
  ctx.fillStyle = '#211a3b'; ctx.fillRect(m.x, m.y, m.w, m.h);
  ctx.lineWidth = 2; ctx.strokeStyle = afford ? '#ffd36b' : '#3a2d5c'; ctx.strokeRect(m.x, m.y, m.w, m.h);
  ctx.fillStyle = afford ? '#f3e9ff' : '#8a8aa3';
  fitText(`${phone() ? 'Mulligan' : 'Mulligan (R)'}: new cards, ${MULLIGAN_COST} coins`, m.x + m.w / 2, m.y + 27, m.w - 14, 16, true);
  const note = S.pickNote && now < S.pickNote.until ? S.pickNote : null;
  if (note) { ctx.fillStyle = note.ok ? '#8dff6b' : '#ff8a8a'; ctx.font = '16px Boogaloo, system-ui'; ctx.fillText(note.text, SCREEN_W / 2, m.y + m.h + 30); }
  ctx.restore();
}
function drawAdButtons() { // hero select, bottom: watch an ad for coins, and the "No ads" toggle
  if (!ADS_ENABLED) return;
  const note = S.adNote && performance.now() < S.adNote.until ? S.adNote : null;
  const owned = isUnlocked('perk', 'noads', AD_FREE_PRICE), off = !adsActive();
  const btn = (r, label, color, border) => {
    ctx.save();
    ctx.fillStyle = '#211a3b'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = 2; ctx.strokeStyle = border; ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = color; ctx.textAlign = 'center';
    fitText(label, r.x + r.w / 2, r.y + 22, r.w - 12, 15, true);
    ctx.restore();
  };
  const a = adButtonRect(), n = noAdsRect(), aN = note && note.which === 'ad', nN = note && note.which === 'noads';
  btn(a, aN ? note.text : off ? 'Ads are off' : `Watch an ad: +${adPayout()} coins`,
      aN ? (note.ok ? '#8dff6b' : '#ff8a8a') : off ? '#8a8aa3' : '#ffd36b', off ? '#3a2d5c' : '#ffd36b');
  btn(n, nN ? note.text : owned ? (S.adsOff ? 'Ads: OFF (tap)' : 'Ads: ON (tap)') : `No ads: ${AD_FREE_PRICE} coins`,
      nN ? (note.ok ? '#8dff6b' : '#ff8a8a') : owned ? '#c9bde6' : S.coins >= AD_FREE_PRICE ? '#ffd36b' : '#8a8aa3', '#3a2d5c');
}
function drawAd() { // the fake ad, on top of everything. Hold the button to fast-forward it.
  const a = S.ad;
  if (!a) return;
  const now = performance.now(), p = a.p, cx = SCREEN_W / 2, ad = a.ad, fast = a.holding;
  ctx.save();
  ctx.fillStyle = '#0d0a18'; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.fillStyle = '#1b1530';
  for (let i = 0; i < 12; i++) ctx.fillRect(((i * SCREEN_W / 9 + now / (fast ? 0.8 : 3)) % (SCREEN_W * 1.3)) - 100, 0, 30, SCREEN_H); // stripes whizz faster while held
  ctx.textAlign = 'center';
  drawAdImage(ad, cx, 155, p);                           // ads.js: the picture with its random effects (AD_FX in config.js)
  ctx.fillStyle = '#ffd36b'; fitText(ad.name, cx, 250 + Math.sin(now / 150) * 4, SCREEN_W - 24, 44, true);
  ctx.fillStyle = '#f3e9ff'; fitText(ad.line, cx, 295, SCREEN_W - 24, 20, false);
  if (p > 0.33 && ad.review) { ctx.fillStyle = '#c9bde6'; fitText(ad.review, cx, 340, SCREEN_W - 24, 17, false); }
  if (p > 0.66 && ad.fine) { ctx.fillStyle = '#8a8aa3'; fitText(ad.fine, cx, 372, SCREEN_W - 24, 13, false); }
  const hb = adHoldRect(), down = S.adHold || S.adKey;   // the hold button
  ctx.fillStyle = fast ? '#3a2d5c' : '#211a3b'; ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
  ctx.lineWidth = down ? 4 : 2; ctx.strokeStyle = '#ffd36b'; ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
  ctx.fillStyle = '#ffd36b'; ctx.font = '20px Boogaloo, system-ui';
  ctx.fillText(fast ? `>> Fast-forwarding x${AD_HOLD_SPEED} >>` : 'HOLD to fast-forward', cx, hb.y + 30);
  ctx.fillStyle = '#9a8cc4'; ctx.font = '13px system-ui';
  ctx.fillText(phone() ? 'Hold this button to speed up the ad.' : 'Hold this button (or Space) to speed up the ad.', cx, hb.y + 52);
  const left = Math.ceil(AD_SECONDS * (1 - p) / (fast ? AD_HOLD_SPEED : 1));
  ctx.fillStyle = '#9a8cc4'; ctx.font = '16px system-ui';
  ctx.fillText(`Ad  ${left}s left`, cx, 520);
  ctx.fillText(a.kind === 'revive' ? 'Your revive is on its way' : `Reward: ${adPayout()} coins`, cx, 545);
  ctx.fillStyle = '#3a2d5c'; ctx.fillRect(cx - 160, 560, 320, 8);
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(cx - 160, 560, Math.round(320 * p), 8);
  ctx.fillStyle = '#ff4d4d'; ctx.fillRect(14, 14, 44, 24);
  ctx.fillStyle = '#fff'; ctx.font = '16px Boogaloo, system-ui'; ctx.fillText('AD', 36, 32);
  ctx.restore();
}
function drawShopButton() { // hero select, top left next to the "i" button
  const b = shopButtonRect();
  ctx.save();
  ctx.fillStyle = '#211a3b'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffd36b'; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#ffd36b'; ctx.font = '15px Boogaloo, system-ui'; ctx.textAlign = 'center';
  ctx.fillText('Shop', b.x + b.w / 2, b.y + b.h / 2 + 5);
  ctx.restore();
}
function drawShop() { // the scrolling shop (shop.js has the rows and the buying)
  const now = performance.now(), mid = SCREEN_W / 2, L = shopLayout(), vh = SHOP_BOTTOM - SHOP_TOP;
  ctx.save();
  ctx.fillStyle = '#14101f'; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36b'; ctx.font = '32px Boogaloo, system-ui'; ctx.fillText('Shop', mid, 40);
  const bk = shopBackRect();
  ctx.fillStyle = '#211a3b'; ctx.fillRect(bk.x, bk.y, bk.w, bk.h);
  ctx.lineWidth = 2; ctx.strokeStyle = '#3a2d5c'; ctx.strokeRect(bk.x, bk.y, bk.w, bk.h);
  ctx.fillStyle = '#f3e9ff'; ctx.font = '15px Boogaloo, system-ui'; ctx.fillText('< Back', bk.x + bk.w / 2, bk.y + 23);
  ctx.font = '18px Boogaloo, system-ui'; ctx.textAlign = 'right';
  const label = `${S.coins} coins`, lw = ctx.measureText(label).width;
  drawCoinIcon(SCREEN_W - 16 - lw - 12, 24, 7);
  ctx.fillStyle = '#f3e9ff'; ctx.fillText(label, SCREEN_W - 16, 30);
  ctx.save(); ctx.beginPath(); ctx.rect(0, SHOP_TOP, SCREEN_W, vh); ctx.clip();
  L.forEach((o, n) => {
    const y = SHOP_TOP + o.y - S.shopScroll;
    if (y + o.h < SHOP_TOP || y > SHOP_BOTTOM) return;
    if (o.r.head) { ctx.textAlign = 'left'; ctx.fillStyle = '#9a8cc4'; ctx.font = '16px Boogaloo, system-ui'; ctx.fillText(o.r.head, mid - Math.min(600, SCREEN_W - 24) / 2 + 4, y + 26); return; }
    const info = shopInfo(o.r), sel = n === S.shopIndex, w = Math.min(600, SCREEN_W - 24), x = mid - w / 2, h = o.h - 6;
    const note = S.shopNote && S.shopNote.i === n && now < S.shopNote.until ? S.shopNote : null;
    ctx.fillStyle = info.owned ? (sel ? '#2c2250' : '#211a3b') : (sel ? '#251e3d' : '#1a1530');
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 3; ctx.strokeStyle = info.selected ? '#8dff6b' : sel ? '#ffd36b' : '#3a2d5c'; ctx.strokeRect(x, y, w, h);
    ctx.textAlign = 'left'; ctx.fillStyle = info.owned ? '#ffd36b' : '#c9bde6';
    fitText(info.name, x + 14, y + 26, w - 170, 18, true);
    ctx.fillStyle = '#d9cdf2'; ctx.font = '13px system-ui';
    wrapText(info.desc, w - (SCREEN_W < 600 ? 120 : 190)).slice(0, SCREEN_W < 600 ? 4 : 2).forEach((line, k) => ctx.fillText(line, x + 14, y + 44 + k * 16));
    const rx = x + w - 14; ctx.textAlign = 'right';
    if (note) { ctx.fillStyle = note.ok ? '#8dff6b' : '#ff8a8a'; fitText(note.text, rx, y + 38, 150, 16, true); }
    else if (info.price != null) {
      ctx.font = '18px Boogaloo, system-ui';
      const tw = ctx.measureText(String(info.price)).width;
      drawCoinIcon(rx - tw - 12, y + 32, 7);
      ctx.fillStyle = S.coins >= info.price ? '#ffd36b' : '#8a8aa3'; ctx.fillText(String(info.price), rx, y + 38);
    } else { ctx.fillStyle = info.selected ? '#8dff6b' : '#c9bde6'; fitText(info.status, rx, y + 38, 150, 16, true); }
  });
  ctx.restore();
  const last = L[L.length - 1], total = last.y + last.h;
  if (total > vh) { ctx.fillStyle = '#3a2d5c'; ctx.fillRect(SCREEN_W - 8, SHOP_TOP + vh * S.shopScroll / total, 4, vh * vh / total); }
  ctx.textAlign = 'center'; ctx.fillStyle = '#9a8cc4'; ctx.font = '13px system-ui';
  fitText(phone() ? 'Tap a row to pick it, tap again to buy. Drag for more.' : 'Tap a row to pick it, tap again to buy. Drag or scroll for more. Esc = back', mid, SCREEN_H - 14, SCREEN_W - 16, 13, false);
  ctx.restore();
}
function drawWorld() { // floors, walls, terrain and decor (scenery.js), then a faint grid (call inside the camera transform)
  drawScenery();
  if (GRID_ALPHA > 0) {
    const v = S.view;
    const x0 = Math.max(0, Math.floor(S.cam.x / CELL)), y0 = Math.max(0, Math.floor(S.cam.y / CELL));
    const x1 = Math.min(COLS, Math.ceil((S.cam.x + v.w) / CELL)), y1 = Math.min(ROWS, Math.ceil((S.cam.y + v.h) / CELL));
    ctx.strokeStyle = `rgba(255,255,255,${GRID_ALPHA})`; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = x0; x <= x1; x++) { ctx.moveTo(x * CELL + 0.5, y0 * CELL); ctx.lineTo(x * CELL + 0.5, y1 * CELL); }
    for (let y = y0; y <= y1; y++) { ctx.moveTo(x0 * CELL, y * CELL + 0.5); ctx.lineTo(x1 * CELL, y * CELL + 0.5); }
    ctx.stroke();
  }
}
// How visible the world canvas is: hidden behind full-screen menus, dimmed behind overlays (the UI square dims itself).
function worldOpacity() {
  if (S.ad || (S.picking && (S.headPicking || S.shopping))) return 0;
  if (S.picking) return 0.15;
  if (S.alive && S.holdStart && !S.paused) return 0.75;   // "Ready?": you can see where you start
  if (!S.alive || S.paused) return 0.4;
  return 1;
}
function draw() {
  const op = worldOpacity();
  if (op !== wOpacity) { wcv.style.opacity = op; wOpacity = op; }
  if (op > 0) {                                        // world layers go on the world canvas, moved by the camera
    const ui = ctx;
    ctx = wctx;
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b0816'; ctx.fillRect(0, 0, wcv.width, wcv.height); // outside the world
      ctx.save();
      const k = S.view.scale * S.view.dpr;
      ctx.scale(k, k);
      ctx.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
      drawWorld();
      drawFood();
      drawPickups();
      drawChests();         // chests.js
      drawMines();
      drawFixedBombs();     // bombs.js
      drawRecruits();
      drawEnemies();
      drawWizard();         // wizard.js
      drawPlayer();
      drawAgents();
      drawShield();
      drawTempAuras();
      drawDrops();
      S.attacks.forEach(drawAttack); // attack layer sits on top of everything else
      drawBullets();
      drawSpits();
      drawBlasts();
      drawZaps();
      drawTethers();        // skills.js: Raiden's blue line
      drawRazor();          // levels.js: the Razor's blade rings
      drawHook(); drawHoles();   // newweapons.js
      drawLasers();         // wizard.js: telegraph and beams
      drawDarkness();       // scenery.js: the edges of the view fall into shadow
      drawPopups();
      drawLevelBar();       // hud.js: small bar under the hero (world pixels)
      drawKeyArrow();       // hud.js: arrow halfway to the window edge (world pixels)
      ctx.restore();
      ctx.setTransform(S.view.dpr, 0, 0, S.view.dpr, 0, 0);   // window pixels from here on
      drawHud(); drawBuffList(); drawComboBar(); drawStallHint(); drawBossBar(); drawWizardBar(); drawWizardPointer(); drawBanners(); drawNewbieHint(); drawTouchStick();
    } finally { ctx = ui; }
  }
  ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);            // screen layers go on the UI canvas
  drawOverlay();
  drawPick();
  drawAd();
}
// Shown instead of a frozen screen if the game code throws. Uses nothing but the canvas.
function drawCrash(msg) {
  ctx.fillStyle = '#300'; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = '28px Boogaloo, system-ui'; ctx.fillText('Something broke', SCREEN_W / 2, SCREEN_H / 2 - 20);
  ctx.font = '16px system-ui'; ctx.fillText(String(msg).slice(0, 70), SCREEN_W / 2, SCREEN_H / 2 + 12);
  ctx.fillText('See the browser console. Tap or press Space to restart.', SCREEN_W / 2, SCREEN_H / 2 + 40);
}
