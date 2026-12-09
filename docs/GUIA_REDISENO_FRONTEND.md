# Guía de implementación del rediseño de QuickUI

El trabajo se organiza en entregas pequeñas que puedan verificarse y revertirse. La [guía de diseño](../DESIGN.md) define la composición, los tokens, la fotografía y el movimiento. Para levantar los servicios locales y configurar PayPal Sandbox, usar el [README](../README.md).

## 1. Punto de partida

| Ubicación actual | Responsabilidad y motivo de la separación |
| --- | --- |
| [`src/App.tsx`](../src/App.tsx) | Decide la vista local, carga catálogo y ficha, controla sesión y cesta, recupera pagos, gestiona favoritos y muestra diálogos. También contiene el HTML de Deseos. Es el principal punto de acoplamiento. |
| [`src/components`](../src/components) | Aloja todas las pantallas y el armazón de navegación. Inicio, Catálogo y Deseos repiten variantes de la tarjeta. Checkout mezcla formulario, cotización, estado de reserva y resumen. |
| [`src/index.css`](../src/index.css) | Concentra los tokens de Tailwind 4, estilos base y utilidades del diseño anterior. Es la entrada global desde `src/main.tsx`. |
| [`src/data`](../src/data), [`src/types`](../src/types) y [`src/utils/pricing.ts`](../src/utils/pricing.ts) | Clientes API, tipos compartidos y formateo. El catálogo servido se obtiene de la API. La cotización y el estado de pago provienen del backend. |

El proyecto ya usa React, TypeScript, Vite, Tailwind, Lucide y Motion. La navegación pública se modela en `App.tsx` con `AppView` y `NavTab`. La migración puede avanzar con esa navegación y sin incorporar un router o un almacén global. Registrar antes de empezar los flujos que funcionan en el entorno de prueba y cualquier fallo previo para distinguir regresiones del rediseño. El árbol de trabajo ya contiene cambios del producto en curso y es la base para las extracciones.

## 2. Estructura propuesta

```text
src/
  app/                         Composición, navegación, armazón y diálogos globales
    StorefrontApp.tsx
    useStorefrontNavigation.ts
  features/
    storefront/               Inicio, portada de campaña y destacados
    catalog/                  Catálogo, búsqueda, filtros y tarjetas
    product/                  Ficha, galería, variantes y reseñas
    wishlist/                 Pantalla y acciones de favoritos
    buyer/                    Sesión, acceso, verificación y Mis compras
    cart/                     Carga y mutaciones de cesta por SKU
    checkout/                 Dirección, cotización, reserva y resumen
    payment/                  Retorno de PayPal, seguimiento y confirmación
    tracking/                 Consulta histórica y línea de tiempo
    admin/                    Sesión y pantallas administrativas
  ui/                         Primitivas compartidas y accesibles
  styles/                     Tokens, base y movimiento
  data/                       Clientes de la API y datos de desarrollo
  types/                      Contratos compartidos
  utils/                      Formato y cálculos auxiliares existentes
  App.tsx                     Punto de entrada de compatibilidad
  index.css                   Entrada de Tailwind e importación de estilos
```

- Agrupar por flujo. Cada módulo conserva cerca la pantalla, sus componentes internos y los hooks que realmente necesite. Crear subcarpetas adicionales cuando el número de archivos dificulte la navegación.
- `app` coordina vistas y pasa acciones tipadas a las pantallas. Las pantallas consumen el estado de sus módulos y los clientes existentes en `data`. `ui` recibe texto, estado y callbacks mediante props. Puede depender de estilos y recursos visuales compartidos.
- Compartir el componente de negocio `ProductCard` desde Catálogo con Inicio y Deseos. Compartir la presentación de la selección de talla y color desde Producto con el selector rápido. La confirmación de pago recibe datos y acciones del controlador de pago. Evitar que un flujo importe componentes internos de otro para coordinar transiciones.
- Usar componentes de alcance reducido como `Button`, `IconButton`, `Dialog`, `Field`, `StatusMessage` y `ProductImage` al migrar sus primeros consumidores. Separar fragmentos cuando encapsulen un comportamiento, tengan reutilización real o permitan leer una pantalla sin seguir lógica ajena al flujo.

### Propiedad del estado

| Módulo | Dueño del estado y contrato de transferencia |
| --- | --- |
| Navegación | Vista, origen de ficha y cesta, solicitud de foco para búsqueda y categoría de entrada. Derivar la pestaña activa de la vista cuando sea posible. Resolver el retorno de pago antes de seleccionar la vista inicial. Pasar la categoría elegida en Inicio a `CatalogScreen`, que ya admite `initialCategory` y actualmente no lo recibe de ese acceso. |
| Catálogo y Producto | Búsqueda, filtros y ordenación en Catálogo. Carga abortable de producto, variantes y reseñas asociada al ID de ficha. Selección de variante y foto activa cerca de la interfaz correspondiente. Al volver desde una ficha, recuperar el contexto de exploración y un foco útil. |
| Comprador y Cesta | Comprador gestiona sesión y la acción pendiente tras iniciar sesión. Cesta gestiona lista, estados de carga y escritura, y revisiones por cuenta. Al cambiar de cuenta, invalidar respuestas anteriores y reiniciar cesta y borrador. Evitar que una respuesta fuera de orden reintroduzca datos de otra sesión. |
| Checkout | Borrador y cotización vinculados a la cuenta y a los datos enviados. Mantener las reglas existentes de validación por país, cambios de inventario, nueva aceptación de precio y prevención de solicitudes duplicadas. |
| Pago | Un controlador es dueño del retorno, sondeo, cancelación de solicitudes, temporizador y recuperación. Mantener las claves de almacenamiento de `checkoutApi.ts`, el formato de acceso y la limpieza del retorno. Actualizar la cesta cuando el pago haya sido acreditado en el servidor. |
| Preferencias de tienda | Moneda visible disponible en las pantallas que muestran precios. Mantener favoritos por `productId` con el ciclo de vida actual mientras se migra la UI. El backend determina el importe cobrado y los costos cotizados. |

## 3. Orden de implementación

### Fase 0 · Levantar una línea base

1. Ejecutar `npm ci`, `npm run dev` y el entorno local descrito en el README. Usar una base de pruebas para validar los flujos con escrituras.
2. Registrar capturas de Inicio, Catálogo, Ficha, Cesta y Confirmación en móvil y escritorio. Anotar los problemas previos que afecten a las pruebas. Registrar el comportamiento de búsqueda, selección de variantes, acceso, PayPal y administración.
3. Ejecutar `npm run lint`, `npm test` y `npm run build` y registrar el resultado. El script `test` actual cubre precios y el cliente de checkout. Complementarlo con las pruebas de flujo de la sección 5.

### Fase 1 · Separar el armazón de los flujos

1. Mantener el punto de arranque de `App.tsx` y la detección temprana de retorno de PayPal. Extraer navegación, encabezado, navegación inferior y notificaciones. Controlar restauración de foco, posición de desplazamiento y altura de barras desde el armazón.
2. Mover Deseos fuera de `App.tsx`. Extraer lectura de catálogo y ficha con sus estados y cancelación de peticiones. Verificar foco de búsqueda al cargar el catálogo, navegación por categoría y vuelta desde ficha.
3. Extraer la sesión y cesta sin cambiar endpoints ni esquema de SKU. Preservar la acción pendiente de acceso, las revisiones de cuenta, la protección de escritura y el refresco posterior al pago.
4. Extraer el controlador de retorno y recuperación conservando las llamadas, las claves de `sessionStorage` y la limpieza de efectos. Conectar Cesta, Checkout, Confirmación y Mis compras por callbacks tipados. Repetir las pruebas de pago antes de cambiar su composición visual.

### Fase 2 · Fundaciones y escaparate

1. Trasladar los tokens semánticos a `styles/tokens.css`. Mantener `src/index.css` como entrada única de Tailwind y exponer los tokens a sus utilidades con `@theme`, usando `@theme inline` cuando el token apunte a una variable contextual. Aplicar las variantes carbón y niebla en el contenedor o la sección correspondiente. Retirar utilidades del diseño anterior después de migrar sus usos.
2. Implementar primitivas con foco visible, estados de carga, contraste y objetivos táctiles. Usar Lucide como familia común de iconos en los componentes migrados. Reservar espacio para imágenes y cargas desde el primer render.
3. Rediseñar Inicio con portada editorial, destacados y accesos útiles. El estado de carga o error se aplica a las secciones dependientes del catálogo para que la portada y sus acciones puedan renderizarse por separado. Montar el carril como lista con `scroll-snap` y botones, y ofrecer la grilla completa desde el catálogo.
4. Integrar la tarjeta común en Catálogo y Deseos. En la ficha y el selector rápido, mostrar las combinaciones reales de talla y color. Resolver disponibilidad con los datos de la API y conservar una validación al añadir al carrito. Verificar que el filtro de tallas derive del catálogo y que un producto o una combinación agotada se indique con texto.
5. Implementar las animaciones de la guía con CSS para interacciones de control y desplazamiento. Usar `motion/react` donde aporte gestión de salida, por ejemplo en el panel de filtros. Evitar aplicar una transición con `key` a todo el árbol de la tienda, ya que desmontaría formularios, gestión de foco y efectos. Aplicar la preferencia de movimiento reducido tanto al CSS como a cualquier desplazamiento iniciado por JavaScript.

### Fase 3 · Compra, cuenta y administración

1. Dividir `CheckoutScreen` en líneas de cesta, formulario de entrega, desglose de cotización y acción de continuar. Mantener unido el controlador de cotización y reserva, incluida la aceptación explícita de una cotización modificada.
2. Rediseñar Confirmación, Mis compras, Rastreo y acceso de comprador. Usar mensajes y acciones apropiados para consulta en curso, rechazo, cancelación, vencimiento y revisión. El retorno de la pasarela inicia la consulta y la pantalla presenta el estado que confirme el backend.
3. Aplicar el sistema visual a Administración, con módulos para resumen, pedidos, inventario, reseñas, tarifas y conciliación. Conservar la sesión administrativa y su cliente actual, incluido CSRF. Verificar atajos de navegación, paginación y guardado.

### Fase 4 · Integrar fotografías y cerrar la migración

El trabajo fotográfico puede comenzar en paralelo con las fases 1 y 2. Publicar el lote de imágenes después de comprobar la correspondencia con el catálogo activo y verificar las nuevas tarjetas y la galería con fotos representativas.

1. Preparar un manifiesto de trabajo por `productId` con URLs anteriores, portada nueva, galería ordenada, origen, autorización y estado de revisión. Usar nombres versionados sin depender de nombres de campaña ni de posiciones en una lista. Revisar color, corte y acabado contra la prenda real.
2. Exportar WebP en anchos sugeridos de `320 / 640 / 960px` para tarjetas y `960 / 1440 / 1920px` para portada, ajustados al tamaño real de cada fuente. Crear un recorte móvil de portada. Como presupuesto inicial usar un máximo de `250 KB` para el archivo de portada servido en móvil y `100 KB` por tarjeta en el tamaño móvil. Reservar dimensiones y proporción. Cargar la portada con prioridad si es la imagen principal, diferir imágenes inferiores y usar `srcset` y `sizes` cuando se disponga de variantes conocidas. Mantener el `src` existente para URLs antiguas o externas sin variantes.
3. Servir fotos versionadas en una ruta del mismo origen como `public/assets/catalog/` y `public/assets/editorial/` si se entregan con el frontend. Vite sirve `public/` en la raíz y lo copia a `dist/`. Si se usa un alojamiento persistente, revisar el origen de imágenes permitido por la [configuración de Nginx](../deploy/nginx/quickui.conf). Comprobar solicitudes HTTPS, tipos MIME, caché y respuesta de imágenes ausentes. El componente muestra una alternativa neutra y mantiene el nombre del producto visible cuando falla la carga.
4. Cambiar las URLs del catálogo activo a través de Inventario o del cliente administrativo existente. El contrato sigue siendo `Product.images: string[]`, con la portada en primera posición. Al usar la API, partir de la ficha vigente y verificar el diff antes de guardar para evitar sobrescribir otras ediciones. Conservar IDs, stock, SKU, atributos, precios y el estado de publicación. Hacer una prueba con una ficha, después actualizar por lotes y volver a leer el catálogo. Guardar las URLs anteriores para revertir solo el campo `images` si hace falta.
5. Actualizar la fuente de imágenes de ejemplo en [`src/data/mockData.ts`](../src/data/mockData.ts) y regenerar [`dev-catalog.json`](../backend/src/main/resources/catalog/dev-catalog.json) con `node --import tsx backend/dynamodb/generate-demo.ts`. La carga `dev` inserta claves que faltan. Para ver fotos nuevas en un catálogo de desarrollo ya inicializado, actualizar sus fichas por la vía administrativa. Revisar el diff del demo para detectar cambios de datos ajenos a fotografías.
6. Verificar fotos en Inicio, Catálogo, Deseos, Ficha y Cesta. Mantener las URLs anteriores disponibles mientras existan referencias históricas o versiones desplegadas que puedan consultarlas. Probar mezcla de URLs nuevas, antiguas e imágenes ausentes antes de retirar los estilos y recursos del escaparate anterior.

## 4. Contratos funcionales durante la migración

- **Catálogo.** Mantener categorías y filtros dinámicos, estados de carga, vacío, error y reintento, disponibilidad real, precios y reseñas. Los componentes de presentación reciben datos tipados de los clientes de la API.
- **Compra.** Mantener cookies, CSRF, campos por destino, cotización, token de aceptación, idempotencia, protección contra el doble envío y estados de stock actualizado. El importe cobrado sigue en MXN. Las conversiones y el DAP se muestran con sus etiquetas de estimación.
- **Pago.** Cubrir navegación de vuelta, recarga, nueva pestaña con retorno válido y recuperación desde Mis compras. Conservar reintentos, limpieza del retorno y la reserva cuando corresponda. El temporizador se deriva del vencimiento del pedido. Evitar reiniciarlo con un montaje de UI.
- **Cuenta y operaciones.** Verificar inicio y cierre de sesión, correo pendiente de verificación, historial, rastreo por correo y número, y acceso al panel con sesión independiente. Probar cierre de sesión durante una carga de cesta y apertura de un detalle mientras se cancela una petición anterior.

## 5. Verificación y criterio de cierre

Ejecutar en cada entrega `npm run lint`, `npm test` y `npm run build`. Con la API local en ejecución, usar `node scripts/catalog-smoke.mjs` para revisar el catálogo persistido. Guardar las capturas de comparación y registrar en la revisión de cada entrega qué flujos se comprobaron.

| Revisión | Resultado exigido |
| --- | --- |
| Visual y adaptable | Capturas de las pantallas migradas a `320`, `390`, `768`, `1024` y `1440px`. Sin desbordamiento horizontal fuera del carril. Menús, acciones y totales visibles con texto largo y zoom al 200 %. |
| Teclado y lector de pantalla | Recorrer encabezado, búsqueda, tarjeta, selector, formulario y retorno de un diálogo. Foco visible y restaurado. Anuncio de errores, carga y confirmación. Contraste medido en ambos fondos y sobre fotos con texto. |
| Movimiento | Revisar la misma secuencia con y sin movimiento reducido. Navegación, galería, carril y paneles funcionan por teclado y tacto en ambos modos. Cambiar un filtro o cerrar un diálogo mantiene el contexto y el foco. |
| Catálogo y medios | Cargar una categoría desde Inicio, filtrar y regresar desde una ficha. Probar combinación disponible y agotada, fotos nuevas, URL rota y ficha antigua. Las tarjetas, el carril y la galería reservan el espacio de sus imágenes. |
| Cesta y checkout | Abrir como invitado, entrar y continuar la acción. Probar SKU válido, cantidad límite, cambio de cuenta, dirección incompleta, cotización modificada, conflicto de stock, reserva expirada y doble pulsación. |
| Pago y seguimiento | Probar aprobación, cancelación, rechazo, revisión y retorno interrumpido en Sandbox. Verificar confirmación tras recargar, actualización de cesta, Mis compras y Rastreo. |
| Administración | Probar inicio de sesión, edición de foto, inventario, tarifas, pedidos, reseñas y conciliación. Confirmar que una modificación de foto conserva la ficha y sus variantes. |

La migración termina cuando la matriz pasa en el entorno de prueba, las vistas comparten los componentes previstos, `App.tsx` queda como entrada de composición y el lote de fotografías publicado se comprobó en el catálogo servido. Separar la entrega visual de la actualización de URLs facilita revertir cada una. Si se revierte el despliegue, comprobar primero que las fotos referenciadas por el catálogo sigan disponibles para la versión anterior.
