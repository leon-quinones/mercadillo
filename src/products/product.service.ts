import { Injectable, inject } from '@angular/core';
import { ProductRepository } from './product.repository.js';
import type { ProductSearch, ProductSearchResult } from './search.js';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly repository = inject(ProductRepository);

  search(filters: ProductSearch): ProductSearchResult {
    const { products, categories, tags } = this.repository.catalog();
    const matched = this.repository.find(products, filters);
    const withoutTags = filters.tagIds?.length
      ? this.repository.find(products, { ...filters, tagIds: [] })
      : matched;
    const byId = new Map(matched.map(product => [product.id_articulo, product] as const));
    const ids = [...byId.keys()];
    const sort = filters.sort;
    let orderedIds = ids;
    if (sort === 'price-asc' || sort === 'price-desc') {
      orderedIds = this.repository.sortByPrice(ids, sort === 'price-asc' ? 'asc' : 'desc', matched);
    }
    if (sort === 'name-asc' || sort === 'name-desc') {
      orderedIds = this.repository.sortByName(ids, sort === 'name-asc' ? 'asc' : 'desc', matched);
    }

    return {
      products: orderedIds.map(id => byId.get(id)!),
      total: matched.length,
      categories: this.repository.countByCategory(products, categories),
      tags: this.repository.countByTag(withoutTags, tags),
      brands: [...new Set(products.flatMap(product => product.brands))].sort((a, b) => a.localeCompare(b, 'es-CO')),
      hasRatings: products.some(product => product.rating !== null),
    };
  }
}
