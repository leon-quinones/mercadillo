import { Injectable, inject } from '@angular/core';
import type { Entity } from '../model.js';
import { PersistenceService } from '../persistence.js';
import type { CatalogProduct, FacetCount, ProductSearch, SortDirection } from './search.js';

const collator = new Intl.Collator('es-CO', { sensitivity: 'base' });
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es-CO').trim();

type SearchableProduct = Entity<'articulo'>;

@Injectable({ providedIn: 'root' })
export class ProductRepository {
  private readonly persistence = inject(PersistenceService);

  catalog() {
    const categories = this.persistence.list('categoria');
    const tags = this.persistence.list('etiqueta');
    const categoryNames = new Map(categories.map(category => [category.id_categoria, category.nombre]));
    const tagsByProduct = Map.groupBy(this.persistence.list('articulo_etiqueta'), link => link.id_articulo);
    const featuresByProduct = Map.groupBy(this.persistence.list('caracteristica'), feature => feature.id_articulo);

    const products: CatalogProduct[] = this.persistence.list('articulo').map(product => {
      const features = featuresByProduct.get(product.id_articulo) ?? [];
      const brands = new Set<string>();
      let rating: number | null = null;
      for (const { nombre, valor } of features) {
        const name = normalize(nombre);
        const value = valor.trim();
        if (name === 'marca' && value) brands.add(value);
        if (name === 'calificacion' && value && rating === null) {
          const number = Number(value.replace(',', '.'));
          if (Number.isFinite(number) && number >= 0 && number <= 5) rating = number;
        }
      }

      return {
        ...product,
        categoryName: categoryNames.get(product.id_categoria) ?? '',
        tagIds: (tagsByProduct.get(product.id_articulo) ?? []).map(link => link.id_etiqueta),
        brands: [...brands],
        rating,
      };
    });

    return { products, categories, tags };
  }

  find(products: readonly CatalogProduct[], filters: ProductSearch): CatalogProduct[] {
    const terms = normalize(filters.text ?? '').split(/\s+/).filter(Boolean);
    return products.filter(product => {
      const text = normalize(filters.includeDescription
        ? `${product.nombre} ${product.descripcion}`
        : product.nombre);
      return terms.every(term => text.includes(term))
        && (filters.categoryId == null || product.id_categoria === filters.categoryId)
        && (filters.minimumPrice == null || product.precio >= filters.minimumPrice)
        && (filters.maximumPrice == null || product.precio <= filters.maximumPrice)
        && (!filters.inStock || product.stock > 0)
        && (filters.minimumRating == null || (product.rating !== null && product.rating >= filters.minimumRating))
        && (!filters.brands?.length || product.brands.some(brand => filters.brands?.includes(brand)))
        && (filters.tagIds?.every(tag => product.tagIds.includes(tag)) ?? true);
    });
  }

  sortByPrice(ids: readonly string[], direction: SortDirection, products = this.persistence.list('articulo')): string[] {
    return this.order(ids, direction, products, (left, right) => left.precio - right.precio);
  }

  sortByName(ids: readonly string[], direction: SortDirection, products = this.persistence.list('articulo')): string[] {
    return this.order(ids, direction, products, (left, right) => collator.compare(left.nombre, right.nombre));
  }

  countByCategory(products: readonly CatalogProduct[], categories: readonly Entity<'categoria'>[]): FacetCount[] {
    const counts = new Map<string, number>();
    for (const product of products) {
      counts.set(product.id_categoria, (counts.get(product.id_categoria) ?? 0) + 1);
    }
    return categories.map(({ id_categoria, nombre }) => ({
      id: id_categoria, name: nombre, count: counts.get(id_categoria) ?? 0,
    }));
  }

  countByTag(products: readonly CatalogProduct[], tags: readonly Entity<'etiqueta'>[]): FacetCount[] {
    const counts = new Map<string, number>();
    for (const product of products) {
      for (const id of product.tagIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return tags.map(({ id_etiqueta, nombre }) => ({
      id: id_etiqueta, name: nombre, count: counts.get(id_etiqueta) ?? 0,
    }));
  }

  private order(
    ids: readonly string[],
    direction: SortDirection,
    products: readonly SearchableProduct[],
    compare: (left: SearchableProduct, right: SearchableProduct) => number,
  ): string[] {
    const byId = new Map(products.map(product => [product.id_articulo, product]));
    const multiplier = direction === 'asc' ? 1 : -1;
    return ids.map(id => {
      const product = byId.get(id);
      if (!product) throw new RangeError(`Artículo desconocido: ${id}`);
      return product;
    }).sort((left, right) => multiplier * compare(left, right)).map(product => product.id_articulo);
  }
}
