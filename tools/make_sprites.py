#!/usr/bin/env python3
"""Draws the v2 pixel art: followers, enemy snakes, the serpent, items. Run: python3 tools/make_sprites.py
Sheets are 4 frames x 4 rows (down, right, up, spare). Everything is plain Python, so there is nothing to install."""
import math, struct, zlib
from multiprocessing import Pool
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'images'
INK = '#120c1c'
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


class Grid:
    def __init__(self, w, h=None):
        self.w, self.h = w, h or w
        self.p = [[None] * self.w for _ in range(self.h)]

    def px(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h: self.p[y][x] = c

    def rect(self, x, y, w, h, c):
        for j in range(h):
            for i in range(w): self.px(x + i, y + j, c)

    def art(self, x, y, rows, key):  # a small drawing in letters; '.' = leave alone
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != '.': self.px(x + i, y + j, key[ch])

    def ball(self, cx, cy, rx, ry, ramp, cut=None):  # an ellipse lit from the top left, in flat steps (ramp = dark to light)
        for y in range(self.h):
            for x in range(self.w):
                nx, ny = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                if nx * nx + ny * ny > 1 or (cut and cut(x, y)): continue
                v = -(nx * .55 + ny * .85)
                t = (v + 1) / 2
                self.px(x, y, ramp[min(len(ramp) - 1, max(0, int(t * len(ramp) * 1.02)))])

    def poly(self, pts, c):
        for y in range(self.h):
            for x in range(self.w):
                X, Y, inside = x + .5, y + .5, False
                for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
                    if (y1 > Y) != (y2 > Y) and X < (x2 - x1) * (Y - y1) / (y2 - y1) + x1: inside = not inside
                if inside: self.px(x, y, c)

    def outline(self, c=INK):
        add = [(x, y) for y in range(self.h) for x in range(self.w) if self.p[y][x] is None and any(
            0 <= x + a < self.w and 0 <= y + b < self.h and self.p[y + b][x + a] not in (None, c) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in add: self.p[y][x] = c
        return self

    def over(self, g, dx=0, dy=0):
        for y in range(g.h):
            for x in range(g.w):
                if g.p[y][x]: self.px(x + dx, y + dy, g.p[y][x])


def save(path, cells, w, h):  # cells = rows of Grids, each w x h
    W, H = w * max(len(r) for r in cells), h * len(cells)
    raw = bytearray()
    for r in cells:
        for y in range(h):
            raw.append(0)
            for i in range(W // w):
                for x in range(w):
                    c = r[i].p[y][x] if i < len(r) and r[i] else None
                    raw += bytes((*rgb(c), 255)) if c else b'\0\0\0\0'
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))


# ---- Followers: small chibis that hint at the fusion they become ------------------------------------------------
WHITE, GOLD, GOLD2, STEEL = '#fff8e8', '#ffd34d', '#b8791f', ['#4d5670', '#8390ad', '#c3cde0', '#f4f8ff']
FOLK = {
    'miner':   dict(r=['#9c3f12', '#dd6a1e', '#ff9838', '#ffc46b'], eye='#fff2b0'),
    'raiden':  dict(r=['#15408f', '#2273d8', '#45a4ff', '#9ad6ff'], eye='#fff27a'),
    'keysman': dict(r=['#8a5a10', '#d49a1c', '#ffcf3d', '#fff09a'], eye='#ffffff'),
    'magneto': dict(r=['#4a1f8a', '#7c3bd0', '#a868f5', '#d3a8ff'], eye='#ff8af0'),
    'gorgon':  dict(r=['#1d6b34', '#38a748', '#74dd58', '#c3ff8c'], eye='#14251a'),
}


def follower(kind, view, f):
    c, g = FOLK[kind], Grid(32)
    r, bob = c['r'], (0, -1, 0, -1)[f]
    step = (1, 0, -1, 0)[f]
    hx = 16 + (1 if view == 'right' else 0)
    # feet, then body, then the big head
    foot = r[0]
    if view == 'right':
        g.rect(12 + step * 2, 27, 5, 3, foot); g.rect(16 - step * 2, 27, 5, 3, foot)
    else:
        g.rect(10, 27 - (step > 0), 5, 3, foot); g.rect(17, 27 - (step < 0), 5, 3, foot)
    g.ball(16, 23 + bob, 6.5, 5.5, r)
    if view != 'right':
        g.ball(9, 22 + bob + step, 2.6, 3, r[1:]); g.ball(23, 22 + bob - step, 2.6, 3, r[1:])
    else:
        g.ball(15 - step * 2, 23 + bob, 2.6, 3, r[1:])
    if view != 'up': g.rect(14 if view == 'down' else 17, 24 + bob, 4, 2, {'miner': STEEL[2], 'raiden': GOLD, 'keysman': GOLD2, 'magneto': '#ff4d6d', 'gorgon': '#fff3a0'}[kind])
    head = Grid(32)
    head.ball(hx, 13, 10, 8.5, r)
    if view != 'up':  # dark visor with two lit eyes (the Gorgon has a bare face instead)
        vx, vw = (hx - 7, 14) if view == 'down' else (hx - 1, 10)
        if kind == 'gorgon':
            head.ball(hx + (0 if view == 'down' else 3), 15, 7 if view == 'down' else 6, 5, ['#a8d977', '#d9f7a6', '#f3ffd0'])
        else:
            head.rect(vx + 1, 12, vw - 2, 7, '#1a1230'); head.rect(vx, 13, vw, 5, '#1a1230')
        blink = f == 3 and kind in ('miner', 'gorgon')
        ex = (hx - 5, hx + 2) if view == 'down' else (hx + 2, hx + 6)
        for i, e in enumerate(ex):
            w = 3 if view == 'down' or i == 0 else 2
            if blink: head.rect(e, 16, w, 1, c['eye'])
            else:
                head.rect(e, 13 + (kind == 'gorgon'), w, 4, c['eye'])
                if kind == 'gorgon': head.px(e, 14, WHITE)
    s = 1 if view != 'right' else 0
    if kind == 'miner':  # a yellow hard hat with a lamp
        head.ball(hx, 10, 10.5, 7.5, ['#c98a12', '#ffc21f', '#ffe05c', '#fff4b0'], cut=lambda x, y: y > 9)
        head.rect(hx - 11, 10, 22 if s else 23, 2, '#ffd84a'); head.rect(hx - 11, 11, 22 if s else 23, 1, '#c98a12')
        if view != 'up': lx = hx - 2 if s else hx + 5; head.rect(lx, 4, 5, 5, STEEL[1]); head.rect(lx + 1, 5, 3, 3, '#ffffff')
        else: head.rect(hx - 1, 3, 2, 7, '#c98a12')
    elif kind == 'raiden':  # two gold lightning-bolt horns
        z = ['..GG', '.GG.', 'GGGG', '.GG.', '.G..']
        if s: head.art(hx - 10, 1, z, {'G': GOLD}); head.art(hx + 6, 1, [q[::-1] for q in z], {'G': GOLD})
        else: head.art(hx - 5, 0, z, {'G': GOLD}); head.art(hx + 1, 1, z, {'G': GOLD2})
        head.rect(hx - 8 + (2 if not s else 0), 9, 16 if s else 14, 2, r[0])
        if view == 'down': head.rect(hx - 1, 8, 2, 4, GOLD)
    elif kind == 'keysman':  # the ring of a key on top, teeth at the side
        for a in range(48):
            t = a / 48 * math.tau; head.rect(hx - .5 + math.cos(t) * 4.2, 3.6 + math.sin(t) * 3.1, 2, 1, r[2] if a > 24 else r[1])
        if view == 'up': head.rect(hx - 1, 11, 3, 3, r[0]); head.rect(hx, 13, 1, 4, r[0])
    elif kind == 'magneto':  # a horseshoe magnet for a crown
        for a in (hx - 8, hx + 4) if s else (hx - 6, hx + 2):
            head.rect(a, 3, 4, 6, '#f03550'); head.rect(a, 3, 1, 6, '#ff8a98'); head.rect(a, 0, 4, 3, STEEL[3]); head.rect(a + 3, 0, 1, 3, STEEL[1])
        w0, w1 = (hx - 8, 16) if s else (hx - 6, 12)
        head.rect(w0, 7, w1, 3, '#f03550'); head.rect(w0, 9, w1, 1, '#9c1636')
    elif kind == 'gorgon':  # three little snakes for hair
        hair = ['#0f4a2a', '#1d7a3c', '#35a54c']
        head.ball(hx - (0 if s else 2), 8, 10, 5.5, hair)
        for i, x in enumerate((-8, 0, 8) if s else (-9, -2, 5)):
            up = (f + i) % 2
            head.rect(hx + x - 1, 3 + up, 3, 4, hair[2]); head.ball(hx + x + .5, 3 + up, 3, 2.6, ['#1d7a3c', '#4cc45a', '#9cf07a'])
            if view != 'up': head.px(hx + x - 1 + (0 if s else 2), 2 + up, '#fff04a'); head.px(hx + x + 1 + (0 if s else 1), 2 + up, '#fff04a')
    g.outline(); head.outline(); g.over(head, 0, bob + 1)
    return g


# ---- Enemy snakes: one head shape per type. No follower is ever crimson. ----------------------------------------
SNAKE = {
    'normal':   dict(r=['#5c0b27', '#a5163a', '#e2304a', '#ff7a6e'], belly='#ffd9b0', eye='#ffe84a'),
    'fast':     dict(r=['#6e0a4e', '#c91a86', '#ff4fb0', '#ffb0e0'], belly='#ffe6f6', eye='#ffffff'),
    'armored':  dict(r=['#3b4157', '#6b7591', '#a3aec8', '#e6edfa'], belly='#ff7a6e', eye='#ff4a4a'),
    'runner':   dict(r=['#0a5a66', '#12a3a6', '#35e0d0', '#b2fff0'], belly='#ffffff', eye='#10303a'),
    'kamikaze': dict(r=['#1d1722', '#3a2f3f', '#5f4d5e', '#9a8090'], belly='#ff6a2a', eye='#ffb02a'),
    'spitter':  dict(r=['#4b5a07', '#8aa00f', '#c8dc2a', '#f2ff8a'], belly='#f6ffd0', eye='#7a1fd0'),
}


def snake_head(kind, view, f):
    c, g = SNAKE[kind], Grid(32)
    r, lick, y0 = c['r'], f in (1, 2), (0, 0, 1, 1)[f] if view != 'right' else 0
    if view == 'right':
        if kind != 'kamikaze' and lick: g.rect(28, 18, 3, 1, '#ff5a8a'); g.px(31, 17 if f == 1 else 19, '#ff5a8a')
        g.ball(13, 16, 11.5, 10.5, r); g.ball(21, 18, 8.5, 6.8, r)
        g.rect(16, 21, 12, 1, INK); g.ball(21, 23, 7, 2.6, [c['belly']], cut=lambda x, y: y < 22)
        g.rect(24, 22, 2, 3, WHITE); g.rect(19, 22, 1, 2, WHITE)
        g.rect(16, 11, 7, 6, INK); g.rect(17, 12, 5, 4, c['eye']); g.rect(20, 12, 2, 4, INK); g.poly([(14, 8), (25, 12), (14, 12)], r[0])
        g.px(27, 16, INK)
    elif view == 'down':
        g.ball(16, 12, 12, 9.5, r); g.ball(16, 19, 13, 8, r)                     # a flat, wide viper head
        g.rect(8, 21, 16, 5, '#3a0014'); g.rect(10, 26, 12, 1, '#3a0014'); g.rect(10, 25, 12, 2, c['belly'])  # open jaws
        for x in (9, 20): g.rect(x, 21, 3, 3, WHITE); g.rect(x + 1, 24, 1, 2, WHITE)
        if lick and kind != 'kamikaze': g.rect(15, 23, 2, 6, '#ff5a8a'); g.px(14, 29, '#ff5a8a'); g.px(17, 29, '#ff5a8a')
        for x, s in ((3, 0), (22, 1)):
            g.rect(x, 11, 7, 7, INK); g.rect(x + 1, 12, 5, 5, c['eye']); g.rect(x + (2 if s else 3), 12, 2, 5, INK)
        g.poly([(2, 7), (12, 14), (2, 12)], r[0]); g.poly([(30, 7), (20, 14), (30, 12)], r[0])
        g.poly([(16, 5), (19, 10), (16, 15), (13, 10)], r[3])
    else:
        g.ball(16, 20, 12.5, 10, r); g.ball(16, 10, 10.5, 8.5, r)                # from behind: snout up, eyes bulging at the sides
        if lick and kind != 'kamikaze': g.rect(15, 0, 2, 3, '#ff5a8a')
        for x in (3, 25): g.rect(x, 9, 4, 7, INK); g.rect(x + (0 if x < 9 else 1), 10, 3, 5, c['eye'])
        g.rect(12, 4, 2, 1, INK); g.rect(18, 4, 2, 1, INK)
        for y, q in ((12, 4), (19, 5), (26, 4)): g.poly([(16, y - q), (16 + q, y), (16, y + q), (16 - q, y)], r[0]); g.poly([(16, y - q + 1), (15 + q, y), (16, y + q - 1), (17 - q, y)], r[3])
    if kind == 'armored':  # a steel helm with a red slit
        if view == 'down': g.rect(14, 2, 4, 17, r[3]); g.rect(3, 7, 26, 3, r[1]); g.rect(3, 9, 26, 1, r[0])
        elif view == 'right': g.rect(4, 8, 20, 3, r[1]); g.rect(4, 10, 20, 1, r[0]); g.poly([(8, 7), (13, 0), (16, 6)], '#ff4a4a')
        else: g.rect(4, 17, 24, 3, r[1]); g.rect(4, 19, 24, 1, r[0]); g.poly([(13, 20), (16, 7), (19, 20)], '#ff4a4a')
    elif kind == 'kamikaze':  # a lit fuse
        x = 15 if view != 'right' else 10
        g.rect(x, 1, 2, 5, '#c9a46a'); g.rect(x - 1, 0, 4, 2 + f % 2, '#ffd34d'); g.px(x + (f % 3) - 1, 0, '#ff5a1f')
    elif kind == 'spitter' and view != 'up':  # full cheeks
        for x in ((1, 27) if view == 'down' else (17,)): g.ball(x + 2, 22, 4, 4, ['#8a3fd6', '#b56bff', '#e3bcff'])
    elif kind == 'fast':  # swept-back fins
        if view == 'right': g.poly([(9, 7), (0, 2), (3, 11)], r[3])
        else: g.poly([(7, 7), (1, 1), (4, 13)], r[3]); g.poly([(25, 7), (31, 1), (28, 13)], r[3])
    elif kind == 'runner' and view != 'up':  # a sweat drop: it is afraid of you
        x = 26 if view == 'down' else 6
        g.art(x, 3 + f % 2, ['.W.', 'WWW', 'WWW'], {'W': '#dffcff'})
    elif kind == 'normal':  # two short horns
        for x in ((6, 24) if view != 'right' else (7,)): g.rect(x, 1, 2, 5, c['belly']); g.px(x + (0 if x > 16 else 1), 0, c['belly'])
    out = Grid(32); out.over(g.outline(), 0, y0)
    return out


def taper(g, view, n, ramp):  # a tail: round where it joins the body, thinning to a point, lit along its upper side
    for y in range(n):
        for x in range(n):
            along, side = {'right': (x + .5, y + .5 - n / 2), 'down': (y + .5, x + .5 - n / 2), 'up': (n - y - .5, x + .5 - n / 2)}[view]
            t = (along - n * .08) / (n * .62)
            half = n * .29 * max(0, min(1, t)) ** .8
            if along > n * .7: half = math.sqrt(max(0, (n * .29) ** 2 - (along - n * .7) ** 2))
            if half > .4 and abs(side) <= half: g.px(x, y, ramp[min(len(ramp) - 1, max(0, int((1 - (side / half + 1) / 2) * len(ramp) * .999)))])


def snake_body(kind, tail=False):  # seen from above; the same for every direction, so only the pattern turns
    def draw(view, f):
        c, g = SNAKE[kind], Grid(32)
        r = c['r']
        if tail:
            taper(g, view, 32, r)
            if kind == 'normal':
                x, y = {'right': (2, 14), 'down': (14, 2), 'up': (14, 26)}[view]; g.rect(x, y, 4, 4, c['belly'])
            return g.outline()
        g.ball(16, 16, 11.5, 11.5, r)
        a, b = (7, 4) if view == 'right' else (4, 7)
        g.poly([(16, 16 - b), (16 + a, 16), (16, 16 + b), (16 - a, 16)], r[0]); g.poly([(16, 17 - b), (15 + a, 16), (16, 15 + b), (17 - a, 16)], c['belly'] if kind in ('kamikaze', 'spitter') else r[3])
        if kind == 'armored': g.rect(5, 15, 22, 2, r[0]); [g.rect(x, 14, 2, 4, '#ffffff') for x in (8, 22)]
        return g.outline()
    return draw


# ---- The Great Serpent, 64 px frames ----------------------------------------------------------------------------
BOSS = ['#2b0618', '#5c0f2e', '#9c1a3a', '#d8374a', '#ff8a6a']


def boss_head(view, f):
    g, jaw = Grid(64), (0, 2, 4, 2)[f]
    horn = ['#8a5a10', '#d49a1c', '#ffdf7a']
    if view == 'right':
        g.poly([(20, 14), (2, 2), (8, 22)], horn[1]); g.poly([(20, 14), (2, 2), (12, 16)], horn[2]); g.poly([(18, 48), (3, 60), (10, 42)], horn[0])
        g.ball(36, 44 + jaw, 21, 8, BOSS[1:4]); g.rect(30, 40, 28, 4 + jaw, '#3a0014')
        for x in (34, 44, 53): g.poly([(x, 42 + jaw), (x + 5, 42 + jaw), (x + 2.5, 36 + jaw)], WHITE)
        g.ball(26, 30, 22, 20, BOSS); g.ball(43, 32, 18, 11, BOSS)
        for x, h in ((36, 7), (46, 5), (54, 8)): g.poly([(x, 41), (x + 5, 41), (x + 2.5, 41 + h)], WHITE)
        g.rect(30, 21, 14, 11, INK); g.rect(32, 23, 10, 8, '#ffe84a'); g.rect(38, 23, 3, 8, INK); g.rect(33, 24, 2, 2, WHITE)
        g.poly([(26, 14), (50, 24), (26, 23)], BOSS[0]); g.rect(56, 29, 3, 2, INK)
        for i in range(4): g.poly([(8 + i * 6, 16 - i * 2), (12 + i * 6, 6 - i), (15 + i * 6, 14 - i)], horn[2 if i % 2 else 1])
    elif view == 'down':
        for s in (0, 1):
            m = lambda x: 64 - x if s else x
            g.poly([(m(16), 16), (m(2), 0), (m(6), 24)], horn[1]); g.poly([(m(16), 16), (m(2), 0), (m(12), 14)], horn[2])
        g.ball(32, 48 + jaw, 15, 11, BOSS[1:4]); g.rect(20, 44, 24, 7 + jaw, '#3a0014')
        for x in (22, 37): g.poly([(x, 52 + jaw), (x + 5, 52 + jaw), (x + 2.5, 46 + jaw)], WHITE)
        g.ball(32, 25, 24, 21, BOSS); g.ball(32, 38, 18, 11, BOSS)
        for x in (18, 27, 33, 41): g.poly([(x, 46), (x + 5, 46), (x + 2.5, 54)], WHITE)
        for s in (0, 1):
            x = 38 if s else 13
            g.rect(x, 24, 13, 11, INK); g.rect(x + 1, 26, 11, 8, '#ffe84a'); g.rect(x + (3 if s else 5), 26, 3, 8, INK); g.rect(x + 2, 27, 2, 2, WHITE)
        g.poly([(9, 16), (31, 28), (10, 25)], BOSS[0]); g.poly([(55, 16), (33, 28), (54, 25)], BOSS[0])
        g.rect(27, 40, 2, 2, INK); g.rect(35, 40, 2, 2, INK); g.poly([(32, 6), (38, 14), (32, 22), (26, 14)], horn[2]); g.poly([(32, 9), (36, 14), (32, 19), (28, 14)], '#7af0ff')
    else:
        for s in (0, 1):
            m = lambda x: 64 - x if s else x
            g.poly([(m(16), 44), (m(2), 62), (m(6), 34)], horn[1])
        g.ball(32, 36, 24, 22, BOSS); g.ball(32, 20, 17, 14, BOSS)
        for y in (18, 28, 38, 48): g.poly([(32, y - 7), (39, y), (32, y + 5), (25, y)], horn[1]); g.poly([(32, y - 7), (39, y), (32, y - 1)], horn[2])
    return g.outline()


def boss_body(view, f):
    g = Grid(64)
    g.ball(32, 32, 25, 25, BOSS)
    for i in range(-2, 3):
        for j in range(-2, 3):
            x, y = 32 + i * 11 + (j % 2) * 5.5, 32 + j * 8
            if math.hypot(x - 32, y - 32) < 19: g.poly([(x, y - 4), (x + 5, y), (x, y + 4), (x - 5, y)], BOSS[3 if y < 34 and x < 38 else 1])
    w = [(32, 14), (41, 32), (32, 50), (23, 32)]
    g.poly(w, '#8a5a10'); g.poly([(32, 17), (38, 32), (32, 47), (26, 32)], '#ffcf4d'); g.poly([(32, 17), (32, 32), (26, 32)], '#fff0a8')
    return g.outline()


def boss_tail(view, f):
    g = Grid(64)
    taper(g, view, 64, BOSS)
    x, y = {'right': (6, 32), 'down': (32, 6), 'up': (32, 58)}[view]
    g.ball(x + (4 if view == 'right' else 0), y + {'right': 0, 'down': 4, 'up': -4}[view], 7, 7, ['#8a5a10', '#d49a1c', '#ffdf7a'])
    return g.outline()


# ---- The Hollow Wizard, 48 px frames: 4 calm, then 4 charging -----------------------------------------------------
def wizard(f, hot):
    g, robe, sway = Grid(48), ['#1c1440', '#34247a', '#5a3fc0', '#9072f0'], (0, 1, 0, -1)[f]
    glow = '#ff4a5a' if hot else '#6bf6ff'
    g.poly([(14, 24), (33, 24), (40 + sway, 45), (7 + sway, 45)], robe[1]); g.poly([(14, 24), (22, 24), (17 + sway, 45), (7 + sway, 45)], robe[2])
    for i in range(6): g.poly([(7 + sway + i * 5.5, 44), (12.5 + sway + i * 5.5, 44), (9.7 + sway + i * 5.5, 48)], robe[1] if i % 2 else robe[2])
    g.poly([(22, 26), (26, 26), (28 + sway, 45), (20 + sway, 45)], robe[0]); g.rect(14, 31, 20, 2, '#c9962e')
    g.ball(24, 21, 9, 7, ['#07040f']); g.rect(18, 20, 4, 3 + hot, glow); g.rect(26, 20, 4, 3 + hot, glow)
    g.poly([(9, 17), (38, 17), (29, 6), (34 + sway, 0), (22, 1)], robe[2]); g.poly([(24, 17), (38, 17), (29, 6), (30, 3)], robe[1]); g.poly([(9, 17), (17, 17), (23, 3)], robe[3])
    g.ball(24, 17, 18, 3.2, robe[1:]); g.rect(13, 14, 22, 2, '#ffcf4d')
    g.rect(41, 13, 2, 33, '#7a5a34'); g.rect(41, 13, 1, 33, '#b08a55'); g.ball(42, 9, 5, 5, ['#7a1030', '#ff4a5a', '#ffd0d0'] if hot else ['#5a2ab0', '#b56bff', '#f0dcff'])
    g.ball(38, 28, 3, 3, robe[1:])
    return g.outline()


# ---- Items ----------------------------------------------------------------------------------------------------------
def key(f):
    g, w = Grid(32), (6, 5, 6, 6)[f]
    r, y = ['#a8690e', '#f0a818', '#ffd34d', '#fff6b8'], (0, 1, 1, 0)[f]
    g.ball(16, 9 + y, w, 6, r); g.ball(16, 9 + y, w - 3.4, 2.6, [INK])
    g.rect(14, 14 + y, 4, 14, r[2]); g.rect(14, 14 + y, 1, 14, r[3]); g.rect(17, 14 + y, 1, 14, r[1])
    g.rect(18, 20 + y, 5, 3, r[2]); g.rect(18, 25 + y, 4, 3, r[1])
    g.outline()
    if f in (1, 2): g.art(20, 2, ['..W..', '..W..', 'WWWWW', '..W..', '..W..'] if f == 1 else ['.W.', 'WWW', '.W.'], {'W': '#ffffff'})
    return g


def spikes(f):
    g = Grid(32)
    g.rect(2, 24, 28, 5, '#2a2f42'); g.rect(2, 24, 28, 1, '#565f7a')
    for x, y in ((3, 6), (12, 3), (21, 6)):
        g.poly([(x, 25), (x + 8, 25), (x + 4, y)], STEEL[1]); g.poly([(x, 25), (x + 4, 25), (x + 4, y)], STEEL[3]); g.poly([(x + 2.6, y + 6), (x + 5.4, y + 6), (x + 4, y)], '#ff3b52')
    if f < 3: g.rect(6 + f * 9, 9 - (f == 1) * 3, 1, 5, '#ffffff')
    return g.outline()


def mine(f):
    g, on = Grid(32), f % 2 == 0
    for x, y in ((14, 2), (14, 26), (2, 14), (26, 14), (5, 5), (23, 5), (5, 23), (23, 23)): g.rect(x, y, 4, 4, STEEL[2])
    g.ball(16, 16, 11, 11, ['#262b40', '#454d6b', '#717c9e', '#aab5d4'])
    g.ball(16, 16, 5.5, 5.5, ['#5a0716']); g.ball(16, 16, 4.6, 4.6, ['#ff2f45', '#ff7a80', '#ffd6d6'] if on else ['#a80f28', '#d81f3a', '#ff5a68'])
    return g.outline()


def recruit(f):
    g, y = Grid(32), (0, 1, 2, 1)[f]
    g.ball(16, 14 + y, 12, 11, ['#e8dcc8', '#ffffff']); g.poly([(11, 22 + y), (20, 22 + y), (14, 30 + y)], '#ffffff')
    g.rect(14, 7 + y, 4, 14, '#22b455'); g.rect(9, 12 + y, 14, 4, '#22b455')
    return g.outline()


def slash(f):
    g = Grid(64, 41)
    rx, ry, off, cols = [(9, 11, 6, ['#ffffff']), (17, 19, 11, ['#7ae7ff', '#d8fbff', '#ffffff']), (19, 20, 7, ['#3a9cff', '#7ae7ff', '#ffffff']), (20, 20, 3, ['#3a7cff', '#7ab8ff'])][f]
    cx = 30
    for y in range(41):
        for x in range(64):
            a, b = math.hypot((x + .5 - cx) / rx, (y + .5 - 20.5) / ry), math.hypot((x + .5 - cx + off) / rx, (y + .5 - 20.5) / (ry * 1.02))
            if a <= 1 < b and x > cx - rx * .55: g.px(x, y, cols[min(len(cols) - 1, int((1 - a) * 2.4 * len(cols)))])
    return g


VIEWS = ('down', 'right', 'up')
JOBS = {f'followers/{k}': (follower, k) for k in FOLK} | {f'enemies/{k}_{part}': (part, k) for k in SNAKE for part in ('head', 'body', 'tail')}
JOBS |= {'enemies/serpent_head': (boss_head,), 'enemies/serpent_body': (boss_body,), 'enemies/serpent_tail': (boss_tail,)}


def draw(name):
    fn, *arg = JOBS[name]
    if fn == 'head': fn = snake_head
    elif fn in ('body', 'tail'): fn, arg = snake_body(arg[0], fn == 'tail'), []
    size = 64 if 'serpent' in name else 32
    save(OUT / (name + '.png'), [[fn(*arg, v, f) for f in range(4)] for v in VIEWS] + [[None] * 4], size, size)


if __name__ == '__main__':
    with Pool() as pool: pool.map(draw, JOBS)
    save(OUT / 'enemies/wizard.png', [[wizard(f, h) for f in range(4)] for h in (0, 1)], 48, 48)
    for n, fn in (('food', key), ('hazard', spikes), ('mine', mine), ('recruit', recruit)): save(OUT / f'{n}.png', [[fn(f) for f in range(4)]], 32, 32)
    save(OUT / 'icon.png', [[snake_head('normal', 'right', 1)]], 32, 32)
    save(OUT / 'attacks/slash_sword.png', [[slash(f) for f in range(4)]], 64, 41)
    print('sprites written to', OUT)
