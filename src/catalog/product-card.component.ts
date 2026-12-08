import { Component, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import type { CatalogProduct } from '../products/search.js';

@Component({
  selector: 'mercadillo-product-card',
  imports: [CurrencyPipe],
  template: `
    <article class="product">
      @if (product().imagen_url) {
        <div class="product-image">
          <img [src]="product().imagen_url" alt="" loading="lazy">
        </div>
      }
      <div class="product-info">
        <p class="product-category">{{ product().categoryName }}</p>
        <h3>{{ product().nombre }}</h3>
        @if (product().brands.length) { <p>{{ product().brands.join(', ') }}</p> }
        @if (product().rating !== null) { <p>{{ product().rating }} de 5 estrellas</p> }
        <p class="product-price">{{ product().precio | currency:'COP':'$':'1.0-2' }}</p>
        <span class="availability" [class.sold-out]="!product().stock">
          {{ product().stock ? product().stock + ' en stock' : 'Agotado' }}
        </span>
      </div>
    </article>
  `,
})
export class ProductCardComponent {
  readonly product = input.required<CatalogProduct>();
}
