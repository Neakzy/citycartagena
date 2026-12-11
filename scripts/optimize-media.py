"""Optimiza las fotos de assets/originales -> public/img (webp 480/960/1600), copia el video y
escribe public/img/manifest.json y credits.json. Uso: python -I scripts/optimize-media.py"""
import glob, json, os, shutil
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
O = os.path.join(ROOT, 'assets', 'originales')
IMG = os.path.join(ROOT, 'public', 'img')
WIDTHS = [480, 960, 1600]
PEX = lambda i: os.path.join(O, 'pexels', f'{i}.jpg')
def wiki(n): return glob.glob(os.path.join(O, 'wiki', f'{n}-*'))[0]
PX = lambda i, t: dict(source=f'https://www.pexels.com/photo/{i}/', author='Fotógrafo en Pexels (ver la página de la foto)', license='Licencia Pexels (uso libre)', title=t)
def WK(f, a, t): return dict(source='https://commons.wikimedia.org/wiki/File:' + f.replace(' ', '_'), author=a, license='CC BY-SA 4.0', title=t)
BG = 'Bernard Gagnon'
SLOTS = {
  'zone/centro-historico': (wiki(6), WK('Puerta del Reloj, Cartagena 05.jpg', BG, 'Puerta del Reloj')),
  'zone/getsemani': (wiki(4), WK('Plazuela del Pozo, Getsemaní, Cartagena 02.jpg', BG, 'Plazuela del Pozo, Getsemaní')),
  'zone/bocagrande': (wiki(7), WK('Bocagrande, Cartagena 02.jpg', BG, 'Bocagrande')),
  'zone/la-boquilla': (wiki(1), WK('Boats in La Boquilla.jpg', BG, 'Botes en La Boquilla')),
  'zone/crespo': (os.path.join(O, 'equipo', 'crespo.webp'), dict(source='', author='Foto aportada por el equipo del proyecto', license='Uso autorizado por el equipo', title='Crespo, Cartagena')),
  'zone/marbella': (os.path.join(O, 'equipo', 'marbella-difuminada.webp'), dict(source='', author='Foto aportada por el equipo del proyecto', license='Uso autorizado por el equipo', title='Marbella, Cartagena')),
}
images, credits, seen = [], [], set()
for slot, (src, cred, *crop) in SLOTS.items():
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    if crop:  # recorte (fracciones) para quitar sellos de fecha
        l, t, r, b = crop[0]; im = im.crop((int(l * im.width), int(t * im.height), int(r * im.width), int(b * im.height)))
    for w in WIDTHS:
        h = round(im.height * min(w, im.width) / im.width)
        r = im.resize((min(w, im.width), h), Image.LANCZOS)
        p = os.path.join(IMG, f'{slot}-{w}.webp'); os.makedirs(os.path.dirname(p), exist_ok=True)
        r.save(p, 'WEBP', quality=72, method=6)
    images.append('/img/' + slot)
    if cred and cred['source'] not in seen:
        seen.add(cred['source']); credits.append(cred)
videos = []
json.dump(dict(images=images, videos=videos), open(os.path.join(IMG, 'manifest.json'), 'w'), indent=1)
json.dump(credits, open(os.path.join(IMG, 'credits.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(len(images), 'slots;', sum(os.path.getsize(p) for p in glob.glob(IMG + '/**/*.webp', recursive=True)) // 1024, 'KB webp')
