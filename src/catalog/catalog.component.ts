import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { InvalidProductSearch, ProductController } from '../products/product.controller.js';
import type { ProductSearch, ProductSearchResult } from '../products/search.js';
import { ProductCardComponent } from './product-card.component.js';
import { SearchFiltersComponent } from './search-filters.component.js';

@Component({
  selector: 'mercadillo-catalog',
  imports: [ReactiveFormsModule, ProductCardComponent, SearchFiltersComponent],
  templateUrl: './catalog.component.html',
})
export class CatalogComponent {
  private readonly controller = inject(ProductController);

  readonly result = signal<ProductSearchResult | null>(null);
  readonly error = signal('');

  constructor() {
    this.search({});
  }

  search(filters: ProductSearch): void {
    try {
      this.result.set(this.controller.search(filters));
      this.error.set('');
    } catch (error) {
      this.error.set(error instanceof InvalidProductSearch ? error.message : 'No se pudo cargar el catálogo.');
    }
  }
}
