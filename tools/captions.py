# Burns short captions into a film (for a social reel). Edit CAPTIONS to change the words.
#   python tools/captions.py final/temple-vertical-sound.mp4 --out final/temple-reel-captions.mp4
import argparse
import subprocess

CAPTIONS = [
    (0.6, 6.0, 'This temple has no 3D models'),
    (8.4, 15.5, 'Every tile and bell is code'),
    (25.4, 31.5, '2700 lines of JavaScript'),
    (33.4, 39.0, 'Nearly a million triangles'),
    (47.4, 54.0, 'No textures from photos'),
    (57.5, 64.0, 'Rendered on a laptop'),
]
FONT = 'C\\:/Windows/Fonts/seguisb.ttf'

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('--out', required=True)
ap.add_argument('--size', type=int, default=64)
args = ap.parse_args()

filters = []
for a, b, text in CAPTIONS:
    alpha = f"if(lt(t\\,{a + 0.3})\\,(t-{a})/0.3\\,if(gt(t\\,{b - 0.3})\\,({b}-t)/0.3\\,1))"
    filters.append(
        f"drawtext=fontfile='{FONT}':text='{text}':fontsize={args.size}:fontcolor=white:"
        f"shadowcolor=black@0.55:shadowx=0:shadowy=3:x=(w-text_w)/2:y=h*0.11:"
        f"enable='between(t\\,{a}\\,{b})':alpha='{alpha}'"
    )
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', args.video, '-vf', ','.join(filters), '-c:v', 'libx264', '-preset', 'slow',
                '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', args.out], check=True)
print('wrote', args.out)
