# Convierte cada frase del guion en audio. Uso: node guion.cjs | python voz.py CARPETA_MODELOS SALIDA
import sys, json, hashlib, os, re, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
mod, sal = sys.argv[1:3]; os.makedirs(sal, exist_ok=True)
DICHO = [('ContaClub', 'Conta Club'), ('código QR', 'código cu erre'), ('Bre-B', 'Bre Be'), ('Reels', 'Rils'), ('toppings', 'tópins'), ('Toppings', 'Tópins'), ('topping', 'tópin')]
UNI = 'cero un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiún veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(); DEC = ' . . treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ')
def miles(m):  # $18.000 -> dieciocho mil pesos
    n = int(m[1]); d = lambda n: UNI[n] if n < 30 else DEC[n // 10] + (' y ' + UNI[n % 10] if n % 10 else '')
    return ('' if n == 1 else ('cien ' if n == 100 else 'ciento ' + d(n - 100) + ' ') if n >= 100 else d(n) + ' ') + 'mil pesos'
k = Kokoro(f'{mod}/kokoro.onnx', f'{mod}/voces.npz'); dur = {}
for t in json.load(sys.stdin):
    h = hashlib.md5(t.encode()).hexdigest()[:10]; f = f'{sal}/{h}.wav'
    if not os.path.exists(f):
        d = t
        for a, b in DICHO: d = d.replace(a, b)
        d = re.sub(r'\$(\d+)\.000', miles, d)
        a, sr = k.create(d, voice=os.environ.get('VOZ', 'ef_dora'), speed=.95, lang='es-419')
        m = np.where(np.abs(a) > .01)[0]; a = a[max(0, m[0] - 1200):m[-1] + 2400]; sf.write(f, a * (.85 / np.abs(a).max()), sr)
    dur[t] = [h, sf.info(f).duration]
json.dump(dur, open(f'{sal}/frases.json', 'w'), ensure_ascii=False); print(len(dur), 'frases', round(sum(v[1] for v in dur.values())), 's')
