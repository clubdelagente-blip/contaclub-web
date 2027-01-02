// Escribe ../capitulos.js con los minutos de cada capítulo. Uso: node capitulos.cjs CLIPS VERSION
const fs = require('fs'), GUIAS = require('./guion.cjs'), [, , clips, v] = process.argv;
const una = (k, G) => { const D = { pc: JSON.parse(fs.readFileSync(`${clips}/${k}-pc.json`)), cel: JSON.parse(fs.readFileSync(`${clips}/${k}-cel.json`)) }, t = { pc: 0, cel: 0 };
  return G.map((c, i) => { const r = { paso: c.paso, n: c.n, titulo: c.titulo, pc: +t.pc.toFixed(2), cel: +t.cel.toFixed(2), dura: { pc: +D.pc[i].toFixed(2), cel: +D.cel[i].toFixed(2) } }; t.pc += D.pc[i]; t.cel += D.cel[i]; return '    ' + JSON.stringify(r); }).join(',\n'); };
fs.writeFileSync(__dirname + '/../capitulos.js', `// Se genera al grabar (video/fuente/capitulos.cjs): no se edita a mano.\nexport const VERSION = ${v};\nexport const GUIAS = {\n${Object.entries(GUIAS).map(([k, G]) => `  ${k}: [\n${una(k, G)},\n  ],`).join('\n')}\n};\n`);
