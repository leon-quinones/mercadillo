import assert from 'node:assert/strict';
import test from 'node:test';
import { Injector } from '@angular/core';
import { collections } from '../dist/model.js';
import { PersistenceService, PERSISTENCE_STORAGE, PERSISTENCE_LOCK } from '../dist/persistence.js';

function fixture() {
  const entries = new Map();
  const storage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  let queue = Promise.resolve();
  const providers = [
    PersistenceService,
    { provide: PERSISTENCE_STORAGE, useValue: () => storage },
    { provide: PERSISTENCE_LOCK, useValue: job => {
      const next = queue.then(job);
      queue = next.catch(() => {});
      return next;
    } },
  ];
  const open = () => Injector.create({ providers }).get(PersistenceService);
  return { db: open(), open, storage, entries };
}

const client = {
  id_cliente: 'c', nombre: 'Ada', correo: 'ada@example.test',
  contrasena_hash: '$2b$12$' + 'a'.repeat(53),
};
const article = {
  id_articulo: 'a', id_categoria: 'cat', nombre: 'Pan', descripcion: '',
  imagen_url: '', precio: 1000, stock: 5,
};
const date = '2026-12-08T00:00:00.000Z';
const address = { destinatario: 'Ada', direccion: 'Calle 1', ciudad: 'Bogotá', telefono: '555' };

function seed(tx) {
  tx.create('cliente', client);
  tx.create('categoria', { id_categoria: 'cat', nombre: 'Alimentos' });
  tx.create('articulo', article);
  tx.create('sesion', { id_sesion: 's', id_cliente: 'c', fecha_inicio: date, fecha_expiracion: date });
  tx.create('direccion', { id_direccion: 'd', id_cliente: 'c', ...address });
  tx.create('caracteristica', { id_caracteristica: 'ch', id_articulo: 'a', nombre: 'Peso', valor: '1 kg' });
  tx.create('etiqueta', { id_etiqueta: 'e', nombre: 'Fresco' });
  tx.create('articulo_etiqueta', { id_articulo: 'a', id_etiqueta: 'e' });
  tx.create('carro', { id_carro: 'cart', id_cliente: 'c' });
  tx.create('detalle_carro', { id_carro: 'cart', id_articulo: 'a', cantidad: 1 });
  tx.create('metodo_pago', { metodo_pago: 'm', nombre: 'Tarjeta', categoria: 'tarjeta', ip_origen: '', navegador: '' });
  tx.create('pagador', {
    id_pagador: 'p', metodo_pago: 'm', nombre: 'Ada', identificacion: '1',
    tipo_identificacion: 'CC', correo_electronico: client.correo, celular: '555',
  });
  tx.create('metadata', {
    id_metadata: 'md', metodo_pago: 'm', numero: '0001', banco: 'Banco', titular: 'p', numero_cuotas: 1, pais: 'CO',
  });
  tx.create('tipo_envio', { id_tipo_envio: 't', nombre: 'Estándar', costo: 100 });
  tx.create('pedido', {
    id_pedido: 'o', numero_pedido: '001', id_cliente: 'c', id_metodo_pago: 'm',
    id_tipo_envio: 't', fecha: date, costo_envio: 100,
  });
  tx.create('detalle_pedido', { id_pedido: 'o', id_articulo: 'a', cantidad: 1, precio_unitario: 1000 });
  tx.create('direccion_envio', { id_pedido: 'o', ...address });
  tx.create('historial_estado', { id_historial: 'h', id_pedido: 'o', estado: 'creado', fecha: date });
}

test('conserva las 18 colecciones al reinstanciar el servicio y protege las copias', async () => {
  const { db, open } = fixture();
  assert.equal(collections.length, 18);
  await db.transaction(seed);
  for (const collection of collections) assert.equal(open().list(collection).length, 1);
  const id = { id_carro: 'cart', id_articulo: 'a' };
  await db.update('detalle_carro', id, { cantidad: 2 });
  const row = open().get('detalle_carro', id);
  row.cantidad = 80;
  assert.equal(open().get('detalle_carro', id).cantidad, 2);
  await db.delete('detalle_carro', id);
  assert.equal(db.get('detalle_carro', id), undefined);
  assert.equal(db.get('detalle_pedido', { id_pedido: 'o', id_articulo: 'a' }).precio_unitario, 1000);
});

test('rechaza duplicados, claves mutadas y operaciones sobre registros ausentes', async () => {
  const { db } = fixture();
  await db.transaction(seed);
  await assert.rejects(db.create('cliente', client), { code: 'duplicate' });
  await assert.rejects(db.create('cliente', { ...client, id_cliente: 'otro' }), { code: 'duplicate' });
  await assert.rejects(db.create('carro', { id_carro: 'otro', id_cliente: 'c' }), { code: 'duplicate' });
  await assert.rejects(db.create('articulo_etiqueta', { id_etiqueta: 'e', id_articulo: 'a' }), { code: 'duplicate' });
  await assert.rejects(db.update('cliente', 'c', { id_cliente: 'otro' }), { code: 'invalid' });
  await assert.rejects(db.update('cliente', 'otro', { nombre: 'Otro' }), { code: 'not-found' });
  await assert.rejects(db.delete('cliente', 'otro'), { code: 'not-found' });
});

test('valida las referencias y cardinalidades al finalizar, sin escrituras parciales', async () => {
  const { db, entries } = fixture();
  await assert.rejects(db.create('categoria', { id_categoria: 'cat', nombre: 'Alimentos' }), { code: 'integrity' });
  assert.equal(entries.size, 0);
  await db.transaction(seed);
  const before = [...entries.values()];
  await assert.rejects(db.delete('direccion_envio', 'o'), { code: 'integrity' });
  await assert.rejects(db.delete('historial_estado', 'h'), { code: 'integrity' });
  await assert.rejects(db.delete('cliente', 'c'), { code: 'integrity' });
  await assert.rejects(db.delete('metadata', 'md'), { code: 'integrity' });
  await assert.rejects(db.update('articulo', 'a', { id_categoria: 'ausente' }), { code: 'integrity' });
  await assert.rejects(db.transaction(tx => {
    tx.delete('direccion_envio', 'o');
    throw new Error('cancelado');
  }), /cancelado/);
  assert.deepEqual([...entries.values()], before);
  await db.transaction(tx => {
    tx.delete('pedido', 'o');
    tx.delete('direccion_envio', 'o');
    tx.delete('historial_estado', 'h');
    tx.delete('detalle_pedido', { id_pedido: 'o', id_articulo: 'a' });
  });
  assert.deepEqual(db.list('pedido'), []);
});

test('rechaza datos sensibles, cantidades inválidas y campos ajenos', async () => {
  const { db } = fixture();
  await assert.rejects(db.create('cliente', { ...client, contrasena_hash: 'texto plano' }), { code: 'invalid' });
  await db.transaction(seed);
  await assert.rejects(db.update('metadata', 'md', { numero: '4111111111111111' }), { code: 'invalid' });
  await assert.rejects(db.update('metadata', 'md', { cvv: '123' }), { code: 'invalid' });
  await assert.rejects(db.update('articulo', 'a', { stock: -1 }), { code: 'invalid' });
  await assert.rejects(db.update('detalle_carro', { id_carro: 'cart', id_articulo: 'a' }, { cantidad: 0 }), { code: 'invalid' });
});

test('distingue fallos de lectura, cuota y datos persistidos corruptos', async () => {
  const { db, entries, storage } = fixture();
  await db.create('cliente', client);
  const [key] = entries.keys();
  storage.setItem = () => { throw new Error('cuota'); };
  await assert.rejects(db.update('cliente', 'c', { nombre: 'Nuevo' }), { code: 'storage' });
  assert.equal(db.get('cliente', 'c').nombre, 'Ada');
  entries.set(key, '{');
  assert.throws(() => db.list('cliente'), { code: 'corrupt' });
  await assert.rejects(db.delete('cliente', 'c'), { code: 'corrupt' });
  assert.equal(entries.get(key), '{');
  storage.getItem = () => { throw new Error('bloqueado'); };
  assert.throws(() => db.list('cliente'), { code: 'storage' });
});

test('serializa escrituras concurrentes y descarta trabajos asíncronos', async () => {
  const { db, open } = fixture();
  const results = await Promise.allSettled([db.create('cliente', client), open().create('cliente', client)]);
  assert.deepEqual(results.map(result => result.status), ['fulfilled', 'rejected']);
  assert.equal(results[1].reason.code, 'duplicate');
  await assert.rejects(db.transaction(async tx => tx.delete('cliente', 'c')), { code: 'invalid' });
  assert.deepEqual(db.list('cliente'), [client]);
});

test('rechaza colecciones fuera del esquema con el error de persistencia invalid', async t => {
  const { db, entries } = fixture();
  const missing = 'coleccion_inexistente';
  const operations = {
    get: () => db.get(missing, 'c'),
    list: () => db.list(missing),
    prototype: () => db.list('constructor'),
    create: () => db.create(missing, client),
    update: () => db.update(missing, 'c', { nombre: 'Otro' }),
    delete: () => db.delete(missing, 'c'),
    transaction: () => db.transaction(tx => {
      tx.create('cliente', client);
      tx.list(missing);
    }),
  };
  for (const [name, operation] of Object.entries(operations)) {
    await t.test(name, async () => {
      await assert.rejects(async () => operation(), { name: 'PersistenceError', code: 'invalid' });
      assert.equal(entries.size, 0);
    });
  }
});

test('una actualización parcial conserva los demás campos tras volver a cargar', async () => {
  const { db, open } = fixture();
  await db.create('cliente', client);
  const expected = { ...client, nombre: 'Nombre actualizado' };
  assert.deepEqual(await db.update('cliente', 'c', { nombre: expected.nombre }), expected);
  assert.deepEqual(open().get('cliente', 'c'), expected);
});
