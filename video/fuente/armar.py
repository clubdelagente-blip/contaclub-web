# Une los clips de una versión en video/guia-<cual>.mp4. Uso: python armar.py pc|cel VOZ CLIPS DESTINO clip N | python armar.py ... unir
import sys, json, subprocess, numpy as np, soundfile as sf
cual, voz, clips, dest, que = sys.argv[1:6]
TAM = {'pc': '1600:900', 'cel': '720:1440'}[cual]
def clip(i):
    d = f'{clips}/{cual}-{i}'; v = json.load(open(d + '/voz.json')); sr = 24000; a = np.zeros(int(v['total'] * sr) + 1)
    for h, t in v['linea']:
        x, s = sf.read(f'{voz}/{h}.wav'); k = int(t * sr); a[k:k + len(x)] += x[:len(a) - k]
    sf.write(d + '/voz.wav', a, sr)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', d + '/lista.txt', '-i', d + '/voz.wav', '-vf', f'fps=24,scale={TAM}:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-tune', 'animation', '-g', '96', '-threads', '2', '-c:a', 'aac', '-b:a', '72k', '-ar', '44100', '-ac', '1', '-t', f"{v['total']:.3f}", d + '/clip.mp4'], check=True)
if que == 'clip': clip(int(sys.argv[6]))
else:
    n = int(sys.argv[6]); open(f'{clips}/{cual}.txt', 'w').write('\n'.join(f"file '{clips}/{cual}-{i}/clip.mp4'" for i in range(1, n + 1)))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{clips}/{cual}.txt', '-c', 'copy', '-movflags', '+faststart', f'{dest}/guia-{cual}.mp4'], check=True)
    du = [float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{clips}/{cual}-{i}/clip.mp4'])) for i in range(1, n + 1)]
    json.dump(du, open(f'{clips}/{cual}.json', 'w')); print(cual, round(sum(du)), 's')
