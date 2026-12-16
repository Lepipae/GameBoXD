# AGENTS.md — GameBoXD

Guía para agentes (y desarrolladores) que trabajen en este repositorio. Léela antes
de tocar código: resume la arquitectura, los comandos, las convenciones y las
cosas que no se deben romper.

## 1. Resumen del proyecto

**GameBoXD** es una plataforma full-stack para gestión, recomendación y reseña de
videojuegos (inspirada en Letterboxd/Backloggd).

- **Backend**: API REST en Java/Spring Boot + MongoDB + JWT.
- **Frontend React**: SPA en `web-react/` (React + TypeScript + Vite + Tailwind CSS + React Router). Es el frontend nuevo.
- **Frontend estático**: páginas HTML/CSS/JS originales en `web/` (sin bundler). Se conserva como referencia funcional y visual.
- **Despliegue**: Docker + Render (backend) y GitHub Pages (publica `web-react/dist`), vía GitHub Actions.

## 2. Stack tecnológico real

> Nota: el README menciona JDK 21, pero el proyecto compila con **JDK 26** (ver
> `pom.xml`, `<java.version>26</java.version>` y el workflow de Render).

- Java 26, Spring Boot 4.0.6, Spring Security + JWT (JJWT 0.12.5), Spring Data MongoDB.
- Frontend React (`web-react/`): React 18, TypeScript 5, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), React Router 6, fuente Inter local.
- Frontend estático (`web/`): HTML5, CSS3, JavaScript ES modules, fuente Inter.
- Tests backend: JUnit 5 + Mockito + Spring Boot Test + JaCoCo.
- Tests frontend: Vitest + jsdom en `web/`; Vitest + React Testing Library + jsdom en `web-react/`.

## 3. Estructura del repositorio

```
GameBoXD/
├── src/main/java/org/palomafp/apijuegos/api/   # Backend Spring Boot
├── src/test/...                                # Tests backend
├── pom.xml
├── Dockerfile, render.yaml
├── web/                                        # Frontend estático
│   ├── index.html, busqueda.html, detalleJuego.html, login.html,
│   │   miLista.html, insertar.html
│   ├── recursos/
│   │   ├── style.css               # Estilos compartidos (fuente de verdad)
│   │   ├── api.js, auth.js, header.js, redirect.js, ui.js
│   │   ├── img/                    # Iconos SVG versionados
│   │   ├── index/, busqueda/, detalle/, insertar/, lista/, login/
│   └── package.json                # Scripts de test (vitest)
├── web-react/                                  # SPA React (frontend nuevo)
│   ├── public/                                 # img/ y fuentes/inter-latin.woff2
│   ├── src/
│   │   ├── components/                         # Navbar, Footer, GameCard, GameImage, ErrorOverlay...
│   │   ├── context/                            # AuthContext, ToastContext
│   │   ├── pages/                              # HomePage, LoginPage, SearchPage, GameDetailPage...
│   │   ├── services/                           # api.ts (apiFetch, resolveApiBases), session, redirect...
│   │   ├── styles/                             # CSS original porteado + spa.css
│   │   ├── types/api.ts                        # DTOs y enums fieles al backend
│   │   ├── __tests__/                          # Tests Vitest + RTL
│   │   ├── index.css                           # Tokens @theme, @font-face Inter e imports
│   │   └── App.tsx, main.tsx
│   ├── .env.example                            # Variables de desarrollo documentadas
│   ├── vite.config.ts                          # Proxy /api, base /GameBoXD/, fallback 404.html y Vitest
│   └── package.json
└── .github/workflows/              # CI/CD
```

## 4. Comandos esenciales

### Backend
```bash
# Compilar
export JAVA_HOME=/usr/lib/jvm/java-26
./mvnw -o compile

# Tests (requieren MongoDB Atlas accesible; pueden tardar)
./mvnw -o test

# Ejecutar en local
./mvnw spring-boot:run

# Empaquetar sin tests (como CI de Render)
./mvnw -B clean package -DskipTests
```

### Frontend estático (`web/`)
```bash
cd web
npm test                 # vitest run (54 tests)
python3 -m http.server 3000   # servir la web en http://localhost:3000
```

### Frontend React (`web-react/`)
```bash
# 1) Arranca primero el backend local en otra terminal:
#    ./mvnw spring-boot:run   (API en http://127.0.0.1:8080)

cd web-react
npm install
npm run dev              # http://127.0.0.1:5173
npm test                 # vitest run
npm run typecheck        # tsc --noEmit
npm run build            # tsc --noEmit && vite build
```

Flujo de desarrollo con proxy de Vite:
- `npm run dev` sirve la SPA en `http://127.0.0.1:5173` y reenvía las peticiones `/api` a `VITE_DEV_PROXY_TARGET` (por defecto `http://127.0.0.1:8080`). La app usa `/api` del mismo origen, así que no hay errores de CORS.
- Si el backend local usa otro puerto, copia `web-react/.env.example` a `web-react/.env.local` y ajusta `VITE_DEV_PROXY_TARGET=http://127.0.0.1:<puerto>`. No sirvas la SPA con otro servidor estático: el proxy solo existe en Vite.
- El backend local debe estar arrancado antes de cargar datos. `CorsConfig.java` solo permite los orígenes de `web/` (`localhost/127.0.0.1:3000` y `:5500`, GitHub Pages y Render), no `:5173`; por eso en desarrollo se usa el proxy.
- `VITE_API_URL` (absoluta) desactiva el proxy de desarrollo y fija la API también en `npm run build`; `VITE_API_URL_ALT` define la URL alternativa para lecturas. Sin variables, el build de producción mantiene las URLs públicas de Render y code.run.
- El proxy es solo de desarrollo (`npm run dev`); el build (`npm run build`) no lo usa.
- `npm run build` genera `web-react/dist` con base `/GameBoXD/` y copia `index.html` a `404.html` para las rutas profundas de GitHub Pages. En desarrollo y tests la base es `/`.

### Docker
```bash
docker build -t gameboxd-api .
docker run -d -p 8080:8080 --env-file .env --name gameboxd-app gameboxd-api
```

## 5. Variables de entorno

El backend lee `.env` (importado vía `spring.config.import`). Ejemplo:
```env
MONGO_USER=...
MONGO_PASS=...
MONGO_DB=Api
CLAVE_CIFRADO=claveLargaDeAlMenos256Bits
EC2_HOST=localhost
```

### Frontend React (`web-react/.env.local`, opcional)
Copia `web-react/.env.example` a `web-react/.env.local` (ignorado por git; no commitear):
```env
VITE_DEV_PROXY_TARGET=http://127.0.0.1:8080
# VITE_API_URL=http://127.0.0.1:8080/api
# VITE_API_URL_ALT=https://p01--gameboxd--g8wgdjwpxknm.code.run/api
```
- `VITE_DEV_PROXY_TARGET`: destino del proxy de Vite para `/api` en `npm run dev`.
- `VITE_API_URL`: URL absoluta de la API; si se define, la app no pasa por el proxy y también se usa en el build.
- `VITE_API_URL_ALT`: segunda URL para lecturas (`Promise.any`); en producción, sin variables, se usa la de code.run.

## 6. Convenciones de código

### Backend (Java)
- Paquete base: `org.palomafp.apijuegos.api`.
- Capas: `controladores`, `services`, `repositories`, `modelo`, `security`.
- Estilo: Spring Boot estándar, inyección por constructor cuando sea posible.
- No subir credenciales; usar `.env`/secretos de GitHub.

### Frontend estático — CSS (`web/`)
- **`web/recursos/style.css` es la fuente de verdad** para reset, header, footer,
  buscador, títulos de sección, foco (`:focus-visible`), fondo con efectos y
  utilidades compartidas.
- **Todas las páginas deben incluir `recursos/style.css` antes de su CSS
  específico** (`recursos/<pagina>/<pagina>Style.css`).
- El CSS específico de cada página **no debe duplicar** reset, header, footer,
  `.icon-button`, `.nav-button`, `.social`, `.section-title` ni estilos de foco.
  Solo debe contener estilos propios de la página.
- Si se modifica `style.css`, **actualizar y verificar todas las páginas**
  (`index`, `busqueda`, `detalleJuego`, `login`, `miLista`, `insertar`) para que
  sigan viéndose bien y coherentes.
- Mantener el anillo de foco accesible: regla `:focus-visible` con `outline`
  visible y `outline: none` solo en `:focus:not(:focus-visible)`.

### Frontend estático — HTML/JS (`web/`)
- No eliminar ni renombrar los IDs que usan los scripts:
  - Header: `btn-user-icon`, `btn-todos-juegos`, `btn-mi-lista`, `link-mi-lista`,
    `.header-left`.
  - Index hero: `hero-right`, `hero-enlace`, `hero-imagen`.
  - Recomendaciones: `r1`..`r4`.
  - Búsqueda: `search-input-field`, `btn-buscar`, `results-info-text`,
    `results-grid`, `contenedor-cargar-mas`, `btn-cargar-mas`.
  - Mi lista: `toast-container`, `game-grid`, etc.
- `header.js` se carga en todas las páginas y adapta los botones según la sesión.
- `index.html` no debe hardcodear imágenes externas en el hero (lo pinta
  `indexScript.js` desde `/videojuegos/mas-resenyas`).
- Los botones/enlaces solo-icono deben tener `aria-label` (o texto visible).
- Toda `<img>` debe tener atributo `alt` (vacío si es decorativa).
- Los contenedores `#toast-container` deben tener `aria-live="polite"`.

### Frontend React (`web-react/`)
- SPA con rutas `/`, `/login`, `/busqueda`, `/juego/:id`, `/miLista`, `/insertar`; `ProtectedRoute` exige sesión.
- **No decodificar el JWT en el cliente**: la sesión (`jwt_token`, `currentUser` en `sessionStorage`) se gestiona con `AuthContext` y los endpoints `/api/usuarios...`. El perfil público no expone `rol`; la autorización real la valida el backend.
- **No introducir N+1**: usar los endpoints agregados (`/api/ficha/{id}`, `/api/lista/{id}/ficha`, `/api/usuarios/lote?ids=...`) a través de `src/services/`.
- Todas las peticiones pasan por `apiFetch`/`API_BASE_URL` de `src/services/api.ts`; no hardcodear URLs de la API ni usar `fetch` directo. Así se mantienen proxy, token, errores y carrera de lecturas.
- **Fidelidad visual**: los tokens reales están en `@theme` de `src/index.css` (extraídos de `web/recursos/style.css`) y los estilos por página en `src/styles/`. Prohibidos los colores genéricos de Tailwind (`slate-*`, `zinc-*`, `blue-*`...) que no existan en el diseño original.
- Conservar DOM semántico, clases, IDs, atributos ARIA, foco visible y textos de `web/`. Botones solo-icono con `aria-label`; toda `<img>` con `alt`; `#toast-container` con `aria-live="polite"`.
- Usar `GameImage`/servicios de imágenes para la cadena optimizada → original → `/img/placeholder-game.svg`. Los assets propios viven en `public/img/` y `public/fuentes/`.
- En JSX, construir las URLs de assets de `public/` con `assetUrl()` (`src/utils/basePath.ts`), nunca con `/img/...` directo: el build de GitHub Pages sirve la app bajo `/GameBoXD/`. Las rutas de retorno usan `stripBasePath()` para no duplicar esa base.
- No modificar el backend (`src/`, `pom.xml`, `Dockerfile`, `.github/`) desde cambios del frontend. No borrar `web/` mientras siga siendo la referencia.

## 7. Tests y calidad

### Frontend estático (Vitest)
- Ubicación: `web/recursos/**/__tests__/**/*.test.js`.
- Comando: `cd web && npm test`.
- Suites relevantes: `accessibility.test.js` (a11y), `hero.test.js` (hero dinámico),
  `ui.test.js`, tests de paginación/error overlay.
- **Todos los tests deben pasar antes de commitear.**

### Frontend React (Vitest + React Testing Library)
- Ubicación: `web-react/src/__tests__/*.test.{ts,tsx}`; setup en `web-react/src/test/setup.ts` y utilidades en `web-react/src/test/utils.tsx`.
- Comandos: `cd web-react && npm test`; verificación completa con `npm run typecheck` y `npm run build`.
- Suites: autenticación/redirección, búsqueda y paginación, ficha sin N+1, mi lista, imágenes, accesibilidad, resolución de URLs/proxy (`api.test.ts`) y ruta base de GitHub Pages (`basePath.test.ts`).
- En modo test (`MODE=test`) `apiFetch` no lanza la carrera de URLs y `resolveApiBases` no usa el proxy de desarrollo; los mocks referencian `API_BASE_URL` para no acoplar los tests a una URL fija.
- **Todos los tests y el build deben pasar antes de commitear.**

### Backend (JUnit)
- Comando: `./mvnw -o test`.
- Los tests de integración usan MongoDB Atlas; si Atlas va lento pueden fallar en
  cascada. CI de Render hace `package -DskipTests` por eso.
- La cobertura se genera con JaCoCo.

### Checklist antes de un commit
1. `cd web && npm test` → 0 fallos.
2. `cd web-react && npm test && npm run build` → 0 fallos.
3. `./mvnw -o test` → 0 fallos (si hay conectividad a Mongo).
4. Si se tocó `style.css` o `src/styles/`, revisar visualmente las páginas afectadas en `web/` y `web-react/`.
5. Verificar que no se rompieron los IDs/atributos de accesibilidad.
6. Si el cambio afecta a la API en desarrollo, probar `npm run dev` con el backend local y comprobar que `/api` responde por el proxy sin errores de CORS.

## 8. Git y despliegue

- Rama principal: `main`.
- Push a `main` dispara:
  - `deploy.yml` (Render) si cambian `src/**`, `pom.xml`, `Dockerfile` o `render.yaml`.
  - `pages.yml` (GitHub Pages): construye `web-react/` con Node 22 y publica `web-react/dist`; `web/` se conserva como referencia y ya no se despliega.
  - `ci.yml`: ejecuta los tests del frontend estático, typecheck/tests/build de `web-react/` y los tests del backend.
- Commits con mensaje descriptivo (convención `feat|fix|docs(scope): descripción`).
- No commitear `.env`, `web-react/.env.local`, `target/`, `node_modules/` ni `web-react/dist/`.

## 9. Notas importantes

- Las imágenes de juegos provienen de terceros (SteamGridDB); el proyecto usa
  `window.GameBoXDImagenes` (`api.js`) para caer a `placeholder-game.svg` si falla.
- Las URLs antiguas de S3 siguen en la BD; no asumir que toda imagen carga.
- El backend fuerza conexión a Atlas con credenciales del `.env`.
- El README está desactualizado respecto a la versión de Java (dice 21, es 26).
- En `web-react/`, `npm run dev` necesita el proxy de Vite para evitar CORS (`:5173` no está en la whitelist de `CorsConfig.java`). Si el backend no está en `http://127.0.0.1:8080`, define `VITE_DEV_PROXY_TARGET` en `web-react/.env.local`.
- `web-react/.env.example` es la plantilla de variables del frontend React; `.env.local` no se versiona.
- El build de `web-react/` usa `base: '/GameBoXD/'` para GitHub Pages y genera `404.html`; no cambiar esas rutas sin actualizar `src/utils/basePath.ts`, `vite.config.ts` y `pages.yml`.

---

*Actualizado tras el rediseño del frontend estático (landing + insertar + miLista), la migración a la SPA `web-react/` (React + Vite + proxy `/api`) y su despliegue en GitHub Pages.*