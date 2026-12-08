# Mercadillo · DP-01

Motor CRUD inyectable de Angular para las 18 colecciones y 19 relaciones del modelo ER. Guarda una instantánea JSON por origen en `localStorage` bajo la clave `mercadillo.dp-01.v1`.

- [Modelo ER original](docs/Modelo_ER_Mercado.drawio)
- [Prototipo visual para la futura interfaz](docs/Mercadillo%20%C2%B7%20Cat%C3%A1logo%20virtual.html)

El repositorio partió vacío. Para compilar y probar el servicio se agregó una configuración mínima de Angular 22.2 y TypeScript. El motor se ejecuta en un navegador con `localStorage` habilitado. Las escrituras requieren Web Locks en un contexto seguro, como HTTPS o localhost, para coordinar pestañas del mismo origen.

```sh
npm ci
npm test
```

Usa Node.js 22.22.3 o posterior dentro de la rama 22, Node.js 24.15.0 o posterior dentro de la rama 24, o Node.js 26 en adelante.

## HU-06 · Búsqueda avanzada

```sh
npm ci
npm start
```

Abre `http://127.0.0.1:4200`. `npm run build:browser` genera la aplicación en `dist/browser`. La pantalla consulta los registros de DP-01 del mismo origen del navegador. Un catálogo sin artículos muestra «No hay resultados». La aplicación no carga datos de demostración.

La búsqueda básica usa el nombre y combina todos los términos sin distinguir tildes ni mayúsculas. La opción de descripción amplía el texto consultado. El intervalo de precio incluye ambos límites. Los grupos de filtros se combinan entre sí, las etiquetas seleccionadas se requieren todas y las marcas seleccionadas se combinan como alternativas. Con disponibilidad activa se exige `stock > 0`.

- **Categorías**. El contador muestra el total del catálogo, como en las tarjetas de categorías del prototipo.
- **Etiquetas**. El contador respeta texto, categoría, precio, marca, calificación y disponibilidad. Se omite la selección de etiquetas al calcularlo, para mostrar cuántos productos cumplen los demás filtros para cada etiqueta.
- **Marca y calificación**. Los controles aparecen cuando existen características llamadas `Marca` o `Calificación`, respectivamente. La calificación acepta valores de 0 a 5 con separador decimal de punto o coma. Los artículos sin calificación válida quedan fuera cuando se aplica ese filtro.

El panel emite los criterios desde Reactive Forms. La pantalla de resultados los envía a `ProductController.search`, que valida la solicitud y la delega a `ProductService`. `ProductRepository` consulta las cinco colecciones del catálogo a través de DP-01. El controlador también ofrece `searchBasic(text)` para buscar solo por nombre.

La prueba de integración de HU-06, incluida en `npm test`, lee los 25 artículos y sus calificaciones directamente del HTML original mediante `scripts/prototype-catalog.mjs`. Carga los registros en una instancia aislada de DP-01 con sus categorías, etiquetas, marcas y calificaciones. Los iconos del HTML son emojis y el importador deja `imagen_url` vacío.

## Contrato público

| Operación | Resultado |
|---|---|
| `create(coleccion, entidad)` | Promesa con una copia de la entidad creada. El llamador asigna la clave primaria. |
| `get(coleccion, clave)` | Copia de la entidad o `undefined` si falta. |
| `list(coleccion)` | Arreglo de copias de todas las entidades de la colección. |
| `update(coleccion, clave, cambios)` | Promesa con una copia de la entidad actualizada. La clave primaria es inmutable. |
| `delete(coleccion, clave)` | Promesa que se resuelve al guardar el borrado. |
| `transaction(trabajo)` | Promesa con el resultado de la función síncrona de trabajo. Su argumento expone el CRUD síncrono sobre la instantánea de trabajo. |

Las claves simples son cadenas. Las claves compuestas se pasan como objetos con los campos de la clave, por ejemplo `{ id_articulo: 'art-1', id_etiqueta: 'et-1' }`. La unicidad se aplica por colección y usa comparación exacta. Las fechas usan cadenas UTC en el formato retornado por `Date.prototype.toISOString()`.

`PersistenceError.code` devuelve `invalid` para colecciones desconocidas, datos, claves o cambios inválidos, `duplicate` para violaciones de unicidad, `not-found` para actualizar o borrar un registro ausente, `integrity` para referencias o cardinalidades inválidas, `corrupt` para datos persistidos ilegibles o inconsistentes y `storage` para bloqueos o fallos de acceso y cuota. Las lecturas lanzan el error y las escrituras rechazan la promesa. Si una transacción falla, la instantánea anterior se conserva.

## Consumo desde un repositorio

Un futuro repositorio inyecta `PersistenceService` y usa los tipos declarados en `src/model.ts`. Por ejemplo, dentro de su contexto de inyección:

```ts
import { inject } from '@angular/core';
import { PersistenceService } from './persistence.js';

const persistence = inject(PersistenceService);
const articulo = persistence.get('articulo', 'art-1');

await persistence.transaction(tx => {
  tx.create('categoria', { id_categoria: 'cat-1', nombre: 'Alimentos' });
  tx.create('articulo', {
    id_articulo: 'art-1',
    id_categoria: 'cat-1',
    nombre: 'Pan',
    descripcion: 'Pan artesanal',
    imagen_url: '/pan.jpg',
    precio: 4000,
    stock: 8,
  });
});
```

El futuro repositorio de productos puede usar `list('articulo')` como base para filtrar, ordenar y contar por categoría.

## Decisiones sobre el ER

- `pedido.id_metodo_pago` referencia `metodo_pago.metodo_pago`. Los elementos `metadata` y `pagador` dibujados dentro de `METODO_PAGO` se representan mediante las entidades y relaciones del mismo nombre. `metadata.titular` contiene `pagador.id_pagador`, y ambos registros deben corresponder al mismo método.
- El mínimo de un artículo por categoría, de un detalle y un estado por pedido, y las relaciones 1:1 obligatorias se comprueban al confirmar la transacción. El borrado es restrictivo. Para eliminar un grupo vinculado, borra sus registros juntos en una transacción.
- El pedido conserva copias históricas de precio, costo y dirección en sus propios registros. El estado se obtiene del historial en la capa de dominio. El pedido puede existir sin carro.
- `contrasena_hash` acepta un hash bcrypt ya calculado por la capa que gestione credenciales. `metadata.numero` acepta exclusivamente los últimos cuatro dígitos. Las escrituras rechazan propiedades ajenas al esquema, incluidos campos de código de seguridad.

## Archivos y LOC lógicas nuevas

Todos los archivos de la siguiente tabla son nuevos.

| Archivo | Entregable | LOC lógicas |
|---|---|---:|
| `src/model.ts` | Modelo de colecciones, campos, claves y tipos | 155 |
| `src/persistence.ts` | Contrato, servicio de Angular e integridad | 186 |
| `test/persistence.test.mjs` | Pruebas unitarias | 246 |
| `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore` | Compilación, dependencias y exclusiones | — |
| `README.md` | Contrato, ejemplo y reporte | — |
| `docs/Modelo_ER_Mercado.drawio`, `docs/Mercadillo · Catálogo virtual.html` | Referencias originales | — |

**Producción: 341 LOC. Pruebas: 246 LOC. Total: 587 LOC lógicas.** El conteo recorre el AST de TypeScript para ambos lenguajes y suma una unidad por sentencia no vacía, declaración o firma de método o propiedad, propiedad de literal y cláusula `case` o `default`. Excluye bloques, comentarios, líneas en blanco, configuración, archivos generados y documentación. Los elementos anidados se cuentan individualmente.
