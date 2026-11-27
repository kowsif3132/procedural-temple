# Renders the whole film shot by shot and finishes it, resumably: every shot is
# its own file in final/parts/, a shot already rendered (with all its frames) is
# skipped, a failed shot is retried, and the joins, sound mixes and captions run at
# the end. Safe to stop and run again at any time (a sleeping laptop, a crash).
#   python tools/finish_film.py                 (needs `npm run preview` on port 4173)
import json
import os
import subprocess
import sys
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FINAL = os.path.join(ROOT, 'final')
PARTS = os.path.join(FINAL, 'parts')
URL = 'http://127.0.0.1:4173/'
CUTS = [0, 240, 540, 750, 990, 1200, 1410, 1710, 2040]  # shot boundaries (frames)
VERSIONS = [('film', 1920, 1080), ('vertical', 1080, 1920)]
PY = sys.executable
os.makedirs(PARTS, exist_ok=True)


def log(msg):
    line = f'[{time.strftime("%H:%M:%S")}] {msg}'
    print(line, flush=True)
    with open(os.path.join(FINAL, 'finish_film.log'), 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def frames(path):
    if not os.path.exists(path):
        return 0
    r = subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames',
                        '-of', 'csv=p=0', path], capture_output=True, text=True)
    try:
        return int(r.stdout.strip())
    except ValueError:
        return 0


def run(args):
    return subprocess.run(args, cwd=ROOT).returncode == 0


PIECE = 30  # frames per piece: a laptop going to sleep costs at most one piece


def render_piece(name, w, h, a, b, part):
    attempt = 0
    while frames(part) != b - a:
        attempt += 1
        log(f'{name}: rendering frames {a}-{b - 1} (attempt {attempt})')
        run([PY, 'tools/render.py', '--url', URL, '--w', str(w), '--h', str(h), '--start', str(a), '--end', str(b),
             '--out', os.path.relpath(part, FINAL)])
        if frames(part) != b - a:
            log(f'{name}: frames {a}-{b - 1} incomplete, retrying')
            time.sleep(15)


for name, w, h in VERSIONS:
    parts = []
    for a, b in zip(CUTS, CUTS[1:]):
        whole = os.path.join(PARTS, f'{name}_{a:04d}-{b:04d}.mp4')
        if frames(whole) == b - a:  # a whole shot rendered in one go earlier
            parts.append(whole)
            continue
        for p in range(a, b, PIECE):
            q = min(p + PIECE, b)
            piece = os.path.join(PARTS, f'{name}_{p:04d}-{q:04d}.mp4')
            render_piece(name, w, h, p, q, piece)
            parts.append(piece)
        log(f'{name}: shot frames {a}-{b - 1} done')
    joined = os.path.join(FINAL, f'temple-{name}-v4.mp4')
    run([PY, 'tools/join.py', *parts, '--out', joined])
    log(f'{name}: joined {frames(joined)} frames -> {joined}')
    sound = os.path.join(FINAL, f'temple-{name}-68s.mp4')
    run([PY, 'tools/mix.py', joined, '--out', sound])
    log(f'{name}: sound mixed -> {sound}')
    if name == 'vertical':
        reel = os.path.join(FINAL, 'temple-reel-68s.mp4')
        run([PY, 'tools/captions.py', sound, '--out', reel])
        log(f'vertical: captions -> {reel}')
log('all done')
