# Renders the temple film frame by frame in headless Chromium and pipes the frames
# straight into ffmpeg. Frame ranges let several machines share one film:
#
#   python tools/render.py --stills 0,2.8,6,10            quick look -> final/still_t*.png
#   python tools/render.py --spp 4 --w 960 --h 540 --out draft.mp4   fast draft
#   python tools/render.py --start 0 --end 150 --out part1.mp4      laptop: first half
#   python tools/render.py --start 150 --end 300 --out part2.mp4    Colab: second half
#   python tools/join.py final/part1.mp4 final/part2.mp4 --out final/film.mp4
#
# A server must be serving the project: `npm run dev` (port 5174, default URL) or
# `npm run build` + `npm run preview` (port 4173, pass --url http://127.0.0.1:4173/).
import argparse
import os
import subprocess
import time
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FINAL = os.path.join(ROOT, 'final')

ap = argparse.ArgumentParser()
ap.add_argument('--url', default='http://127.0.0.1:5174/')
ap.add_argument('--out', default='hero.mp4')
ap.add_argument('--w', type=int, default=1920)
ap.add_argument('--h', type=int, default=1080)
ap.add_argument('--spp', type=int, default=16)
ap.add_argument('--start', type=int, default=0)
ap.add_argument('--end', type=int, default=None, help='exclusive; default = last frame')
ap.add_argument('--stills', default='')
ap.add_argument('--crf', type=int, default=16)
ap.add_argument('--gl', default='auto', choices=['auto', 'd3d11', 'vulkan', 'egl', 'swiftshader'])
args = ap.parse_args()
os.makedirs(FINAL, exist_ok=True)

GL = {
    'auto': ['--ignore-gpu-blocklist', '--enable-gpu'] + (['--use-angle=d3d11'] if os.name == 'nt' else ['--use-angle=vulkan', '--enable-features=Vulkan']),
    'd3d11': ['--use-angle=d3d11', '--ignore-gpu-blocklist'],
    'vulkan': ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'],
    'egl': ['--use-gl=egl', '--ignore-gpu-blocklist'],
    'swiftshader': ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
}[args.gl] + ['--disable-gpu-watchdog', '--disable-background-timer-throttling']

with sync_playwright() as p:
    browser = p.chromium.launch(args=GL)
    page = browser.new_page(viewport={'width': args.w, 'height': args.h})
    page.set_default_timeout(600000)
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    sep = '&' if '?' in args.url else '?'
    page.goto(f'{args.url}{sep}render=1&spp={args.spp}', wait_until='load')
    page.wait_for_function('window.__ready === true', timeout=600000)
    info = page.evaluate('window.__info')
    gpu = page.evaluate("""() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    }""")
    print(f"renderer: {gpu}\nscene: {info['triangles']:,} triangles, built in {info['buildMs']} ms, pagoda {info['height']:.1f} m, spp {info['spp']}", flush=True)

    if args.stills:
        for t in [float(x) for x in args.stills.split(',')]:
            t0 = time.time()
            page.evaluate(f'window.__renderTime({t})')
            path = os.path.join(FINAL, f'still_t{t:g}.png')
            page.screenshot(path=path)
            print(f'wrote {path} ({time.time() - t0:.1f}s)', flush=True)
    else:
        fps = info['fps']
        end = args.end if args.end is not None else info['frames']
        out = os.path.join(FINAL, args.out)
        ff = subprocess.Popen([
            'ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(fps), '-c:v', 'png', '-i', '-',
            '-c:v', 'libx264', '-preset', 'slow', '-crf', str(args.crf), '-pix_fmt', 'yuv420p',
            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
            '-movflags', '+faststart', out,
        ], stdin=subprocess.PIPE)
        start = time.time()
        for f in range(args.start, end):
            page.evaluate(f'window.__renderFrame({f})')
            ff.stdin.write(page.screenshot(type='png'))
            done = f - args.start + 1
            if done % 15 == 0 or f == end - 1:
                el = time.time() - start
                print(f'frame {f + 1}/{end}  {el:.0f}s elapsed, ~{el / done * (end - f - 1):.0f}s left', flush=True)
        ff.stdin.close()
        ff.wait()
        print(f'wrote {out}: frames {args.start}-{end - 1} in {time.time() - start:.0f}s', flush=True)

    print('console errors:', errors[:5] if errors else 'none')
    browser.close()
