# Convierte cada frase del guion en audio. Uso: node guion.cjs | python voz.py CARPETA_MODELOS SALIDA
import sys, json, hashlib, os, re, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
mod, sal = sys.argv[1:3]; os.makedirs(sal, exist_ok=True)
DICHO = [('ContaClub', 'Conta Club'), ('código QR', 'código cu erre'), ('Bre-B', 'Bre Be'), ('$2.000', 'dos mil pesos'), ('$10.000', 'diez mil pesos'), ('$20.000', 'veinte mil pesos'), ('Reels', 'Rils'), ('toppings', 'tópins'), ('Toppings', 'Tópins'), ('topping', 'tópin')]
k = Kokoro(f'{mod}/kokoro.onnx', f'{mod}/voces.npz'); dur = {}
for t in json.load(sys.stdin):
    h = hashlib.md5(t.encode()).hexdigest()[:10]; f = f'{sal}/{h}.wav'
    if not os.path.exists(f):
        d = t
        for a, b in DICHO: d = d.replace(a, b)
        a, sr = k.create(d, voice=os.environ.get('VOZ', 'ef_dora'), speed=.95, lang='es-419')
        m = np.where(np.abs(a) > .01)[0]; a = a[max(0, m[0] - 1200):m[-1] + 2400]; sf.write(f, a * (.85 / np.abs(a).max()), sr)
    dur[t] = [h, sf.info(f).duration]
json.dump(dur, open(f'{sal}/frases.json', 'w'), ensure_ascii=False); print(len(dur), 'frases', round(sum(v[1] for v in dur.values())), 's')
