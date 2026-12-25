#!/usr/bin/env python3
"""One-off: turns v1's oversized AI sheets into clean 256x256 sheets (64 px frames). Needs ffmpeg.
Run: python3 tools/clean_sheets.py <path to v1's assets/images>"""
import subprocess, sys
from multiprocessing import Pool
from pathlib import Path

SRC, OUT, N = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / 'assets' / 'images', 64
SHEETS = ['characters/' + n for n in ('character1', 'magician', 'gunman', 'goliath', 'summoner')] + ['followers/' + n for n in ('bomber', 'shogun', 'kingsman', 'mrx', 'medusa')]


def load(p):
    w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', str(p)]).decode().strip().split(','))
    return w, h, subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(p), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'])


def key_colour(r, g, b, a, purple):  # what is left of the magenta background
    if a < 150: return True
    if purple: return 60 < r < 225 and r > b * .82 and g < 45
    return r > 60 and r > g * 2.2 and b > g * 1.8 and abs(r - b) < 90 and g < 70


def hood(r, g, b):  # the Swordsman's near-black hood and coat become a clear electric blue; his ink lines stay dark
    if r > b * 1.12 or max(r, g, b) > 120: return min(255, int(r * 1.25)), min(255, int(g * 1.2)), min(255, int(b * 1.2))   # skin, gold, scarf: a bit brighter
    ramp = [(14, 10, 34), (20, 22, 74), (34, 58, 168), (52, 104, 236), (118, 176, 255)]
    v = max(0, min(.999, ((r + g + b) / 3 - 8) / 38))
    t = v * (len(ramp) - 1); i = int(t); f = t - i
    return tuple(int(p + (q - p) * f) for p, q in zip(ramp[i], ramp[i + 1]))


def keep_mask(px, c, r, fw, fh, purple):  # the figure without loose specks: the big connected shape on a coarse N x N grid
    on = {(x, y) for y in range(N) for x in range(N) if not key_colour(*px(int((c + (x + .5) / N) * fw), int((r + (y + .5) / N) * fh)), purple)}
    parts = []
    while on:
        todo = [on.pop()]; part = set(todo)
        while todo:
            x, y = todo.pop()
            for q in ((x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if q in on: on.remove(q); part.add(q); todo.append(q)
        parts.append(part)
    big = max(parts, key=len); lo = min(y for _, y in big); hi = max(y for _, y in big)
    return set().union(*(p for p in parts if p is big or (len(p) > 5 and lo - 2 <= min(y for _, y in p) and max(y for _, y in p) <= hi + 1)))


near = lambda m, x, y: any((x + i, y + j) in m for i in (0, -1, 1) for j in (0, -1, 1))


def clean(name):
    w, h, d = load(SRC / (name + '.png'))
    fw, fh, purple = w / 4, h / 4, name.endswith(('mrx', 'summoner'))
    # first find each sheet's art box, so every frame keeps the same scale and the feet stay on one line
    px = lambda x, y: d[(y * w + x) * 4:(y * w + x) * 4 + 4]
    masks = {(r, c): keep_mask(px, c, r, fw, fh, purple) for r in range(3) for c in range(4)}
    pts = [q for m in masks.values() for q in m]
    box = [min(x for x, _ in pts) * fw / N, min(y for _, y in pts) * fh / N, (max(x for x, _ in pts) + 1) * fw / N, (max(y for _, y in pts) + 1) * fh / N]
    size = max(box[2] - box[0], box[3] - box[1]) + 1
    k, ox, oy = size / (N - 4), (box[0] + box[2]) / 2, box[3]
    out = bytearray(N * 4 * N * 4 * 4)
    for r in range(3):
        for c in range(4):
            for y in range(N):
                for x in range(N):
                    x0, x1 = c * fw + ox + (x - N / 2) * k, c * fw + ox + (x + 1 - N / 2) * k
                    y0, y1 = r * fh + oy + (y - N + 2) * k, r * fh + oy + (y + 1 - N + 2) * k
                    n = tot = R = G = B = 0
                    for yy in range(int(y0), max(int(y0) + 1, int(y1))):
                        for xx in range(int(x0), max(int(x0) + 1, int(x1))):
                            tot += 1
                            if not (c * fw <= xx < (c + 1) * fw and r * fh <= yy < (r + 1) * fh): continue
                            p = px(xx, yy)
                            u, v = int((xx - c * fw) * N / fw), int((yy - r * fh) * N / fh)
                            if key_colour(*p, purple) or not near(masks[r, c], u, v): continue
                            n += 1; R += p[0]; G += p[1]; B += p[2]
                    if n * 2 < tot or not n: continue
                    q = (R // n, G // n, B // n)
                    if name.endswith('character1'): q = hood(*q)
                    i = ((r * N + y) * N * 4 + c * N + x) * 4
                    out[i:i + 4] = bytes((*q, 255))
    dst = OUT / (name + '.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{N * 4}x{N * 4}', '-i', '-', '-frames:v', '1', str(dst)], input=bytes(out), check=True)
    print(name, f'{w}x{h}', '->', N * 4, dst.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    with Pool() as pool: pool.map(clean, SHEETS, 1)
