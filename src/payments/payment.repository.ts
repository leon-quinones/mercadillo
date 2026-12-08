import { Injectable, inject } from '@angular/core';
import type { Entity } from '../model.js';
import { PersistenceService } from '../persistence.js';

export interface PaymentRecord {
  method: Entity<'metodo_pago'>;
  payer: Entity<'pagador'>;
  metadata: Entity<'metadata'>;
}

@Injectable({ providedIn: 'root' })
export class PaymentRepository {
  private readonly persistence = inject(PersistenceService);

  async register({ method, payer, metadata }: PaymentRecord): Promise<string> {
    return this.persistence.transaction(tx => {
      tx.create('metodo_pago', method);
      tx.create('pagador', payer);
      tx.create('metadata', metadata);
      return method.metodo_pago;
    });
  }

  getById(id: string): Entity<'metodo_pago'> | undefined {
    return this.persistence.get('metodo_pago', id);
  }
}
