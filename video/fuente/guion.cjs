// Lo que se dice y lo que se hace en cada capítulo, para cada negocio de ejemplo.
// Cada renglón es una frase: [lo que se lee y se oye, lo que hace el dedo].
// {pc, cel}: cambia según la grabación. Un renglón en null no sale en ese negocio.
const { NEGOCIOS, sem, hora } = require('./ejemplo.cjs');
const P = 'dashboard.html', E = 'empezar.html#', FOTO = '/home/user/contaclub-web/fotos/', VIDEO = '/home/user/contaclub-web/videos/';
const NUM = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'];
const seguir = a => a.toca('#seguir', .6), plata = n => '$' + n.toLocaleString('es-CO');

// Las palabras de cada negocio.
const PALABRAS = {
  helados: { ejemplo: 'De ejemplo usamos una heladería.', pedidos: 'Pedidos', carta: 'Carta', laCarta: 'tu carta', cosa: 'producto', cosas: 'productos', llega: 'En Pedidos llega lo que te compran.',
    cajon: 'Los helados van en un cajón. Las bebidas, en otro. Así tu cliente encuentra todo rápido.', toca: ['Helados', 'Malteadas', 'Bebidas'], error: 'Postres', nueva: 'Combos', dicho: 'Toca las que uses: Helados, Malteadas y Bebidas. Al tocarlas se ponen oscuras.',
    extras: 'toppings', queEs: 'Un topping es algo que el cliente le suma a su helado, como chispas o fresas.',
    desc: 'Con fresa, banano y galleta', catP1: 'La copa va en Helados.', otro: ['Malteada de chocolate', '14000', 'Malteadas', 'malteada'], sin: 'Si un producto no lleva toppings, como una botella de agua, tócalo para quitarlo.', lista: 'Bebidas\nLimonada natural 6.000\nAgua 3.000', listaDicho: 'Un renglón sin precio, como Bebidas, es la categoría.',
    gasto: 'Primero, lo que gastas por vender: el helado, las frutas, los vasos.', compra: ['Frutas y toppings', 'Escoge de qué es. Por ejemplo: frutas y toppings.', 'Fresas y arequipe', '24000'], precio: '19000' },
  restaurante: { ejemplo: 'De ejemplo usamos un restaurante. Si tienes un bar o una cafetería, los pasos son los mismos.', pedidos: 'Pedidos', carta: 'Carta', laCarta: 'tu carta', cosa: 'producto', cosas: 'productos', llega: 'En Pedidos llega lo que te piden las mesas.',
    cajon: 'Las entradas van en un cajón. Las bebidas, en otro. Así tu cliente encuentra todo rápido.', toca: ['Entradas', 'Platos fuertes', 'Bebidas'], error: 'Postres', nueva: 'Combos', dicho: 'Toca las que uses: Entradas, Platos fuertes y Bebidas. Al tocarlas se ponen oscuras.',
    extras: 'adiciones',
    desc: '180 gramos de carne, queso y pan de la casa', catP1: 'La hamburguesa va en Platos fuertes.', otro: ['Papas parmesano', '14000', 'Entradas', 'papas'], sin: 'Si un producto no las lleva, como una limonada, tócalas para quitarlas.', lista: 'Bebidas\nLimonada natural 9.000\nAgua 4.000', listaDicho: 'Un renglón sin precio, como Bebidas, es la categoría.',
    gasto: 'Primero, lo que gastas por vender: el mercado, las bebidas, los empaques.', compra: ['Mercado e insumos', 'Escoge de qué es. Por ejemplo: mercado e insumos.', 'Carne y pan', '64000'], precio: '30000' },
  tienda: { ejemplo: 'De ejemplo usamos una tienda de ropa. Si vendes otra cosa, los pasos son los mismos.', pedidos: 'Ventas', carta: 'Catálogo', laCarta: 'tu catálogo', cosa: 'producto', cosas: 'productos', llega: 'En Ventas queda todo lo que vendes, en la tienda o por el catálogo.',
    cajon: 'La ropa de mujer va en un cajón. Los accesorios, en otro. Así tu cliente encuentra todo rápido.', toca: ['Nuevo', 'Mujer', 'Accesorios'], error: 'Hombre', nueva: 'Zapatos', dicho: 'Toca las que uses: Nuevo, Mujer y Accesorios. Al tocarlas se ponen oscuras.',
    desc: 'Fresca y liviana', catP1: 'La blusa va en Mujer.', otro: ['Morral urbano', '119000', 'Accesorios', 'morral'], lista: 'Accesorios\nGorra lisa 39.000\nCinturón de cuero 59.000', listaDicho: 'Un renglón sin precio, como Accesorios, es la categoría.',
    gasto: 'Primero, lo que gastas por vender: la mercancía y las bolsas.', compra: ['Compra de mercancía', 'Escoge de qué es. Por ejemplo: compra de mercancía.', 'Blusas, 10 unidades', '320000'], precio: '85000' },
  servicio: { ejemplo: 'De ejemplo usamos una barbería. Si tienes un salón de belleza o un spa, los pasos son los mismos.', pedidos: 'Ventas', carta: 'Servicios', laCarta: 'tu lista de servicios', cosa: 'servicio', cosas: 'servicios', llega: 'En Ventas anotas cada servicio que cobras.',
    cajon: 'Los cortes van en un cajón. La barba, en otro. Así tu cliente encuentra todo rápido.', toca: ['Cortes', 'Barba', 'Combos'], error: 'Productos', nueva: 'Tintes', dicho: 'Toca las que uses: Cortes, Barba y Combos. Al tocarlas se ponen oscuras.',
    extras: 'extras', queEs: 'Un extra es algo que el cliente le suma a su servicio, como las cejas o un diseño.',
    desc: 'Con acabado a tijera', catP1: 'El degradado va en Cortes.', otro: ['Corte y barba', '42000', 'Combos', 'corte'], sin: 'Si un servicio no lleva extras, tócalo para quitarlo.', lista: 'Barba\nArreglo de barba 18.000\nAfeitado clásico 22.000', listaDicho: 'Un renglón sin precio, como Barba, es la categoría.',
    gasto: 'Primero, lo que gastas por atender: las comisiones y los productos que usas.', compra: ['Productos e insumos', 'Escoge de qué es. Por ejemplo: productos e insumos.', 'Cuchillas y talco', '38000'], precio: '30000' },
};

function guia(k) {
  const w = PALABRAS[k], e = NEGOCIOS[k], comida = e.mesas, tienda = k === 'tienda', servicio = k === 'servicio', resto = k === 'restaurante', S = (n, x) => () => sem(k, n, x);
  const [, p1, v1, c1, f1] = e.productos[0], conVideo = resto ? null : e.productos[0][6], el = tienda ? 'la blusa' : servicio ? 'el degradado' : resto ? 'la hamburguesa' : 'la copa de chocolate';
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }), ventas = { negocio_ingresos: [{ id: 'i1', negocio_id: 'n', monto: tienda ? 486000 : 286000, fecha: hoy, categoria_id: 'ci', descripcion: 'Ventas de hoy' }] };
  const modif = { helados: [{ grupo: 'Toppings', opcion: 'Fresas', precio_adicional: 0 }, { grupo: 'Toppings', opcion: 'Arequipe', precio_adicional: 2000 }], restaurante: [{ grupo: 'Término de la carne', opcion: 'Tres cuartos', precio_adicional: 0 }, { grupo: 'Adiciones', opcion: 'Queso', precio_adicional: 2000 }], tienda: [{ grupo: 'Talla', opcion: 'S' }, { grupo: 'Color', opcion: 'Azul' }], servicio: [{ grupo: 'Extras', opcion: 'Cejas', precio_adicional: 5000 }] }[k];
  const total = v1 + modif.reduce((s, m) => s + (m.precio_adicional || 0), 0), billete = { helados: 20000, restaurante: 50000, tienda: 100000, servicio: 50000 }[k];
  const pedido = [{ id: 'q1a7', negocio_id: 'n', cliente_nombre: 'Laura', ...(comida && { mesa_id: 'm2', mesa_nombre: 'Mesa 2', mesa_sesion_id: 'sm2' }), estado: 'pendiente', pagado: false, monto_total: total, created_at: hora(1), items: [{ producto_id: 'p1', nombre: p1, cantidad: 1, precio: total, ...(tienda && { variante: 'v00' }), modificadores: modif }] }];
  let n = 0; const paso = () => NUM[++n], pasos = tienda ? 7 : 8;

  const extras = resto ? [
    [`Paso ${NUM[2]}: las adiciones.`],
    ['Son dos cosas: lo que el cliente debe escoger, como el término de la carne, y lo que puede sumar, como tocineta.', a => a.quita()],
    ['Las creas una sola vez, y después sirven para todos tus productos.'],
    ['Empecemos por el término. El nombre del grupo ya viene escrito. Puedes cambiarlo.', a => a.senala('#x-nombre')],
    ['Aquí dices cuántos puede escoger. El término es Solo uno.', a => a.senala('[data-tipo=unica]')],
    ['Toca las opciones que manejas: Medio, Tres cuartos y Bien asada.', async a => { for (const c of ['Medio', 'Tres cuartos', 'Bien asada']) { await a.toca(`[data-sug="${c}"]`, 0); await a.espera(450); } }],
    ['Si dejas el precio vacío, no se cobra nada extra.', a => a.senala('[data-pr="0"]')],
    ['Toca el botón Guardar.', async a => { await a.toca('#x-guardar', .6); await a.espera(900); }],
    ['Ahora lo que se puede sumar. Toca para crear otro grupo, y ponle Adiciones.', async a => { await a.toca('#x-nuevo', .4); await a.escribe('#x-nombre', 'Adiciones'); }],
    ['Aquí puede llevar varias. Toca: Los que quiera.', a => a.toca('[data-tipo=multiple]', .6)],
    ['Escribe cada una y cuánto vale: queso, $2.000. Tocineta, $3.000.', async a => { await a.toca('#x-otra', 0); await a.escribe('[data-op="0"]', 'Queso', 45); await a.escribe('[data-pr="0"]', '2000', 50); await a.toca('#x-otra', 0); await a.escribe('[data-op="1"]', 'Tocineta', 45); await a.escribe('[data-pr="1"]', '3000', 50); }],
    ['¿Tienes una foto? Toca la cámara y ponla. Es opcional, pero provoca más.', a => a.senala('.op-foto')],
    ['Toca Guardar. Y listo, quedaron los dos grupos.', async a => { await a.toca('#x-guardar', .3); await a.espera(900); await a.mira('#ya-ext'); }],
    ['Si tu negocio no usa adiciones, sáltate este paso. Ahora toca Continuar.', seguir],
  ] : tienda ? null : [
    [`Paso ${NUM[2]}: los ${w.extras}.`],
    [w.queEs, a => a.quita()],
    [`Los creas una sola vez, y después sirven para todos tus ${w.cosas}.`],
    [`El nombre del grupo ya viene escrito: ${servicio ? 'Extras' : 'Toppings'}. Puedes cambiarlo.`, a => a.senala('#x-nombre')],
    ['Aquí dices cuántos puede escoger el cliente.', a => a.mira('.modos')],
    [`Los que quiera: para ${w.extras}, porque puede llevar varios.`, a => a.senala('[data-tipo=multiple]')],
    [servicio ? 'Solo uno: cuando debe escoger uno, como el largo del cabello.' : 'Solo uno: cuando debe escoger uno, como el tamaño del vaso.', a => a.senala('[data-tipo=unica]')],
    servicio ? ['Ahora toca los que tengas: cejas, diseño y lavado.', async a => { for (const c of ['Cejas', 'Diseño', 'Lavado']) { await a.toca(`[data-sug="${c}"]`, 0); await a.espera(450); } }]
      : ['Ahora toca los que tengas: chispas de chocolate, fresas y arequipe.', async a => { for (const c of ['Chispas de chocolate', 'Fresas', 'Arequipe']) { await a.toca(`[data-sug="${c}"]`, 0); await a.espera(450); } }],
    servicio ? ['Escribe al lado cuánto vale cada uno. Las cejas, $5.000. El diseño, $8.000.', async a => { await a.escribe('[data-pr="0"]', '5000'); await a.al(.6); await a.escribe('[data-pr="1"]', '8000'); }]
      : ['¿Alguno cuesta más? Escribe al lado cuánto le sumas. El arequipe vale $2.000 más.', async a => { await a.senala('[data-pr="2"]'); await a.al(.5); await a.escribe('[data-pr="2"]', '2000'); }],
    ['Si dejas el precio vacío, va incluido y no se cobra.', a => a.senala(`[data-pr="${servicio ? 2 : 0}"]`)],
    ['¿Tienes una foto? Toca la cámara y ponla. Es opcional, pero provoca más.', a => a.senala('.op-foto')],
    [`¿Tienes otro? Toca Escribir otra y pon el nombre.`, async a => { await a.toca('#x-otra', .35); await a.escribe('[data-op="3"]', servicio ? 'Mascarilla negra' : 'Gomitas'); }],
    [`Toca el botón Guardar.`, async a => { await a.toca('#x-guardar', .6); await a.espera(900); }],
    [`¡Listo! Ya tienes tus ${w.extras}.`, a => a.mira('#ya-ext li')],
    ['Si tu negocio no usa, sáltate este paso. Ahora toca Continuar.', seguir],
  ];

  const video = !conVideo ? [
    ['¿Tienes un video corto? Se ve en movimiento en tu carta. Toca Video y escógelo. Ahora lo vemos en otro producto.', a => a.senala('#video-ver')],
  ] : [
    [`¿Tienes un video corto? Mejor todavía: ${servicio ? 'muestra cómo queda el trabajo' : tienda ? 'muestra cómo se ve puesta' : 'provoca mucho más'}. Toca Video y escógelo.`, async a => { await a.senala('#video-ver'); await a.al(.7); await a.sube('#video', VIDEO + conVideo + '-mudo.mp4'); await a.llega('.vs-si:not([disabled])'); }],
    ['Así se va a ver. Puede durar hasta quince segundos. Toca: Usar este video.', async a => { await a.toca('.vs-si', .75); await a.seva('.vs'); }],
  ];
  const conVideoDespues = resto && [
    ['Ahora uno con video. Escribe el nombre y el precio, igual que antes.', async a => { await a.escribe('#p-nombre', 'Bowl de la casa', 35); await a.escribe('#p-precio', '29000', 50); await a.toca('[data-cat="Platos fuertes"]', 0); }],
    ['Toca Video y escoge uno corto, de hasta quince segundos.', async a => { await a.senala('#video-ver'); await a.al(.7); await a.sube('#video', VIDEO + 'bowl-mudo.mp4'); await a.llega('.vs-si:not([disabled])'); }],
    ['Así se va a ver. Toca: Usar este video.', async a => { await a.toca('.vs-si', .75); await a.seva('.vs'); }],
    [{ pc: 'Y mira a la derecha: se mueve solo.', cel: 'Y mira arriba: se mueve solo.' }, a => a.mira(a.cel ? '.tarima' : '.tel')],
    ['Toca Agregar producto.', async a => { await a.toca('#agregar', .6); await a.espera(1000); }],
  ];

  const l = [
    { paso: null, titulo: 'Conoce tu panel', sem: S(1), url: P, pasos: [
      ['Hola. Te damos la bienvenida a ContaClub. Aquí vas a aprender a usarlo todo, desde cero.'],
      ['Vamos despacio. Si algo pasa muy rápido, pausa el video y devuélvete.', a => a.quita()],
      ['Este es tu panel. Es la pantalla que ves cada vez que entras.'],
      [w.ejemplo, a => a.mira('.fachada')],
      [{ pc: 'A la izquierda está el menú. Sirve para pasar de una sección a otra.', cel: 'Abajo está el menú. Sirve para pasar de una sección a otra.' }, a => a.mira('#contasub-nav')],
      [w.llega, a => a.muestra('[data-contasub=pedido]')],
      [`En ${w.carta} están ${servicio ? 'los servicios que ofreces' : 'tus productos'}.`, a => a.muestra('[data-contasub=carta]')],
      ['Y en Cuentas ves la plata que entra y la que sale.', a => a.muestra('[data-contasub=balance]')],
      [{ pc: 'Más abajo están las demás: clientes, equipo y otras.', cel: 'Si tocas Más, salen las demás secciones.' }, async a => { if (a.cel) { await a.toca('#nav-mas', .5); await a.espera(1500); await a.toca('#nav-mas', 0); } else await a.senala('[data-contasub=fidelizacion]'); }],
      [`En el centro hay una lista: Configura tu negocio. Son ${NUM[pasos]} pasos.`, a => a.mira('.ini-pasos')],
      ['La casilla naranja es la que sigue. Al terminarla se pone un chulito, y la naranja pasa a la siguiente.', a => a.senala('.es-sigue')],
      ['Vamos a hacer los pasos juntos, uno por uno.'],
    ] },
    { paso: 'categorias', titulo: 'Crea tus categorías', sem: S(1), url: P, pasos: [
      [`Paso ${paso()}: las categorías.`],
      ['Toca la casilla naranja que dice: Crea tus categorías.', async a => { await a.quita(); await a.toca('.es-sigue a', .6); await a.llega('#cats'); }],
      ['¿Qué es una categoría? Es como un cajón donde guardas cosas parecidas.'],
      [w.cajon],
      [w.dicho, async a => { for (const c of w.toca) { await a.toca(`[data-c="${c}"]`, 0); await a.espera(500); } }],
      ['¿Tocaste una por error? Tócala otra vez y se quita.', async a => { await a.toca(`[data-c=${w.error}]`, 0); await a.espera(900); await a.toca(`[data-c=${w.error}]`, 0); }],
      [{ pc: '¿Te falta una? Toca Crear otra, escribe el nombre y presiona la tecla Enter.', cel: '¿Te falta una? Toca Crear otra, escribe el nombre y toca en otra parte de la pantalla.' }, async a => { await a.toca('#c-nueva', .25); await a.escribe('#cats input.ficha', w.nueva); await a.espera(500); await a.suelta('#cats input.ficha'); }],
      [`Aquí ves el orden en que salen en ${w.laCarta}. Con la flecha subes la que quieras.`, async a => { await a.toca('[data-sube="3"]', .6); await a.espera(300); }],
      ['Cuando termines, toca Continuar. Todo queda guardado.', seguir],
    ] },
    extras && (paso(), { paso: 'extras', titulo: `Crea tus ${w.extras}`, sem: S(2), url: E + 'extras', pasos: extras }),
    { paso: 'productos', titulo: `Agrega tus ${w.cosas}`, sem: S(3), url: E + 'productos', pasos: [
      [`Paso ${paso()}: tus ${w.cosas}. Es lo que ${servicio ? 'ofreces' : 'vendes'}.`],
      [{ pc: 'Primero, la foto. Toca el cuadro que dice Foto y escoge una de tu computador.', cel: 'Primero, la foto. Toca el cuadro que dice Foto y escoge una de tu celular.' }, async a => { await a.quita(); await a.senala('#foto-ver'); await a.al(.7); await a.sube('#foto', FOTO + f1 + '.webp'); await a.espera(500); }],
      ['Para que se vea nítida, tómala de cerca, con buena luz y con el celular parado.', a => a.mira(a.cel ? '.tarima' : '.tel')],
      ...video,
      [`Escribe el nombre: ${p1}.`, a => a.escribe('#p-nombre', p1, 55)],
      [`Escribe el precio, solo los números. Cuesta ${plata(v1)}.`, a => a.escribe('#p-precio', String(v1))],
      ['En la descripción cuentas cómo es. Si no quieres, déjala vacía.', a => a.escribe('#p-desc', w.desc, 50)],
      [`Escoge su categoría. ${w.catP1}`, a => a.toca(`[data-cat="${c1}"]`, .6)],
      tienda && ['¿Viene en tallas o colores? Marca esta casilla.', a => a.toca('.si-no', .6)],
      tienda && ['Toca las tallas que tienes: S, M y L.', async a => { for (const t of ['S', 'M', 'L']) { await a.toca(`[data-pon=t][data-v="${t}"]`, 0); await a.espera(300); } }],
      tienda && ['Y los colores: azul y blanco.', async a => { for (const t of ['Azul', 'Blanco']) { await a.toca(`[data-pon=c][data-v="${t}"]`, 0); await a.espera(300); } }],
      tienda && ['Ahora escribe cuántas tienes de cada una. Si se acabó una talla, pon cero.', async a => { for (const [s, v] of [['S|Azul', 4], ['M|Azul', 5], ['L|Azul', 1], ['S|Blanco', 3], ['M|Blanco', 0], ['L|Blanco', 2]]) await a.escribe(`[data-k="${s}"]`, String(v), 40); }],
      tienda && ['Cada vez que vendas una, ContaClub la descuenta solo.', a => a.mira('.va-total')],
      !tienda && [`Y aquí están ${resto ? 'las adiciones' : 'los ' + w.extras} que creaste. Si está oscuro, el cliente ${resto ? 'las' : 'los'} puede escoger en este ${w.cosa}.`, a => a.senala('[data-extra]')],
      !tienda && [w.sin, a => a.senala('[data-extra]')],
      [`Ahora toca Agregar ${w.cosa}.`, async a => { await a.toca('#agregar', .6); await a.espera(1000); }],
      ['Míralo, ya quedó en tu lista.', a => a.mira('#ya li')],
      ...(conVideoDespues || [['Para agregar otro haces lo mismo: foto, nombre, precio, categoría y Agregar.', async a => { await a.sube('#foto', FOTO + w.otro[3] + '.webp'); await a.escribe('#p-nombre', w.otro[0], 25); await a.escribe('#p-precio', w.otro[1], 60); await a.toca(`[data-cat="${w.otro[2]}"]`, 0); await a.toca('#agregar', 0); await a.espera(1000); }]]),
      ['¿Tienes muchos? Toca Pegar una lista.', async a => { await a.toca('[data-modo="1"]', .6); await a.espera(500); }],
      [`Escribe un ${w.cosa} en cada renglón, con el precio al final.`, a => a.escribe('#lista', w.lista, 50)],
      [`${w.listaDicho} Toca Agregar la lista y se crean todos.`, async a => { await a.toca('#agregar', .75); await a.espera(1000); }],
      ['Y toca Continuar.', seguir],
    ] },
    { paso: 'diseno', titulo: tienda ? 'Diseña tu catálogo' : 'Diseña tu carta', sem: S(4), url: E + 'diseno', pasos: [
      [`Paso ${paso()}: cómo se ve ${w.laCarta}.`],
      [{ pc: 'Es lo que ve tu cliente en su celular. Míralo aquí, a la derecha.', cel: 'Es lo que ve tu cliente en su celular. Míralo aquí arriba.' }, async a => { await a.quita(); await a.mira(a.cel ? '.tarima' : '.tel'); }],
      [`Hay cuatro estilos. Reels muestra un ${w.cosa} por pantalla. Es donde mejor se ven los videos.`, async a => { await a.toca('.estilo:has([value=reels])', .4); await a.espera(900); }],
      ['En Carrusel se deslizan hacia los lados.', async a => { await a.toca('.estilo:has([value=carrusel])', .35); await a.espera(900); }],
      [`Vitrina muestra varios a la vez.${tienda ? ' Es la que más usan las tiendas.' : ''}`, async a => { await a.toca('.estilo:has([value=vitrina])', .35); await a.espera(900); }],
      ['Y Lista se ve como un menú.', async a => { await a.toca('.estilo:has([value=lista])', .35); await a.espera(900); }],
      ['Toca cada uno, míralo y quédate con el que más te guste.', async a => { await a.toca(`.estilo:has([value=${e.estilo}])`, .5); await a.espera(700); }],
      ['Después escoge el color de tu marca.', async a => { await a.toca('.color:has([value="#0f766e"])', .5); await a.espera(700); }],
      ['¿Tienes el código de tu color? Cópialo y pégalo aquí.', async a => { await a.senala('.cod-color'); await a.al(.6); await a.pega('#color-cod', e.color.toUpperCase()); await a.espera(700); }],
      ['Cuando te guste, toca Continuar.', seguir],
    ] },
    { paso: 'cobros', titulo: 'Cómo te pagan', sem: S(5), url: E + 'cobros', pasos: [
      [`Paso ${paso()}: cómo te pagan tus clientes.`],
      ['Escribe tu llave o tu número de Nequi, Bancolombia o Bre-B.', async a => { await a.quita(); await a.escribe('#llave', '300 123 4567', 70); }],
      ['La plata llega directo a tu cuenta. ContaClub no la toca.'],
      ['Si tienes una foto del código QR de tu banco, súbela aquí. Si no, sigue sin problema.', a => a.senala('.soltar')],
      comida && ['¿Tienes mesas? Toca el más hasta llegar a las que tienes. Cada mesa tendrá su propio código.', async a => { await a.senala('#mas'); await a.al(.25); for (let i = 0; i < 4; i++) { await a.toca('#mas', 0); await a.espera(260); } }],
      e.domicilio && [`¿${tienda ? 'Envías' : 'Llevas pedidos'} a la casa? Prende Domicilios y escribe cuánto cobras.`, async a => { await a.toca('.suiche', .35); await a.espera(400); await a.escribe('#dom-valor', '5000', 90); await a.escribe('#dom-tiempo', '30 a 45 min', 50); }],
      ['Toca Continuar.', seguir],
    ] },
    { paso: 'cuentas', titulo: 'Organiza tus gastos', sem: S(6), url: E + 'cuentas', pasos: [
      [`Paso ${paso()}: tus cuentas. Aquí dices en qué se va tu plata.`],
      [w.gasto, async a => { await a.quita(); await a.mira('.grupo:nth-of-type(1)'); }],
      ['Después, lo que pagas vendas o no vendas: el arriendo, la luz, los empleados.', a => a.mira('.grupo:nth-of-type(2)')],
      ['Ya vienen marcados los más comunes. Si no tienes uno, tócalo y se quita.', a => a.toca('.ficha[data-nombre="Publicidad"]', .6)],
      ['¿Falta alguno? Toca Otro gasto y escribe cuál.', async a => { await a.toca('#g-nueva', .35); await a.escribe('#g-fijos input.ficha', 'Internet'); await a.suelta('#g-fijos input.ficha'); }],
      ['Con esto, ContaClub te va a decir cuánto te queda de verdad. Toca Continuar.', seguir],
    ] },
    { paso: 'listo', titulo: 'Tu código QR', sem: S(7), url: E + 'listo', pasos: [
      [`Paso ${paso()}: tu código QR.`],
      [`Es este dibujo de cuadritos. Tu cliente le apunta con la cámara del celular y se abre ${w.laCarta}.`, async a => { await a.quita(); await a.mira('.listo__qr img'); }],
      [comida ? 'Toca Imprimir y pégalo en el mostrador. Si creaste mesas, sale un código para cada una.' : tienda ? 'Toca Imprimir y pégalo en la vitrina o en la caja. Así compran hasta con la tienda cerrada.' : 'Toca Imprimir y pégalo en la entrada o frente a las sillas.', a => a.senala('#imprimir')],
      ['Con Descargar lo guardas como foto, para mandarlo por WhatsApp.', a => a.senala('#bajar')],
      ['Y aquí lo ves como lo ve un cliente.', a => a.senala('.listo__qr a')],
      ['Terminaste. Toca: Ir a mi panel.', seguir],
    ] },
    { paso: null, titulo: 'Así compra tu cliente', sem: S(9), url: 'Carta.html?aliado=n' + (comida ? '&mesa=m2' : ''), telefono: true, pasos: [
      ['Mira lo que pasa cuando un cliente escanea tu código.'],
      [`Se abre ${w.laCarta} en su celular. No tiene que descargar nada.`, a => a.quita()],
      ['Arriba están tus categorías, las que creaste en el paso uno.', a => a.mira(`.carta-cat-pill[data-filtro-cat="${c1}"]`)],
      e.estilo === 'carrusel' && ['Y mira: tu video se reproduce solo.'],
      tienda && ['Toca la blusa para verla en grande. Ahí se mueve tu video.', async a => { await a.toca('[data-detalle=p1]', .5); await a.espera(2800); await a.toca('.ce-detalle__cerrar', 0); await a.espera(500); }],
      [`Le gusta ${el}. ${tienda || servicio ? 'Toca el más.' : 'Toca Elegir.'}`, async a => { await a.toca('[data-personalizar=p1]', .6); await a.espera(600); }],
      { helados: ['¡Aquí están tus toppings! Escoge fresas y arequipe, y el precio sube solo.', async a => { await a.abreGrupos(); await a.toca('.carta-mod-opcion', .35, 'Fresas'); await a.espera(500); await a.toca('.carta-mod-opcion', .55, 'Arequipe'); }],
        restaurante: ['Escoge el término, tres cuartos, y le suma queso. El precio sube solo.', async a => { await a.toca('.carta-mod-opcion', .3, 'Tres cuartos'); await a.espera(300); await a.abreGrupos(); await a.toca('.carta-mod-opcion', .6, 'Queso'); }],
        tienda: ['Escoge la talla S y el color azul. Lo que está agotado no se puede escoger.', async a => { await a.toca('#carta-mod-overlay [data-va=talla][data-i="0"]', .25); await a.espera(400); await a.toca('#carta-mod-overlay [data-va=color][data-i="0"]', .45); }],
        servicio: ['Aquí están tus extras. Le suma las cejas, y el precio sube solo.', async a => { await a.abreGrupos(); await a.toca('.carta-mod-opcion', .5, 'Cejas'); }] }[k],
      ['Toca el botón Añadir.', async a => { await a.toca('#carta-mod-agregar', .5); await a.espera(900); }],
      ['Puede seguir mirando, o pagar de una vez.', async a => { await a.toca('#carta-masalgo-no', .6); await a.espera(900); }],
      ['Dice cómo lo quiere y cómo va a pagar.', async a => { await a.siEsta('[data-entrega=recoger]', .3); await a.toca('[data-metodo=efectivo]', .7); await a.espera(500); }],
      ['Al final toca Ya pagué, y te llega a ti.', async a => { await a.senala('#carta-enviar-pedido'); }],
    ] },
    { paso: null, titulo: 'Recibe un pedido', sem: S(9, { negocio_carta_pedidos: pedido }), url: P, pasos: [
      ['Te llegó un pedido. Vamos a atenderlo.'],
      [`Suena un aviso. Toca ${w.pedidos} en el menú.`, async a => { await a.quita(); await a.menu('[data-contasub=pedido]', .6); await a.espera(500); }],
      ['Aquí subes o bajas el sonido. Toca Probar para oírlo.', a => a.senala('#conta-pedido-volumen-probar')],
      [{ helados: 'Este es el pedido: qué quiere, con qué toppings, en qué mesa y cuánto vale.', restaurante: 'Este es el pedido: qué quiere, cómo quiere la carne, en qué mesa y cuánto vale.', tienda: 'Este es el pedido: qué quiere, en qué talla, en qué color y cuánto vale.', servicio: 'Este es el pedido: qué quiere, con qué extras y cuánto vale.' }[k], a => a.mira('#conta-carta-pedidos-list')],
      [servicio ? 'Haz el servicio. Después toca Marcar entregado.' : tienda ? 'Alístalo y entrégalo. Después toca Marcar entregado.' : 'Prepáralo y llévalo. Después toca Marcar entregado.', async a => { await a.toca('[data-avanzar-ccped]', .7); await a.espera(1100); }],
      ['Cuando te paguen, toca Marcar pagado. Así la venta entra sola a tus cuentas.', a => a.senala('[data-pagar-ccped]')],
    ] },
    { paso: null, n: pasos, titulo: 'Vende en el mostrador', sem: S(9), url: P, pasos: [
      [`Paso ${NUM[pasos]}: tu primera venta, cuando el cliente te ${tienda || servicio ? 'compra' : 'pide'} en persona.`],
      [`Entra a ${w.pedidos} y toca ${comida ? 'Nuevo pedido' : 'Nueva venta'}.`, async a => { await a.quita(); await a.menu('[data-contasub=pedido]', .2); await a.espera(300); await a.toca('#conta-nuevo-pedido-btn', .7); await a.espera(700); }],
      comida && ['Arriba dices para quién es: una mesa, o el mostrador si es para llevar.', a => a.mira('.pos__mesas')],
      [`Toca ${servicio ? 'el servicio que hiciste' : 'el producto que pidió'}.`, async a => { await a.toca('[data-p=p1]', .6); await a.espera(500); }],
      { helados: ['Marca sus toppings y toca Agregar.', async a => { await a.toca('.pos__ven label', .3, 'Fresas'); await a.toca('.pos__ven .pos__b--n', .75); await a.espera(600); }],
        restaurante: ['Marca el término y las adiciones, y toca Agregar.', async a => { await a.toca('.pos__ven label', .2, 'Tres cuartos'); await a.toca('.pos__ven label', .45, 'Queso'); await a.toca('.pos__ven .pos__b--n', .75); await a.espera(600); }],
        tienda: ['Escoge la talla y el color, y toca Agregar.', async a => { await a.toca('.pos__ven [data-va=talla][data-i="0"]', .2); await a.toca('.pos__ven [data-va=color][data-i="0"]', .45); await a.toca('.pos__ven .pos__b--n', .75); await a.espera(600); }],
        servicio: ['Marca sus extras y toca Agregar.', async a => { await a.toca('.pos__ven label', .3, 'Cejas'); await a.toca('.pos__ven .pos__b--n', .75); await a.espera(600); }] }[k],
      ['Mira el total y toca Cobrar.', async a => { if (a.cel) { await a.toca('.pos__barra', .1); await a.espera(500); } await a.toca('.pos__cuenta [data-a=cobrar]', .7); await a.espera(600); }],
      [`Te pagó con ${billete === 100000 ? 'cien mil' : plata(billete)}${billete === 100000 ? ' pesos' : ''}. Tócalo.`, async a => { await a.toca(`.pos__ven [data-b="${billete}"]`, .7); await a.espera(500); }],
      ['ContaClub te dice cuánto devolver. No tienes que hacer la cuenta.', async a => { await a.toca('.pos__ven .pos__b--n', .1); await a.espera(1500); await a.mira('.pos__fin'); }],
      [tienda ? 'Listo. La venta quedó anotada, y esa blusa ya se descontó.' : 'Listo. La venta ya quedó anotada.'],
    ] },
    tienda && { paso: null, titulo: 'Cuántas te quedan', sem: S(9), url: P, pasos: [
      ['¿Cuántas te quedan de cada cosa? Eso lo dice el inventario.'],
      ['Toca Inventario en el menú.', async a => { await a.quita(); await a.menu('[data-contasub=inventario]', .6); await a.espera(700); }],
      ['Aquí está todo lo que tienes, y lo que se está acabando.', a => a.mira('[data-inv=p1]')],
      ['¿Te llegó mercancía? Toca el producto.', async a => { await a.toca('[data-inv=p1]', .6); await a.espera(500); }],
      ['Escribe cuántas llegaron de cada talla. Por ejemplo, seis blancas en talla M.', async a => { await a.escribe('[data-v=v11]', '6', 90); }],
      ['Toca Guardar, y el inventario queda al día.', async a => { await a.toca('.ven button[type=submit], .ven .btn--primario', .4); await a.espera(1200); }],
      ['Lo que vendes se descuenta solo. Solo anotas lo que llega.'],
    ] },
    { paso: null, titulo: 'Anota lo que gastas', sem: S(9, ventas), url: P, pasos: [
      ['Ahora, lo más importante: saber cuánta plata te queda.'],
      ['Toca Cuentas en el menú.', async a => { await a.quita(); await a.menu('[data-contasub=balance]', .6); await a.espera(600); }],
      ['Las ventas entran solas. Tú solo anotas lo que gastas. Toca: Anotar un gasto.', async a => { await a.toca('#conta-gasto-add', .75); await a.espera(600); }],
      [w.compra[1], a => a.opcion('#cg-categoria', w.compra[0])],
      ['Escribe qué compraste y cuánto te costó.', async a => { await a.escribe('#cg-proveedor', w.compra[2], 45); await a.escribe('#cg-monto', w.compra[3], 90); }],
      ['Toca Agregar gasto.', async a => { await a.toca('#cg-save', .6); await a.espera(1400); }],
      ['Y mira: esto entró, esto salió, y esto es lo que te quedó.', a => a.mira('.stat:has(#conta-stat-balance)')],
      ['Anota tus gastos todos los días. Toma un minuto, y nunca más vas a adivinar cómo va tu negocio.'],
    ] },
    { paso: null, titulo: servicio ? 'Cambia un precio' : 'Cambia un precio o una foto', sem: S(9), url: P, pasos: [
      ['¿Cambió un precio? ¿Tienes una foto mejor? Así lo cambias.'],
      [`Toca ${w.carta}, y después ${servicio ? 'entra a tus servicios' : 'Productos'}.`, async a => { await a.quita(); await a.menu('[data-contasub=carta]', .2); await a.espera(500); await a.toca('[data-carta-ir=catalogo]', .7); await a.espera(500); }],
      [`Están guardados por categoría. Toca ${c1} para abrirla.`, async a => { await a.toca('#conta-carta-productos-list summary', .7, c1); await a.espera(500); }],
      [`Toca el lápiz del ${w.cosa} que quieras cambiar.`, async a => { await a.toca('[data-ed-ccp=p1]', .6); await a.espera(600); }],
      ['Aquí cambias el nombre o el precio.', async a => { await a.escribe('#ccp-precio', w.precio, 90, true); }],
      ['Aquí cambias la foto, o subes un video.', a => a.senala('.vs-fila')],
      [servicio ? '¿Ya no lo ofreces? Quita el chulito de Disponible y deja de salir.' : `¿Se te acabó? Quita el chulito de Disponible y deja de salir en ${w.laCarta}.`, a => a.senala('label:has(#ccp-disponible)')],
      ['Para terminar, toca Guardar cambios.', async a => { await a.toca('#ccp-save', .6); await a.espera(1400); }],
      !tienda && [`Más abajo están ${resto ? 'las adiciones. También se cambian' : 'los ' + w.extras + '. También se cambian'} con el lápiz.`, a => a.senala('[data-ed-modgrupo]')],
    ] },
    { paso: null, titulo: 'Ya puedes empezar', sem: S(9, ventas), url: P, pasos: [
      ['¡Lo lograste! Ya sabes usar ContaClub.'],
      [tienda ? 'Recuerda el orden: primero las categorías, y después los productos con sus tallas.' : `Recuerda el orden: primero las categorías, luego ${resto ? 'las adiciones' : 'los ' + w.extras} y después los ${w.cosas}.`, a => a.quita()],
      ['Si se te olvida algo, este video queda guardado. Búscalo en el menú: Cómo se usa.', async a => { if (a.cel) { await a.toca('#nav-mas', .4); await a.espera(400); } await a.senala('#ver-guia'); }],
      ['Y en cada paso hay un botón, Ver cómo se hace, que te lleva a la parte que necesitas.', async a => { await a.nada(); if (a.cel) await a.cierraMenu(); }],
      ['Ahora te toca a ti. Cierra el video y empieza por tus categorías. ¡Muchas ventas!'],
    ] },
  ].filter(Boolean);
  let m = 0; for (const c of l) { c.pasos = c.pasos.filter(Boolean); c.n = c.paso ? ++m : c.n || null; }
  return l;
}
module.exports = Object.fromEntries(Object.keys(NEGOCIOS).map(k => [k, guia(k)]));
if (require.main === module) { const t = new Set(); for (const g of Object.values(module.exports)) for (const c of g) for (const [x] of c.pasos) for (const y of typeof x === 'string' ? [x] : [x.pc, x.cel]) t.add(y); console.log(JSON.stringify([...t])); }
