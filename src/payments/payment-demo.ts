import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { PaymentFormComponent } from './payment-form.component.js';

@Component({
  selector: 'mercadillo-payment-demo',
  imports: [PaymentFormComponent],
  template: `
    <header class="top"><a class="wordmark" href="./">Mercadillo</a></header>
    <main class="demo">
      <h1>Pago de demostración</h1>
      <mercadillo-payment-form (registered)="registeredId.set($event)" (registrationReset)="registeredId.set('')" />
      @if (registeredId(); as id) {
        <p class="notice" role="status">Método registrado. Identificador: <code>{{ id }}</code></p>
      }
    </main>
  `,
  styles: `
    .wordmark { text-decoration: none; }
    .demo { max-width: 820px; margin-inline: auto; padding: 24px 16px; }
    h1 { margin-bottom: 14px; }
    code { overflow-wrap: anywhere; }
  `,
})
class PaymentDemoComponent {
  readonly registeredId = signal('');
}

bootstrapApplication(PaymentDemoComponent).catch(error => console.error(error));
