import { Injectable, inject } from '@angular/core';
import { PaymentRepository } from './payment.repository.js';
import {
  demo, digits, InvalidPayment, paymentOptions, validBreKey, validCardNumber, validCvc,
  validDocument, validDocumentType, validExpiration, validHolder, validInstallments,
} from './payment.js';
import type { PaymentRequest } from './payment.js';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly repository = inject(PaymentRepository);

  availableMethods() {
    return paymentOptions;
  }

  async register(request: PaymentRequest): Promise<string> {
    this.validate(request);
    const id = crypto.randomUUID();
    const payerId = crypto.randomUUID();
    const option = paymentOptions.find(option => option.id === request.method)!;

    return this.repository.register({
      method: {
        metodo_pago: id, nombre: option.label, categoria: option.id,
        ip_origen: '', navegador: '',
      },
      payer: {
        id_pagador: payerId, metodo_pago: id, nombre: demo.card.holder,
        identificacion: '', tipo_identificacion: '', correo_electronico: '', celular: '',
      },
      metadata: {
        id_metadata: crypto.randomUUID(), metodo_pago: id, titular: payerId,
        numero: request.method === 'card' ? digits(request.number).slice(-4) : '0000',
        numero_cuotas: request.method === 'card' ? request.installments : 1,
        banco: 'Simulado', pais: 'CO',
      },
    });
  }

  private validate(request: PaymentRequest): void {
    switch (request.method) {
      case 'card':
        if (!validCardNumber(request.number) || !validHolder(request.holder) || !validCvc(request.cvc)) {
          throw new InvalidPayment('Usa el número, titular y código de la tarjeta de demostración.');
        }
        if (!validExpiration(request.expiration)) throw new InvalidPayment('Ingresa un vencimiento vigente con formato MM/AA.');
        if (!validInstallments(request.installments)) throw new InvalidPayment('Selecciona 1, 3, 6 o 12 cuotas.');
        return;
      case 'bre':
        if (!validBreKey(request.key)) throw new InvalidPayment('Usa una de las llaves Bre-B de demostración.');
        return;
      case 'banco':
        if (!validDocumentType(request.documentType) || !validDocument(request.document)) {
          throw new InvalidPayment('Selecciona un tipo de documento y usa el número de demostración.');
        }
    }
  }
}
