/* ============================================================
   ContaClub — reporte del mes para el contador, en Excel de verdad (.xlsx).
   Un .xlsx es un .zip con unos XML adentro: se arma acá sin librerías.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';

const te = new TextEncoder();
const xml = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TABLA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

/** Un .zip sin comprimir. archivos: [[ruta, texto]] */
function zip(archivos) {
  const partes = [], indice = []; let pos = 0, largoIndice = 0;
  for (const [ruta, texto] of archivos) {
    const n = te.encode(ruta), d = te.encode(texto), c = crc(d);
    const cab = (firma, extra) => { const v = new DataView(new ArrayBuffer(firma === 0x04034b50 ? 30 : 46)); let p = 0; const e2 = (x) => { v.setUint16(p, x, true); p += 2; }, e4 = (x) => { v.setUint32(p, x, true); p += 4; };
      e4(firma); if (extra !== null) e2(20); e2(20); e2(0x800); e2(0); e2(0); e2(0x21); e4(c); e4(d.length); e4(d.length); e2(n.length); e2(0); if (extra !== null) { e2(0); e2(0); e2(0); e4(0); e4(extra); } return new Uint8Array(v.buffer); };
    partes.push(cab(0x04034b50, null), n, d); const i = cab(0x02014b50, pos); indice.push(i, n);
    largoIndice += i.length + n.length; pos += 30 + n.length + d.length;
  }
  const fin = new DataView(new ArrayBuffer(22)); fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true); fin.setUint32(12, largoIndice, true); fin.setUint32(16, pos, true);
  return new Blob([...partes, ...indice, new Uint8Array(fin.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/** hojas: [{ nombre, anchos: [], filas: [[celda]] }]. Una celda es texto, número
    (plata), { n } (cantidad), { f: "AAAA-MM-DD" } (fecha) o { t } (título). */
export function libro(hojas) {
  const letra = (i) => String.fromCharCode(65 + i), ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const celda = (c, r, i) => {
    const ref = `r="${letra(i)}${r}"`, texto = (t, s) => `<c ${ref} s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(t)}</t></is></c>`;
    if (c == null || c === "") return ""; if (typeof c === "number") return `<c ${ref} s="1"><v>${c}</v></c>`;
    if (typeof c === "string") return texto(c, 0); if (c.t != null) return texto(c.t, 3); if (c.n != null) return `<c ${ref} s="4"><v>${c.n}</v></c>`;
    return `<c ${ref} s="2"><v>${Math.round(Date.parse(c.f.slice(0, 10)) / 864e5) + 25569}</v></c>`;
  };
  const hoja = (h) => `${cab}<worksheet ${ns}><sheetViews><sheetView workbookViewId="0"/></sheetViews><cols>${h.anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols><sheetData>${h.filas.map((f, r) => `<row r="${r + 1}">${f.map((c, i) => celda(c, r + 1, i)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006", M = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return zip([
    ["[Content_Types].xml", `${cab}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${M}.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${cab}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${cab}<workbook ${ns} xmlns:r="${R}"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${cab}<Relationships xmlns="${P}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${cab}<styleSheet ${ns}><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFCFE8DB"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(h)]),
  ]);
}

// La base entrega máximo 1.000 filas por consulta: se piden por tandas.
async function todo(armar) {
  const l = [];
  for (let i = 0; ; i += 1000) { const { data, error } = await armar().range(i, i + 999); if (error) throw new Error("No pudimos leer tus cuentas. Intenta de nuevo."); l.push(...data); if (data.length < 1000) return l; }
}
/** mes: "AAAA-MM". Devuelve el archivo listo para descargar. */
export async function reporteMes(negocioId, nombre, mes) {
  const [a, m] = mes.split("-").map(Number), sigue = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
  const de = (t, c) => supabase.from(t).select(c).eq("negocio_id", negocioId), suma = (l, k = "monto") => l.reduce((s, x) => s + Number(x[k] || 0), 0);
  const [ing, gas, ped] = await Promise.all([
    todo(() => de("negocio_ingresos", "*, negocio_categorias_ingreso(nombre)").gte("fecha", mes + "-01").lt("fecha", sigue + "-01").order("fecha").order("id")),
    todo(() => de("negocio_gastos", "*, negocio_categorias_gasto(nombre)").gte("fecha", mes + "-01").lt("fecha", sigue + "-01").order("fecha").order("id")),
    todo(() => de("negocio_carta_pedidos", "id, monto_total, metodo_pago").eq("pagado", true).neq("estado", "cancelado").gte("pagado_at", mes + "-01T00:00:00-05:00").lt("pagado_at", sigue + "-01T00:00:00-05:00").order("pagado_at").order("id")),
  ]);
  const cat = new Map(), prod = new Map();
  gas.forEach(g => { const c = g.negocio_categorias_gasto?.nombre || "Sin categoría"; cat.set(c, (cat.get(c) || 0) + Number(g.monto || 0)); });
  ing.forEach(i => (Array.isArray(i.items) ? i.items : []).forEach(x => { const p = prod.get(x.nombre) || { c: 0, v: 0 }; p.c += Number(x.cantidad) || 0; p.v += (Number(x.cantidad) || 0) * (Number(x.precio) || 0); prod.set(x.nombre, p); }));
  const metodo = (k) => suma(ped.filter(p => k ? p.metodo_pago === k : !["efectivo", "transferencia"].includes(p.metodo_pago)), "monto_total"), otro = metodo("");
  const T = (...l) => l.map(t => ({ t })), largo = new Date(mes + "-15T12:00:00").toLocaleDateString("es-CO", { month: "long", year: "numeric" });
  return libro([
    { nombre: "Resumen", anchos: [34, 18], filas: [T(nombre, ""), [`Cuentas de ${largo}`], [], T("Resultado", "Valor"), ["Ingresos", suma(ing)], ["Gastos", suma(gas)], ["Queda", suma(ing) - suma(gas)], [], T("Pedidos cobrados", "Valor"), ["En efectivo", metodo("efectivo")], ["Por transferencia", metodo("transferencia")], ...(otro ? [["Sin método anotado", otro]] : []), [], T("Gastos por categoría", "Valor"), ...[...cat].sort((x, y) => y[1] - x[1])] },
    { nombre: "Ingresos", anchos: [13, 52, 22, 16], filas: [T("Fecha", "Descripción", "Categoría", "Valor"), ...ing.map(i => [{ f: i.fecha }, i.descripcion || "", i.negocio_categorias_ingreso?.nombre || (i.pedido_id || i.items ? "Ventas" : ""), Number(i.monto || 0)]), [], [{ t: "" }, { t: "" }, { t: "Total" }, suma(ing)]] },
    { nombre: "Gastos", anchos: [13, 24, 28, 18, 36, 16], filas: [T("Fecha", "Categoría", "Proveedor", "Cómo se pagó", "Nota", "Valor"), ...gas.map(g => [{ f: g.fecha }, g.negocio_categorias_gasto?.nombre || "Sin categoría", g.proveedor || "", g.metodo_pago || "", g.nota || "", Number(g.monto || 0)]), [], [{ t: "" }, { t: "" }, { t: "" }, { t: "" }, { t: "Total" }, suma(gas)]] },
    { nombre: "Ventas por producto", anchos: [40, 14, 18], filas: [T("Producto", "Cantidad", "Vendido"), ...[...prod].sort((x, y) => y[1].v - x[1].v).map(([n, p]) => [String(n || "Sin nombre"), { n: p.c }, p.v])] },
  ]);
}
