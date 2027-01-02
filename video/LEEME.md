# El video que enseña a usar ContaClub

- `guia-<negocio>-<cual>.mp4`: una guía por clase de negocio (`restaurante`, `helados`, `tienda`, `servicio`), grabada con la pantalla del computador (`pc`) y la del celular (`cel`). `video-guia.js` decide cuál ve cada quien.
- `guia-pc.webp` y `guia-cel.webp`: la portada, igual para todas.
- `capitulos.js`: en qué minuto empieza cada capítulo de cada guía.
- `fuente/`: con qué se hizo. Se graba manejando la plataforma de verdad con negocios inventados, sin tocar la base de datos.

## Cuándo volver a grabar

Cuando cambie una pantalla que sale en el video. El texto está en `fuente/guion.cjs`: cada renglón es una frase y lo que hace el dedo. Los negocios de ejemplo están en `fuente/ejemplo.cjs`.

1. Voz: modelo Kokoro-82M (licencia Apache 2.0), voz `ef_dora`. Necesita `kokoro-onnx` y `soundfile` en Python.
   `node guion.cjs | python voz.py MODELOS VOZ`
2. Cada capítulo, del 1 al 14, en cada negocio, en `pc` y `cel`:
   `node grabar.cjs tienda pc 1 VOZ CLIPS && python armar.py tienda pc VOZ CLIPS .. clip 1`
   Con `prueba` al final de `grabar.cjs` hace un ensayo rápido y guarda una foto por frase.
3. Unir: `python armar.py tienda pc VOZ CLIPS .. unir 14`, igual con los demás, y `node capitulos.cjs CLIPS VERSION`.
4. Subir el número de `VERSION` y el `?v=` de `capitulos.js` en `video-guia.js`, para que no quede el video viejo guardado.
