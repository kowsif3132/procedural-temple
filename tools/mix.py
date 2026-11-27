# Mixes the film's soundtrack and muxes it with a rendered video. Cue times follow
# the shot timeline in src/shots.js:
#   lantern 0 | wind bell 8 | corridor 18 | pond 25 | maple 33 | bell tower 40 (strike 42.4) | hall 47 | aerial 57 | end 68
#   python tools/score.py                                      (once: builds audio/score.wav)
#   python tools/mix.py final/temple-film-v4.mp4 --out final/temple-film-68s.mp4
import argparse
import os
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
A = lambda name: os.path.join(ROOT, 'audio', name)

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('--out', required=True)
ap.add_argument('--duration', type=float, default=68.0)
ap.add_argument('--bell-close', type=float, default=8.0, help='start of the wind-bell close-up')
ap.add_argument('--pond', type=float, default=25.0)
ap.add_argument('--strike', type=float, default=42.4, help='the log hits the temple bell')
ap.add_argument('--finale', type=float, default=57.0)
args = ap.parse_args()
D = args.duration
ms = lambda s: int(round(s * 1000))
fmt = 'aformat=sample_rates=48000:channel_layouts=stereo'
b0 = args.bell_close

graph = ';'.join([
    f'[0:a]{fmt},afade=t=in:d=2,volume=-3dB[bed]',
    # wind bells: forward in the close-up of the pagoda's bell, quieter elsewhere
    f"[1:a]{fmt},volume='if(between(t,{b0},{b0 + 3.5}),3,if(lt(t,{args.pond + 8}),1.2,0.6))':eval=frame[bells]",
    f'[2:a]{fmt},volume=-9dB,adelay={ms(args.pond + 0.35)}:all=1[drop]',
    # the strike, on the frame the log meets the bell; a softer one opens the finale
    f'[3:a]{fmt},asplit=2[tb1][tb2]',
    f'[tb1]volume=-2dB,adelay={ms(args.strike - 0.02)}:all=1[strike]',
    f'[tb2]volume=-10dB,adelay={ms(args.finale)}:all=1[finale]',
    f'[4:a]{fmt},volume=3dB[score]',
    f'[bed][bells][drop][strike][finale][score]amix=inputs=6:normalize=0:duration=longest,atrim=0:{D},'
    f'loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=out:st={D - 2.0}:d=2.0,aresample=48000[mix]',
])
cmd = ['ffmpeg', '-v', 'error', '-y', '-i', A('garden.wav'), '-i', A('wind_bells.wav'), '-i', A('drop.wav'), '-i', A('temple_bell.wav'),
       '-i', A('score.wav'), '-i', args.video, '-filter_complex', graph, '-map', '5:v', '-map', '[mix]', '-c:v', 'copy', '-c:a', 'aac',
       '-b:a', '192k', '-t', str(D), '-movflags', '+faststart', args.out]
subprocess.run(cmd, check=True)
print('wrote', args.out)
