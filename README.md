# GameBoXD

**GameBoXD** es una plataforma full-stack para gestionar, recomendar y reseñar videojuegos, inspirada en Letterboxd o Backloggd. Permite registrar títulos, puntuarlos, escribir reseñas y mantener listas personales de juegos jugados y pendientes, con autenticación de usuarios.

El proyecto se compone de una **API REST** (Spring Boot + MongoDB Atlas), una **SPA React** en `web-react/` (React + TypeScript + Vite + Tailwind CSS + React Router) y un despliegue automatizado en **Render** (API) y **GitHub Pages** (SPA). El frontend estático original en `web/` se conserva como referencia funcional y visual.

**Entornos publicados**

| Servicio | URL |
| --- | --- |
| Frontend | https://lepipae.github.io/GameBoXD/ |
| API | https://gameboxd-2nio.onrender.com/api |
| Swagger UI | https://gameboxd-2nio.onrender.com/swagger-ui/index.html |

---

## Stack tecnológico

### Backend
- **Java 26** (`<java.version>26</java.version>` en `pom.xml`). Un JDK 21 no compila: falla con `release version 26 not supported`.
- **Spring Boot 4.0.10** (parent BOM; mantiene actualizadas las dependencias transitivas corregidas).
- Spring Web MVC sobre Tomcat 11, Spring Security 7 + autenticación JWT (`jjwt 0.12.5`) con contraseñas `BCrypt`.
- **Spring Data MongoDB 5** contra MongoDB Atlas; validación con Hibernate Validator 9; Spring Boot Actuator (`/actuator/health`).
- **Springdoc OpenAPI 2.5.0** → Swagger UI para probar la API.
- **JaCoCo 0.8.15** para cobertura (primera versión compatible con el class file de Java 26).

### Frontend
- **SPA React (`web-react/`)**: React 18, TypeScript 5, Vite 6, Tailwind CSS 4, React Router 6 y fuente Inter local. Es el frontend desplegado en GitHub Pages.
- **Frontend estático (`web/`)**: HTML5, CSS3 y **ES modules sin bundler**; se conserva como referencia funcional y visual.
- **Tests**: Vitest + React Testing Library + jsdom en `web-react/` (67 tests en 8 archivos, `cd web-react && npm test`); Vitest + jsdom en `web/` (97 tests en 13 archivos, `cd web && npm test`).
- Diseño responsive con media queries ≤600 px, foco visible y atributos ARIA en los controles icono.

### Infraestructura y CI/CD
- **Docker multi-etapa**: compilación con `maven:3.9-eclipse-temurin-26` y ejecución con `eclipse-temurin:26-jre-alpine`, usuario no-root, `-Xmx256m -XX:+UseSerialGC` (ajustado al plan gratuito de Render).
- **Render** (Blueprint `render.yaml`, región Frankfurt) aloja la API; **GitHub Pages** aloja la SPA React (`web-react/dist`).
- Cuatro flujos de GitHub Actions en `.github/workflows/`:
  - `ci.yml`: ejecuta los tests del frontend estático, typecheck/tests/build de `web-react/` y los tests del backend.
  - `deploy.yml`: compila con JDK 26 y dispara el deploy hook de Render cuando cambian `src/**`, `pom.xml`, `Dockerfile` o `render.yaml`. No ejecuta tests (dependen de Atlas y su latencia puede tumbar el job en cascada).
  - `pages.yml`: construye `web-react/` con Node 22 y publica `dist/` en GitHub Pages en cada push a `main`.
  - `keep-alive.yml`: ping cada 10 minutos a `/api/ping` para evitar el arranque en frío del plan free de Render.

---

## Estructura del repositorio

```
.
├── pom.xml                      # Java 26, Spring Boot 4.0.10, JaCoCo
├── Dockerfile                   # Build multi-etapa para Render
├── render.yaml                  # Blueprint del servicio Docker
├── .env.example                 # Plantilla de variables de entorno
├── src/
│   ├── main/java/org/palomafp/apijuegos/api/
│   │   ├── controladores/       # REST controllers (API + ping + imágenes)
│   │   ├── services/            # Lógica de negocio y caché temporal
│   │   ├── repositories/        # Repositorios Spring Data MongoDB
│   │   ├── modelo/              # Entidades, DTOs y validadores
│   │   └── security/            # JWT, filtros y configuración de seguridad
│   ├── main/resources/application.properties
│   └── test/                    # JUnit 5 + Mockito + tests de integración
├── web/
│   ├── index.html               # Landing: hero, recomendaciones, catálogo
│   ├── busqueda.html            # Búsqueda y filtros con paginación
│   ├── detalleJuego.html        # Ficha de un juego
│   ├── insertar.html            # Alta de juegos
│   ├── login.html               # Inicio de sesión / registro
│   ├── miLista.html             # Lista personal del usuario
│   └── recursos/
│       ├── style.css            # Estilos compartidos (fuente de verdad)
│       ├── api.js, auth.js, header.js, redirect.js, ui.js
│       ├── img/                 # SVG versionados (iconos y marca)
│       ├── <pagina>/            # CSS y JS específicos + __tests__/
│       └── fuentes/             # Inter auto-hospedada
├── web-react/                   # SPA React (frontend desplegado)
│   ├── public/                  # img/ y fuentes/inter-latin.woff2
│   ├── src/
│   │   ├── components/          # Navbar, Footer, GameCard, GameImage...
│   │   ├── context/             # AuthContext, ToastContext
│   │   ├── pages/               # HomePage, LoginPage, SearchPage, GameDetailPage...
│   │   ├── services/            # api.ts, session, redirect, imagenes...
│   │   ├── styles/              # CSS porteado + spa.css
│   │   ├── utils/               # basePath.ts (assets y rutas), collection.ts
│   │   ├── types/api.ts         # DTOs y enums del backend
│   │   └── __tests__/           # Tests Vitest + RTL
│   ├── .env.example             # Variables de desarrollo
│   ├── vite.config.ts           # Proxy /api, base /GameBoXD/ y fallback 404.html
│   └── package.json
└── .github/workflows/           # ci.yml, deploy.yml, pages.yml, keep-alive.yml
```

---

## Puesta en marcha local

### Prerrequisitos

- **JDK 26** (`JAVA_HOME` apuntando a JDK 26). El repo incluye el Maven Wrapper (`./mvnw`).
- Acceso a **MongoDB Atlas**: la URI del clúster está en `application.properties` y las credenciales se inyectan por `.env`.
- **Node.js + npm** solo si vas a ejecutar los tests del frontend.

### 1. Variables de entorno

```bash
cp .env.example .env
```

El código actual consume únicamente estas cuatro variables:

```env
MONGO_USER=your_user
MONGO_PASS=your_password
MONGO_DB=Api
CLAVE_CIFRADO=una_clave_aleatoria_de_al_menos_32_caracteres
```

> ⚠️ Nunca commitees `.env`: contiene secretos reales y está en `.gitignore`.
>
> El resto de entradas de `.env.example` (`EC2_HOST`, `RENDER_DEPLOY_URL`, `STEAM_GRID_API_KEY`, `STEAM_API_KEY`) son heredadas del antiguo despliegue en EC2 y **ya no se usan**. En Render, `MONGO_*` y `CLAVE_CIFRADO` se definen en el panel del servicio (no en `render.yaml`) y el hook de despliegue se guarda como secreto de GitHub `RENDER_DEPLOY_HOOK_URL`.

### 2. Backend

```bash
export JAVA_HOME=/usr/lib/jvm/java-26
./mvnw spring-boot:run
```

La API queda en `http://localhost:8080` y Swagger UI en `http://localhost:8080/swagger-ui/index.html`.

### 3. Frontend

#### Frontend estático (`web/`)

```bash
cd web
python3 -m http.server 3000
```

Abre `http://localhost:3000`.

> **Importante — CORS (solo frontend estático):** `web/recursos/api.js` fija `https://gameboxd-2nio.onrender.com/api` como `BASE_URL`, y `CorsConfig.java` solo permite los orígenes `https://lepipae.github.io`, `https://gameboxd-2nio.onrender.com`, `http(s)://localhost:3000` y `http(s)://localhost:5500`. Sirve la web en **3000 o 5500**; desde cualquier otro puerto las peticiones a la API serán bloqueadas. Para apuntar la web a una API local hay que cambiar `BASE_URL` en `api.js` y añadir el origen a la whitelist.

#### Frontend React (`web-react/`)

```bash
cd web-react
npm install
npm run dev
```

Abre `http://127.0.0.1:5173`. En desarrollo, Vite reenvía las peticiones `/api` al backend local (`http://127.0.0.1:8080` por defecto), así que la app usa el mismo origen y no hay errores de CORS. Arranca antes el backend con `./mvnw spring-boot:run`.

Opcionalmente, copia `web-react/.env.example` a `web-react/.env.local`:

- `VITE_DEV_PROXY_TARGET`: destino del proxy de Vite (por defecto `http://127.0.0.1:8080`).
- `VITE_API_URL`: URL absoluta de la API; si se define, la app no pasa por el proxy y también se usa en `npm run build`.
- `VITE_API_URL_ALT`: segunda URL para lecturas en la carrera con `Promise.any`.

Sin variables, `npm run build` mantiene las URLs públicas de Render y code.run. El build usa la ruta base `/GameBoXD/` y genera `404.html` para que las rutas profundas funcionen en GitHub Pages.

### 4. Tests

```bash
# Backend: 157 tests (necesita conectividad con MongoDB Atlas)
export JAVA_HOME=/usr/lib/jvm/java-26
./mvnw -o test

# Frontend estático: 97 tests (Vitest + jsdom)
cd web && npm test

# Frontend React: 67 tests (Vitest + React Testing Library)
cd web-react && npm test
cd web-react && npm run typecheck && npm run build
```

Con las dependencias ya descargadas, `./mvnw -o compile` funciona en modo offline.

---

## API REST (resumen)

Base: `/api`. Todas las respuestas de error tienen el formato `{ "error": "...", "status": n }`.

| Endpoint | Uso principal |
| --- | --- |
| `POST /api/auth/login` | Login; devuelve el token JWT |
| `GET /api/videojuegos/pagina?page&size&q&tag&dev` | Catálogo paginado; total en la cabecera `X-Total-Count` |
| `GET /api/videojuegos/recomendaciones?limit` | Recomendaciones aleatorias (agregación `$sample`) |
| `GET /api/videojuegos/mas-resenyas` | Juego más reseñado (hero del index) |
| `GET /api/videojuegos/lote` · `/desarrolladoras/opciones` | Carga agrupada para formularios |
| `GET /api/videojuegos/{miId}` · `POST /api/videojuegos` · `DELETE /api/videojuegos/{miId}` | CRUD de juegos |
| `GET /api/ficha/{miId}` | Ficha completa de un juego |
| `GET /api/lista/{miId}` · `/{miId}/ficha` · `POST /api/lista` · `DELETE /api/lista/{miId}` | Lista personal del usuario |
| `GET /api/usuarios` · `POST /api/usuarios` | Gestión de usuarios |
| `GET /api/desarrolladoras` · `/lote` · `/nombre/{nombre}` | Desarrolladoras |
| `GET /api/imagenes?url=&w=&h=` | Proxy de portadas: solo `cdn2.steamgriddb.com`, escalado progresivo y caché de 7 días |
| `GET /api/ping` | Sonda de keep-alive (no toca la base de datos) |
| `GET /actuator/health` | Health check usado por Render |

> `detalleJuego.html?id=` espera el **`miId` numérico** (el que usa `GET /api/ficha/{miId}`), no el id de MongoDB.

---

## Convenciones del frontend

- `web/recursos/style.css` es la **fuente de verdad** para reset, header, footer, buscador, títulos, foco y fondo. El CSS específico de cada página no duplica esas reglas.
- No renombrar los IDs usados por los scripts (`btn-user-icon`, `search-input-field`, `results-grid`, `hero-imagen`, `r1`…`r4`, etc.).
- Toda `<img>` lleva `alt` (vacío si es decorativa); los botones icono llevan `aria-label`; los contenedores de toasts llevan `aria-live="polite"`.
- `window.GameBoXDImagenes` (`recursos/api.js`) centraliza las portadas:
  - `tieneUrlImagen(url)` descarta valores vacíos.
  - `aplicarImagen(img, url, alFallar?)` cae a `placeholder-game.svg` si la imagen falla.
  - `aplicarImagenResponsiva(img, url, alFallar?, anchos, sizes)` genera `srcset`/`sizes` y usa el proxy `/api/imagenes`.
- Las portadas son de terceros (SteamGridDB); el antiguo bucket S3 desapareció y sus URLs siguen en la BD, por eso esos juegos muestran la portada genérica. Los iconos y la marca sí son SVG propios y versionados.

---

## Rendimiento

- Paginación real en servidor (`/videojuegos/pagina` + `X-Total-Count`), agregación `$sample` para recomendaciones, endpoints `/lote` y proyecciones para cargar menos campos.
- Proxy `/api/imagenes` con lista blanca, escalado progresivo por mitades y `Cache-Control: max-age=604800, immutable`.
- `CacheTemporal` en memoria para catálogo, hero y ficha, con `Cache-Control` público acorde en las respuestas.
- 11 índices de MongoDB creados de forma idempotente al arrancar (`IndicesMongo`).
- Compresión HTTP y hilos virtuales habilitados en `application.properties`.
- Frontend con `srcset` en búsqueda, ficha y tarjetas del index.

---

## Despliegue

- **API (Render):** el push a `main` que toque `src/**`, `pom.xml`, `Dockerfile` o `render.yaml` ejecuta `deploy.yml`, que compila el JAR con JDK 26 y llama al deploy hook de Render. Render construye la imagen del `Dockerfile`, usa `/actuator/health` como health check e inyecta los secretos desde su panel.
- **Frontend (GitHub Pages):** cada push a `main` ejecuta `pages.yml`, que instala dependencias con Node 22, ejecuta `npm run build` en `web-react/` y publica `web-react/dist`. El build usa la ruta base `/GameBoXD/` y genera `404.html` para que las rutas profundas (`/juego/:id`, `/miLista`, etc.) funcionen al recargar. `web/` se conserva como referencia y ya no se despliega.
- **Keep-alive:** `keep-alive.yml` consulta `/api/ping` cada 10 minutos para mantener despierta la API del plan free. Se usa `/api/ping` y no `/actuator/health` porque este último devuelve 503 si Atlas falla, lo que impediría despertar el contenedor.

### Docker local

```bash
docker build -t gameboxd-api .
docker run -d -p 8080:8080 --env-file .env --name gameboxd-app gameboxd-api
```

---

## Estado de las dependencias

- **Maven:** tras actualizar el parent a Spring Boot 4.0.10, un escaneo OSV de los 124 artefactos resueltos no reporta vulnerabilidades. Spring Framework 7.0.11, Security 7.0.9, Tomcat 11.0.27, Logback 1.5.38, Log4j 2.25.5 y Jackson 2.21.8/3.1.8 incluyen los parches de seguridad correspondientes.
- **npm:** `springdoc 2.5.0`, `jjwt 0.12.5` y `JaCoCo 0.8.15` no tienen avisos conocidos. Los avisos de `npm audit` afectan solo a `devDependencies` del toolchain de Vitest (no se envían al navegador) y requerirían subir a Vitest 5.x.

---

*Desarrollado para el IES Virgen de la Paloma, Grado Superior en Desarrollo de Aplicaciones Multiplataforma (DAM).*
