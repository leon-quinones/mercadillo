import { readFile } from 'node:fs/promises';

const prototype = new URL('../docs/Mercadillo · Catálogo virtual.html', import.meta.url);

export async function readPrototypeCatalog() {
  const html = await readFile(prototype, 'utf8');
  function array(name) {
    const literal = html.match(new RegExp(`^const ${name}=([\\s\\S]*?);\\r?$`, 'm'))?.[1];
    if (!literal) throw new Error(`No se encontró ${name} en el prototipo`);
    return JSON.parse(literal);
  }

  const ratings = array('RT');
  return array('RAW').map(([name, category, brand, price, stock, , description, tags], index) => ({
    id: `prototipo-${index}`,
    name, category, brand, price, stock, description,
    tags: tags.split('|'),
    rating: ratings[index % ratings.length],
  }));
}

export async function seedPrototypeCatalog(persistence) {
  const products = await readPrototypeCatalog();
  const categoryId = name => `prototipo-categoria-${name}`;
  const tagId = name => `prototipo-etiqueta-${name}`;

  await persistence.transaction(tx => {
    for (const name of new Set(products.map(product => product.category))) {
      tx.create('categoria', { id_categoria: categoryId(name), nombre: name });
    }
    for (const name of new Set(products.flatMap(product => product.tags))) {
      tx.create('etiqueta', { id_etiqueta: tagId(name), nombre: name });
    }
    for (const product of products) {
      tx.create('articulo', {
        id_articulo: product.id, id_categoria: categoryId(product.category), nombre: product.name,
        precio: product.price, stock: product.stock, descripcion: product.description, imagen_url: '',
      });
      for (const name of product.tags) {
        tx.create('articulo_etiqueta', { id_articulo: product.id, id_etiqueta: tagId(name) });
      }
      tx.create('caracteristica', {
        id_caracteristica: `${product.id}-marca`, id_articulo: product.id, nombre: 'Marca', valor: product.brand,
      });
      tx.create('caracteristica', {
        id_caracteristica: `${product.id}-calificacion`, id_articulo: product.id,
        nombre: 'Calificación', valor: String(product.rating),
      });
    }
  });
}
