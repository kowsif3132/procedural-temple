# Joins film segments rendered on different machines (same size and fps) into one file.
# Parts encoded by different ffmpeg builds (laptop and Colab) can carry different H.264
# headers, so the join re-encodes by default instead of copying the streams.
#   python tools/join.py final/part1.mp4 final/part2.mp4 --out final/film.mp4 [--copy]
import argparse
import os
import subprocess
import tempfile

ap = argparse.ArgumentParser()
ap.add_argument('parts', nargs='+')
ap.add_argument('--out', required=True)
ap.add_argument('--copy', action='store_true', help='copy the streams (only for parts from one encoder)')
args = ap.parse_args()

with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False) as f:
    for part in args.parts:
        f.write(f"file '{os.path.abspath(part)}'\n")
    listfile = f.name
codec = ['-c', 'copy'] if args.copy else ['-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p',
                                          '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listfile, *codec, '-an', '-movflags', '+faststart', args.out], check=True)
os.remove(listfile)
print('wrote', args.out)
