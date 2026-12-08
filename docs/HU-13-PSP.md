# HU-13 Métodos de pago simulados

El formulario permite seleccionar tarjeta de crédito, Bre-B o Bancolombia. Exige una selección y datos de demostración válidos antes de habilitar «Continuar». Al cambiar de método, limpia los campos del anterior. Tras registrar el método, emite el identificador para un futuro componente de compra.

```sh
npm ci
npm start
```

Abre [Pago de demostración](http://127.0.0.1:4200/pago.html). Cada formulario incluye botones para cargar datos de prueba. El catálogo sigue disponible en la ruta principal.

El controlador valida la forma de la solicitud y el servicio aplica las reglas del método. El repositorio guarda `METODO_PAGO`, `PAGADOR` y `METADATA` en una sola transacción de DP-01. Para tarjeta se conservan sus últimos cuatro dígitos y las cuotas. En Bre-B y Bancolombia se usan los valores neutros `0000` y una cuota para satisfacer el esquema. El pagador usa un nombre fijo ficticio. Vencimiento, CVV, número completo, llaves, documentos, IP y agente de navegador quedan fuera de los datos guardados. No se generan pedidos ni se realizan cobros.

La página independiente `pago.html` cubre la verificación mientras no exista el componente de finalización de compra. Angular usa las tarjetas de selección, la paleta y la distribución de campos del prototipo como referencia. Los campos empiezan vacíos y se pueden completar con los botones de ejemplo.

## Línea base y trazabilidad

Se registró el estado inicial el **8 de diciembre de 2026 a las 13:55:41 −05:00**. El commit base es `b2b74ec9d13470d48da7148a1de062361de23066`, en `feature/dp-01`. El árbol de trabajo estaba limpio y la rama local tenía dos commits pendientes de publicación. La entrega de HU-13 queda en el árbol de trabajo, pendiente de commit.

- Archivos nuevos de producto. `src/payments/payment{,.controller,.service,.repository,-form.component,-demo}.ts`, `src/payments/payment-form.component.html`, `src/payments/payment-form.component.css` y `src/pago.html`.
- Evidencia y pruebas nuevas. `test/payment.test.mjs`, `scripts/verify-payment-browser.mjs` y este informe.
- Archivos modificados. `README.md`, `package.json`, `package-lock.json` y `scripts/catalog-browser.mjs`. Playwright Core se incorporó como dependencia de desarrollo para verificar el flujo en el navegador.
- Referencias inspeccionadas. Prototipo HTML, diagrama ER, `src/model.ts`, `src/persistence.ts` y las capas de HU-06. DP-01 y HU-06 conservaron sus archivos y pruebas.

El plan mantiene **189 LOC TypeScript**, **50 HTML**, **20 CSS** y **259 LOC** en total, con **5 horas** de esfuerzo humano planificado. Estimó **2 defectos de producto**, **2 correcciones**, **10 defectos/KLOC** de referencia y **0 defectos abiertos** como meta.

## C39 Medición de tamaño

| Proxy | LOC estimadas | LOC reales | Real − estimado |
|---|---:|---:|---:|
| Controlador de métodos de pago | 25 | 100 | +75 |
| Servicio de métodos de pago | 70 | 54 | −16 |
| Repositorio de métodos de pago | 24 | 18 | −6 |
| Gestión de métodos de pago | 70 | 95 | +25 |
| **Total TypeScript del proxy** | **189** | **267** | **+78** |

El controlador comprende **40 LOC** de `payment.controller.ts` y **60** del contrato, catálogo de ejemplos y validadores compartidos en `payment.ts`. Se asignó el archivo compartido a esa fila una sola vez, como en HU-06. El error sobre la planificación es **+41,27 %**, con la fórmula `(267 − 189) / 189 × 100`. [Definición de error de estimación del SEI](https://www.sei.cmu.edu/documents/1166/1997_005_001_16565.pdf#page=31)

| Métrica TypeScript | Solo proxies planificados | HU-13 con página de verificación | Producto TypeScript acumulado |
|---|---:|---:|---:|
| Base | 0 | 0 | 634 |
| Eliminadas | 0 | 0 | 0 |
| Modificadas | 0 | 0 | 0 |
| Añadidas | 267 | 277 | 277 |
| Reutilizadas | 0 | 0 | 0 |
| Nuevas y modificadas | 267 | 277 | 277 |
| Tamaño total | 267 | 277 | 911 |

Las 634 LOC previas corresponden a DP-01 y HU-06 y no se alteraron. El cero de reutilizadas designa código fuente incorporado identificable. HU-13 consume la API de DP-01 como dependencia interna.

| Elemento | LOC estimadas | LOC reales | Diferencia |
|---|---:|---:|---:|
| HTML del formulario | 50 | 84 | +34 |
| CSS del formulario | 20 | 80 | +60 |
| Proxies, todos los lenguajes | 259 | 431 | +172 |
| Página independiente de verificación | — | 10 TypeScript, 21 HTML y 10 CSS | — |
| Pruebas automatizadas de Node | — | 147 JavaScript | — |
| Prueba funcional de navegador | — | 110 JavaScript | — |
| Empaquetado del navegador | — | 36 JavaScript frente a 34 en la base | +2 netas |

TypeScript 6.0.3 recorrió el AST con las mismas reglas de DP-01 y HU-06. Cuenta sentencias no vacías, constructores, declaraciones y firmas de métodos y propiedades, propiedades de literales y cláusulas `case` o `default`. Excluye comentarios, bloques, delimitadores, código generado, dependencias y configuración. JavaScript de pruebas y herramientas usa el mismo criterio.

El parser de plantillas de Angular cuenta elementos, segmentos de texto significativo o interpolado, bloques de iteración, ramas condicionales o casos y declaración `doctype`. Las 84 unidades del formulario comprenden 48 elementos, 25 segmentos de texto, 4 iteraciones, 4 ramas condicionales y 3 casos. PostCSS 8.5.34 contó 58 declaraciones, 21 reglas y 1 regla `@media` del formulario. El tamaño de la página de verificación incluye su plantilla y sus estilos en línea.

## C18 Registro de defectos

| ID | Alcance | Descripción | Tipo Humphrey | Inyección probable | Eliminación | Corrección y resultado | Minutos |
|---|---|---|---|---|---|---|---:|
| HU13-D01 | Infraestructura de pruebas | Node descubrió el archivo `test-payment-browser.mjs` durante la suite ordinaria e intentó iniciar Chromium sin su ejecutable configurado. Los 29 casos de Node pasaron, pero esa ejecución marcó un fallo adicional. | 100 Environment | Codificación de pruebas | Pruebas de regresión | Se renombró el archivo a `verify-payment-browser.mjs` y se mantuvo la invocación explícita. La suite pasó con 29 aprobadas y Brave pasó por separado. | 0,0478 medidos para aplicar el cambio y reverificar en paralelo |

El tiempo medido empieza al aplicar la corrección y excluye la detección y el diagnóstico anteriores. Las ejecuciones finales no muestran defectos abiertos de producto en el alcance verificado. Se observó una incidencia de soporte de pruebas y ningún defecto de producto confirmado. [Clasificación de Humphrey, SEI](https://www.sei.cmu.edu/documents/1166/1997_005_001_16565.pdf#page=26)

## C37 Reporte de pruebas

`npm test` compiló el proyecto y reportó **29 aprobadas y 0 fallidas**. La prueba de navegador usa un contexto aislado y se ejecuta aparte con el servidor iniciado:

```sh
BROWSER_EXECUTABLE=/usr/bin/brave-browser npm run test:payment-browser
```

Se puede indicar otro ejecutable Chromium compatible y configurar `BROWSER_BASE_URL` para otro origen de prueba.

| ID | Caso | Esperado | Obtenido | Estado |
|---|---|---|---|---|
| HU13-T01 | Consultar métodos | Tarjeta, Bre-B y Bancolombia. | Los tres métodos, identificadores y nombres correctos. | Aprobado |
| HU13-T02 | Registrar tarjeta | Identificador y tres registros relacionados. Conservar cuatro dígitos y cuotas. | Relaciones comprobadas tras reinstanciar el servicio. PAN, CVV y fecha ausentes. | Aprobado |
| HU13-T03 | Registrar Bre-B | Aceptar celular, correo y documento de demostración. | Tres identificadores distintos. Ninguna llave se guardó. | Aprobado |
| HU13-T04 | Registrar Bancolombia | Admitir el documento de demostración con tipo válido. | Se consultó el método por identificador y se verificó que los datos del documento quedaron fuera. | Aprobado |
| HU13-T05 | Validar solicitud | Rechazar método ausente, desconocido, campos incompletos o valores fuera de la demostración. | Se rechazaron los casos probados y el almacenamiento quedó vacío. | Aprobado |
| HU13-T06 | Validar expiración | Aceptar el mes vigente y futuros con formato MM/AA. | Se rechazaron el mes pasado y el formato inválido. | Aprobado |
| HU13-T07 | Fallo en segunda inserción | Conservar la instantánea anterior. | Una clave duplicada en pagador rechazó toda la transacción. | Aprobado |
| HU13-T08 | Fallo de almacenamiento | Propagar el error y permitir reintentar sin escrituras parciales. | Tras el fallo no hubo registros. El reintento guardó los tres. | Aprobado |
| HU13-B01 | Selección y formulario | Bloquear el avance sin selección y con campos inválidos. Cambiar el formulario y limpiar sus datos. | Brave verificó los controles, el aviso de simulación, la limpieza de PAN, CVV y llave y una vista de 390 px sin desbordamiento. | Aprobado |
| HU13-B02 | Registro y recarga | Registrar los tres métodos, devolver identificadores, recuperar tras un fallo y persistir datos sanitizados. | Brave comprobó nueve registros relacionados tras recargar, verificó la recuperación y confirmó que la colección de pedidos seguía vacía. | Aprobado |
| DP01-R | Regresión DP-01 | Mantener las garantías de CRUD e integridad. | 15 pruebas y subpruebas aprobadas. | Aprobado |
| HU06-R | Regresión HU-06 | Conservar búsqueda, filtros, órdenes y contadores. | 6 pruebas aprobadas, incluida la integración con el catálogo original. | Aprobado |

## C16 Registro de tiempo

Los valores corresponden al agente. Las ventanas de actividad se miden entre hitos con reloj de pared e incluyen las esperas dentro de ese intervalo. Las duraciones de comandos se midieron por separado con reloj monotónico. No hay registro de esfuerzo humano.

| Fase | Tiempo disponible del agente (min) | Esfuerzo humano |
|---|---:|---|
| Planificación e inspección inicial | 0,257 de ventana observada, 13:55:41,354 a 13:55:56,758 | Sin registro |
| Diseño | 0,654 de ventana observada, hasta 13:56:35,975 | Sin registro |
| Codificación de producto | 1,154 de ventana observada, hasta el primer build a las 13:57:45,216. La elaboración posterior de pruebas y los ajustes no tienen un intervalo exclusivo completo. | Sin registro |
| Compilación | 0,0590 en una corrida aislada de `npm run build:browser` | Sin registro |
| Pruebas | 0,0257 para la reverificación en Brave. `npm test` tomó 0,0478 e incluye su propia compilación. Se ejecutaron en paralelo. | Sin registro |
| Postmortem | 2,102 de ventana observada, 13:59:49,368 a 14:01:55,489, desde el primer conteo hasta la verificación del informe y del arranque. Incluye pruebas y el ajuste del soporte de pruebas. | Sin registro |
| Total | No determinable por fases. Las ejecuciones paralelas e incluidas no se suman. | No determinable |

## C27 Desviaciones y mejoras de estimación

El contrato de entrada, el catálogo de demostración y los validadores compartidos explican **60 LOC** de las **100** asignadas a la fila del controlador. El formulario añadió un estado reactivo por método, limpieza, ayuda de ejemplo y gestión de espera y errores. El servicio y el repositorio quedaron por debajo de su estimación al reutilizar validadores y una sola transacción de DP-01. Los estilos incluyen variantes seleccionadas, disposición adaptable y controles de los tres métodos.

Para futuras estimaciones PROBE conviene medir por separado los contratos y reglas compartidos, los formularios condicionales y el mecanismo de demostración. Registrar las pruebas de Node y de navegador como tareas independientes permite estimar su esfuerzo y distinguir incidencias de producto de incidencias de soporte. Usar las mismas unidades de HTML y CSS antes y después de implementar evita atribuir al alcance las diferencias del criterio de conteo.

## Revisión de defectos posterior a la implementación

Se ampliaron las pruebas antes de modificar el producto. En esa ejecución, Node aprobó 31 pruebas y subpruebas. El flujo de Brave reprodujo los dos defectos descritos abajo. La prueba continuó hasta comprobar el contenido persistido y reunió los resultados de ambas reproducciones en una sola aserción.

### C18 Defectos de producto confirmados

| Campo | HU13-D02 | HU13-D03 |
|---|---|---|
| Descripción | La confirmación anterior seguía visible tras cambiar el método o al fallar un intento nuevo, incluso con el mismo método. | Una tarjeta podía vencer mientras el formulario permanecía abierto. Tras rechazar el registro, el formulario mantenía habilitado «Continuar» por conservar la validez calculada antes del vencimiento. |
| Proxy afectado | HU-13-P04 Gestión de métodos de pago | HU-13-P04 Gestión de métodos de pago |
| Archivo y método | `payment-form.component.ts`, suscripción a cambios de método y `continue()`. `payment-demo.ts`, enlace del resultado. | `payment-form.component.ts`, `continue()`. |
| Tipo según Humphrey | 80 Function, lógica de estado de interfaz | 60 Checking, validación insuficiente de un dato dependiente del tiempo |
| Fase probable de inyección | Codificación | Codificación |
| Fase de detección | Revisión y pruebas de navegador | Pruebas de navegador con reloj controlado |
| Fase de eliminación | Pruebas, tras el ajuste y la reverificación | Pruebas, tras el ajuste y la reverificación |
| Resultado antes de la corrección | Brave vio el identificador anterior al cambiar de método y junto a dos errores de registro. La persistencia conservó solo los éxitos reales. | Con el formulario abierto del 31 de enero al 1 de febrero, el controlador rechazó el vencimiento de enero, pero el botón siguió habilitado. No se creó un registro. |
| Corrección realizada | El componente emite un evento de reinicio al cambiar el método e iniciar un registro. El consumidor limpia al recibirlo. El evento que comunica un registro exitoso se conserva. | Se recalcula la validez del vencimiento antes de enviar el registro. Un vencimiento inválido marca el control como editado para mostrar la ayuda del formulario y deshabilita el botón hasta que se corrija. |
| Tiempo de análisis y corrección | Análisis sin cronometraje individual. Aplicación automatizada del cambio inferior a 0,001 min. Verificación compartida con D03. | Análisis sin cronometraje individual. Aplicación automatizada del cambio inferior a 0,001 min. Verificación compartida con D02. |
| Resultado después de la corrección | La confirmación desapareció en los tres escenarios. Un reintento válido emitió un identificador nuevo. | La interfaz mostró la validación y bloqueó el reintento con la fecha expirada. La instantánea no cambió. |
| Estado | Cerrado y verificado | Cerrado y verificado |

La reverificación compartida del agente tomó **0,0479 min** para `npm test` y **0,0505 min** para Brave, ejecutados en secuencia. Las duraciones de aplicación corresponden solo a la escritura automatizada. No hay una medición de esfuerzo humano ni un total completo por defecto. [Clasificación de Humphrey, SEI](https://www.sei.cmu.edu/documents/1166/1997_005_001_16565.pdf#page=26)

### C37 Matriz antes y después de los ajustes

| ID de revisión | Caso | Esperado | Antes | Después y estado |
|---|---|---|---|---|
| R01 | Tarjeta con número inválido o de tipo incorrecto, vencimiento mal formado o pasado, CVV inválido, cuota no permitida o titular vacío | Bloquear en la interfaz cuando aplica y rechazar en el controlador. No guardar registros. | Se rechazaron los casos probados. | Mismo resultado. Aprobado. |
| R02 | Persistencia de tarjeta | Conservar cuatro dígitos y cuotas, sin PAN completo, fecha ni CVV. | La instantánea omitió los datos descartados. | Mismo resultado. Aprobado. |
| R03 | Bre-B con llave vacía, errónea o de tipo no soportado | Aceptar los tres ejemplos válidos, rechazar los demás y descartar la llave. | Los tres ejemplos se registraron y las entradas inválidas se rechazaron sin guardar la llave. | Mismo resultado. Aprobado. |
| R04 | Bancolombia con tipo inválido o ausente, documento vacío, no numérico o de tipo incorrecto | Rechazar sin escribir. Para el ejemplo válido, descartar el documento. | Rechazos y descarte de datos comprobados. | Mismo resultado. Aprobado. |
| R05 | Método ausente o desconocido. Controles al cambiar de método | Bloquear el formulario y rechazar en la API cuando corresponda. Limpiar los campos del método anterior. | El método era obligatorio, se rechazaron métodos desconocidos y se limpiaron los campos. La confirmación anterior permanecía. | Los campos y la confirmación anterior se limpian. Aprobado. |
| R06 | Doble envío con Web Lock retenido | Una sola transacción en curso y un solo método registrado al liberar el bloqueo. | Un método registrado. | Mismo resultado. Aprobado. |
| R07 | Nuevo intento fallido después de un éxito, con método distinto o igual | Mostrar solo el estado del intento actual. Mantener la instantánea y permitir un reintento válido. | Mensajes de éxito anterior y error simultáneos. Los datos quedaron intactos. | Solo se mostró el error. El éxito reapareció con un identificador nuevo al reintentar. Aprobado. |
| R08 | Vencimiento durante una sesión abierta | Mostrar la validación y bloquear otro envío con esa fecha. | El controlador rechazó el vencimiento. La interfaz permitía reintentar sin corregirlo. | El formulario recalcula la vigencia antes de enviar y bloquea el reintento. Aprobado. |
| R09 | Duplicados, referencias y escrituras parciales | Identificadores distintos por registro independiente. Rechazar claves repetidas, relaciones cruzadas y fallos de guardado sin confirmar parte del conjunto. | Las altas válidas obtuvieron identificadores distintos. Los fallos dejaron la instantánea intacta. | Mismo resultado. Aprobado. |
| R10 | Recarga | Conservar todos los registros de pago y sus relaciones. | Tres métodos y seis entidades dependientes al recargar. | Mismo resultado. Aprobado. |
| DP01-R | Regresión DP-01 | Mantener CRUD, unicidad e integridad. | 15 pruebas y subpruebas aprobadas. | 15 aprobadas. |
| HU06-R | Regresión HU-06 | Mantener búsqueda y filtros. | 6 pruebas aprobadas. | 6 aprobadas. |

Comandos ejecutados. `npm test` quedó en **31 aprobadas y 0 fallidas** tanto antes como después, con **10 casos de HU-13**, **15 pruebas y subpruebas de DP-01** y **6 casos de HU-06**. El flujo independiente de Brave, `BROWSER_EXECUTABLE=/usr/bin/brave-browser npm run test:payment-browser`, falló antes por las dos condiciones reproducidas y aprobó después.
