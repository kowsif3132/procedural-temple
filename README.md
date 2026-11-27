# Temple

A procedural Japanese temple film made in three.js. No 3D models, no photo textures:
every tile, bracket, bell, tree and leaf is built by code (~2,700 lines, ~1 million triangles).

The film (68 s, 2,040 frames at 30 fps):

| # | Shot | Seconds | Frames | What |
|---|---|---|---|---|
| 1 | Lantern and gate | 0-8 | 0-239 | a stone lantern's flame outside the gate, turning to look up the path through the open gate |
| 2 | Wind bell to pagoda | 8-18 | 240-539 | macro on a wind bell, pull back and crane down to the five-storey pagoda |
| 3 | Corridor | 18-25 | 540-749 | tracking along the roofed corridor, columns sweeping past, the pagoda beyond |
| 4 | Mirror pond | 25-33 | 750-989 | a lotus close-up, rising to the arched bridge, the pagoda and their reflections |
| 5 | Backlit maple | 33-40 | 990-1199 | autumn leaves glowing against the low sun, focus racking to the pagoda |
| 6 | Bell tower | 40-47 | 1200-1409 | the log swings and strikes the great bronze bell (42.4 s), then the tower |
| 7 | Hall and Buddha | 47-57 | 1410-1709 | a gold shibi on the hall's ridge, down to the open doors and the golden Buddha |
| 8 | Aerial finale | 57-68 | 1710-2039 | rising and swinging round high over the whole temple |

The grounds: the pagoda, the main hall (skirt roof, shibi, interior with Buddha, canopy, candles), the
south gate and its corridor, the bell tower, the mirror pond with lotus and an arched bridge, stone
lanterns, branching pines, maples and cherries, a forest ring and hills. Materials carry procedural
weathering; maple and cherry leaves glow when backlit.

The large sound beds (`drone`, `garden`, `wind_bells`, `score`) are not in the repository: rebuild them with
[earshot](https://github.com/Leonxlnx/earshot) from the `.json` recipes in `audio/`, and `python tools/score.py`.
The sub-frame film renderer follows the technique of the MIT-licensed Golden Temple project; the code here is our own.

## Run

```
npm install
npm run dev          # http://127.0.0.1:5174/          free orbit preview
                     # http://127.0.0.1:5174/?play=1   the film's cameras in real time
```

## Render

Needs Python with `playwright` (and `python -m playwright install chromium`) and ffmpeg. Render from
the production build, so editing the code during a render cannot reload the page:

```
npm run build && npm run preview                 # serves the build on http://127.0.0.1:4173/
python tools/render.py --url http://127.0.0.1:4173/ --stills 0,9,21          # quick look
python tools/render.py --url http://127.0.0.1:4173/ --spp 4 --w 960 --h 540 --out draft.mp4
python tools/render.py --url http://127.0.0.1:4173/ --out temple-film.mp4                 # 1920x1080, 16 samples
python tools/render.py --url http://127.0.0.1:4173/ --w 1080 --h 1920 --out vertical.mp4  # 9:16 reel
```

Each frame averages `--spp` sub-frames, which gives anti-aliasing, depth of field, soft shadows and
motion blur together (`src/core/pipeline.js`). On the laptop's Intel UHD GPU a 1080p frame takes about
2 s, so the whole film takes about 70 minutes. The vertical version keeps the lens width, so it shows
more above and below.

## Sound

Everything in `audio/` is made locally with earshot (new takes of public-domain recordings, no download):
a garden bed (wind in trees, a trickle, birds), wind bells, a water drop, a temple bell built from a log
knock and a pitched-down gong, a low drone, and single koto and felt-piano notes. `tools/score.py`
places the notes into a score in the miyako-bushi scale on D (D Eb G A Bb) that rests for the bell
strike and rises through the finale; `tools/mix.py` places everything on the timeline, masters to
-16 LUFS and muxes; `tools/captions.py` burns reel captions (edit the words at the top).

```
python tools/score.py
python tools/mix.py final/temple-film-v4.mp4 --out final/temple-film-68s.mp4
python tools/captions.py final/temple-vertical-68s.mp4 --out final/temple-reel-68s.mp4
```

## Two machines (laptop + Google Colab)

1. `python tools/pack.py` makes `temple-colab.zip`.
2. Open `tools/colab_render.ipynb` in Colab with a T4 GPU, upload the zip and render a frame range.
3. Render the other range on the laptop, e.g. `python tools/render.py --start 0 --end 990 --out part1.mp4`
   (split on a cut from the table above, and set the notebook to `START, END = 990, 2040`).
4. Join: `python tools/join.py final/part1.mp4 final/part2.mp4 --out final/film.mp4`.

Different GPUs give slightly different pixels, so split at a cut between shots, not inside one.
The notebook registers the NVIDIA drivers so Chromium renders on the T4 (about 5x the laptop). Colab stops a long
run if nobody answers its "are you still there" check, so stay at the keyboard or render in short ranges.

## Layout

- `src/layout.js` site plan: every position, size and camera key
- `src/core/` renderer pipeline, sky, roof maths (square and rectangular), materials and weathering,
  foliage, geometry builder, seeded random
- `src/world/` pagoda, hall, gate, corridor, bell tower, lanterns, pond, bridge, trees, ground
  (one module each; `build(ctx)` returns `{ object, update? }`)
- `src/shots.js` the eight camera moves and the timeline
- `tools/` render, join, pack, score, mix, captions, Colab notebook
