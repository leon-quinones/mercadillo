import assert from 'node:assert/strict';
import test from 'node:test';
import { Injector } from '@angular/core';
import { PersistenceService, PERSISTENCE_LOCK, PERSISTENCE_STORAGE } from '../dist/persistence.js';
import { InvalidProductSearch, ProductController } from '../dist/products/product.controller.js';
import { ProductRepository } from '../dist/products/product.repository.js';
import { ProductService } from '../dist/products/product.service.js';
import { seedPrototypeCatalog } from '../scripts/prototype-catalog.mjs';

async function fixture(seed = true) {
  let snapshot = null;
  const injector = Injector.create({
    providers: [
      PersistenceService, ProductController, ProductService, ProductRepository,
      { provide: PERSISTENCE_STORAGE, useValue: () => ({
        getItem: () => snapshot,
        setItem: (_key, value) => { snapshot = value; },
      }) },
      { provide: PERSISTENCE_LOCK, useValue: async job => job() },
    ],
  });
  const db = injector.get(PersistenceService);
  if (seed) await db.transaction(tx => {
    tx.create('categoria', { id_categoria: 'food', nombre: 'Alimentos' });
    tx.create('categoria', { id_categoria: 'other', nombre: 'Otros' });
    tx.create('etiqueta', { id_etiqueta: 'offer', nombre: 'Oferta' });
    tx.create('etiqueta', { id_etiqueta: 'local', nombre: 'Local' });
    tx.create('etiqueta', { id_etiqueta: 'empty', nombre: 'Sin uso' });

    const products = [
      ['a', 'Árroz premium', 'Cultivo orgánico local', 'food', 20, 5],
      ['b', 'Café tostado', 'Cultivo orgánico de altura', 'food', 40, 0],
      ['c', 'Bolsa textil', 'Reutilizable', 'other', 60, 3],
      ['d', 'Árroz integral', 'Cultivo local', 'food', 20, 4],
    ];
    for (const [id, nombre, descripcion, categoria, precio, stock] of products) {
      tx.create('articulo', {
        id_articulo: id, nombre, descripcion, id_categoria: categoria, precio, stock, imagen_url: '',
      });
    }
    for (const [id, tag] of [['a', 'offer'], ['a', 'local'], ['b', 'local'], ['c', 'offer'], ['d', 'offer']]) {
      tx.create('articulo_etiqueta', { id_articulo: id, id_etiqueta: tag });
    }
    for (const [id, product, nombre, valor] of [
      ['fa', 'a', 'Marca', 'Andina'],
      ['fb', 'b', 'Marca', 'Sierra'],
      ['fr', 'a', 'Calificación', '4,5'],
      ['fi', 'b', 'CALIFICACIÓN', '9'],
    ]) {
      tx.create('caracteristica', { id_caracteristica: id, id_articulo: product, nombre, valor });
    }
  });
  return { db, controller: injector.get(ProductController), repository: injector.get(ProductRepository) };
}

const ids = result => result.products.map(product => product.id_articulo);
const counts = facets => Object.fromEntries(facets.map(({ id, count }) => [id, count]));

test('la búsqueda básica usa el nombre, ignora tildes y permite activar la descripción', async () => {
  const { controller } = await fixture();
  assert.deepEqual(ids(controller.searchBasic('  arroz PREMIUM  ')), ['a']);
  assert.deepEqual(ids(controller.searchBasic('organico')), []);
  assert.deepEqual(ids(controller.search({ text: 'cultivo organico', includeDescription: true })), ['a', 'b']);
});

test('combina categoría, rango inclusivo, etiquetas, disponibilidad, marca y calificación', async () => {
  const { controller } = await fixture();
  const result = controller.search({
    categoryId: 'food', minimumPrice: 20, maximumPrice: 20, inStock: true,
    tagIds: ['offer', 'local'], brands: ['Andina', 'Sierra'], minimumRating: 4,
  });
  assert.deepEqual(ids(result), ['a']);
  assert.equal(result.total, 1);
  assert.equal(result.products[0].rating, 4.5);
  assert.deepEqual(result.brands, ['Andina', 'Sierra']);
  assert.equal(result.hasRatings, true);
  assert.deepEqual(ids(controller.search({ minimumRating: 0 })), ['a']);
  assert.deepEqual(controller.search({ maximumPrice: 0 }).products, []);
});

test('mantiene contadores globales de categorías y calcula etiquetas omitiendo su propia selección', async () => {
  const { controller } = await fixture();
  const result = controller.search({ categoryId: 'food', maximumPrice: 20, tagIds: ['local'] });
  assert.deepEqual(ids(result), ['a']);
  assert.deepEqual(counts(result.categories), { food: 3, other: 1 });
  assert.deepEqual(counts(result.tags), { offer: 2, local: 1, empty: 0 });
  const noMatches = controller.search({ categoryId: 'food', text: 'no coincide', tagIds: ['local'] });
  assert.equal(noMatches.total, 0);
  assert.deepEqual(counts(noMatches.tags), { offer: 0, local: 0, empty: 0 });
});

test('ordena por nombre y precio en ambos sentidos y conserva el orden de entrada para empates', async () => {
  const { controller, repository } = await fixture();
  assert.deepEqual(ids(controller.search({ sort: 'price-asc' })), ['a', 'd', 'b', 'c']);
  assert.deepEqual(ids(controller.search({ sort: 'price-desc' })), ['c', 'b', 'a', 'd']);
  assert.deepEqual(ids(controller.search({ sort: 'name-asc' })), ['d', 'a', 'c', 'b']);
  assert.deepEqual(ids(controller.search({ sort: 'name-desc' })), ['b', 'c', 'a', 'd']);
  const input = ['d', 'a', 'c'];
  assert.deepEqual(repository.sortByPrice(input, 'desc'), ['c', 'd', 'a']);
  assert.deepEqual(repository.sortByName(input, 'asc'), ['d', 'a', 'c']);
  assert.deepEqual(input, ['d', 'a', 'c']);
});

test('rechaza parámetros inválidos y lee cambios persistidos en la consulta posterior', async () => {
  const { controller, db } = await fixture();
  for (const filters of [
    null, [], { text: 1 }, { tagIds: 'offer' }, { tagIds: [''] }, { brands: [8] },
    { categoryId: '' }, { minimumPrice: -1 }, { maximumPrice: Infinity },
    { minimumPrice: 90, maximumPrice: 50 }, { minimumRating: 6 },
    { inStock: 'true' }, { includeDescription: [] }, { sort: 'unknown' },
  ]) {
    assert.throws(() => controller.search(filters), InvalidProductSearch);
  }
  await db.update('articulo', 'b', { stock: 2 });
  assert.deepEqual(ids(controller.search({ categoryId: 'food', inStock: true })), ['a', 'b', 'd']);
});

test('verifica HU-06 con el catálogo original del prototipo HTML', async () => {
  const { db, controller } = await fixture(false);
  await seedPrototypeCatalog(db);
  const catalog = controller.search();
  const category = catalog.categories.find(({ name }) => name === 'Calzado');
  const freeShipping = catalog.tags.find(({ name }) => name === 'Envío gratis');
  const names = result => result.products.map(product => product.nombre);

  assert.equal(catalog.total, 25);
  assert.equal(catalog.categories.length, 5);
  assert.ok(catalog.categories.every(({ count }) => count === 5));
  assert.equal(freeShipping.count, 10);

  const filtered = controller.search({
    categoryId: category.id, minimumPrice: 189900, maximumPrice: 279900,
    tagIds: [freeShipping.id], inStock: true, sort: 'price-desc',
  });
  assert.deepEqual(names(filtered), ['Mocasines Cedro', 'Zapatillas Brisa']);
  assert.equal(filtered.total, 2);
  assert.equal(filtered.categories.find(({ id }) => id === category.id).count, 5);
  assert.equal(filtered.tags.find(({ name }) => name === 'Cuero natural').count, 1);

  assert.deepEqual(names(controller.search({ categoryId: category.id, brands: ['Pasolargo'], minimumRating: 5 })), [
    'Botas Páramo',
  ]);
  assert.deepEqual(names(controller.searchBasic('organico')), []);
  assert.deepEqual(names(controller.search({ text: 'organico', includeDescription: true })), ['Camiseta Sol']);
  assert.deepEqual(names(controller.search({ categoryId: category.id, sort: 'name-desc' })), [
    'Zapatillas Brisa', 'Sandalias Playa Azul', 'Mocasines Cedro', 'Botines Alba', 'Botas Páramo',
  ]);
  assert.equal(controller.search({ inStock: true }).total, 23);
  assert.equal(controller.search({ categoryId: category.id, maximumPrice: 1 }).total, 0);
});
