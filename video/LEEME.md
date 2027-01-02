# El video que enseña a usar ContaClub

- `guia-pc.mp4` y `guia-cel.mp4`: la misma guía grabada con la pantalla del computador y la del celular.
- `capitulos.js`: en qué minuto empieza cada capítulo. Lo usa `video-guia.js`.
- `fuente/`: con qué se hizo. Se graba manejando la plataforma de verdad con una heladería inventada, sin tocar la base de datos.

## Cuándo volver a grabar

Cuando cambie una pantalla que sale en el video. El texto está en `fuente/guion.cjs`: cada renglón es una frase y lo que hace el dedo.

1. Voz: modelo Kokoro-82M (licencia Apache 2.0), voz `ef_dora`. Necesita `kokoro-onnx` y `soundfile` en Python.
   `node guion.cjs | python voz.py MODELOS VOZ`
2. Cada capítulo, del 1 al 14, en `pc` y `cel`:
   `node grabar.cjs pc 1 VOZ CLIPS && python armar.py pc VOZ CLIPS .. clip 1`
   Con `prueba` al final de `grabar.cjs` hace un ensayo rápido y guarda una foto por frase.
3. Unir: `python armar.py pc VOZ CLIPS .. unir 14`, igual con `cel`, y `node capitulos.cjs CLIPS VERSION`.
4. Subir el número de `VERSION` y el `?v=` de `capitulos.js` en `video-guia.js`, para que no quede el video viejo guardado.
