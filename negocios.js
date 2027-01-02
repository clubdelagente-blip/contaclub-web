/* Negocios de ejemplo de la portada. Fotos de Unsplash (licencia libre de
   uso comercial), guardadas en /fotos.
   Videos de Coverr (licencia libre de uso comercial), en /videos: ver videos/LEEME.md. Nombres y precios inventados. */
window.NEGOCIOS = [
  { id: "restaurante", boton: "Restaurante", nombre: "La Parrilla", color: "#C4472B", lugar: "Mesa 4", fondo: "restaurante", productos: [
    { foto: "bowl", video: "bowl-mudo", nombre: "Bowl de la casa", detalle: "Mango, edamame, pollo y vegetales frescos", precio: 29000, cat: "Bowls" },
    { foto: "hamburguesa", nombre: "Hamburguesa artesanal", detalle: "Carne a la parrilla, queso y vegetales frescos", precio: 28000, cat: "Hamburguesas" },
    { foto: "papas", nombre: "Papas parmesano", detalle: "Crocantes, con queso y perejil", precio: 14000, cat: "Entradas" } ] },
  { id: "bar", boton: "Bar", nombre: "Bar Central", color: "#A8701F", lugar: "Mesa 7", fondo: "bar", productos: [
    { foto: "coctel-rosa", video: "coctel-rosa-mudo", nombre: "Rosado de la casa", detalle: "Ginebra, frutos rojos y limón", precio: 32000, cat: "Cocteles" },
    { foto: "mojito", nombre: "Mojito clásico", detalle: "Ron blanco, limón y hierbabuena", precio: 26000, cat: "Con ron" },
    { foto: "whisky", nombre: "Whisky en las rocas", detalle: "Trago sencillo o doble", precio: 30000, cat: "Licores" } ] },
  { id: "cafe", boton: "Cafetería", nombre: "Café Origen", color: "#7A4B2A", lugar: "Mesa 2", fondo: "cafe", productos: [
    { foto: "cafe-filtrado", video: "cafe-filtrado-mudo", nombre: "Café filtrado", detalle: "De origen, preparado al momento", precio: 7500, cat: "Cafés" },
    { foto: "capuchino", nombre: "Capuchino", detalle: "Café de origen y leche cremada", precio: 8500, cat: "Con leche" },
    { foto: "torta", nombre: "Torta de frambuesa", detalle: "Porción recién cortada", precio: 13000, cat: "Tortas" } ] },
  { id: "helados", boton: "Heladería", nombre: "Heladería Nube", color: "#C2456F", lugar: "Mesa 3", productos: [
    { foto: "copa-chocolate", video: "copa-chocolate-mudo", nombre: "Copa de chocolate", detalle: "Con fresa, banano y galleta", precio: 18000, cat: "Copas" },
    { foto: "helado-rollo", video: "helado-rollo-mudo", nombre: "Rollo de mora", detalle: "Hecho a la plancha frente a ti", precio: 15000, cat: "Rollos" },
    { foto: "cono", nombre: "Cono doble", detalle: "Elige dos sabores", precio: 10000, cat: "Conos" } ] },
  { id: "ropa", boton: "Ropa", nombre: "Tienda Alma", color: "#9A4A32", lugar: "Para recoger", fondo: "ropa", productos: [
    { foto: "blusa", video: "blusa-mudo", nombre: "Blusa de flores", detalle: "Tallas S, M y L", precio: 79000, cat: "Blusas" },
    { foto: "chaqueta", nombre: "Chaqueta bomber", detalle: "Tallas S, M, L y XL", precio: 169000, cat: "Chaquetas" },
    { foto: "morral", nombre: "Morral urbano", detalle: "Espacio para portátil", precio: 145000, cat: "Accesorios" } ] },
  { id: "barberia", boton: "Barbería", nombre: "Barbería 21", color: "#2D5573", lugar: "En el local", fondo: "barberia", productos: [
    { foto: "corte-maquina", video: "corte-maquina-mudo", nombre: "Degradado a máquina", detalle: "Con acabado a tijera", precio: 28000, cat: "Cortes" },
    { foto: "corte", nombre: "Corte y barba", detalle: "Perfilado con navaja", precio: 38000, cat: "Combos" },
    { foto: "productos", nombre: "Cera para peinar", detalle: "Fijación media", precio: 32000, cat: "Productos" } ] },
  { id: "belleza", boton: "Belleza", nombre: "Estudio Lía", color: "#8A3F63", lugar: "En el local", productos: [
    { foto: "esmalte", video: "esmalte-mudo", nombre: "Esmaltado", detalle: "Limado, cutícula y color", precio: 28000, cat: "Manos" },
    { foto: "unas", nombre: "Uñas semipermanentes", detalle: "Diseño incluido", precio: 55000, cat: "Uñas" },
    { foto: "facial", nombre: "Limpieza facial", detalle: "Hidratación y mascarilla", precio: 90000, cat: "Faciales" } ] },
];
