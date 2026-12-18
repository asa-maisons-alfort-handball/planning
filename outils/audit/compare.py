# Compare deux dossiers de captures (capture.py) au pixel près.
# Usage : python3 compare.py <avant> <après>   ->  liste des vues qui diffèrent (taille ou zone changée)
import sys, os
from PIL import Image, ImageChops
av, ap = sys.argv[1], sys.argv[2]
n = 0
for f in sorted(os.listdir(av)):
    if not f.endswith('.png'): continue
    if not os.path.exists(os.path.join(ap, f)): print(f, 'absente après'); n += 1; continue
    a = Image.open(os.path.join(av, f)).convert('RGB'); b = Image.open(os.path.join(ap, f)).convert('RGB')
    if a.size != b.size: print(f, 'taille', a.size, '->', b.size); n += 1; continue
    d = ImageChops.difference(a, b); bb = d.getbbox()
    if bb: print(f, 'zone', bb, 'écart max', max(e[1] for e in d.getextrema())); n += 1
print(n, 'vue(s) différente(s)')
