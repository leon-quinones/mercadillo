import { Injectable, inject } from '@angular/core';
import { ProductService } from './product.service.js';
import { sortOptions } from './search.js';
import type { ProductSearch, ProductSearchResult } from './search.js';

export class InvalidProductSearch extends Error {}

const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const strings = (value: unknown): boolean => value === undefined || (Array.isArray(value) && value.every(nonempty));
const limit = (value: unknown, max = Infinity): boolean =>
  value == null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max);

@Injectable({ providedIn: 'root' })
export class ProductController {
  private readonly service = inject(ProductService);

  searchBasic(text: string): ProductSearchResult {
    return this.search({ text });
  }

  search(filters: ProductSearch = {}): ProductSearchResult {
    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
      throw new InvalidProductSearch('La búsqueda requiere un objeto de filtros.');
    }
    const { text, categoryId, tagIds, brands, minimumPrice, maximumPrice, minimumRating, inStock, includeDescription, sort } = filters;
    if ((text !== undefined && typeof text !== 'string')
      || (categoryId != null && !nonempty(categoryId)) || !strings(tagIds) || !strings(brands)
      || (inStock !== undefined && typeof inStock !== 'boolean')
      || (includeDescription !== undefined && typeof includeDescription !== 'boolean')
      || (sort !== undefined && !sortOptions.includes(sort))) {
      throw new InvalidProductSearch('Los parámetros de búsqueda son inválidos.');
    }
    if (!limit(minimumPrice) || !limit(maximumPrice)
      || (minimumPrice != null && maximumPrice != null && minimumPrice > maximumPrice)) {
      throw new InvalidProductSearch('Introduce un rango de precios válido.');
    }
    if (!limit(minimumRating, 5)) throw new InvalidProductSearch('La calificación debe estar entre 0 y 5.');
    return this.service.search(filters);
  }
}
