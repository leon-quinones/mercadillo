import { Injectable, inject } from '@angular/core';
import { PaymentService } from './payment.service.js';
import { InvalidPayment } from './payment.js';

const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

@Injectable({ providedIn: 'root' })
export class PaymentController {
  private readonly service = inject(PaymentService);

  availableMethods() {
    return this.service.availableMethods();
  }

  async register(input: unknown): Promise<string> {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new InvalidPayment('Selecciona un método de pago y completa sus datos.');
    }
    const { method, number, holder, expiration, cvc, installments, key, documentType, document } = input as Record<string, unknown>;
    switch (method) {
      case 'card':
        if (text(number) && text(holder) && text(expiration) && text(cvc) && typeof installments === 'number') {
          return this.service.register({ method, number, holder, expiration, cvc, installments });
        }
        break;
      case 'bre':
        if (text(key)) return this.service.register({ method, key });
        break;
      case 'banco':
        if (text(documentType) && text(document)) return this.service.register({ method, documentType, document });
        break;
      default:
        throw new InvalidPayment('Selecciona un método de pago disponible.');
    }
    throw new InvalidPayment('Completa los campos obligatorios del método seleccionado.');
  }
}
