# Proyecto-Farmacia7CM2

Sistema de base de datos, API REST y frontend en Angular para gestionar una farmacia: inventario por lote y caducidad, catálogo de medicamentos, proveedores, clientes y ventas. Busca reducir mermas por caducidad, descontrol de stock y errores de cobro. Incluye inicio de sesión con roles, reportes y tickets en PDF, envío de correos con el ticket adjunto y subida de archivos.

Backend del segundo avance, integrado y desplegado en Render con base de datos en YugabyteDB Aeon. Usa Java 21, Spring Boot 3.5.16, Maven, PostgreSQL compatible y Springdoc 2.8.17. El código Java y el JSON usan camelCase. Las tablas y columnas SQL usan snake_case con mapeos JPA explícitos.

## Servicio desplegado

| Recurso | Dirección |
|---|---|
| Swagger UI | https://farmacia-7cm2-api.onrender.com/swagger-ui.html |
| OpenAPI JSON | https://farmacia-7cm2-api.onrender.com/v3/api-docs |
| Estado del servicio | https://farmacia-7cm2-api.onrender.com/health |
| Repositorio | https://github.com/Holamundo1s/Proyecto-Farmacia7CM2 |

La documentación contiene 32 rutas y 57 operaciones bajo `/api`. `/health`, Swagger UI y `POST /api/auth/login` son públicos; el resto de las operaciones requieren un token JWT. Para probarlas en Swagger UI:

1. Ejecuta `POST /api/auth/login` con un usuario y contraseña.
2. Copia el valor de `token` de la respuesta.
3. Pulsa **Authorize**, pega el token y confirma.

## Contenido

- `database/farmacia.sql` crea las diez tablas e inserta datos ficticios coherentes.
- `database/migracion_usuario.sql` agrega la tabla `usuario` a una base que ya tenía las otras nueve, sin borrar datos.
- `database/validar.sql` muestra los conteos y comprueba subtotales, totales y vigencia de los lotes vendidos.
- `backend/` contiene la aplicación, diez entidades JPA y diez repositorios, las operaciones de las ocho entidades de negocio, la seguridad con JWT, los usuarios, los reportes PDF, la gestión de archivos y el correo SMTP.
- `frontend/` contiene la aplicación web en Angular 20 que consume la API.
- `.env.example` contiene las variables de configuración y valores de ejemplo.
- `backend/mvnw` y `backend/mvnw.cmd` permiten utilizar Maven Wrapper.
- `backend/Dockerfile` empaqueta el backend con Java 21.
- `render.yaml` contiene la definición del servicio de Render.

## Requisitos

Instala un JDK 21 y PostgreSQL para el desarrollo local. El repositorio incluye Maven Wrapper, que descarga Maven en la primera ejecución. La revisión local se realizó con PostgreSQL 17. También puedes levantar PostgreSQL mediante Docker Desktop. Para ejecutar los comandos de carga SQL necesitas `psql` en `PATH`.

Comprueba las herramientas en una terminal.

```powershell
java -version
```

Si Java apunta a otra instalación, configura `JAVA_HOME` con la carpeta del JDK 21 y agrega su carpeta `bin` a `PATH`. En Windows, agrega también la carpeta `bin` de PostgreSQL a `PATH` para utilizar `psql`.

## Configurar el entorno local

Desde la raíz del repositorio, copia el archivo de ejemplo.

```powershell
Copy-Item .env.example .env
```

Edita `.env` y reemplaza `DB_PASSWORD` por una contraseña local elegida por ti. Conserva `SPRING_PROFILES_ACTIVE=local`, `DB_SSLMODE=disable` y la URL local del ejemplo. La aplicación carga `.env` al ejecutarse desde la raíz o desde `backend/`. Las variables del sistema tienen prioridad sobre ese archivo.

### PostgreSQL mediante Docker

Los siguientes comandos son para PowerShell y se ejecutan desde la raíz. Crea el contenedor después de completar `.env`. El volumen conserva los datos del contenedor.

Estos comandos pasan a PostgreSQL la contraseña que elegiste en `.env`.

```powershell
$localConfig = ConvertFrom-StringData (Get-Content .env -Raw)
$env:POSTGRES_PASSWORD = $localConfig.DB_PASSWORD
docker run --name farmacia-postgres --env-file .env -e POSTGRES_DB=farmacia_db -e POSTGRES_USER=farmacia_app -e POSTGRES_PASSWORD -v farmacia_pgdata:/var/lib/postgresql/data -p 127.0.0.1:5432:5432 -d postgres:17
Remove-Item Env:POSTGRES_PASSWORD
docker exec farmacia-postgres pg_isready -U farmacia_app -d farmacia_db
```

Espera a que `pg_isready` indique que acepta conexiones. Si ya creaste este contenedor en otra sesión, arráncalo con `docker start farmacia-postgres`.

```powershell
docker cp database/farmacia.sql farmacia-postgres:/tmp/farmacia.sql
docker cp database/validar.sql farmacia-postgres:/tmp/validar.sql
docker exec farmacia-postgres psql -X -U farmacia_app -d farmacia_db -v ON_ERROR_STOP=1 -f /tmp/farmacia.sql -f /tmp/validar.sql
```

### PostgreSQL instalado directamente

Conéctate como administrador y crea una base exclusiva del proyecto. `\password` solicita la contraseña sin incluirla en el comando. Elige la misma que pusiste en `.env`.

```powershell
psql -U postgres -d postgres
```

```sql
CREATE USER farmacia_app;
\password farmacia_app
CREATE DATABASE farmacia_db OWNER farmacia_app;
\q
```

Carga el esquema y valida los datos desde la raíz del repositorio. `-W` solicita la contraseña.

```powershell
psql -X -h localhost -p 5432 -U farmacia_app -d farmacia_db -W -v ON_ERROR_STOP=1 -f database/farmacia.sql -f database/validar.sql
```

**El script reinicia las diez tablas del proyecto y sus datos.** Ejecútalo en una base de desarrollo exclusiva. Toda la carga está dentro de una transacción. Al repetirla se reinician los identity y se reconstruyen los datos de prueba.

La carga inicial contiene 3 categorías, 3 proveedores, 3 empleados, 3 clientes, 5 medicamentos, 7 lotes, 3 ventas y 3 detalles. Los totales son 91.00, 89.90 y 124.00. Los stocks de los primeros tres lotes ya reflejan las salidas de 2, 1 y 2 unidades. Hay una venta sin cliente, un lote vencido, otro que vence en siete días y uno agotado. Las fechas son relativas al día de ejecución. Las tablas `archivo` y `usuario` se crean vacías; el primer administrador se crea al arrancar la API (ver Seguridad). La tabla `archivo` y se puebla mediante las subidas realizadas desde el API. Los conteos de una base ya utilizada pueden variar por las operaciones de prueba.

## Compilar y arrancar

```powershell
Set-Location backend
.\mvnw.cmd clean verify
.\mvnw.cmd spring-boot:run
```

También puedes arrancar el JAR generado, desde `backend/`.

```powershell
java -jar target/farmacia-0.0.1-SNAPSHOT.jar
```

Abre [Swagger UI](http://localhost:8080/swagger-ui.html). El navegador sigue la redirección a la interfaz. El documento OpenAPI está en [API docs](http://localhost:8080/v3/api-docs). Si el puerto 8080 está ocupado, configura `PORT=8081` en `.env`, reinicia la aplicación y abre `http://localhost:8081/swagger-ui.html`.

Hibernate valida las diez entidades frente al esquema al arrancar. El esquema se administra con el SQL de `database/`. Si cambias una columna, actualiza también su entidad JPA y el diccionario del informe.

## Operaciones disponibles

Todas están documentadas en Swagger UI con sus parámetros, cuerpos y respuestas.

| Recurso | Rutas | Notas |
|---|---|---|
| Categoría | `GET/POST /api/categorias`, `GET/PUT/DELETE /api/categorias/{id}` | 409 si tiene medicamentos |
| Proveedor | `GET/POST /api/proveedores`, `GET/PUT/DELETE /api/proveedores/{id}` | 409 si tiene lotes |
| Medicamento | `GET/POST /api/medicamentos`, `GET/PUT/DELETE /api/medicamentos/{id}` | 409 si tiene lotes |
| Cliente | `GET/POST /api/clientes`, `GET/PUT/DELETE /api/clientes/{id}` | Sus ventas quedan sin cliente |
| Empleado | `GET/POST /api/empleados?soloActivos=`, `GET/PUT/DELETE /api/empleados/{id}`, `PATCH /api/empleados/{id}/reactivar` | DELETE es borrado lógico |
| Lote | `GET/POST /api/lotes`, `GET/PUT/DELETE /api/lotes/{id}`, `GET /api/lotes/por-caducar?dias=30`, `GET /api/lotes/vencidos` | Estado VIGENTE, POR_CADUCAR, AGOTADO o VENCIDO |
| Venta | `GET/POST /api/ventas`, `GET/DELETE /api/ventas/{id}`, `POST /api/ventas/{id}/ticket` | POST registra en una transacción; DELETE cancela y regresa el stock |
| Detalle de venta | `GET /api/detalles-venta`, `GET /api/detalles-venta/{id}` | Se crean y eliminan con la venta |
| Archivo | `GET/POST /api/archivos`, `GET/DELETE /api/archivos/{id}`, `GET /api/archivos/{id}/descarga` | multipart, campo `archivo`, opcional `idMedicamento` |
| Venta (PDF) | `GET /api/ventas/{id}/pdf` | Ticket de la venta en PDF |
| Correo | `POST /api/correos/prueba` | Prueba del SMTP de Gmail |
| Autenticación | `POST /api/auth/login`, `GET /api/auth/me` | Devuelve el token JWT y los datos del usuario |
| Usuario | `GET/POST /api/usuarios`, `GET/PUT/DELETE /api/usuarios/{id}` | Sólo ADMIN; contraseña cifrada con BCrypt |
| Reportes | `GET /api/reportes/resumen`, `GET /api/reportes/inventario/pdf`, `GET /api/reportes/ventas/pdf?desde=&hasta=` | Cifras del panel y reportes en PDF |

### Reglas de la venta

`POST /api/ventas` recibe el empleado, el cliente opcional y las partidas (`idLote`, `cantidad`). En una sola transacción bloquea cada lote con `SELECT ... FOR UPDATE`, rechaza lotes vencidos o sin stock suficiente (422), toma el precio del catálogo, calcula subtotales y total y descuenta existencias. Si cualquier partida falla no se guarda nada. Después del commit, si el cliente tiene correo y SMTP está configurado, se envía el ticket en HTML con el PDF adjunto, de forma asíncrona. Un fallo de SMTP se registra en el log y la venta permanece confirmada. La cancelación restaura las existencias y elimina las partidas asociadas.

### Archivos

Se aceptan pdf, png, jpg, jpeg, webp y txt hasta 10 MB. El servicio limpia el nombre, valida la extensión, calcula la huella SHA-256 y guarda el contenido en la tabla `archivo` (BYTEA). La persistencia del archivo depende de YugabyteDB y permite conservarlo entre reinicios y despliegues del contenedor.

Ejemplos de cuerpos para POST y PUT.

```json
{
  "nombreCategoria": "Vitaminas",
  "descripcion": "Suplementos de prueba"
}
```

```json
{
  "nombreEmpresa": "Distribuidora de prueba",
  "telefono": "5512345678",
  "correo": "pedidos@example.com"
}
```

Los nombres son obligatorios y rechazan cadenas en blanco. Los límites son 80 caracteres para el nombre de categoría, 255 para su descripción, 150 para la empresa, 15 para el teléfono y 100 para el correo. El correo se valida si se proporciona. Los campos opcionales aceptan `null`. Las cadenas vacías o compuestas por espacios se guardan como `null` en esos campos. Los nombres se guardan sin espacios exteriores.

PUT reemplaza todos los datos editables. Un campo opcional omitido se guarda como `null`. Los ids los genera la base de datos. Los ids de ruta deben ser enteros positivos. Los listados se ordenan por identificador.

Los errores tienen un formato uniforme.

```json
{
  "codigo": 400,
  "mensaje": "nombreCategoria: El nombre de la categoría es obligatorio",
  "timestamp": "2026-12-01T18:00:00Z",
  "ruta": "/api/categorias"
}
```

Los datos inválidos producen 400, la falta de token o un token vencido 401, un rol sin permiso 403, los recursos inexistentes 404, los duplicados o eliminaciones bloqueadas por relaciones 409, las cargas demasiado grandes 413, demasiados intentos fallidos de inicio de sesión 429, las reglas de negocio incumplidas 422, los fallos de SMTP 502 y los errores inesperados 500. La respuesta 500 contiene un mensaje genérico. Una categoría con medicamentos o un proveedor con lotes devuelve 409 al intentar eliminarlo.

## Modelo acordado

El modelo final contiene `categoria`, `proveedor`, `empleado`, `cliente`, `medicamento`, `lote`, `venta`, `detalle_venta`, `archivo` y `usuario`. La tabla `archivo` almacena los metadatos y el contenido binario, con una relación opcional hacia `medicamento`. La tabla `usuario` guarda las cuentas de acceso con su contraseña cifrada (BCrypt), su rol y, opcionalmente, el empleado al que pertenece. Las reglas principales son las siguientes.

| Aspecto | Regla final |
|---|---|
| Claves primarias | `INT GENERATED BY DEFAULT AS IDENTITY` |
| Empleado | `rfc VARCHAR(13) NOT NULL UNIQUE`, dedicado al RFC |
| Nombres de empleado y apellidos | `VARCHAR(80)`, según el contexto |
| Nombre de categoría | `VARCHAR(80)`, según el contexto |
| Presentación | Obligatoria |
| Precios de catálogo y detalle | Mayores que cero |
| Teléfono de proveedor | Opcional |
| Correo de cliente | Opcional y compartible |
| Código de lote | Obligatorio, puede repetirse en distintas entradas |
| Fechas de lote | `fecha_caducidad >= fecha_ingreso` |
| Subtotal | Igual a `cantidad * precio_unitario`, reforzado con un CHECK |
| Total de venta | Igual a la suma de sus detalles, dentro de la transacción de venta |
| Cliente de venta | Opcional |
| Stock | Entero mayor o igual a cero, valor inicial por defecto 0 |
| Empleado activo | Borrado lógico mediante `activo` |

Cada `id_lote` representa una entrada de inventario y conserva su proveedor. Los CHECK de una fila validan precios, cantidades, stock, fechas y subtotal. El servicio de ventas calcula el total a partir de las partidas. `validar.sql` comprueba esa igualdad y la coherencia de los datos iniciales de las ocho entidades de negocio.

El servicio de ventas registra la operación dentro de una sola transacción, bloquea los lotes y comprueba el stock y la caducidad antes de descontar existencias. La consulta de lotes próximos a caducar devuelve los lotes vigentes con stock, ordenados por fecha de caducidad y después por identificador, para apoyar el despacho FEFO.

### Entidades y repositorios

| Tabla | Entidad | Repositorio | Propiedad del id |
|---|---|---|---|
| categoria | Categoria | CategoriaRepository | idCategoria |
| proveedor | Proveedor | ProveedorRepository | idProveedor |
| empleado | Empleado | EmpleadoRepository | idEmpleado |
| cliente | Cliente | ClienteRepository | idCliente |
| medicamento | Medicamento | MedicamentoRepository | idMedicamento |
| lote | Lote | LoteRepository | idLote |
| venta | Venta | VentaRepository | idVenta |
| detalle_venta | DetalleVenta | DetalleVentaRepository | idDetalle |
| archivo | Archivo | ArchivoRepository | idArchivo |
| usuario | Usuario | UsuarioRepository | idUsuario |

El paquete base es `com.equipo.farmacia`. Contiene `config`, `controller`, `service`, `repository`, `entity`, `dto`, `exception`, `event` y `security`. Todas las relaciones se representan mediante `@ManyToOne` con carga diferida y `@JoinColumn` explícito. Las relaciones de Java se llaman `categoria`, `proveedor`, `medicamento`, `cliente`, `empleado`, `venta` y `lote`, según la entidad. Cada repositorio extiende `JpaRepository<Entidad, Integer>`.

Los controladores utilizan DTOs para las solicitudes y respuestas JSON. Los servicios realizan los mapeos dentro de sus transacciones para acceder a las relaciones diferidas. Las operaciones de escritura utilizan `@Transactional`.

## Variables y perfil prod

| Variables | Uso |
|---|---|
| `SPRING_PROFILES_ACTIVE`, `PORT` | Perfil de ejecución y puerto HTTP |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Conexión JDBC y credenciales |
| `DB_SSLMODE` | `disable` en local y `require` en prod |
| `DB_POOL_SIZE`, `DB_PREPARE_THRESHOLD` | Tamaño del pool y prepared statements |
| `SHOW_SQL` | Registro SQL opcional en local |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Conexión y remitente de Gmail SMTP |
| `STORAGE_BUCKET`, `STORAGE_LOCAL_PATH`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Variables heredadas de la configuración inicial. El almacenamiento implementado utiliza `archivo.datos` en PostgreSQL |
| `MAX_FILE_SIZE`, `MAX_REQUEST_SIZE` | Límites multipart |
| `JWT_SECRET`, `JWT_EXPIRATION_MINUTES` | Clave para firmar los tokens (mínimo 32 caracteres) y su duración, 480 minutos por defecto |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Administrador que se crea al arrancar si no existe ninguno activo |
| `FRONTEND_ORIGINS` | Orígenes permitidos por CORS, separados por comas. Por defecto `http://localhost:4200` |
| `APP_TIMEZONE` | Zona horaria de la aplicación, por defecto `America/Mexico_City` |

Los datos de conexión de BD son necesarios para arrancar. Para enviar correos se requieren `MAIL_USERNAME` y `MAIL_PASSWORD`, con una contraseña de aplicación de Gmail. `MAIL_FROM` permite configurar el remitente. Los archivos se almacenan en la misma base de datos del sistema.

El despliegue utiliza `SPRING_PROFILES_ACTIVE=prod`, `DB_SSLMODE=require` y una conexión a YugabyteDB Aeon con el formato `jdbc:postgresql://<host>:55433/farmacia_db`. `DB_USERNAME` y `DB_PASSWORD` contienen las credenciales de esa instancia. `DB_PREPARE_THRESHOLD=0` desactiva los prepared statements del servidor. El perfil prod conserva `ddl-auto=validate` y desactiva el registro de SQL. Las credenciales se configuran mediante variables del entorno de despliegue.

Los accesos del docente se documentan en la sección 11 del informe PDF entregado en Moodle. Para ejecutar localmente contra la nube, completa `.env` con esos datos, la URL JDBC correspondiente y `DB_SSLMODE=require`. El usuario del docente permite consultar y operar datos. La creación del esquema se realiza con la cuenta propietaria de la base.

## Seguridad

La API es *stateless* y se protege con Spring Security y tokens JWT firmados con HS256.

- `POST /api/auth/login` valida usuario y contraseña (BCrypt) y devuelve un token con vigencia de 8 horas. Tras 5 intentos fallidos en 15 minutos responde 429.
- Cada petición envía el token en `Authorization: Bearer <token>`. Sin token o con uno vencido la respuesta es 401 en JSON.
- **ADMIN** tiene acceso completo. **EMPLEADO** consulta todo, registra ventas, reenvía tickets y da de alta o edita clientes; las demás escrituras responden 403.
- Usuarios y correo de prueba son exclusivos de ADMIN. Un administrador no puede desactivarse, quitarse el rol ni eliminarse a sí mismo.
- Si no existe ningún administrador activo, la API crea uno al arrancar con `ADMIN_USERNAME` y `ADMIN_PASSWORD`. Después se recomienda cambiar esa contraseña desde la pantalla de usuarios.
- Si `JWT_SECRET` no está definida se usa una clave temporal y los tokens dejan de servir al reiniciar; en producción debe configurarse.

## Reportes PDF y correo

La API genera con OpenPDF el ticket de cada venta (media carta), el inventario por lote (carta horizontal) y el reporte de ventas de un periodo. Cuando una venta tiene cliente con correo, el ticket se envía en HTML con el PDF adjunto; `POST /api/ventas/{id}/ticket` lo reenvía.

## Frontend

`frontend/` es una aplicación Angular 20 con componentes standalone, signals, control de flujo nuevo (`@if`, `@for`, `@defer`) y formularios reactivos. Los estilos están en SCSS con variables CSS (`src/estilos/`), con Plus Jakarta Sans para títulos e Inter para texto y cifras. El código se organiza en `core/` (servicios, modelos, guards e interceptores), `shared/` (etiqueta de lote, buscador, esqueletos de carga y estados vacíos), `layout/` y `features/` (auth, panel, ventas, inventario, personas y documentos). Un interceptor agrega el token JWT y otro centraliza los errores HTTP: traduce cada código a un mensaje claro y reintenta una vez las consultas cuando la API está despertando.

Cubre todas las operaciones de la API, con una interfaz distinta para cada rol:

| | Administrador (modo administrador) | Empleado (modo mostrador) |
|---|---|---|
| Inicio | Panel del negocio: ingresos del día y del mes, ticket promedio, lo más vendido del mes, productos por surtir y anaquel de caducidades | Punto de venta |
| Ventas | Historial completo, ticket PDF, reenvío por correo y cancelación | Tickets del día, ticket PDF y reenvío |
| Inventario | Alta, edición y baja de lotes, medicamentos, categorías y proveedores | Consulta de existencias, precio al público, caducidad y si requiere receta (sin proveedor ni acciones de borrado) |
| Personas y sistema | Clientes, empleados, usuarios y roles, archivos, reportes PDF, correo de prueba y Swagger | Clientes |

- **Permisos:** `rolGuard` lee `data.roles` de cada ruta y regresa a la pantalla de inicio del rol si no tiene acceso; la directiva `*siRol` y los signals `esAdmin()`/`rol()` de `AuthService` muestran u ocultan botones y columnas. El backend aplica las mismas reglas con Spring Security.
- **Punto de venta:** carrito con signals (`CarritoService`) que admite varios medicamentos, valida el stock en cada cambio y reparte las piezas entre lotes del que caduca antes al que caduca después (FEFO). Búsqueda por nombre, presentación, categoría o código de lote, con flechas y Enter. Los antibióticos piden marcar la receta antes de cobrar. Muestra subtotal, IVA (tasa 0 % en medicamentos), total, forma de pago y cambio.
- **Ventanas emergentes:** todas usan el componente `app-dialogo`: tache y botón Cancelar, cierre con Escape o clic fuera (bloqueado mientras hay una petición en curso), confirmación si el formulario tiene cambios, animación de entrada y salida y bloqueo del scroll de fondo.
- **Avisos y carga:** etiquetas de stock disponible, stock bajo, agotado y requiere receta; esqueletos de carga; botones con indicador mientras guardan; avisos al agregar a la cuenta y al completar una venta.
- Buscador predictivo en la barra superior (tecla `/`) que muestra precio y piezas disponibles y lleva al punto de venta.

La forma de pago, el efectivo recibido y la marca de receta se usan sólo en el mostrador: la base de datos no tiene columnas para guardarlos. La regla de receta se deriva de la categoría Antibióticos.

Requiere Node.js 20 o posterior. Con la API corriendo en `http://localhost:8080`:

```powershell
Set-Location frontend
npm ci
npm start
```

Abre http://localhost:4200. La compilación de producción (`npm run build`) usa la API de Render definida en `src/environments/environment.ts` y deja los archivos en `dist/frontend/browser`. Para publicarla como Static Site en Render se usa ese directorio, el comando `npm ci && npm run build` y una regla de reescritura de `/*` a `/index.html`. La URL del sitio se agrega a `FRONTEND_ORIGINS` en el servicio de la API.

## Validación del proyecto integrado

En la revisión del 6 de diciembre de 2026 se comprobó lo siguiente.

- Una copia del backend completó `mvn clean verify` con `BUILD SUCCESS`, compiló 66 archivos Java y generó el JAR ejecutable.
- La URL pública respondió con HTTP 200 en `/health`, Swagger UI y `/v3/api-docs`. OpenAPI documentó 24 rutas y 46 operaciones.
- Se comprobó el acceso a YugabyteDB con la cuenta del docente, la existencia de las nueve tablas y la coherencia de subtotales y totales de las ventas existentes.
- Los listados públicos de las ocho entidades de negocio y de archivos respondieron con HTTP 200.
- Se descargó un archivo desde el API y se comprobó que su huella SHA-256 coincidiera con la registrada.
- El informe PDF contiene las evidencias de registro y cancelación de ventas, caducidad, envío de correo desde Render, subida y descarga de archivos y documentación Swagger.

La comprobación del servicio desplegado se realizó mediante consultas y descarga de archivos. Las evidencias de operaciones de escritura y del envío de correo se presentan en el informe PDF.

## Organización del trabajo

- Persona 1 desarrolló la base PostgreSQL, la estructura del backend, las entidades y repositorios iniciales y los CRUD de Categoría y Proveedor.
- Persona 2 desarrolló los CRUD de Medicamento, Cliente y Empleado.
- Persona 3 desarrolló las operaciones de Lote, Venta y DetalleVenta y el envío de correo.
- Persona 4 desarrolló la gestión de archivos y la configuración de la base en la nube y del despliegue.

El repositorio integra estas funcionalidades. El trabajo en equipo utiliza ramas `feature/...` y pull requests a `main`.

`.gitignore` excluye `.env`, compilaciones, archivos de IDE y subidas locales. `.env.example` conserva valores de muestra. Las credenciales reales se configuran en cada entorno.

## Despliegue en la nube

La base de datos se aloja en YugabyteDB Aeon y el backend en un Web Service de Render, empaquetado con el Dockerfile de dos etapas de `backend/`. El directorio raíz del servicio es `backend` y el health check es `/health`.

La instancia utilizada para la entrega es **Render Starter**, según la configuración y las evidencias del informe. El informe documenta que el intento de envío de correo en la instancia gratuita devolvió 502 y que, tras pasar a Starter, el mismo endpoint respondió 200 y el correo se recibió en Gmail.

**La definición versionada en `render.yaml` todavía declara `plan: free`.** Para reproducir la configuración de la entrega, selecciona Starter en Render y revisa el plan al aplicar ese archivo.

Configura en Render `SPRING_PROFILES_ACTIVE=prod`, `DB_SSLMODE=require`, `DB_PREPARE_THRESHOLD=0`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` y `FRONTEND_ORIGINS`. Antes de desplegar esta versión sobre una base existente ejecuta `database/migracion_usuario.sql` con la cuenta propietaria; Hibernate valida el esquema al arrancar y la API no inicia si falta la tabla `usuario`. YugabyteDB debe permitir las conexiones procedentes del servicio de Render.

La URL base del API es https://farmacia-7cm2-api.onrender.com. Los accesos de consulta y la interfaz Swagger están disponibles en la sección inicial de este documento.
