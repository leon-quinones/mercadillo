import { Component, computed, input, output } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import type { FacetCount, ProductSearch, ProductSort } from '../products/search.js';

const defaults = {
  text: '', categoryId: null, tagIds: [] as string[], brands: [] as string[],
  minimumPrice: null, maximumPrice: null, minimumRating: null,
  inStock: false, includeDescription: false, sort: 'featured' as ProductSort,
};
const money = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 2 });

@Component({
  selector: 'mercadillo-search-filters',
  imports: [ReactiveFormsModule],
  templateUrl: './search-filters.component.html',
})
export class SearchFiltersComponent {
  readonly categories = input<readonly FacetCount[]>([]);
  readonly tags = input<readonly FacetCount[]>([]);
  readonly brands = input<readonly string[]>([]);
  readonly hasRatings = input(false);
  readonly filtersChange = output<ProductSearch>();

  readonly form = new FormGroup({
    text: new FormControl(defaults.text, { nonNullable: true }),
    categoryId: new FormControl<string | null>(defaults.categoryId),
    tagIds: new FormControl(defaults.tagIds, { nonNullable: true }),
    brands: new FormControl(defaults.brands, { nonNullable: true }),
    minimumPrice: new FormControl<number | null>(defaults.minimumPrice),
    maximumPrice: new FormControl<number | null>(defaults.maximumPrice),
    minimumRating: new FormControl<number | null>(defaults.minimumRating),
    inStock: new FormControl(defaults.inStock, { nonNullable: true }),
    includeDescription: new FormControl(defaults.includeDescription, { nonNullable: true }),
    sort: new FormControl(defaults.sort, { nonNullable: true }),
  });

  private readonly changes = this.form.valueChanges.pipe(map(() => this.form.getRawValue()));
  readonly state = toSignal(this.changes, { initialValue: this.form.getRawValue() });

  readonly activeFilters = computed(() => {
    const state = this.state();
    const active: { id: string; label: string; remove: () => void }[] = [];
    const scalar = <K extends keyof typeof defaults>(key: K, label: string) => {
      active.push({ id: key, label, remove: () => this.form.patchValue({ [key]: defaults[key] }) });
    };

    if (state.text.trim()) scalar('text', `Texto: ${state.text.trim()}`);
    if (state.categoryId !== null) {
      scalar('categoryId', this.categories().find(category => category.id === state.categoryId)?.name ?? state.categoryId);
    }
    if (state.minimumPrice !== null) scalar('minimumPrice', `Desde ${money.format(state.minimumPrice)}`);
    if (state.maximumPrice !== null) scalar('maximumPrice', `Hasta ${money.format(state.maximumPrice)}`);
    if (state.minimumRating !== null) scalar('minimumRating', `${state.minimumRating} estrellas o más`);
    if (state.inStock) scalar('inStock', 'Con stock');
    if (state.includeDescription) scalar('includeDescription', 'Buscar en descripción');
    for (const id of state.tagIds) {
      active.push({
        id: `tag:${id}`, label: this.tags().find(tag => tag.id === id)?.name ?? id,
        remove: () => this.toggle('tagIds', id, false),
      });
    }
    for (const brand of state.brands) {
      active.push({ id: `brand:${brand}`, label: brand, remove: () => this.toggle('brands', brand, false) });
    }
    return active;
  });

  constructor() {
    this.changes.pipe(takeUntilDestroyed()).subscribe(filters => this.filtersChange.emit(filters));
  }

  toggle(key: 'tagIds' | 'brands', value: string, checked: boolean): void {
    const control = this.form.controls[key];
    control.setValue(checked ? [...new Set([...control.value, value])] : control.value.filter(current => current !== value));
  }

  clear(): void {
    this.form.reset(defaults);
  }
}
