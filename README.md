# Proyecto-Farmacia7CM2

Sistema de base de datos y API REST para gestionar una farmacia: inventario por lote y caducidad, catálogo de medicamentos, proveedores, clientes y ventas. Busca reducir mermas por caducidad, descontrol de stock y errores de cobro. Incluye envío de correos y subida de archivos.

Base de trabajo de la Persona 1 para integrar el segundo avance. Usa Java 21, Spring Boot 3.5.16, Maven, PostgreSQL y Springdoc 2.8.17. El código Java y el JSON usan camelCase. Las tablas y columnas SQL usan snake_case con mapeos JPA explícitos.

## Contenido

- `database/farmacia.sql` crea las ocho tablas e inserta datos ficticios coherentes.
- `database/validar.sql` muestra los conteos y comprueba subtotales, totales y vigencia de los lotes vendidos.
- `backend/` contiene la aplicación, ocho entidades, ocho repositorios y los CRUD de Categoría y Proveedor.
- `.env.example` contiene las variables de configuración y valores de ejemplo.

## Requisitos

Instala un JDK 21, Maven 3.6.3 o posterior y PostgreSQL. La validación de esta entrega se realiza con PostgreSQL 17. También puedes levantar PostgreSQL mediante Docker Desktop.

Comprueba las herramientas en una terminal.

```powershell
java -version
mvn -version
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

**El script reinicia las ocho tablas del proyecto y sus datos.** Ejecútalo en una base de desarrollo exclusiva. Toda la carga está dentro de una transacción. Al repetirla se reinician los identity y se reconstruyen los datos de prueba.

La carga inicial contiene 3 categorías, 3 proveedores, 3 empleados, 3 clientes, 5 medicamentos, 7 lotes, 3 ventas y 3 detalles. Los totales son 91.00, 89.90 y 124.00. Los stocks de los primeros tres lotes ya reflejan las salidas de 2, 1 y 2 unidades. Hay una venta sin cliente, un lote vencido, otro que vence en siete días y uno agotado. Las fechas son relativas al día de ejecución.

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

Abre [Swagger UI](http://localhost:8080/swagger-ui.html). El navegador sigue la redirección a la interfaz. El documento OpenAPI está en [API docs](http://localhost:8080/v3/api-docs).

Hibernate valida las ocho entidades frente al esquema al arrancar. El esquema se administra con el SQL de `database/`. Si cambias una columna, actualiza también su entidad JPA y el diccionario del informe.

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
| Correo | `POST /api/correos/prueba` | Prueba del SMTP de Gmail |

### Reglas de la venta

`POST /api/ventas` recibe el empleado, el cliente opcional y las partidas (`idLote`, `cantidad`). En una sola transacción bloquea cada lote con `SELECT ... FOR UPDATE`, rechaza lotes vencidos o sin stock suficiente (422), toma el precio del catálogo, calcula subtotales y total y descuenta existencias. Si cualquier partida falla no se guarda nada. Al confirmarse, si el cliente tiene correo se le envía el ticket en HTML de forma asíncrona; un fallo de SMTP no revierte la venta.

### Archivos

Se aceptan pdf, png, jpg, jpeg, webp y txt hasta 10 MB. El servicio limpia el nombre, valida la extensión, calcula la huella SHA-256 y guarda el contenido en la tabla `archivo` (BYTEA). Se guarda en la base de datos porque el disco de Render es efímero y se borra en cada reinicio.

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

Los datos inválidos producen 400, los recursos inexistentes 404, los duplicados o eliminaciones bloqueadas por relaciones 409 y los errores inesperados 500. La respuesta 500 contiene un mensaje genérico. Una categoría con medicamentos o un proveedor con lotes devuelve 409 al intentar eliminarlo.

## Modelo acordado

Se conservan los nombres de tablas y columnas de la sección 4 del documento de contexto. Las decisiones posteriores acordadas para esta entrega son las siguientes.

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

Cada `id_lote` representa una entrada de inventario y conserva su proveedor. Los CHECK de una fila validan precios, cantidades, stock, fechas y subtotal. La igualdad entre el total y las partidas se comprobará en el servicio de ventas y se verifica para los datos iniciales con `validar.sql`.

La Persona 3 implementará la venta en una sola transacción, incluida la comprobación de stock con protección frente a ventas concurrentes, el descuento de existencias y los importes. La regla de caducidad acordada rechaza fechas anteriores al día de venta. FEFO ordena los lotes vigentes y disponibles por fecha de caducidad. Las entidades y repositorios de esas operaciones ya forman parte de esta base.

### Entidades y repositorios para integrar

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

El paquete base es `com.equipo.farmacia`. Contiene `config`, `controller`, `service`, `repository`, `entity`, `dto` y `exception`. Todas las relaciones se representan mediante `@ManyToOne` con carga diferida y `@JoinColumn` explícito. Las relaciones de Java se llaman `categoria`, `proveedor`, `medicamento`, `cliente`, `empleado`, `venta` y `lote`, según la entidad. Cada repositorio extiende `JpaRepository<Entidad, Integer>`.

Los controladores devuelven DTOs. Para las siguientes funcionalidades, crea sus DTOs y realiza los mapeos dentro de la transacción para acceder a las relaciones diferidas. Los métodos de escritura de los servicios de Categoría y Proveedor ya usan `@Transactional`.

## Variables y perfil prod

| Variables | Uso |
|---|---|
| `SPRING_PROFILES_ACTIVE`, `PORT` | Perfil de ejecución y puerto HTTP |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Conexión JDBC y credenciales |
| `DB_SSLMODE` | `disable` en local y `require` en prod |
| `DB_POOL_SIZE`, `DB_PREPARE_THRESHOLD` | Tamaño del pool y prepared statements |
| `SHOW_SQL` | Registro SQL opcional en local |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Configuración SMTP preparada para la Persona 3 |
| `STORAGE_BUCKET`, `STORAGE_LOCAL_PATH`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Configuración preparada para la Persona 4 |
| `MAX_FILE_SIZE`, `MAX_REQUEST_SIZE` | Límites multipart |

Los datos de conexión de BD son necesarios para arrancar. Correo y almacenamiento tienen valores vacíos o de ejemplo para desarrollar los CRUD antes de configurar esos servicios.

Para prod, la Persona 4 configurará `SPRING_PROFILES_ACTIVE=prod`, `DB_SSLMODE=require` y la URL JDBC, usuario y contraseña de la conexión proporcionada por Supabase. Puede utilizar el pooler. `DB_PREPARE_THRESHOLD=0` permite trabajar con conexiones donde se deshabilitan prepared statements del servidor. El perfil prod conserva `ddl-auto=validate` y desactiva el registro de SQL. Las credenciales se configuran mediante variables del entorno de despliegue.

La dependencia Spring Mail y sus variables están preparadas para el trabajo de la Persona 3. Las variables de Storage y límites multipart están preparadas para el trabajo de la Persona 4.

## Validación de esta entrega

Comprobaciones realizadas el 1 de diciembre de 2026 con Java 21 y PostgreSQL 17.10.

- `mvn clean verify` terminó con `BUILD SUCCESS`, compiló los 29 archivos Java y generó el JAR ejecutable.
- El SQL se ejecutó completo en una base limpia y se volvió a ejecutar correctamente. Los conteos finales fueron 3 categorías, 3 proveedores, 3 empleados, 3 clientes, 5 medicamentos, 7 lotes, 3 ventas y 3 detalles.
- Se comprobaron los subtotales, los totales 91.00, 89.90 y 124.00, las fechas y los stocks de los datos iniciales.
- Trece escrituras inválidas fueron rechazadas por restricciones de la base de datos. También se verificaron los códigos de lote repetidos, las fechas iguales, el teléfono opcional y el correo de cliente compartido.
- El arranque con `local` cargó `.env`, conectó a PostgreSQL y validó las ocho entidades. Se confirmaron los nombres SQL, las ocho columnas identity y las siete llaves foráneas.
- El perfil `prod` arrancó mediante variables de entorno contra la misma base local de prueba, con SSL desactivado expresamente para esa comprobación.
- Se comprobaron por HTTP la redirección de Swagger, su HTML, CSS y JavaScript, y el documento OpenAPI con diez operaciones y esquemas de respuesta JSON.
- Ambos CRUD completaron altas, consultas, modificaciones y bajas. Se comprobaron validaciones, duplicados, conflictos de eliminación, rollback de modificaciones rechazadas y el formato de errores. Una falla de base de datos provocada temporalmente confirmó la respuesta 500 genérica y la recuperación posterior.
- Dos altas concurrentes de una categoría con el mismo nombre produjeron una creación 201 y un conflicto 409.
- Las pruebas HTTP eliminaron sus registros temporales. Se revisaron las exclusiones de Git y los archivos de entrega para comprobar que las credenciales de prueba quedaran fuera del código compartido.

## Trabajo del equipo

- Persona 2 implementa los CRUD de Medicamento, Cliente y Empleado utilizando estas entidades y repositorios. La validación del RFC del empleado debe corresponder a ese identificador.
- Persona 3 implementa Lote, Venta, DetalleVenta y correo.
- Persona 4 implementa archivos, configura Supabase y despliega el backend.
- Cada persona trabaja en una rama `feature/...`, documenta sus endpoints en Swagger y abre un pull request a `main`.

Después de publicar el repositorio, cada integrante podrá clonarlo, copiar `.env.example` a `.env`, crear su base local, ejecutar los dos scripts SQL y arrancar el backend con los pasos anteriores.

`.gitignore` excluye `.env`, compilaciones, archivos de IDE y subidas locales. Conserva `.env.example` con valores de muestra. La cuenta y la contraseña de aplicación de Gmail, las claves de Supabase y las credenciales de la nube se completan en cada entorno.

## Despliegue en la nube (segundo avance)

- **Base de datos:** YugabyteDB Aeon (PostgreSQL compatible). Se crea la base `farmacia_db` y se ejecuta `database/farmacia.sql`. La URL JDBC es `jdbc:postgresql://<host>:55433/farmacia_db` con `DB_SSLMODE=require`.
- **Backend:** Render, Web Service con Docker (`backend/Dockerfile`). `render.yaml` define el servicio; en el panel se capturan `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `MAIL_USERNAME`, `MAIL_PASSWORD` y `MAIL_FROM`.
- En YugabyteDB la lista de IP permitidas debe incluir las IP de salida de Render (o `0.0.0.0/0` durante la evaluación).
- Swagger UI queda en `https://<servicio>.onrender.com/swagger-ui.html`. El plan gratuito se suspende sin tráfico; la primera petición tarda cerca de un minuto en despertar.
