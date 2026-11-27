# Writes the film's score, audio/score.wav: single koto and felt-piano notes (made
# with earshot, in audio/notes/) placed on the shot timeline, in the miyako-bushi
# scale on D (D Eb G A Bb), over a low drone. It rests before the bell strike and
# rises through the aerial finale.
#   python tools/score.py
import os
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
NOTES = os.path.join(ROOT, 'audio', 'notes')
OUT = os.path.join(ROOT, 'audio', 'score.wav')
DURATION = 68.0

# (time in s, note file, gain in dB)
K = lambda n: f'koto_{n}.wav'
P = lambda n: f'piano_{n}.wav'
SCORE = [
    # Lantern and gate (0-8): a slow falling line
    (0.3, P('D2'), -6), (1.5, K('A4'), 0), (3.0, K('D5'), -2), (4.2, K('Bb4'), -1), (5.6, K('A4'), -2), (6.6, K('G4'), -3),
    # Wind bell to pagoda (8-18)
    (8.0, P('D2'), -5), (8.0, K('D3'), -2), (9.2, K('D4'), 0), (10.1, K('Eb4'), -1), (11.0, K('G4'), 0), (12.2, K('A4'), 0),
    (13.6, K('Bb4'), -1), (14.3, K('A4'), -2), (15.3, K('G4'), -2), (16.8, K('D4'), -1),
    # Corridor (18-25): a walking figure under the tracking camera
    *[(18.0 + i * 0.6, K(n), -4 - (i % 2) * 2) for i, n in enumerate(['D3', 'A3', 'D4', 'Eb4', 'D4', 'A3', 'D3', 'A3', 'D4', 'G4', 'D4', 'A3'])],
    # Mirror pond (25-33): high and still
    (25.0, P('D3'), -6), (26.0, K('D5'), -1), (27.5, K('A5'), -3), (29.0, K('G5'), -3), (30.2, K('Eb5'), -2), (31.4, K('D5'), -2),
    # Backlit maple (33-40)
    (33.0, K('A4'), 0), (33.8, K('Bb4'), -1), (34.6, K('A4'), -2), (35.8, K('G4'), -1), (37.5, K('D4'), -1), (38.6, K('Eb4'), -2),
    # Bell tower (40-47): one low note, then silence for the strike, then the music returns
    (40.4, K('D3'), -2), (44.6, K('D4'), -3), (45.8, K('A3'), -4),
    # Hall and Buddha (47-57)
    (47.0, P('D2'), -5), (48.0, K('D4'), 0), (49.5, K('A4'), 0), (51.0, K('D5'), -1), (52.4, K('Eb5'), -2), (53.8, K('D5'), -1), (55.2, K('A4'), -1),
    # Aerial finale (57-68): rising, then a final open chord
    (57.0, P('D2'), -3), (57.0, K('D3'), -1), (57.6, K('D4'), 0), (58.2, K('G4'), 0), (58.8, K('A4'), 0), (59.4, K('D5'), 0),
    (60.6, K('Eb5'), -1), (61.8, K('G5'), -1), (63.0, K('A5'), -1), (64.2, K('G5'), -2), (65.4, K('D5'), -2),
    (66.2, P('D3'), -3), (66.2, K('D3'), 0), (66.25, K('A3'), -1), (66.3, K('D4'), -1), (66.35, K('A4'), -2),
]

files = sorted({f for _, f, _ in SCORE})
uses = {f: [(t, g) for t, ff, g in SCORE if ff == f] for f in files}
args = ['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(ROOT, 'audio', 'drone.wav')]
for f in files:
    args += ['-i', os.path.join(NOTES, f)]
parts = ['[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=-3dB[drone]']
labels = ['[drone]']
for i, f in enumerate(files, start=1):
    n = len(uses[f])
    split = f'[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit={n}' + ''.join(f'[n{i}_{k}]' for k in range(n))
    parts.append(split)
    for k, (t, g) in enumerate(uses[f]):
        parts.append(f'[n{i}_{k}]volume={g}dB,adelay={int(t * 1000)}:all=1[o{i}_{k}]')
        labels.append(f'[o{i}_{k}]')
parts.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0:duration=longest,atrim=0:{DURATION},volume=-6dB[out]')
args += ['-filter_complex', ';'.join(parts), '-map', '[out]', '-c:a', 'pcm_s16le', OUT]
subprocess.run(args, check=True)
print('wrote', OUT, f'({len(SCORE)} notes)')
