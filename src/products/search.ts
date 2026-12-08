import type { Entity } from '../model.js';

export const sortOptions = ['featured', 'price-asc', 'price-desc', 'name-asc', 'name-desc'] as const;

export type ProductSort = typeof sortOptions[number];
export type SortDirection = 'asc' | 'desc';

export interface ProductSearch {
  text?: string;
  categoryId?: string | null;
  tagIds?: readonly string[];
  brands?: readonly string[];
  minimumPrice?: number | null;
  maximumPrice?: number | null;
  minimumRating?: number | null;
  inStock?: boolean;
  includeDescription?: boolean;
  sort?: ProductSort;
}

export interface CatalogProduct extends Entity<'articulo'> {
  categoryName: string;
  tagIds: readonly string[];
  brands: readonly string[];
  rating: number | null;
}

export interface FacetCount {
  id: string;
  name: string;
  count: number;
}

export interface ProductSearchResult {
  products: CatalogProduct[];
  total: number;
  categories: FacetCount[];
  tags: FacetCount[];
  brands: string[];
  hasRatings: boolean;
}
