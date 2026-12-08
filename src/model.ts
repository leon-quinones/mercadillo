type Reference = { readonly ref: string };
type Field = 'text' | 'id' | 'money' | 'quantity' | 'stock' | 'date' | 'hash' | 'last4' | Reference;
type Definition = {
  readonly fields: Readonly<Record<string, Field>>;
  readonly key: readonly string[];
  readonly unique?: readonly string[];
};
const ref = <const T extends string>(collection: T) => ({ ref: collection });

export const model = {
  cliente: { key: ['id_cliente'], unique: ['correo'], fields: {
    id_cliente: 'id', nombre: 'text', correo: 'text', contrasena_hash: 'hash',
  } },
  sesion: { key: ['id_sesion'], fields: {
    id_sesion: 'id', id_cliente: ref('cliente'), fecha_inicio: 'date', fecha_expiracion: 'date',
  } },
  direccion: { key: ['id_direccion'], fields: {
    id_direccion: 'id', id_cliente: ref('cliente'), destinatario: 'text', direccion: 'text',
    ciudad: 'text', telefono: 'text',
  } },
  categoria: { key: ['id_categoria'], fields: { id_categoria: 'id', nombre: 'text' } },
  articulo: { key: ['id_articulo'], fields: {
    id_articulo: 'id', id_categoria: ref('categoria'), nombre: 'text', descripcion: 'text',
    imagen_url: 'text', precio: 'money', stock: 'stock',
  } },
  caracteristica: { key: ['id_caracteristica'], fields: {
    id_caracteristica: 'id', id_articulo: ref('articulo'), nombre: 'text', valor: 'text',
  } },
  etiqueta: { key: ['id_etiqueta'], unique: ['nombre'], fields: {
    id_etiqueta: 'id', nombre: 'text',
  } },
  articulo_etiqueta: { key: ['id_articulo', 'id_etiqueta'], fields: {
    id_articulo: ref('articulo'), id_etiqueta: ref('etiqueta'),
  } },
  carro: { key: ['id_carro'], unique: ['id_cliente'], fields: {
    id_carro: 'id', id_cliente: ref('cliente'),
  } },
  detalle_carro: { key: ['id_carro', 'id_articulo'], fields: {
    id_carro: ref('carro'), id_articulo: ref('articulo'), cantidad: 'quantity',
  } },
  pedido: { key: ['id_pedido'], unique: ['numero_pedido'], fields: {
    id_pedido: 'id', numero_pedido: 'text', id_cliente: ref('cliente'),
    id_metodo_pago: ref('metodo_pago'), id_tipo_envio: ref('tipo_envio'),
    fecha: 'date', costo_envio: 'money',
  } },
  detalle_pedido: { key: ['id_pedido', 'id_articulo'], fields: {
    id_pedido: ref('pedido'), id_articulo: ref('articulo'), cantidad: 'quantity',
    precio_unitario: 'money',
  } },
  direccion_envio: { key: ['id_pedido'], fields: {
    id_pedido: ref('pedido'), destinatario: 'text', direccion: 'text', ciudad: 'text', telefono: 'text',
  } },
  metodo_pago: { key: ['metodo_pago'], fields: {
    metodo_pago: 'id', nombre: 'text', categoria: 'text', ip_origen: 'text', navegador: 'text',
  } },
  tipo_envio: { key: ['id_tipo_envio'], fields: {
    id_tipo_envio: 'id', nombre: 'text', costo: 'money',
  } },
  historial_estado: { key: ['id_historial'], fields: {
    id_historial: 'id', id_pedido: ref('pedido'), estado: 'text', fecha: 'date',
  } },
  metadata: { key: ['id_metadata'], unique: ['metodo_pago', 'titular'], fields: {
    id_metadata: 'id', metodo_pago: ref('metodo_pago'), numero: 'last4',
    banco: 'text', titular: ref('pagador'), numero_cuotas: 'quantity', pais: 'text',
  } },
  pagador: { key: ['id_pagador'], unique: ['metodo_pago'], fields: {
    id_pagador: 'id', metodo_pago: ref('metodo_pago'), nombre: 'text', identificacion: 'text',
    tipo_identificacion: 'text', correo_electronico: 'text', celular: 'text',
  } },
} as const satisfies Record<string, Definition>;

export type Collection = keyof typeof model;
type Fields<C extends Collection> = (typeof model)[C]['fields'];
export type Entity<C extends Collection> = {
  -readonly [K in keyof Fields<C>]: Fields<C>[K] extends 'money' | 'quantity' | 'stock'
    ? number
    : string;
};
export type EntityKey<C extends Collection> =
  (typeof model)[C]['key'] extends readonly [string]
    ? string
    : Pick<Entity<C>, Extract<(typeof model)[C]['key'][number], keyof Entity<C>>>;

export const collections = Object.keys(model) as Collection[];

export function definition(collection: Collection): Definition {
  return model[collection];
}
