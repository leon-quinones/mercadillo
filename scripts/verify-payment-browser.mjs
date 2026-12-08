import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('/pago.html', process.env.BROWSER_BASE_URL ?? 'http://127.0.0.1:4200').href);
  await page.getByRole('heading', { name: 'Método de pago' }).waitFor();
  await page.getByText(/Pago simulado.*ningún cobro/).waitFor();
  const next = page.getByRole('button', { name: 'Continuar', exact: true });
  const choose = name => page.getByRole('radio', { name }).check();
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('mercadillo.dp-01.v1')));
  const output = page.getByRole('status').locator('code');
  const feedback = {};
  const waitForNewId = previous => page.waitForFunction(id => {
    const current = document.querySelector('[role="status"] code')?.textContent;
    return Boolean(current && current !== id);
  }, previous);

  assert.equal(await next.isDisabled(), true);
  await page.locator('form').dispatchEvent('submit');
  assert.equal(await stored(), null);
  assert.equal(await page.getByRole('radio').count(), 3);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  await choose('Tarjeta de crédito');
  const number = page.getByLabel('Número de tarjeta');
  const cvc = page.getByLabel('CVV simulado');
  await number.waitFor();
  assert.equal(await next.isDisabled(), true);
  await page.getByRole('button', { name: 'Usar tarjeta de ejemplo' }).click();
  await page.getByLabel('Cuotas').selectOption({ label: '3 cuotas' });
  for (const [label, invalid] of [
    ['Número de tarjeta', '4111 XXXX 1111 1111'],
    ['Vence (MM/AA)', '13/99'],
    ['Vence (MM/AA)', '12/00'],
    ['CVV simulado', '12'],
    ['Nombre del titular', '   '],
  ]) {
    const control = page.getByLabel(label);
    const valid = await control.inputValue();
    await control.fill(invalid);
    assert.equal(await next.isDisabled(), true, label);
    await control.fill(valid);
    assert.equal(await next.isEnabled(), true, label);
  }
  await page.getByLabel('Cuotas').selectOption({ label: 'Selecciona' });
  assert.equal(await next.isDisabled(), true);
  await page.getByLabel('Cuotas').selectOption({ label: '3 cuotas' });
  await choose('Bre-B');
  const key = page.getByLabel(/Llave Bre-B/);
  await key.waitFor();
  assert.equal(await key.inputValue(), '');
  assert.equal(await number.count(), 0);
  await page.getByRole('button', { name: 'Celular de ejemplo' }).click();
  await choose('Tarjeta de crédito');
  await number.waitFor();
  assert.equal(await number.inputValue(), '');
  assert.equal(await cvc.inputValue(), '');
  assert.equal(await next.isDisabled(), true);
  await page.getByRole('button', { name: 'Usar tarjeta de ejemplo' }).click();
  await page.getByLabel('Cuotas').selectOption({ label: '3 cuotas' });
  const pan = (await number.inputValue()).replaceAll(' ', '');
  const expiration = await page.getByLabel('Vence (MM/AA)').inputValue();
  const security = await cvc.inputValue();
  await page.evaluate(() => new Promise(resolve => {
    void navigator.locks.request('mercadillo.dp-01.v1', () => new Promise(release => {
      window.releasePaymentLock = release;
      resolve();
    }));
  }));
  const form = page.locator('form');
  await form.dispatchEvent('submit');
  await form.dispatchEvent('submit');
  assert.equal(await page.getByRole('button', { name: 'Registrando…' }).isDisabled(), true);
  assert.equal(await stored(), null);
  await page.evaluate(() => window.releasePaymentLock());
  await output.waitFor();
  const cardId = await output.textContent();
  const cardSnapshot = await stored();
  assert.equal(cardSnapshot.metodo_pago.length, 1);
  assert.equal(cardSnapshot.metodo_pago[0].metodo_pago, cardId);
  assert.equal(cardSnapshot.metadata[0].numero, '1111');
  assert.equal(cardSnapshot.metadata[0].numero_cuotas, 3);
  assert.equal(cardSnapshot.metadata[0].titular, cardSnapshot.pagador[0].id_pagador);
  assert.equal(await cvc.inputValue(), '');
  assert.equal(await number.inputValue(), '');
  assert.equal(await next.isDisabled(), true);

  await choose('Bre-B');
  await key.waitFor();
  assert.equal(await key.inputValue(), '');
  await key.fill('correo@example.org');
  assert.equal(await next.isDisabled(), true);
  await page.getByRole('button', { name: 'Correo electrónico de ejemplo' }).click();
  const breKey = await key.inputValue();
  await next.click();
  await waitForNewId(cardId);
  const breId = await output.textContent();

  await choose('Bancolombia');
  const document = page.getByLabel('Número de documento');
  await document.waitFor();
  assert.equal(await document.inputValue(), '');
  assert.equal(await next.isDisabled(), true);
  await page.getByRole('button', { name: 'Usar documento de ejemplo' }).click();
  await page.getByLabel('Tipo de documento').selectOption('CE');
  const bankDocument = await document.inputValue();
  const documentType = page.getByLabel('Tipo de documento');
  await documentType.selectOption('');
  assert.equal(await next.isDisabled(), true);
  await documentType.selectOption('CE');
  await document.fill('10203040XX');
  assert.equal(await next.isDisabled(), true);
  await document.fill(bankDocument);

  await page.evaluate(() => {
    window.originalPaymentSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('Fallo de almacenamiento simulado'); };
  });
  await next.click();
  await page.getByRole('alert').getByText(/No se pudo registrar/).waitFor();
  feedback.failedAfterSuccess = await output.count();
  assert.equal((await stored()).metodo_pago.length, 2);
  await page.evaluate(() => {
    Storage.prototype.setItem = window.originalPaymentSetItem;
    delete window.originalPaymentSetItem;
  });
  await next.click();
  await waitForNewId(breId);
  const bancoId = await output.textContent();
  assert.equal(await page.getByRole('alert').count(), 0);

  // Se conserva el método seleccionado después de registrar. Un segundo intento
  // con el mismo método también debe limpiar el resultado anterior.
  await page.getByRole('button', { name: 'Usar documento de ejemplo' }).click();
  await page.evaluate(() => {
    window.originalPaymentSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('Fallo de almacenamiento simulado'); };
  });
  await next.click();
  await page.getByRole('alert').getByText(/No se pudo registrar/).waitFor();
  feedback.failedSameMethod = await output.count();
  assert.equal((await stored()).metodo_pago.length, 3);

  await choose('Tarjeta de crédito');
  await number.waitFor();
  feedback.changedMethod = await output.count();

  await page.reload();
  await page.getByRole('heading', { name: 'Método de pago' }).waitFor();
  const snapshot = await stored();
  assert.deepEqual(snapshot.metodo_pago.map(method => method.metodo_pago), [cardId, breId, bancoId]);
  assert.deepEqual(snapshot.metodo_pago.map(method => method.categoria), ['card', 'bre', 'banco']);
  assert.equal(snapshot.pagador.length, 3);
  assert.equal(snapshot.metadata.length, 3);
  for (const record of [...snapshot.metodo_pago, ...snapshot.pagador, ...snapshot.metadata]) {
    for (const value of [pan, expiration, security, breKey, bankDocument]) {
      assert.equal(Object.values(record).includes(value), false);
    }
  }
  assert.deepEqual(snapshot.pedido, []);
  // Un formulario abierto puede atravesar el límite de vigencia sin recibir
  // eventos de edición. La fecha debe validarse nuevamente al continuar.
  await page.clock.setFixedTime(new Date(2027, 0, 31, 18));
  await choose('Tarjeta de crédito');
  await page.getByRole('button', { name: 'Usar tarjeta de ejemplo' }).click();
  await page.getByLabel('Vence (MM/AA)').fill('01/27');
  await page.locator('button[type="submit"]:enabled').waitFor();
  await page.clock.setFixedTime(new Date(2027, 1, 1, 1));
  await next.click();
  await page.getByText(/vencimiento vigente/).first().waitFor();
  const expiryBlocksRetry = await next.isDisabled();
  assert.equal((await stored()).metodo_pago.length, 3);

  assert.deepEqual(errors, []);
  assert.deepEqual({ ...feedback, expiryBlocksRetry }, {
    failedAfterSuccess: 0, failedSameMethod: 0, changedMethod: 0, expiryBlocksRetry: true,
  });
  console.log('HU-13 navegador: selección obligatoria, formularios dinámicos, limpieza, tres registros, recuperación, recarga y datos sanitizados.');
} finally {
  await browser.close();
}
