# Guía de diseño de AURA LATAM

Esta guía define la dirección visual para el rediseño de la tienda web QuickUI. La secuencia de trabajo, los módulos y las pruebas de aceptación están en la [guía de implementación](docs/GUIA_REDISENO_FRONTEND.md).

## Lectura de los adjuntos

| Referencia | Rasgo visual | Aplicación en AURA |
| --- | --- | --- |
| 1 | Portada carbón, imagen en primer plano, navegación contenida y escala tipográfica amplia. | Abrir con una foto original de la colección y una llamada directa al catálogo. |
| 2 | Superficies claras, composición asimétrica, fotografía contextual y tarjetas blancas con siluetas aisladas. | Usar gris niebla para la página, blanco para las fichas y un bloque editorial de prendas en uso. |
| 3 | Alternancia del carbón y las fichas blancas, con azul reservado para el estado activo. | Usar carbón en la apertura y en una sección editorial opcional. Reservar el azul para acciones, selección y foco. |
| 4 | Ritmo entre grandes planos fotográficos, textos cortos y una selección horizontal de productos. | Dar aire entre secciones y agrupar las prendas destacadas en una fila navegable. |
| 5 y 6 | Muestras de Zona Pro y de cuatro colores base. | Adoptar los cuatro colores y una tipografía geométrica. Confirmar los archivos y el permiso de uso de Zona Pro antes de incorporarla. |

Los adjuntos se usan como referencias visuales. «DOM.», los nombres de dispositivos, los textos promocionales, las tiendas de apps y los controles que aparecen dentro de los mockups son contenido ilustrativo de las imágenes. La identidad, el contenido y las acciones de la tienda se toman de AURA LATAM y de su catálogo.

## Dirección visual

Inicio debe sentirse como el escaparate de una colección. Una imagen grande muestra la silueta y el material de la prenda. En el primer vistazo se leen la colección y el botón **Explorar catálogo**. Al bajar aparecen la explicación editorial, la selección de prendas y los accesos a envíos y rastreo. El catálogo y las pantallas de compra usan superficies claras y densidad suficiente para comparar prendas, variantes, costos y estados.

La composición de escritorio usa doce columnas, con el título y la acción en las primeras cinco y la fotografía en las siete restantes. El encuadre de campaña puede rebasar la cuadrícula dentro de su propio bloque. Un detalle tipográfico de gran escala puede acompañar la imagen si ya existe un nombre de colección que lo justifique. Será decorativo para tecnologías de asistencia y quedará detrás de la fotografía y el texto principal. La navegación se integra a la portada, con la identidad AURA como ancla y búsqueda, moneda y bolsa agrupadas.

El contraste entre portada carbón y catálogo claro define la experiencia inicial. Un bloque editorial puede volver al carbón cuando la fotografía lo sostenga. La versión clara de las referencias sirve para las pantallas operativas. El cambio de sección sucede al desplazarse y la transición visual se apoya en color, espacio y encuadre.

## Color y superficies

Los cuatro primeros valores provienen de las muestras 5 y 6. Los demás se proponen para cubrir texto, foco y estados con suficiente contraste.

| Token | Valor | Uso |
| --- | --- | --- |
| Carbón | `#141414` | Fondo de portada y texto principal en superficies claras. |
| Azul | `#0B6AF8` | Fondo de acción principal con texto blanco, indicadores activos y foco en fondo claro. |
| Niebla | `#F1F3F2` | Fondo de catálogo, cesta y pantallas operativas. |
| Blanco | `#FFFFFF` | Tarjetas, campos y texto principal en carbón. |
| Azul de texto | `#0956CF` | Enlaces y acciones de texto en niebla, además del fondo de la acción principal al pasar el puntero. |
| Azul claro | `#72AAFF` | Enlaces e indicador de foco sobre carbón. |
| Texto secundario en claro | `#4E5559` | Descripciones, metadatos y ayuda. |
| Texto secundario en carbón | `#B8BEC1` | Descripciones de la portada. |
| Contorno de control | `#777F85` | Límites visibles de campos y controles. |
| Error, éxito y aviso | `#A32630`, `#186342`, `#834F12` | Texto e iconos para estados en blanco o niebla. Cada estado lleva una etiqueta. |

El blanco sobre el azul base alcanza aproximadamente **4.74:1**. El azul base sobre niebla da **4.25:1** y sobre carbón **3.89:1**, por lo que el texto pequeño usa las variantes de azul de la tabla. La meta es **4.5:1** para texto normal y **3:1** para texto grande y límites funcionales. Las zonas fotográficas que lleven texto tendrán fondo sólido o degradado localizado, medido sobre sus recortes reales. La separación entre secciones se logra con espacio y superficies planas. Las sombras suaves se reservan para elementos superpuestos.

## Tipografía, espaciado y composición adaptable

Zona Pro es la referencia tipográfica. La primera opción de implementación usa **Outfit** en títulos y **DM Sans** en lectura y controles, fuentes que ya figuran en los estilos del proyecto. Si se incorpora Zona Pro, se debe probar en portada, precios y controles antes de sustituirlas. Verificar `ñ`, acentos, signos `¿?` y `¡!`, textos largos y cifras con separadores locales.

| Elemento | Ancho amplio | Ancho estrecho |
| --- | --- | --- |
| Título de portada | 60–88 px, peso 600, interlínea 0.98–1.08 | 38–52 px, peso 600 |
| Título de sección o página | 32–48 px, peso 600 | 28–36 px |
| Nombre de producto | 17–20 px, peso 600 | 16–18 px |
| Cuerpo y etiquetas | 16–18 px de cuerpo con interlínea 1.5, 14 px para etiquetas | 16 px de cuerpo, 14 px para etiquetas |

- Contenedor de hasta `1440px`, márgenes laterales de `24–72px` en escritorio y `16–20px` en móvil. Separar secciones principales con `64–120px` en escritorio y `40–64px` en móvil. Usar una escala común de `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 / 96px`.
- A partir de `1024px`, portada de dos columnas y catálogo de tres o cuatro columnas según el ancho útil. Entre `768px` y `1023px`, agrupar la navegación y mantener dos o tres columnas de producto. Por debajo de `768px`, apilar portada, fotografía y texto de apoyo, con dos tarjetas por fila cuando quepan y una cuando lo exija el contenido.
- Mantener los destinos principales visibles en la navegación inferior móvil. La barra superior conserva búsqueda, moneda y bolsa. En ficha y compra, dar prioridad a volver y continuar, con espacio para el área segura del dispositivo y el teclado.
- Radios entre `8px` y `12px` para tarjetas y campos. Reservar las cápsulas para acciones breves y filtros. Usar cifras tabulares para totales y cuenta regresiva cuando la fuente lo permita.

## Pantallas y componentes

| Pantalla | Composición y comportamiento |
| --- | --- |
| Inicio | Portada asimétrica con campaña y una acción principal. Bloque editorial a dos columnas y carril de prendas destacadas con desplazamiento manual, botones anterior y siguiente y acceso al catálogo completo. Mostrar las condiciones de envío donde ayuden a decidir. |
| Catálogo y Deseos | Grilla fotográfica sobre niebla. Búsqueda, categoría, filtros y ordenación arriba del catálogo. Presentar nombre y precio juntos, tallas o stock si ayudan a decidir y el favorito como control separado de la ficha. Los estados vacíos proponen una acción concreta. |
| Ficha y selección de variante | Galería a la izquierda y datos de compra a la derecha en escritorio. En móvil, foto seguida de nombre, precio, opciones y acción. Talla y color con etiqueta, estado seleccionado y agotado legible. Mantener galería, guía de tallas, composición y reseñas. |
| Cesta, checkout y confirmación | Formulario y resumen en escritorio, una columna en móvil. Identificar el total en MXN, las estimaciones y los avisos DAP junto al importe correspondiente. Mostrar reserva, pago pendiente, rechazo, cancelación y revisión con mensajes y acciones adecuados a cada estado. |
| Mis compras y Rastreo | Lista de pedidos con número, estado y siguiente acción. En rastreo, formulario simple y línea de tiempo legible. Estados de verificación y de pago visibles incluso sin color. |
| Administración | Superficies claras, navegación de operaciones y densidad suficiente para leer tablas y formularios. Reutilizar los controles visuales y mantener la operativa diferenciada del escaparate. |

La tarjeta comparte imagen, nombre, precio y favorito entre Inicio, Catálogo y Deseos. Abrir ficha, marcar favorito y comprar son controles separados con nombre accesible. En filtros seleccionables usar estado programático además de color. En diálogos, mantener el foco dentro, cerrar con `Escape` cuando aplique y devolver el foco al control de apertura. En navegación, exponer el destino activo, permitir saltar al contenido y evitar que barras fijas oculten el foco. Los controles táctiles tendrán al menos `44 × 44px`.

## Renovación de fotografías

| Uso | Dirección fotográfica | Tratamiento |
| --- | --- | --- |
| Portada y bloque editorial | Fotos de campaña de la colección, con encuadre de cuerpo o detalle de la prenda, luz lateral suave y un fondo limpio. | Composición horizontal para portada amplia y recorte móvil dedicado. Dejar margen alrededor del sujeto. El título y la acción siguen como HTML. |
| Tarjetas de producto | Foto frontal de la prenda sobre blanco o gris muy claro, a escala visual consistente por categoría. | Proporción `4:5`, prenda completa y margen suficiente en cada borde. Sombras naturales suaves y sin texto incrustado. |
| Galería de ficha | Foto frontal, ángulo posterior o lateral y detalle del tejido o acabado, cuando exista material. | Orden coherente. Permitir ampliar el detalle. En la vista completa, contener la prenda dentro del marco. |
| Cesta y pedidos | Miniatura que corresponda a la prenda recibida del catálogo o a la foto guardada en el pedido. | Marco fijo, recorte predecible y estado de reemplazo si falla la imagen. |

Usar fotos propias o autorizadas para las referencias comercializadas. Si se crean imágenes de campaña con IA, validar el material, el color, el corte y los acabados contra la prenda antes de publicarlas como representación de un producto. Registrar por `productId` la portada, la secuencia de galería y el origen de cada foto. Una foto de campaña puede comunicar el ambiente general de la colección cuando su relación con una prenda concreta sea solo ilustrativa. Describir las imágenes informativas en español y usar `alt=""` cuando la foto sea decorativa o su información ya esté en el mismo control.

## Movimiento e interacción

| Interacción | Movimiento previsto | Duración |
| --- | --- | --- |
| Botón, favorito o filtro | Cambio breve de fondo, contorno o color. Respuesta inmediata del estado accesible. | `120–160ms` |
| Tarjeta o foto al apuntar | Desplazamiento máximo de `2px` o ampliación de la foto hasta `1.025` dentro del marco. Aplicar en dispositivos con puntero fino que permiten `hover`. | `160–220ms` |
| Entrada de portada | Entrada única con opacidad y hasta `12px` de desplazamiento de la fotografía. Encabezado y acción disponibles desde el primer render. | `280–360ms` |
| Diálogo o panel de filtros | Opacidad en el fondo y desplazamiento corto del panel. Gestionar el foco al abrir y cerrar. | `180–240ms` |
| Galería o carril de destacados | Desplazamiento manual y ajuste a la tarjeta. Mantener visible el foco y el estado de ambos botones. | Según el desplazamiento nativo |

Usar `cubic-bezier(0.22, 1, 0.36, 1)` para entradas y `ease-out` para respuestas cortas. Priorizar `opacity` y `transform`. Con `prefers-reduced-motion: reduce`, mostrar el estado final de inmediato, desactivar desplazamiento suave y mantener toda la funcionalidad. Los cambios de carga, error, reserva y pago se comunican por texto desde que ocurre el cambio. El carril y la galería avanzan por interacción del usuario.
