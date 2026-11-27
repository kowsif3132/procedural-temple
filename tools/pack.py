# Zips the project for Google Colab (or any other machine), without node_modules,
# renders or build output.   python tools/pack.py  ->  temple-colab.zip
import os
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SKIP = {'node_modules', 'final', 'dist', '.git', '__pycache__', 'audio'}  # rendering needs only the code
out = os.path.join(ROOT, 'temple-colab.zip')

with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for folder, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for f in files:
            path = os.path.join(folder, f)
            if path == out or f.endswith('.zip'):
                continue
            z.write(path, os.path.relpath(path, ROOT))
print('wrote', out, f'({os.path.getsize(out) / 1024:.0f} KB)')
