// Graba un capítulo manejando la plataforma de verdad con datos de ejemplo.
// Uso: node grabar.cjs NEGOCIO pc|cel CAPÍTULO CARPETA_VOZ SALIDA [prueba]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), { pagina } = require('./simulador.cjs'), GUIAS = require('./guion.cjs');
const [, , neg, cual, num, voz, sal, prueba] = process.argv, G = GUIAS[neg], i = Number(num), c = G[i - 1], cel = cual === 'cel', F = JSON.parse(fs.readFileSync(voz + '/frases.json'));
const dir = `${sal}/${neg}-${cual}-${i}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--lang=es-419'], env: { ...process.env, LANGUAGE: 'es_419', LANG: 'es_419.UTF-8' } }), W = cel ? 720 : 1920, H = cel ? 1440 : 1080, esc = 1;
  const p = await pagina(b, c.sem(), { v: { width: W, height: H }, movil: cel, esc }), ctx = p.context(), w = ms => p.waitForTimeout(ms);
  await ctx.route('https://contaclub.online/__marco', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'marco.html')) }));
  const antes = ['categorias', 'extras', 'productos', 'diseno', 'cobros', 'cuentas', 'fiesta'].slice(0, c.paso ? ['categorias', 'extras', 'productos', 'diseno', 'cobros', 'cuentas', 'listo'].indexOf(c.paso) : i === 1 ? 0 : 7);
  await ctx.addInitScript(x => { if (!localStorage.getItem('cc_pasos_n')) localStorage.setItem('cc_pasos_n', x); localStorage.setItem('cc_video_n', '1'); localStorage.setItem('carta_mi_whatsapp', '3001234567'); localStorage.setItem('carta_identidad_n', JSON.stringify({ nombre: 'Laura', whatsapp: '3001234567' })); }, JSON.stringify(antes));
  await p.goto('https://contaclub.online/__marco'); await p.evaluate(x => G.montar(x), { cel, tel: !!c.telefono, i, n: c.n, titulo: c.titulo });
  await p.evaluate(u => { app.src = u; }, 'https://contaclub.online/' + c.url); await w(3800);
  const cuadro = () => p.frames().find(f => f !== p.mainFrame());
  const buscar = async (s, t) => { for (let k = 0; k < 50; k++) { if (await p.evaluate(([s, t]) => { try { return !!G.busca(s, t); } catch { return false; } }, [s, t])) return; await w(100); } throw new Error('No encontré ' + s + ' ' + (t || '')); };
  const fotos = [], linea = []; let dur = 0, t0 = 0;
  const a = { cel, espera: w, al: async f => { const q = t0 + dur * f - Date.now(); if (q > 0) await w(q); },
    async mira(s, t) { await buscar(s, t); await p.evaluate(([s, t]) => G.ver(G.busca(s, t)), [s, t]);
      for (let k = 0, antes = ''; k < 14; k++) { await w(110); const q = await p.evaluate(([s, t]) => { const e = G.busca(s, t); return e ? JSON.stringify(G.caja(e)) : ''; }, [s, t]); if (q && q === antes) break; antes = q; } await p.evaluate(([s, t]) => G.aro(G.busca(s, t)), [s, t]); },
    async senala(s, t) { await a.mira(s, t); await p.evaluate(([s, t]) => G.dedo(G.busca(s, t)), [s, t]); await w(720); },
    async toca(s, f = .5, t) { await a.senala(s, t); await a.al(f); await p.evaluate(() => G.pulsa()); await w(170); await p.evaluate(([s, t]) => { const e = G.busca(s, t); G.aro(null); e.click(); }, [s, t]); await w(180); },
    async escribe(s, x, ms = 75) { await a.senala(s); await p.evaluate(() => { G.pulsa(); document.querySelector('#dedo').style.opacity = 0; }); for (let k = 1; k <= x.length; k++) { await p.evaluate(([s, v]) => G.pon(G.busca(s), v), [s, x.slice(0, k)]); await w(ms * .8); } },
    async pega(s, x) { await p.evaluate(([s, v]) => G.pon(G.busca(s), v), [s, x]); },
    async suelta(s) { await p.evaluate(s => { const e = G.busca(s); G.aro(null); e.onblur ? e.onblur() : e.blur(); }, s); },
    async sube(s, f) { await cuadro().locator(s).setInputFiles(f); await w(300); },
    async opcion(s, t) { await a.senala(s); await a.al(.6); await p.evaluate(([s, t]) => { const e = G.busca(s), o = [...e.options].find(o => o.textContent.includes(t)); e.value = o.value; e.dispatchEvent(new app.contentWindow.Event('change', { bubbles: true })); }, [s, t]); },
    async llega(s) { await buscar(s); await w(700); },
    async seva(s) { for (let k = 0; k < 200; k++) { if (!await p.evaluate(s => !!G.busca(s), s)) return w(500); await w(100); } throw new Error('No se fue ' + s); },
    async siEsta(s, f) { if (await p.evaluate(s => !!G.busca(s), s)) await a.toca(s, f); },
    // Los grupos opcionales de la carta vienen cerrados.
    // En celular, algunas secciones quedan dentro de "Más".
    async escondida(s) { await w(150); return !await p.evaluate(s => !!G.busca(s), s); },
    async menu(s, f) { if (await a.escondida(s)) { await a.toca('#nav-mas', .1); await w(450); } await a.toca(s, f); },
    async muestra(s) { const m = await a.escondida(s); if (m) { await a.toca('#nav-mas', 0); await w(450); } await a.senala(s); if (m) { await a.al(.95); await p.evaluate(() => G.aro(null)); await a.cierraMenu(); } },
    async abreGrupos() { await a.siEsta('[data-mod-reveal]', 0); await w(450); },
    async cierraMenu() { await p.evaluate(() => app.contentDocument.querySelector('#nav-mas').click()); }, async nada() { await p.evaluate(() => { G.aro(null); document.querySelector('#dedo').style.opacity = 0; }); }, async quita() { await p.evaluate(() => document.querySelector('#tit').classList.add('sale')); await w(450); } };
  const cdp = await ctx.newCDPSession(p);
  cdp.on('Page.screencastFrame', f => { const n = `${dir}/${String(fotos.length).padStart(5, '0')}.jpg`; fotos.push([n, f.metadata.timestamp]); fs.writeFileSync(n, Buffer.from(f.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: W * esc, maxHeight: H * esc }); await w(300);
  const ini = Date.now() / 1000; let mal = 0;
  for (const [k, [texto, hacer]] of c.pasos.entries()) {
    const t = typeof texto === 'string' ? texto : texto[cual], [h, d] = F[t]; dur = (prueba ? .15 : 1) * d * 1000; t0 = Date.now();
    await p.evaluate(x => G.texto(x), t); linea.push([h, t0 / 1000 - ini + .12]);
    if (k === 1 && hacer && !/quita/.test(hacer.toString())) await a.quita();
    try { await hacer?.(a); } catch (e) { mal++; console.log('MAL', neg, cual, i, t.slice(0, 40), e.message.slice(0, 160)); }
    await a.al(1); await w(prueba ? 250 : 420); if (prueba) await p.screenshot({ path: `${sal}/${neg}-${cual}-${i}-${String(k).padStart(2, '0')}.png`, scale: 'css' });
    if (hacer && k < c.pasos.length - 1) await p.evaluate(() => G.aro(null));
  }
  await w(500); const fin = Date.now() / 1000; await cdp.send('Page.stopScreencast');
  if (p.errs.length) { mal++; console.log('MAL errores', neg, cual, i, p.errs); }
  const util = fotos.filter((f, k) => k === fotos.length - 1 || fotos[k + 1][1] > ini);
  fs.writeFileSync(`${dir}/lista.txt`, util.map(([n, t], k) => `file '${n}'\nduration ${Math.max(.001, (util[k + 1]?.[1] ?? fin) - Math.max(t, ini)).toFixed(4)}`).join('\n') + `\nfile '${util.at(-1)[0]}'\n`);
  fs.writeFileSync(`${dir}/voz.json`, JSON.stringify({ linea, total: fin - ini })); console.log(mal ? 'MAL' : 'ok', neg, cual, i, c.titulo, (fin - ini).toFixed(1) + 's', fotos.length, 'cuadros'); await b.close(); process.exit(mal ? 1 : 0);
})();
