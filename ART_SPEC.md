# Art rules

- One character fills one 32x32 tile. New sprites are drawn at 32x32 (the serpent at 64x64, the wizard at 48x48); hero and fusion sheets have 64 px frames. The game enlarges every sheet with hard pixels, so any square frame size works.
- Directional sheets: 4 frames x 4 rows (down, right, up, spare). Left is right, mirrored, so no letters on sprites.
- Item sheets: one row of 4 square frames.
- 1 px dark outline (`#120c1c`), light from the top left, 4 flat shades per colour.
- **Every actor must read against the floor at 32 px in greyscale.**
- **Crimson belongs to enemies.** No hero or follower uses it as a main colour. Each enemy type has its own colour and its own head shape.
- Each base follower wears one thing that hints at its fusion: helmet lamp, lightning horns, key ring, magnet, snake hair.
- Decor is painted at half strength, so it never outshines something that can hurt you.
- Colours, shapes and frames live in `tools/make_sprites.py`. Change them there and run it again.
