# QuickUI · Guía de integración y despliegue

Revisión del 6 de diciembre de 2026. Alcance del MVP según el [PRD](docs/aistudio/PRD_1b94a245.md) y las [notas de AI Studio](docs/aistudio/AGENTS_579211c6.md). La arquitectura objetivo es **EC2 para React y Spring Boot, DynamoDB para catálogo y reseñas, y RDS MySQL para pedidos, pagos e inventario transaccional**. DynamoDB reemplaza el MongoDB que describen las notas.

El primer entregable debe ser una compra de invitado con catálogo persistido, reserva real de stock, pago de prueba confirmado por el servidor y rastreo por correo y número de pedido. El contrato público se basa en [los tipos del frontend](src/types/index.ts). Spring adapta sus modelos para conservar los campos, valores y pantallas que React ya utiliza.

## Estado verificado

Las observaciones de esta sección describen el diagnóstico previo a la implementación. El arranque del entorno y las rutas de prueba se mantienen en el [README](README.md#entorno-local).

### Frontend

- `npm run lint` pasó. Las cuatro pruebas de precios pasaron. Cubren umbral de envío, conversión, estimación DAP y generación de claves. La prueba de claves compara dos valores generados y la concurrencia todavía requiere una prueba con base de datos.
- `npm run build` generó `dist/`. El primer intento en el entorno aislado falló con `EPERM` en `realpath`. La compilación terminó correctamente al ejecutarla fuera de ese aislamiento.
- Inicio, catálogo, ficha, carrito, checkout, rastreo y panel están maquetados. [App.tsx](src/App.tsx) carga productos, reseñas y pedidos de muestra en React. El carrito trae una prenda precargada, el checkout trae datos de prueba y sus cambios se pierden al recargar.
- [CheckoutScreen.tsx](src/components/CheckoutScreen.tsx) usa un temporizador local, fabrica números de pedido, pagos y guías, y marca el resultado como `Pagado`. El [rastreo](src/components/OrderTrackingScreen.tsx) consulta el arreglo local. El [panel](src/components/AdminPanel.tsx) comienza autenticado y contiene acceso de demostración en el JavaScript.

### Backend

- Maven 3.9.11 compiló 35 fuentes desde una copia limpia con Java 21. `mvn test` terminó con `No tests to run`. `mvn package -o` creó el JAR básico y falló al convertirlo en ejecutable porque faltaban dependencias del plugin de Spring Boot en la caché local. Quedan por verificar el JAR ejecutable con Maven Central disponible, el arranque con las bases, la integración navegador–API y las pasarelas.
- Spring tiene controladores para catálogo, pedidos, pagos y administración. [application.yml](backend/src/main/resources/application.yml) apunta a MySQL y MongoDB locales. Faltan migraciones versionadas, datos iniciales reproducibles y una configuración DynamoDB. Los comandos de Docker Compose y Maven Wrapper de las notas no corresponden a archivos presentes en el proyecto.

### Errores y riesgos observados

| Prioridad | Hallazgo | Consecuencia |
|---|---|---|
| P0 | [OrderService](backend/src/main/java/com/latam/fashion/order/service/OrderService.java) lee y descuenta stock en MongoDB mientras crea el pedido en MySQL. Además guarda una reserva con `orderId` todavía vacío, aunque [StockReservation](backend/src/main/java/com/latam/fashion/order/model/StockReservation.java) lo declara obligatorio. Después busca todas las reservas huérfanas. | Un fallo SQL puede dejar stock descontado, la creación puede fallar y dos compradores pueden competir por la última pieza. |
| P0 | El mismo servicio usa el nombre y precio enviados por el navegador. Comprueba la clave de idempotencia antes de insertar, con una restricción única pero sin converger al pedido existente si dos peticiones llegan a la vez. Tampoco hay un proceso de expiración de reservas. | Totales no confiables, respuestas inconsistentes ante reintentos y stock retenido sin pago. |
| P0 | [PaymentController](backend/src/main/java/com/latam/fashion/order/controller/PaymentController.java) acepta el estado recibido sin verificación de la pasarela ni cotejo de referencia, importe o moneda. Pago y pedido se guardan por separado. Una notificación posterior del mismo pago se descarta aunque el estado haya cambiado. | Un pedido puede quedar marcado incorrectamente como pagado o fallido. |
| P0 | [OrderController](backend/src/main/java/com/latam/fashion/order/controller/OrderController.java) expone detalle por número e historial por correo en rutas públicas. Devuelve entidades JPA con una relación bidireccional entre pedido y líneas. | Exposición de datos de compra y riesgo de fallo al serializar la respuesta. |
| P0 | El backend protege `/api/admin/**` con HTTP Basic y BCrypt, mientras el frontend usa acceso local simulado. [SecurityConfig](backend/src/main/java/com/latam/fashion/security/SecurityConfig.java) desactiva CSRF globalmente y los controladores permiten CORS abierto. | El panel público carece de una sesión real y la política HTTP debe ajustarse antes de publicarlo. |
| P1 | El listado filtra por activos, pero el detalle y las subrutas públicas aceptan productos sin aplicar ese filtro. El frontend mide stock por talla y en el carrito puede sustituir un stock cero por 10. | Pueden aparecer productos ocultos o combinaciones talla/color agotadas. |
| P1 | Spring cobra $150 MXN de envío bajo el umbral para todos los destinos. React utiliza tarifas distintas por país. Spring estima DAP con el impuesto indirecto, mientras React usa un factor de demostración y redondea a MXN enteros. El alta de país tampoco rellena la regla de quién paga, obligatoria en la entidad. | El checkout puede mostrar cifras distintas al pedido guardado y el alta de una tarifa puede fallar. |
| P1 | Reseñas sin comprobación de compra entregada, guía y cambios de estado sin una máquina de transiciones, y correos aún sin implementar. La configuración de logs tiene `level` al nivel raíz en vez de `logging.level`. | Falta completar la operación posterior al pago y validar la configuración antes de publicar. |
| P1 | Vite copia `public/assets/aistudio/` a `dist/`, incluidos el PRD, las notas y prototipos HTML. | El paquete público incluye material de trabajo ajeno a la tienda. |

## Contrato que debe conservar el backend

| Flujo | Formato de React | Adaptación en Spring |
|---|---|---|
| Producto | `Product` con `id`, `slug`, `category`, `categoryLabel`, `brandLine`, `priceMxn`, colección, fotos, colores, tallas, medidas y demás campos definidos en TypeScript. | Usar DTOs. Mapear `basePriceMxn` → `priceMxn`, `designerOrLine` → `brandLine`, y exponer el slug de categoría que consumen los filtros. Completar los campos editoriales con el catálogo de muestra en desarrollo y con datos reales al publicar. Mantener IDs estables. |
| Variantes | El carrito envía `productId`, `size`, `color` y `quantity`. `CartItem.id` identifica la fila en pantalla. | Resolver el SKU mediante la combinación única de producto, talla y color. Devolver disponibilidad exacta por combinación en la ruta de variantes o en un campo adicional. Mantener `sizes` y `colors` como resumen para las pantallas existentes. |
| Destino y moneda | `shippingAddress` con país visible, calle, ciudad y código postal. Monedas `MXN`, `COP`, `CLP`, `PEN`, `ARS`. | Normalizar México/MXN → `MX`, Colombia/COP → `CO`, Chile/CLP → `CL`, Perú/PEN → `PE`, Argentina/ARS → `AR`. Persistir dirección y código de país. Devolver nombre visible y separar internamente país, moneda mostrada y moneda de cobro. Estado/provincia y teléfono son campos del PRD ausentes del checkout actual. Incorporarlos si se requieren para enviar. |
| Importes | `subtotalMxn`, `shippingMxn`, `dapEstimatedMxn`, `totalMxn`, `currencyUsed`, `exchangeRateUsed`. | Mantener los nombres públicos. Calcular con `BigDecimal` y guardar tarifa, tasa, margen y cifras del pedido. `totalMxn = subtotalMxn + shippingMxn`. DAP se informa por separado. Sembrar tarifas de desarrollo desde [pricing.ts](src/utils/pricing.ts) para reproducir la interfaz y obtener las tarifas operativas de RDS. |
| Pedido y pago | Número visible, método `mercadopago` o `paypal`, `paymentId`, fechas, guía y `timeline`. | Generar el número en servidor. Mantener el formato de tres segmentos `AURA-AAAA-…` para presentación y conservar cualquier número anterior como identificador válido. Mapear códigos internos de estado a `Pendiente de pago`, `Pagado`, `En preparación`, `Enviado`, `Entregado` y `Cancelado`. Para `FAILED_EXPIRED`, usar `Cancelado` en el contrato actual y devolver un motivo explícito para permitir el reintento. Entregar fechas ISO 8601 y formatearlas al mostrar. Mantener guía y referencia de pago vacías hasta que existan. |
| Reseñas | `author`, `verifiedOrder`, `variantInfo` y estados `approved`, `pending`, `rejected`. | Derivar la verificación y la variante desde la compra entregada. Mapear estados al formato de React y omitir correo y datos de verificación de la respuesta pública. |

## Orden de implementación

### 1. Fijar el contrato y el entorno local · P0

1. Definir DTOs, fixtures y pruebas de contrato a partir de `src/types/index.ts`. Cubrir producto completo, SKU agotado, pedido pendiente, pagado, cancelado y sin guía. Exponer errores JSON con código estable, mensaje y campos inválidos. Usar `400` para entrada inválida, `409` para conflicto de stock o de idempotencia y `401/403` en administración según el caso.
2. Preparar MySQL local y DynamoDB Local con esquema y carga inicial reproducibles. Agregar migraciones para MySQL y aprovisionamiento versionado para tabla e índices DynamoDB. Mantener datos de demostración en el perfil de desarrollo.
3. Hacer que el navegador use rutas relativas `/api` y configurar el proxy de Vite a `localhost:8080`. En AWS el proxy inverso conservará esas rutas. Servir los documentos del proyecto desde el repositorio y excluirlos del paquete público.

**Salida verificable.** Un arranque local documentado y respuestas de prueba que React puede consumir sin cambiar su diseño.

### 2. Conectar catálogo a DynamoDB e inventario a MySQL · P0

1. Sustituir los repositorios MongoDB por adaptadores DynamoDB. Usar IDs estables y un índice de productos activos consultable por categoría. Para el listado general del MVP, consultar por las categorías conocidas y paginar. La ficha usa la clave primaria. Consultar reseñas por producto y publicar solo las aprobadas, incluso si un índice todavía devuelve una entrada desactualizada. Los índices secundarios se actualizan de forma eventual. [Índices secundarios de DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html)
2. Guardar ficha y atributos flexibles en DynamoDB. Mantener en MySQL el saldo de inventario por SKU y la identidad de cada combinación. El lector de catálogo obtiene disponibilidad por lote desde MySQL. Al dar de alta una variante, crear el SKU en MySQL y publicar después la ficha. Hacer la publicación reintentable y ocultar lo que aún no esté listo.
3. Cargar los slugs, nombres, imágenes y atributos que la interfaz espera desde `mockData.ts` en desarrollo. Si ya hay datos en MongoDB, exportar, transformar y verificar conteos, IDs y SKUs antes del corte. Conciliar stock con pedidos y reservas vigentes y evitar escrituras paralelas durante el cambio. Cargar únicamente catálogo autorizado en el entorno público.

**Salida verificable.** Inicio, catálogo y ficha muestran datos persistidos. Un SKU agotado y un producto oculto se reflejan correctamente al consultar la tienda. Cubre CA-01 a CA-03.

### 3. Implementar cotización, pedido y reserva atómica · P0

1. Añadir `GET /api/config/checkout` para países activos, tipos de cambio y tarifas disponibles, y `POST /api/checkout/quote` para cotizar el carrito en servidor. Validar país, dirección, correo y cantidades enteras positivas. Leer ficha y precio autorizados del catálogo, resolver SKU y consolidar líneas repetidas. Guardar nombre, precio, variante, imagen y datos de presentación como copia en las líneas del pedido. Si el precio cambia entre la vista y el pedido, devolver la nueva cotización para que el comprador la acepte.
2. En `POST /api/orders`, crear pedido, líneas y reservas vinculadas en una transacción MySQL. Bloquear filas de inventario en orden estable o usar actualizaciones condicionales por SKU. Si alguna línea falla, revertir toda la transacción. Guardar el vencimiento en UTC y aplicar las restricciones únicas mediante migraciones.
3. Conservar la misma clave de idempotencia al reintentar el mismo intento, incluso al recargar. Guardar una huella de la solicitud normalizada con la clave. Si hay colisión por solicitudes idénticas, recuperar el resultado en una transacción nueva tras revertir la perdedora. Responder `409` cuando se reutilice con otros datos. Crear una clave nueva al cambiar el intento de compra.
4. Confirmar o liberar cada reserva una sola vez. Un proceso periódico recupera las reservas vencidas y coordina la transición con el procesamiento de pagos. Si llega un pago confirmado después de liberar stock, registrar una incidencia de conciliación y aplicar la política acordada antes de intentar preparar el envío.

**Salida verificable.** 50 reintentos simultáneos con la misma clave crean un pedido. Dos compradores y la última unidad producen una reserva. Un fallo en la segunda línea revierte la primera. Una reserva vencida libera stock. Verificar $999.99 y $1,000 MXN, país inactivo y conservación de tarifas históricas. Cubre CA-04 a CA-08 y CA-14 a CA-18.

### 4. Proteger rastreo y administración · P0

- Sustituir las consultas públicas actuales por `POST /api/orders/lookup` con correo normalizado y número de pedido. Responder igual para correo o número incorrectos, limitar intentos y evitar caché y registro de datos personales. Si se habilita el historial completo de invitado, verificar su acceso al correo con un enlace de uso limitado. Dar al panel una búsqueda autenticada por cliente.
- Conectar un inicio de sesión administrativo en servidor y quitar el acceso de demostración del bundle. Usar una sesión con cookie `HttpOnly` y `Secure` bajo HTTPS, protección CSRF para escrituras y autorización de rol en el servidor. Mantener rutas de administración separadas de las públicas y devolver DTOs distintos.
- Usar `orderNumber` en el contrato del panel, traducirlo al ID interno e imponer transiciones válidas. Guardar un cambio de estado, su evento y la guía en una transacción. Solo un pago verificado debe acreditar el pedido. La UI actual construye una guía de muestra al editar y debe esperar la guía real.

**Salida verificable.** Sin sesión las rutas administrativas rechazan acceso. La ficha de rastreo requiere los dos datos y el historial público por correo queda retirado. Cubre CA-23 a CA-26 en los flujos implementados.

### 5. Integrar Mercado Pago y PayPal en modo de pruebas · P0

1. A partir de un pedido con reserva vigente, crear una preferencia de Mercado Pago Checkout Pro o una orden de PayPal Orders v2 desde Spring. Enviar la referencia interna y el importe guardado. Empezar cobrando en MXN en ambos sandboxes y dejar las demás monedas para estimaciones en pantalla. En PayPal, ejecutar la captura en el servidor tras la aprobación. [Checkout Pro](https://www.mercadopago.com.mx/developers/es/reference/online-payments/checkout-pro-preferences/overview) · [PayPal Orders v2](https://developer.paypal.com/docs/api/orders/v2/)
2. Separar los webhooks por pasarela y desactivar el endpoint genérico actual. Validar autenticidad, conciliar con el estado consultado o capturado en la pasarela y cotejar cuenta receptora, referencia, importe y moneda. Registrar por separado el identificador del evento y el del pago para admitir transiciones del mismo pago y varios intentos por pedido. Aplicar la actualización de pago, pedido, reserva y evento de notificación en una transacción MySQL. [Webhooks de Mercado Pago](https://www.mercadopago.com.mx/developers/es/docs/checkout-pro-preferences/payment-notifications) · [Webhooks de PayPal](https://developer.paypal.com/docs/api/webhooks/v1/#verify-webhook-signature_post)
3. Sustituir el pago simulado de React por cotización, creación, redirección y consulta del resultado después del retorno. La confirmación lee el estado del backend y el carrito se conserva hasta verificar el pago. Mostrar la cuenta regresiva a partir del vencimiento del servidor. Para recuperar el carrito tras volver de la pasarela, persistir sus identificadores y cantidades en el navegador. Mantener direcciones, datos de tarjeta y secretos fuera de ese almacenamiento.

**Salida verificable.** Ambas pasarelas completan aprobación, cancelación y rechazo en pruebas. Repetir y desordenar notificaciones conserva un solo efecto de negocio. Un importe o firma incorrectos impiden acreditar el pedido. Cubre CA-09 a CA-13.

### 6. Completar la operación del MVP · P1

- Conectar inventario, visibilidad, guía, reseñas y tarifas a la API administrativa. Validar reseñas de 1 a 5 con texto plano de hasta 1,000 caracteres y compra entregada que contenga el producto. Mostrar únicamente las aprobadas.
- Guardar un evento de correo en una tabla de salida al confirmar cada cambio relevante. Enviar después del commit con reintentos y una clave de evento estable. Registrar entregas y fallos para conciliación. Incluir guía en el correo de envío y el aviso DAP en la confirmación.
- Mostrar comisión, costo de conversión, envío y margen por pedido en el panel. Configurar países y tasas verificadas antes de activar compras con esos destinos. Usar configuración persistida en checkout y mostrar pedidos históricos con la tasa guardada.

**Salida verificable.** Un administrador actualiza stock y guía, modera reseñas y cambia tarifas. El comprador puede seguir una compra entregada y recibe sus avisos. Revisar CA-17 a CA-29.

### 7. Desplegar y validar en AWS · P1

1. **Red y bases.** Crear un entorno de pruebas, con EC2 y RDS en la misma VPC y región. Colocar RDS MySQL sin acceso público en un grupo de subredes privadas que cubra al menos dos zonas. Permitir `3306` solo desde el grupo de seguridad de EC2. Usar TLS con verificación del certificado y nombre de RDS (CA de RDS y `sslMode=VERIFY_IDENTITY` en Connector/J). Habilitar respaldos automáticos en RDS y recuperación a un punto en el tiempo en DynamoDB. [Red de RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.Scenarios.html) · [TLS para RDS MySQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/mysql-ssl-connections.html)
2. **Permisos y secretos.** Asociar a EC2 un rol IAM con permisos acotados a la tabla e índices de DynamoDB y a los secretos requeridos de ese entorno. Usar un gateway endpoint de DynamoDB asociado a la tabla de rutas de EC2. Guardar credenciales de RDS y pasarelas en Secrets Manager y usar un usuario de aplicación MySQL con permisos operativos limitados. Mantener una identidad de migración con permisos de esquema. [Roles IAM en EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/iam-roles-for-amazon-ec2.html) · [Gateway endpoint de DynamoDB](https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-ddb.html)
3. **Aplicación.** Compilar Vite y empaquetar Spring con `mvn -f backend/pom.xml package`. En EC2, servir `dist/` con Nginx, levantar el JAR con Java 21 mediante `systemd` y enlazar Spring a `127.0.0.1:8080`. Publicar HTTPS bajo un dominio estable y conservar el prefijo `/api/` al reenviar las solicitudes. Abrir solo los puertos web necesarios. Configurar salidas HTTPS a las pasarelas, el perfil del entorno, región y tabla DynamoDB. Ejecutar migraciones antes del arranque, configurar Hibernate con `ddl-auto=validate` y revisar `logging.level` sin registrar datos sensibles.
4. **Validación.** Desde el dominio de pruebas, verificar HTTPS, catálogo sembrado, compra completa con las dos pasarelas, retorno, guía, rastreo y panel. Reiniciar Spring y comprobar que persisten el pedido y el saldo. Agregar comprobación de salud, logs y alertas de errores, reservas vencidas y fallos de conciliación. Confirmar restauración de respaldos y conservar el artefacto anterior con migraciones compatibles para revertir la aplicación.

**Salida verificable.** Compra de invitado en el dominio de pruebas, stock consistente en RDS, catálogo en DynamoDB, webhooks procesados por HTTPS y acceso administrativo validado. El alcance del PRD usa pagos de prueba. La activación de cobros reales queda fuera de ese corte.

## Decisiones y mejoras adicionales

- **Decisiones de esta guía.** RDS MySQL conserva el motor del backend. El stock vive allí para compartir transacción con el pedido. La primera versión en AWS usa un único EC2 y origen HTTP común para reducir cambios al frontend. El cobro en MXN es la propuesta inicial para sandbox.
- **Cambios ya incorporados.** El [README](README.md) documenta el arranque y enlaza esta guía. `npm test` ejecuta las cuatro pruebas existentes mediante `tsx`, ya instalado por el proyecto.
- **Antes de un lanzamiento comercial.** Confirmar países operativos, tarifas verificadas, campos obligatorios de la dirección, política de pagos tardíos, imágenes del catálogo y remitente de correo. Las tasas del PRD y de los fixtures tienen propósito de referencia para el prototipo.
- **Trabajo posterior.** Automatizar compilación, pruebas y despliegue con artefactos versionados. Antes de aumentar disponibilidad o volumen, medir carga de catálogo, latencia del checkout y recuperación tras fallos. Un EC2 único es un punto de fallo.
