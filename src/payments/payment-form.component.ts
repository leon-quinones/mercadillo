import { Component, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type { ValidatorFn } from '@angular/forms';
import { PaymentController } from './payment.controller.js';
import {
  demo, documentTypes, installments, InvalidPayment, validBreKey, validCardNumber, validCvc,
  validDocument, validDocumentType, validExpiration, validHolder, validInstallments,
} from './payment.js';
import type { PaymentMethod, PaymentRequest } from './payment.js';

const check = (validate: (value: string) => boolean): ValidatorFn =>
  control => validate(control.value) ? null : { demoValue: true };
const field = (validate: (value: string) => boolean) =>
  new FormControl('', { nonNullable: true, validators: [Validators.required, check(validate)] });

@Component({
  selector: 'mercadillo-payment-form',
  imports: [ReactiveFormsModule],
  templateUrl: './payment-form.component.html',
  styleUrl: './payment-form.component.css',
})
export class PaymentFormComponent {
  private readonly controller = inject(PaymentController);
  readonly registered = output<string>();
  readonly registrationReset = output<void>();
  readonly methods = this.controller.availableMethods();
  readonly documentTypes = documentTypes;
  readonly installments = installments;
  readonly breExamples = demo.bre;
  readonly busy = signal(false);
  readonly error = signal('');

  readonly form = new FormGroup({
    method: new FormControl<PaymentMethod | null>(null, Validators.required),
    card: new FormGroup({
      number: field(validCardNumber),
      holder: field(validHolder),
      expiration: field(validExpiration),
      cvc: field(validCvc),
      installments: new FormControl<number | null>(null, control =>
        validInstallments(control.value) ? null : { installments: true }),
    }),
    bre: new FormGroup({ key: field(validBreKey) }),
    banco: new FormGroup({
      documentType: field(validDocumentType),
      document: field(validDocument),
    }),
  });
  readonly status = toSignal(this.form.statusChanges, { initialValue: this.form.status });
  readonly selected = toSignal(this.form.controls.method.valueChanges, { initialValue: null });

  constructor() {
    this.resetFields(null);
    this.form.controls.method.valueChanges.pipe(takeUntilDestroyed()).subscribe(method => {
      this.resetFields(method);
      this.error.set('');
      this.registrationReset.emit();
    });
  }

  fillCard(): void {
    const nextYear = String(new Date().getFullYear() + 1).slice(-2);
    this.form.controls.card.setValue({ ...demo.card, expiration: `12/${nextYear}`, installments: 1 });
  }

  fillBank(): void {
    this.form.controls.banco.setValue({ documentType: 'CC', document: demo.banco.document });
  }

  async continue(): Promise<void> {
    if (this.form.invalid || this.busy()) return;
    this.error.set('');
    this.registrationReset.emit();
    const { method, card, bre, banco } = this.form.getRawValue();
    let request: PaymentRequest;
    switch (method) {
      case 'card': {
        const expiration = this.form.controls.card.controls.expiration;
        expiration.updateValueAndValidity();
        if (expiration.invalid) {
          expiration.markAsDirty();
          return;
        }
        if (card.installments === null) return;
        request = { method, ...card, installments: card.installments };
        break;
      }
      case 'bre': request = { method, ...bre }; break;
      case 'banco': request = { method, ...banco }; break;
      default: return;
    }

    this.busy.set(true);
    try {
      const id = await this.controller.register(request);
      this.resetFields(method);
      this.registered.emit(id);
    } catch (error) {
      this.error.set(error instanceof InvalidPayment ? error.message : 'No se pudo registrar el pago simulado. Inténtalo de nuevo.');
    } finally {
      this.busy.set(false);
    }
  }

  private resetFields(method: PaymentMethod | null): void {
    for (const { id } of this.methods) {
      const group = this.form.controls[id];
      group.reset();
      if (id === method) group.enable();
      else group.disable();
    }
  }
}
