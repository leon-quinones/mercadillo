# Poli Shop

Poli Shop es un proyecto académico que simula un catálogo de compras en línea. Permite explorar productos, combinar filtros de categoría, precio, disponibilidad y otras características, y ordenar los resultados por nombre o precio.

El proyecto también incluye una pantalla para probar pagos simulados con tarjeta de crédito, Bre-B y Bancolombia. Los ejemplos usan datos ficticios y la simulación no realiza cobros.

La aplicación está desarrollada con Angular y TypeScript. Guarda los datos en el navegador para que sigan disponibles después de recargar la página.

## Diagrama entidad-relación

[![Diagrama entidad-relación de Poli Shop](docs/Modelo_ER_Mercado.png)](docs/Modelo_ER_Mercado.png)

[Archivo editable para draw.io](docs/Modelo_ER_Mercado.drawio)

## Cómo probarlo

```sh
npm ci
npm start
```

- [Catálogo de productos](http://127.0.0.1:4200/)
- [Pago de demostración](http://127.0.0.1:4200/pago.html)
