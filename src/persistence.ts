import { Injectable, InjectionToken, inject } from '@angular/core';
import { collections, definition } from './model.js';
import type { Collection, Entity, EntityKey } from './model.js';

type StorageAccess = Pick<Storage, 'getItem' | 'setItem'>;
type Row = Record<string, unknown>;
type Database = Record<Collection, Row[]>;
type ErrorCode = 'invalid' | 'duplicate' | 'not-found' | 'integrity' | 'storage' | 'corrupt';

export class PersistenceError extends Error {
  constructor(readonly code: ErrorCode, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'PersistenceError';
  }
}

export interface Crud {
  create<C extends Collection>(collection: C, entity: Entity<NoInfer<C>>): Entity<C>;
  get<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>): Entity<C> | undefined;
  list<C extends Collection>(collection: C): Entity<C>[];
  update<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>, changes: Partial<Entity<NoInfer<C>>>): Entity<C>;
  delete<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>): void;
}

const storageKey = 'mercadillo.dp-01.v1';
export const PERSISTENCE_STORAGE = new InjectionToken<() => StorageAccess>(
  'DP-01 storage', { providedIn: 'root', factory: () => () => globalThis.localStorage },
);
export const PERSISTENCE_LOCK = new InjectionToken<(job: () => void) => Promise<void>>(
  'DP-01 write lock', {
    providedIn: 'root',
    factory: () => async job => {
      await globalThis.navigator.locks.request(storageKey, job);
    },
  },
);

function fail(code: ErrorCode, message: string): never {
  throw new PersistenceError(code, message);
}

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function identifier(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function keyOf(collection: Collection, row: Row): string {
  return JSON.stringify(definition(collection).key.map(field => row[field]));
}

function lookupKey(collection: Collection, input: unknown): string {
  const fields = definition(collection).key;
  if (fields.length === 1 && identifier(input)) return JSON.stringify([input]);
  if (fields.length > 1 && isRow(input) && fields.every(field => identifier(input[field]))) {
    return keyOf(collection, input);
  }
  return fail('invalid', `Clave inválida para ${collection}`);
}

function validField(kind: string, value: unknown): boolean {
  switch (kind) {
    case 'money': return typeof value === 'number' && Number.isFinite(value) && value >= 0;
    case 'quantity': return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
    case 'stock': return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
    case 'date': return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
      && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
    case 'hash': return typeof value === 'string' && /^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(value);
    case 'last4': return typeof value === 'string' && /^\d{4}$/.test(value);
    case 'text': return typeof value === 'string';
    default: return identifier(value);
  }
}

function validateRow(collection: Collection, value: unknown): asserts value is Row {
  if (!isRow(value)) fail('invalid', `Registro inválido en ${collection}`);
  const fields = Object.entries(definition(collection).fields);
  if (Object.keys(value).length !== fields.length || fields.some(([field, kind]) =>
    !Object.hasOwn(value, field) || !validField(typeof kind === 'string' ? kind : 'id', value[field]),
  )) fail('invalid', `Campos inválidos en ${collection}`);
}

function checkUnique(values: unknown[], name: string): void {
  if (new Set(values).size !== values.length) fail('duplicate', `Valor duplicado en ${name}`);
}

function requireChild(db: Database, parent: Collection, child: Collection, foreignKey: string): void {
  const references = new Set(db[child].map(row => row[foreignKey]));
  for (const row of db[parent]) {
    if (!references.has(row[definition(parent).key[0]])) {
      fail('integrity', `${parent} requiere al menos un registro de ${child}`);
    }
  }
}

function validateDatabase(db: Database): void {
  const keys = new Map<Collection, Set<string>>();
  for (const collection of collections) {
    const rows = db[collection];
    for (const row of rows) validateRow(collection, row);
    const primary = rows.map(row => keyOf(collection, row));
    checkUnique(primary, collection);
    keys.set(collection, new Set(primary));
    for (const field of definition(collection).unique ?? []) {
      checkUnique(rows.map(row => row[field]), `${collection}.${field}`);
    }
  }
  for (const collection of collections) {
    for (const [field, kind] of Object.entries(definition(collection).fields)) {
      if (typeof kind === 'string') continue;
      const target = keys.get(kind.ref as Collection);
      if (db[collection].some(row => !target?.has(JSON.stringify([row[field]])))) {
        fail('integrity', `Referencia inexistente en ${collection}.${field}`);
      }
    }
  }
  requireChild(db, 'categoria', 'articulo', 'id_categoria');
  requireChild(db, 'pedido', 'detalle_pedido', 'id_pedido');
  requireChild(db, 'pedido', 'direccion_envio', 'id_pedido');
  requireChild(db, 'pedido', 'historial_estado', 'id_pedido');
  requireChild(db, 'metodo_pago', 'metadata', 'metodo_pago');
  requireChild(db, 'metodo_pago', 'pagador', 'metodo_pago');
  requireChild(db, 'pagador', 'metadata', 'titular');

  const payerMethods = new Map(db.pagador.map(row => [row.id_pagador, row.metodo_pago]));
  if (db.metadata.some(row => payerMethods.get(row.titular) !== row.metodo_pago)) {
    fail('integrity', 'El titular y los metadatos deben corresponder al mismo método de pago');
  }
}

function rowsFor(db: Database, collection: Collection): Row[] {
  if (typeof collection !== 'string' || !Object.hasOwn(db, collection)) {
    fail('invalid', 'Colección desconocida');
  }
  return db[collection];
}

function findIndex(db: Database, collection: Collection, key: unknown): number {
  const rows = rowsFor(db, collection);
  const encoded = lookupKey(collection, key);
  return rows.findIndex(row => keyOf(collection, row) === encoded);
}

function read<C extends Collection>(db: Database, collection: C, key: unknown): Entity<C> | undefined {
  const row = db[collection][findIndex(db, collection, key)];
  return row && { ...row } as Entity<C>;
}

function list<C extends Collection>(db: Database, collection: C): Entity<C>[] {
  return rowsFor(db, collection).map(row => ({ ...row }) as Entity<C>);
}

function transactionCrud(db: Database): Crud {
  return {
    get: (collection, key) => read(db, collection, key),
    list: collection => list(db, collection),
    create(collection, entity) {
      const rows = rowsFor(db, collection);
      validateRow(collection, entity);
      const key = keyOf(collection, entity);
      if (rows.some(row => keyOf(collection, row) === key)) fail('duplicate', collection);
      rows.push({ ...entity });
      return { ...entity };
    },
    update<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>, changes: Partial<Entity<NoInfer<C>>>) {
      const index = findIndex(db, collection, key);
      if (index < 0) fail('not-found', collection);
      const current = db[collection][index];
      const updated = { ...current, ...changes };
      validateRow(collection, updated);
      if (keyOf(collection, updated) !== keyOf(collection, current)) {
        fail('invalid', 'La clave primaria es inmutable');
      }
      db[collection][index] = updated;
      return { ...updated } as Entity<C>;
    },
    delete(collection, key) {
      const index = findIndex(db, collection, key);
      if (index < 0) fail('not-found', collection);
      db[collection].splice(index, 1);
    },
  };
}

@Injectable({ providedIn: 'root' })
export class PersistenceService {
  private readonly storage = inject(PERSISTENCE_STORAGE);
  private readonly lock = inject(PERSISTENCE_LOCK);

  get<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>): Entity<C> | undefined {
    return read(this.load(), collection, key);
  }

  list<C extends Collection>(collection: C): Entity<C>[] {
    return list(this.load(), collection);
  }

  async create<C extends Collection>(collection: C, entity: Entity<NoInfer<C>>): Promise<Entity<C>> {
    const input = { ...entity };
    return this.transaction(tx => tx.create(collection, input));
  }

  async update<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>, changes: Partial<Entity<NoInfer<C>>>): Promise<Entity<C>> {
    const input = { ...changes };
    const id = typeof key === 'string' ? key : Object.assign({}, key);
    return this.transaction(tx => tx.update(collection, id, input));
  }

  async delete<C extends Collection>(collection: C, key: EntityKey<NoInfer<C>>): Promise<void> {
    const id = typeof key === 'string' ? key : Object.assign({}, key);
    return this.transaction(tx => tx.delete(collection, id));
  }

  async transaction<T>(work: (tx: Crud) => T): Promise<T> {
    let result!: T;
    let entered = false;
    try {
      await this.lock(() => {
        entered = true;
        const db = this.load();
        result = work(transactionCrud(db));
        if (isRow(result) && typeof result.then === 'function') {
          void Promise.resolve(result).catch(() => undefined);
          fail('invalid', 'La transacción requiere una función síncrona');
        }
        validateDatabase(db);
        this.access(storage => storage.setItem(storageKey, JSON.stringify(db)));
      });
    } catch (error) {
      if (entered) throw error;
      throw new PersistenceError('storage', 'No se pudo adquirir el bloqueo de escritura', error);
    }
    return result;
  }

  private load(): Database {
    const raw = this.access(storage => storage.getItem(storageKey));
    if (raw === null) return Object.fromEntries(collections.map(collection => [collection, [] as Row[]])) as Database;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRow(parsed) || Object.keys(parsed).length !== collections.length ||
        collections.some(collection => !Object.hasOwn(parsed, collection) || !Array.isArray(parsed[collection]))) {
        fail('invalid', 'Colecciones inválidas');
      }
      const db = parsed as Database;
      validateDatabase(db);
      return db;
    } catch (error) {
      throw new PersistenceError('corrupt', 'El contenido guardado es inválido', error);
    }
  }

  private access<T>(operation: (storage: StorageAccess) => T): T {
    try {
      return operation(this.storage());
    } catch (error) {
      throw new PersistenceError('storage', 'No se pudo acceder a localStorage', error);
    }
  }
}
