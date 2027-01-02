// Los cuatro negocios de ejemplo y cómo están en cada capítulo.
const { base } = require('./simulador.cjs');
const F = f => 'https://contaclub.online/fotos/' + f + '.webp', V = v => 'https://contaclub.online/videos/' + v + '-mudo.mp4';
const dia = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }), hora = m => new Date(Date.now() - m * 6e4).toISOString();
const tallas = (colores, l, n) => colores.flatMap((color, j) => l.map((talla, i) => ({ id: `v${j}${i}`, talla, color, n: n[j][i] })));
// Productos: [id, nombre, precio, categoría, foto, descripción, video]
const NEGOCIOS = {
  helados: { tipo: 'heladeria', nombre: 'Helados Luna', color: '#9d174d', estilo: 'carrusel', portada: 'heladeria', lema: 'Helado artesanal hecho hoy', mesas: true, domicilio: true,
    categorias: ['Helados', 'Malteadas', 'Combos', 'Bebidas'],
    productos: [['p1', 'Copa de chocolate', 18000, 'Helados', 'copa-chocolate', 'Con fresa, banano y galleta', 'copa-chocolate'], ['p2', 'Malteada de chocolate', 14000, 'Malteadas', 'malteada'], ['p5', 'Rollo de mora', 15000, 'Helados', 'helado-rollo', 'Hecho a la plancha', 'helado-rollo'], ['p3', 'Limonada natural', 6000, 'Bebidas', 'limonada']],
    grupos: [['g1', 'Toppings', 'multiple', '¿Qué toppings quieres?', [['Chispas de chocolate', 0], ['Fresas', 0], ['Arequipe', 2000], ['Gomitas', 0]], ['p1', 'p2', 'p5']]],
    gastos: ['Helado e insumos', 'Frutas y toppings', 'Vasos y empaques', 'Nómina', 'Arriendo', 'Servicios públicos'] },
  restaurante: { tipo: 'restaurante', nombre: 'La Parrilla', color: '#b23a24', estilo: 'reels', portada: 'restaurante', lema: 'Cocina de la casa', mesas: true, domicilio: true,
    categorias: ['Entradas', 'Platos fuertes', 'Combos', 'Bebidas'],
    productos: [['p1', 'Hamburguesa artesanal', 28000, 'Platos fuertes', 'hamburguesa', '180 gramos de carne, queso y pan de la casa'], ['p2', 'Bowl de la casa', 29000, 'Platos fuertes', 'bowl', 'Mango, edamame, pollo y vegetales frescos', 'bowl'], ['p5', 'Papas parmesano', 14000, 'Entradas', 'papas'], ['p3', 'Limonada natural', 9000, 'Bebidas', 'limonada']],
    grupos: [['g1', 'Término de la carne', 'unica', '¿En qué término la quieres?', [['Medio', 0], ['Tres cuartos', 0], ['Bien asada', 0]], ['p1']], ['g2', 'Adiciones', 'multiple', '¿Le sumamos algo?', [['Queso', 2000], ['Tocineta', 3000]], ['p1', 'p2']]],
    gastos: ['Mercado e insumos', 'Bebidas', 'Empaques', 'Nómina', 'Gas', 'Arriendo', 'Servicios públicos'] },
  tienda: { tipo: 'ropa', nombre: 'Almacén Nube', color: '#9c4a2f', estilo: 'vitrina', portada: 'ropa', lema: 'Ropa para todos los días', mesas: false, domicilio: true,
    categorias: ['Nuevo', 'Mujer', 'Zapatos', 'Accesorios'],
    productos: [['p1', 'Blusa de flores', 79000, 'Mujer', 'blusa', 'Fresca y liviana', 'blusa', tallas(['Azul', 'Blanco'], ['S', 'M', 'L'], [[4, 5, 1], [3, 0, 2]])], ['p2', 'Chaqueta bomber', 189000, 'Nuevo', 'chaqueta', null, null, tallas([''], ['S', 'M', 'L'], [[4, 2, 3]])], ['p5', 'Morral urbano', 119000, 'Accesorios', 'morral', null, null, null, 6], ['p3', 'Ruana tejida', 95000, 'Nuevo', 'tejido', null, null, null, 4]],
    grupos: [], gastos: ['Compra de mercancía', 'Bolsas y empaques', 'Envíos', 'Nómina', 'Arriendo', 'Servicios públicos'] },
  servicio: { tipo: 'barberia', nombre: 'Barbería Norte', color: '#1e3a5f', estilo: 'lista', portada: 'barberia', lema: 'Cortes con cita o sin cita', mesas: false, domicilio: false,
    categorias: ['Cortes', 'Barba', 'Tintes', 'Combos'],
    productos: [['p1', 'Degradado a máquina', 28000, 'Cortes', 'corte-maquina', 'Con acabado a tijera', 'corte-maquina'], ['p2', 'Corte y barba', 42000, 'Combos', 'corte'], ['p5', 'Cera para peinar', 32000, 'Combos', 'productos'], ['p3', 'Arreglo de barba', 18000, 'Barba', null]],
    grupos: [['g1', 'Extras', 'multiple', '¿Quieres agregar algo más?', [['Cejas', 5000], ['Diseño', 8000], ['Lavado', 0]], ['p1', 'p2']]],
    gastos: ['Comisiones del equipo', 'Productos e insumos', 'Nómina', 'Máquinas y herramientas', 'Arriendo', 'Servicios públicos'] },
};
// nivel: cuántos pasos lleva hechos (1 nada, 2 categorías, 3 extras, 4 productos, 5 diseño, 6 cobros, 7 cuentas)
const sem = (k, nivel, x = {}) => {
  const e = NEGOCIOS[k];
  const neg = { nombre: e.nombre, contaclub_activo: true, contaclub_plan_id: 'x', contaclub_pagado_hasta: dia(20), carta_tipo_negocio: e.tipo, carta_color: e.color, carta_aviso_color: e.color, carta_estilo: e.estilo, carta_portada_url: F(e.portada), carta_bienvenida_mensaje: e.lema, direccion: 'Calle 8 # 6-20, Centro',
    ...(nivel > 1 && { carta_categorias_orden: e.categorias.map(nombre => ({ nombre, color: null })) }), ...(nivel > 5 && { tienda_llave_pago: '300 123 4567', carta_domicilio_activo: e.domicilio, carta_domicilio_valor: e.domicilio ? 5000 : null }) };
  const t = { negocio_carta_productos: nivel > 3 ? e.productos.map(([id, nombre, precio, categoria, f, descripcion, v, variantes, stock], i) => ({ id, negocio_id: 'n', nombre, precio, categoria, imagen_url: f && F(f), video_url: v ? V(v) : null, descripcion: descripcion || null, disponible: true, orden: i, variantes: variantes || null, stock_activo: !!(variantes || stock), stock_cantidad: variantes ? variantes.reduce((s, v) => s + v.n, 0) : stock ?? null })) : [],
    negocio_carta_grupos_mod: nivel > 2 ? e.grupos.map(([id, nombre, tipo, pregunta], orden) => ({ id, negocio_id: 'n', nombre, tipo, pregunta, orden })) : [], negocio_carta_opciones_mod: nivel > 2 ? e.grupos.flatMap(([g, , , , l]) => l.map(([nombre, precio_adicional], i) => ({ id: g + 'o' + i, negocio_id: 'n', grupo_id: g, nombre, precio_adicional, orden: i }))) : [],
    negocio_carta_producto_grupos: nivel > 3 ? e.grupos.flatMap(([grupo_id, , , , , l]) => l.map(producto_id => ({ negocio_id: 'n', producto_id, grupo_id }))) : [], negocio_mesas: nivel > 5 && e.mesas ? [1, 2, 3, 4].map(i => ({ id: 'm' + i, negocio_id: 'n', nombre: 'Mesa ' + i, orden: i })) : [],
    negocio_categorias_gasto: nivel > 6 ? e.gastos.map((nombre, i) => ({ id: 'cg' + i, negocio_id: 'n', nombre })) : [], negocio_categorias_ingreso: nivel > 6 ? [{ id: 'ci', negocio_id: 'n', nombre: 'Ventas en mostrador' }] : [], negocio_ingresos: [], negocio_gastos: [], negocio_carta_pedidos: [], ...x };
  const b = base(neg, t); b.t.perfiles[0].nombre = e.nombre; b.t.aliados_publico = [{ ...b.t.aliados[0] }]; b.fotos = e.productos.map(p => p[4]); b.video = e.productos.find(p => p[6])[6]; return b;
};
module.exports = { NEGOCIOS, sem, dia, hora };
