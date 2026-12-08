import assert from 'node:assert/strict';
import test from 'node:test';
import { Injector } from '@angular/core';
import { PersistenceService, PERSISTENCE_LOCK, PERSISTENCE_STORAGE } from '../dist/persistence.js';
import { PaymentController } from '../dist/payments/payment.controller.js';
import { PaymentRepository } from '../dist/payments/payment.repository.js';
import { PaymentService } from '../dist/payments/payment.service.js';
import { InvalidPayment, demo, validExpiration } from '../dist/payments/payment.js';

function fixture() {
  let snapshot = null;
  const storage = {
    getItem: () => snapshot,
    setItem: (_key, value) => { snapshot = value; },
  };
  const open = () => Injector.create({ providers: [
    PersistenceService, PaymentController, PaymentService, PaymentRepository,
    { provide: PERSISTENCE_STORAGE, useValue: () => storage },
    { provide: PERSISTENCE_LOCK, useValue: async job => job() },
  ] });
  const injector = open();
  return {
    controller: injector.get(PaymentController), db: injector.get(PersistenceService),
    repository: injector.get(PaymentRepository), storage, open,
  };
}

const card = {
  method: 'card', ...demo.card, expiration: `12/${String(new Date().getFullYear() + 1).slice(-2)}`, installments: 6,
};
const banco = { method: 'banco', documentType: 'CC', document: demo.banco.document };

test('HU-13 consulta los tres medios de pago del prototipo', () => {
  const { controller } = fixture();
  assert.deepEqual(controller.availableMethods().map(({ id, label }) => [id, label]), [
    ['card', 'Tarjeta de crédito'], ['bre', 'Bre-B'], ['banco', 'Bancolombia'],
  ]);
});

test('HU-13 registra la tarjeta y conserva solo los cuatro últimos dígitos y las cuotas', async () => {
  const { controller, db, open } = fixture();
  const id = await controller.register({ ...card, ignored: 'no se debe persistir' });
  const method = open().get(PaymentRepository).getById(id);
  const [payer] = db.list('pagador');
  const [metadata] = db.list('metadata');

  assert.equal(method.categoria, 'card');
  assert.equal(method.metodo_pago, id);
  assert.equal(method.ip_origen, '');
  assert.equal(method.navegador, '');
  assert.equal(payer.metodo_pago, id);
  assert.equal(metadata.metodo_pago, id);
  assert.equal(metadata.titular, payer.id_pagador);
  assert.equal(metadata.numero, '1111');
  assert.equal(metadata.numero_cuotas, 6);
  assert.equal(payer.nombre, 'Titular de prueba');
  for (const field of ['identificacion', 'tipo_identificacion', 'correo_electronico', 'celular']) {
    assert.equal(payer[field], '');
  }
  const serialized = JSON.stringify({ method, payer, metadata });
  for (const banned of [card.number, card.number.replaceAll(' ', ''), card.expiration, 'no se debe persistir']) {
    assert.equal(serialized.includes(banned), false);
  }
  for (const entity of [method, payer, metadata]) {
    assert.equal(Object.values(entity).includes(card.cvc), false);
    assert.equal(Object.hasOwn(entity, 'cvc'), false);
  }
});

test('HU-13 registra Bre-B con celular, correo o documento de demostración sin guardar ninguna llave', async () => {
  const { controller, db, storage } = fixture();
  const ids = [];
  for (const { key } of demo.bre) ids.push(await controller.register({ method: 'bre', key }));
  assert.equal(new Set(ids).size, 3);
  assert.deepEqual(db.list('metodo_pago').map(method => method.categoria), ['bre', 'bre', 'bre']);
  assert.ok(db.list('metadata').every(metadata => metadata.numero === '0000' && metadata.numero_cuotas === 1));
  for (const { key } of demo.bre) assert.equal(storage.getItem().includes(key), false);
});

test('HU-13 registra Bancolombia con documento de demostración y no guarda sus datos', async () => {
  const { controller, db, repository, storage } = fixture();
  const id = await controller.register(banco);
  assert.equal(repository.getById(id).categoria, 'banco');
  assert.equal(repository.getById('ausente'), undefined);
  assert.equal(db.list('pagador')[0].identificacion, '');
  assert.equal(db.list('pagador')[0].tipo_identificacion, '');
  assert.equal(db.list('metadata')[0].numero, '0000');
  assert.equal(storage.getItem().includes(banco.document), false);
});

test('HU-13 rechaza métodos ausentes o desconocidos, campos inválidos y datos ajenos a la demostración', async () => {
  const { controller, storage } = fixture();
  const invalid = [
    null, [], {}, { method: 'pse' }, { method: 'card' }, { ...card, holder: '' },
    { ...card, number: '4111111111111112' }, { ...card, number: '4111 ABCD 1111 1111' },
    { ...card, number: 4111111111111111 }, { ...card, holder: '   ' }, { ...card, holder: 'Otro titular' },
    { ...card, expiration: '13/99' }, { ...card, expiration: '12/00' }, { ...card, expiration: '2030-12' },
    { ...card, cvc: '12' }, { ...card, cvc: '1x3' }, { ...card, cvc: 123 }, { ...card, installments: '1' },
    { ...card, installments: 2 }, { ...card, installments: NaN },
    { method: 'bre', key: '' }, { method: 'bre', key: 'correo@example.org' },
    { method: 'bre', key: 'correo@' }, { method: 'bre', key: '@alias' }, { method: 'bre', key: 3001234567 },
    { ...banco, documentType: 'Otro' }, { ...banco, documentType: '' }, { ...banco, document: '' },
    { ...banco, document: '10203040XX' }, { ...banco, document: 1020304050 }, { ...banco, document: '1000000000' },
  ];
  for (const request of invalid) await assert.rejects(controller.register(request), InvalidPayment);
  assert.equal(storage.getItem(), null);
});

test('HU-13 valida el vencimiento hasta el último mes vigente', () => {
  const now = new Date(2027, 5, 30);
  assert.equal(validExpiration('05/27', now), false);
  assert.equal(validExpiration('06/27', now), true);
  assert.equal(validExpiration('07/27', now), true);
  assert.equal(validExpiration('6/27', now), false);
});

test('HU-13 revierte la transacción si la segunda entidad duplica un identificador', async () => {
  const { controller, db, repository, storage } = fixture();
  await controller.register(banco);
  const [method] = db.list('metodo_pago');
  const [payer] = db.list('pagador');
  const [metadata] = db.list('metadata');
  const before = storage.getItem();

  await assert.rejects(repository.register({
    method: { ...method, metodo_pago: 'fallido' },
    payer: { ...payer, metodo_pago: 'fallido' },
    metadata: { ...metadata, id_metadata: 'fallido-metadata', metodo_pago: 'fallido' },
  }), { code: 'duplicate' });

  assert.equal(storage.getItem(), before);
  assert.equal(repository.getById('fallido'), undefined);
});

test('HU-13 propaga un fallo de almacenamiento y permite reintentar sin escrituras parciales', async () => {
  const { controller, db, storage } = fixture();
  const save = storage.setItem;
  storage.setItem = () => { throw new Error('cuota'); };
  await assert.rejects(controller.register(banco), { code: 'storage' });
  for (const name of ['metodo_pago', 'pagador', 'metadata']) assert.deepEqual(db.list(name), []);
  storage.setItem = save;
  await controller.register(banco);
  for (const name of ['metodo_pago', 'pagador', 'metadata']) assert.equal(db.list(name).length, 1);
});


test('HU-13 conserva identificadores distintos para registros válidos independientes', async () => {
  const { controller, db, open } = fixture();
  const ids = await Promise.all([controller.register(card), controller.register(card)]);
  assert.equal(new Set(ids).size, 2);
  const persisted = open().get(PersistenceService);
  for (const id of ids) {
    const payer = persisted.list('pagador').find(entity => entity.metodo_pago === id);
    const metadata = persisted.list('metadata').find(entity => entity.metodo_pago === id);
    assert.equal(db.get('metodo_pago', id).categoria, 'card');
    assert.equal(metadata.titular, payer.id_pagador);
  }
});

test('HU-13 impide vincular metadatos al pagador de otro pago', async () => {
  const { controller, db, repository, storage } = fixture();
  await controller.register(card);
  await controller.register(banco);
  const [method] = db.list('metodo_pago');
  const [payer, unrelatedPayer] = db.list('pagador');
  const [metadata] = db.list('metadata');
  const before = storage.getItem();

  await assert.rejects(repository.register({
    method: { ...method, metodo_pago: 'cruzado' },
    payer: { ...payer, id_pagador: 'pagador-cruzado', metodo_pago: 'cruzado' },
    metadata: {
      ...metadata, id_metadata: 'metadata-cruzada', metodo_pago: 'cruzado', titular: unrelatedPayer.id_pagador,
    },
  }), { code: 'duplicate' });
  assert.equal(storage.getItem(), before);
  assert.equal(repository.getById('cruzado'), undefined);
});
