// "Qué ofrece" el local: cada opción es una sección de la carta (como el título en un menú) y no se pisa con otra.
// Los platos sueltos van como productos adentro (papas fritas en Minutas o Guarniciones) y lo que es una
// característica va como etiqueta del producto (veggie, sin TACC).
export const OFERTAS: { grupo: string; opciones: string[] }[] = [
  {
    grupo: "Comidas",
    opciones: [
      "Entradas", "Picadas", "Empanadas", "Pizzas", "Hamburguesas", "Lomitos y sándwiches", "Minutas",
      "Parrilla", "Pastas", "Ensaladas", "Sushi", "Guarniciones", "Postres",
    ],
  },
  { grupo: "Bebidas", opciones: ["Cafetería", "Sin alcohol", "Cervezas", "Vinos", "Tragos"] },
];

// Para comparar nombres de categorías: sin mayúsculas ni acentos, y cada palabra sin el plural
// (se le saca la "s" y después la "e" final, así postre/postres y sándwich/sándwiches dan lo mismo).
function clave(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/s$/, "").replace(/e$/, ""))
    .join(" ");
}

export function mismaCategoria(a: string, b: string) {
  return clave(a) === clave(b);
}
