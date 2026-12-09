# AURA LATAM / QuickUI

Tienda de moda con React/Vite y Spring Boot sobre Java 21. El catálogo es público y las compras requieren una cuenta. DynamoDB guarda fichas y reseñas. MySQL guarda cuentas, cestas, pedidos, inventario y reservas. El checkout usa PayPal Sandbox y verifica sus webhooks. Consulta el [despliegue HTTPS de pruebas](deploy/README.md).

## Frontend local

Desde la raíz, instala las dependencias con npm e inicia Vite. La revisión se hizo con Node.js 24.

```sh
npm ci
npm run dev
```

Vite sirve la interfaz en `http://127.0.0.1:3000`. Los siguientes comandos comprueban tipos, ejecutan las pruebas del frontend y generan `dist/`.

```sh
npm run lint
npm test
npm run build
```


## Entorno local

Desde la raíz, con Docker Compose v2, Node.js, Java 21 y Maven:

```sh
docker compose up -d --wait mysql dynamodb
node backend/dynamodb/seed-local.mjs
mvn -f backend/pom.xml -Dspring-boot.run.profiles=dev spring-boot:run
```

MySQL se publica en `127.0.0.1:3307` y DynamoDB Local en `127.0.0.1:8000`. El script prepara la tabla y sus índices. Flyway crea el esquema MySQL al iniciar Spring. El perfil `dev` agrega tarifas, fichas, SKUs y reseñas de ejemplo. Cada carga agrega solamente claves que faltan, así que reiniciar conserva el inventario y las modificaciones. Para regenerar el catálogo de ejemplo a partir de la fuente original, ejecuta `node --import tsx backend/dynamodb/generate-demo.ts`.

Usa una base vacía para el primer arranque con Flyway. Una base existente creada por Hibernate requiere revisar y adoptar su esquema antes de migrarla. Fuera del perfil `dev`, Spring usa `AWS_REGION`, `QUICKUI_DYNAMODB_TABLE` y las credenciales de la cadena estándar de AWS.

Con Vite y Spring Boot en ejecución, consulta estos ejemplos desde la consola del navegador en `http://127.0.0.1:3000`:

```js
await fetch('/api/catalog/products?categoryId=camisetas').then(response => response.json())
await fetch('/api/catalog/products/playera-boxy-neblina/variants').then(response => response.json())
await fetch('/api/catalog/products/hoodie-niebla-bogotana/reviews').then(response => response.json())
```

Vite reenvía `/api` a `http://127.0.0.1:8080`. Inicio, catálogo y ficha consultan la API persistida. En los datos de muestra, `S / Arena Mineral` de la playera Neblina está agotada y `hoodie-niebla-borrador` devuelve `404`. Las rutas `/api/contract/**` siguen disponibles en el perfil `dev` para consultar los ejemplos del punto 1. Con el JAR en ejecución, `node scripts/catalog-smoke.mjs` verifica Catálogo y las comprobaciones de salud.

Ejecuta `mvn -f backend/pom.xml test` para verificar los DTOs y los errores HTTP del contrato.

### Cotización y reserva

Al intentar añadir una prenda, la tienda solicita entrar o crear una cuenta. La cesta guarda las variantes por SKU en MySQL y se recupera al iniciar sesión de nuevo. En **Mis compras** aparecen los pedidos de la cuenta, su estado y la guía, además del botón para continuar un pago pendiente. Solo se retiran unidades de la cesta cuando Spring acredita el pago.

El acceso por correo y número sigue disponible para rastrear pedidos individuales. Para vincular compras anteriores con **Mis compras**, solicita el código de verificación con la sesión iniciada. QuickUI envía el código al correo de la cuenta a través de Resend. Los pedidos nuevos se asocian a la cuenta que crea la reserva.

Con una pasarela configurada, añade una variante con stock y cotiza con la dirección, provincia y teléfono. Aceptar la cotización crea un pedido pendiente con reserva de 15 minutos y abre la pasarela. Si cambian el precio o las tarifas, el checkout solicita una nueva aceptación. El enlace de retorno recupera el pago desde otra pestaña mientras la referencia sea válida. La tienda limpia la URL y mantiene el carrito en la pestaña original hasta confirmar el pago en el servidor.

La API publica los países y las tarifas en `GET /api/config/checkout`. Para cotizar y reservar, usa la sesión de comprador y el token obtenido en `GET /api/account/csrf`. Envía `customerEmail`, `customerName`, `shippingAddress`, `paymentMethod` e `items` a `POST /api/checkout/quote`. Spring usa el correo de la sesión. Cada ítem lleva `productId`, `size`, `color` y `quantity`. En `POST /api/orders`, envía ese mismo cuerpo en `checkout`, junto con `quoteToken` e `idempotencyKey`. Los conflictos devuelven `409` y `QUOTE_CHANGED` incluye una cotización de reemplazo.

Las reservas vencidas vuelven al inventario. Un pago verificado recibido después del vencimiento queda registrado en `payment_reconciliation` para revisión, con el pedido cancelado y sin iniciar un envío. Las reservas anteriores a la migración `V2` se conservan para conciliación manual, ya que el proceso de expiración solo opera sobre reservas creadas con el nuevo flujo.

Para ejecutar las pruebas de concurrencia y tarifas en PowerShell, usa un esquema MySQL de pruebas vacío en `SPRING_DATASOURCE_URL` y las credenciales de ese esquema. El perfil de pruebas aplica Flyway y simula las fichas de DynamoDB.

```powershell
$env:RUN_MYSQL_CHECKOUT_TESTS = 'true'
mvn -f backend/pom.xml test
```

### Pagos de prueba

Configura estas variables en el proceso de Spring Boot. El origen debe servir React y reenviar `/api` al backend, incluidos los webhooks entrantes. Usa las cuentas Business y Personal de PayPal Sandbox.

| Variable | Valor |
|---|---|
| `QUICKUI_PAYPAL_ENABLED` | Activa PayPal con `true` después de cargar su configuración de prueba. |
| `QUICKUI_PAYMENT_PUBLIC_ORIGIN` | Origen HTTPS accesible por PayPal, por ejemplo `https://tienda-pruebas.example.com`. |
| `QUICKUI_PAYPAL_CLIENT_ID`, `QUICKUI_PAYPAL_SECRET` | Credenciales de la aplicación PayPal Sandbox. |
| `QUICKUI_PAYPAL_MERCHANT_ID` | Merchant ID de la cuenta Business sandbox que recibe el pago. |
| `QUICKUI_PAYPAL_WEBHOOK_ID` | ID del webhook registrado en esa misma aplicación de PayPal Sandbox. |

Registra `/api/payments/paypal/webhook` y suscribe `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.PENDING`, `PAYMENT.CAPTURE.DENIED`, `PAYMENT.CAPTURE.REFUNDED` y `PAYMENT.CAPTURE.REVERSED`. Las rutas retiradas devuelven `410`. Los pedidos históricos de Mercado Pago se conservan para rastreo y conciliación administrativa. Antes de actualizar un entorno que haya usado esa pasarela, concilia los pagos pendientes en su panel. [Eventos de PayPal](https://developer.paypal.com/payment-methods/webhooks/)

Spring crea el pago por el total guardado en MXN y captura PayPal al verificar el retorno de una orden aprobada. La tienda consulta al backend y conserva el carrito durante el pago pendiente, un rechazo o una cancelación. Si confirmas el pago, retira del carrito las unidades compradas. Las otras monedas se muestran como estimaciones. Flyway aplica `V4` para registrar sesiones de pasarela, intentos y eventos de webhook.

Para probar PayPal Sandbox, usa la cuenta Business vinculada a la aplicación como vendedora y la cuenta Personal como compradora. Completa una compra aprobada, vuelve de una cancelación y prueba un rechazo. Verifica el estado y la cuenta regresiva al recargar. Reenvía una notificación y comprueba que el pedido conserva un solo pago acreditado. [PayPal Sandbox](https://developer.paypal.com/tools/sandbox/)

### Rastreo y administración

El rastreo solicita el correo de la compra y el número de pedido. La tienda los envía en el cuerpo de `POST /api/orders/lookup`. La respuesta incluye estado, guía si existe y bitácora. Las consultas se limitan por cliente y por pedido durante ventanas de diez minutos. El historial por correo está disponible como búsqueda exacta dentro del panel autenticado.

Para crear la primera cuenta, configura `QUICKUI_ADMIN_BOOTSTRAP_EMAIL` y `QUICKUI_ADMIN_BOOTSTRAP_PASSWORD` antes de iniciar Spring. Usa una contraseña única de al menos 12 caracteres y de hasta 72 bytes. El arranque guarda su hash BCrypt y respeta las cuentas existentes. Retira las variables de alta tras crear la cuenta. El panel usa una cookie de sesión `HttpOnly`, con `SameSite=Strict` y expiración por inactividad de 30 minutos. La cookie es `Secure` fuera del perfil de desarrollo. El perfil `dev` admite HTTP local con Vite.

En producción, publica Spring detrás del proxy HTTPS y haz que el proxy reemplace `X-Forwarded-For` por la IP del cliente. Spring confía en ese encabezado desde un proxy en loopback. La API administrativa exige sesión y un token CSRF para escrituras. Usa `GET /api/admin/csrf` con la misma sesión para obtener el token. Tras iniciar sesión, obtén un token nuevo.

Desde **Pedidos**, busca el correo del cliente y abre un pedido con pago verificado. El flujo avanza de **Pagado** a **En preparación**, **Enviado** y **Entregado**. Para marcar un envío, registra la paquetería y una guía real. Puedes corregir la guía mientras el pedido está enviado. El comprador ve esos datos en rastreo con su número de pedido y correo.

### Operación del MVP

- En **Inventario**, puedes crear borradores, editar fichas, registrar combinaciones de talla y color, publicar u ocultar productos y ajustar el stock disponible por SKU. Guarda el costo unitario interno por producto. Si el stock cambia durante la edición por una reserva u otro ajuste, actualiza la lista antes de guardar un valor nuevo.
- En **Tarifas**, configura envío, impuesto, arancel, franquicia de referencia, cambio, margen y campos obligatorios de entrega por destino. Registra la fuente y la fecha de verificación antes de habilitar compras. El checkout conserva la estimación DAP y los importes aceptados para cada pedido. La franquicia en USD se guarda como referencia operativa.
- En **Reseñas**, aprueba o rechaza los textos pendientes. La tienda exige el número de un pedido entregado y el correo de compra. El servidor verifica que ese pedido incluya la prenda y registra una reseña por pedido y producto. El correo y el número de pedido quedan fuera de la ficha pública.

La migración `V5` guarda el desglose de costos al crear cada pedido. Define `QUICKUI_PAYPAL_FEE_PERCENT` y `QUICKUI_PAYPAL_FEE_FIXED_MXN` con el porcentaje efectivo de tu cuenta PayPal y el importe fijo en MXN. El margen estimado resta comisión, costo de mercancía y flete base al total cobrado. El flete base se usa como costo estimado incluso cuando el envío es gratis para el comprador. La conversión del comercio es cero en este flujo, que cobra en MXN. El panel muestra **Sin datos** cuando no tiene un costo configurado o el pedido es anterior a `V5`. Los cambios de tarifas y costos se aplican a pedidos nuevos.

### Avisos por correo

Configura `QUICKUI_MAIL_SENDER` con un remitente de un dominio verificado en Resend y `QUICKUI_RESEND_API_KEY` con una clave que permita enviar y consultar mensajes. Spring registra el aviso en `order_mail_outbox` junto al cambio de estado. El proceso de correo espera al commit y usa una clave de idempotencia estable en los reintentos. Los avisos se acumulan como `PENDING` hasta configurar el envío. [API de envío de Resend](https://resend.com/docs/api-reference/emails/send-email) · [Claves de idempotencia](https://resend.com/docs/dashboard/emails/idempotency-keys)

Consulta `status`, `attempts`, `provider_id` y `last_error` en `order_mail_outbox` para conciliar avisos. `ACCEPTED` indica que Resend aceptó el mensaje. El proceso consulta después el estado para registrar `DELIVERED` o `FAILED`. La confirmación de pago incluye el aviso DAP y el correo de envío incluye la paquetería y la guía. [Consulta del estado en Resend](https://resend.com/docs/api-reference/emails/retrieve-email)

### Alta de fichas y variantes

Con credenciales administrativas, guarda la ficha como borrador mediante `PUT /api/admin/products/{id}` con `active: false`. La ficha acepta `attributes` como objeto JSON opcional. Registra por separado cada SKU con `PUT /api/admin/products/{id}/variants/{sku}` y un cuerpo con `size`, `color` y `stock`. Repetir esta llamada devuelve el saldo actual del SKU. Después envía la ficha con `active: true` para publicarla. Los productos con sus variantes agotadas se muestran como agotados.

Si existe un catálogo anterior en MongoDB, exporta fichas, variantes, categorías y reseñas durante una pausa de escritura. Conserva IDs, slugs y SKUs al importar. Carga las fichas primero como borradores, concilia los saldos con las reservas y pedidos abiertos, y compara los conteos y las claves de ambos sistemas antes de activar las fichas. Usa un entorno de prueba para verificar cada categoría y una muestra de SKUs y reseñas antes del corte.

El alcance original está en el [PRD](docs/aistudio/PRD_1b94a245.md). Las [notas de AI Studio](docs/aistudio/AGENTS_579211c6.md) describen la arquitectura anterior con MongoDB.
