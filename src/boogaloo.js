// boogaloo.js: the Electric Boogaloo. A combo of BOOG_COMBO kills electrifies the chain: for a few seconds sparks jump from
// your followers to nearby snakes, and every further kill keeps it going. State: S.boog = ticks left.

function boogalooKill() { // called by registerKill (score.js)
  if (S.pacifist || S.combo < BOOG_COMBO) return;
  if (S.boog <= 0) { showBanner('ELECTRIC BOOGALOO!', '', '#7ae7ff', false, 14); playSfx('boogaloo'); }
  S.boog = BOOG_TICKS;
}
function updateBoogaloo() { // once per world tick (step in main.js)
  if (S.boog <= 0) return;
  S.boog--;
  if (S.boog % BOOG_EVERY) return;
  let best = null;
  const from = S.snake.length > 1 ? S.snake.slice(1) : S.snake;
  for (const e of S.enemies) {
    if (e.wizard) continue;                                   // his field is not a snake
    for (const s of e.segs) for (const c of from) {
      const d = Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y));
      if (d <= BOOG_REACH && (!best || d < best.d)) best = { d, s, c };
    }
  }
  if (!best) return;
  S.zaps.push({ kind: 'bolt', x1: best.c.x, y1: best.c.y, x2: Math.round(best.s.x), y2: Math.round(best.s.y), age: 0, jig: range(3).map(() => (Math.random() - 0.5) * 20) });
  playSfx('lightning');
  strikeEnemyAt(Math.round(best.s.x), Math.round(best.s.y), 1, true);
}

// A crackling line. seed changes a few times a second, so the arc jumps instead of shimmering.
function drawArc(ax, ay, bx, by, seed, amp, alpha = 1) {
  const n = 5, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, pts = [[ax, ay]];
  for (let k = 1; k < n; k++) { const r = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453, j = (r - Math.floor(r) - 0.5) * 2 * amp; pts.push([ax + dx * k / n - dy / len * j, ay + dy * k / n + dx / len * j]); }
  pts.push([bx, by]);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [c, w, a] of [['#2f8dff', 5, 0.45], ['#7ae7ff', 2.5, 0.9], ['#ffffff', 1, 1]]) {
    ctx.globalAlpha = alpha * a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  }
  ctx.restore();
}
function drawBoogaloo(P) { // world space: arcs along the chain, whose positions are P (called by drawPlayer in render.js)
  if (S.boog <= 0 || !S.alive) return;
  const seed = Math.floor(performance.now() / 70), a = S.boog < 12 && S.boog % 4 < 2 ? 0.35 : 1;   // stutters when it is about to end
  for (let i = 1; i < P.length; i++) {
    if (Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) > CELL * 1.6) continue;
    drawArc(P[i - 1].x + 16, P[i - 1].y + 16, P[i].x + 16, P[i].y + 16, seed + i * 7, 9, a);
  }
}
