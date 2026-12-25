# animeSnake v2 - Electrical Boogaloo

Snake, but the snake is a chain of anime heroes. A fast roguelike for the browser, on desktop or phone.

**Play it:** https://knoxdaviber.github.io/animeSnake-v2/ (the first one is still at https://knoxdaviber.github.io/animeSnake/)

## What changed since v1

- **New art.** The five followers are characters now, not lettered tiles. Enemies are real snakes: every type has its own head and colour, and no friend is ever red. The Great Serpent and the Hollow Wizard are redrawn, and the keys finally look like keys.
- **You can find yourself.** The Swordsman is bright blue, heroes have a pale rim, and a hit flashes the chain white instead of hiding it.
- **Lit stone rooms** with brick walls, torches and shadows. The camera frames the open rooms instead of the dark around them.
- **Electric Boogaloo.** Four kills in one combo electrify your chain for five seconds: sparks jump from your followers to nearby snakes, and every further kill keeps it going.
- **Menus fill the window** and have their own layout on phones, where the game is also zoomed in closer.
- Your v1 coins, heroes and best score are copied over the first time you start v2. The v1 save is not changed.

## Run it

No install and no build step: open `src/index.html` in a browser, or serve this folder.

- Move: arrow keys, WASD, swipe or tap. Pause: P or Esc. Mute: M.
- `tools/make_sprites.py` draws the followers, enemies and items, and `tools/make_font.py` builds the pixel font. Both are plain Python 3 with nothing to install.
- `tools/clean_sheets.py` made the hero and fusion sheets from v1's larger ones (needs ffmpeg).

## Leaderboard

v2 has its own table, `scores_v2`, so it never touches v1's scores. The board stays hidden until `tools/supabase_setup_v2.sql` has been run once in the Supabase SQL editor.

## Making of

Code written with AI help. The hero and fusion art started as AI images; everything else is drawn by the scripts in `tools/`. Sound and music are synthesized in the browser.
