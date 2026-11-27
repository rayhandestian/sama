"""Run the C++ counter and store the results in math/counts.json.

    mkdir -p math/build && g++ -O2 -o math/build/count math/count.cpp
    python3 math/make_counts.py            # rectangles up to 12x12 (about a minute)
    python3 math/make_counts.py 14         # also squares up to 14x14
                                           # (13: two minutes; 14: about 12 minutes and 3 GB)

Entries already in counts.json for sizes not recomputed are kept.
"""
import json
import pathlib
import subprocess
import sys

here = pathlib.Path(__file__).resolve().parent
out = here / 'counts.json'
data = json.loads(out.read_text()) if out.exists() else {'square': {}, 'rect': {}}
top = int(sys.argv[1]) if len(sys.argv) > 1 else 12


def run(h, w):
    line = subprocess.run([str(here / 'build' / 'count'), str(h), str(w)], capture_output=True, text=True, check=True).stdout.split()
    return line[2]


for h in range(1, 13):
    for w in range(1, h + 1):
        data['rect'][f'{h}x{w}'] = run(h, w)
for n in range(1, top + 1):
    data['square'][str(n)] = data['rect'][f'{n}x{n}'] if n <= 12 else run(n, n)
    print(n, data['square'][str(n)], flush=True)
data['square'] = dict(sorted(data['square'].items(), key=lambda kv: int(kv[0])))
out.write_text(json.dumps(data, indent=1) + '\n')
