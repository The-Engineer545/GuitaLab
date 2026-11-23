# GuitaLab

Aplicación web para aprender guitarra acústica desde cero. Escucha tu guitarra por el micrófono y te guía con un afinador, lecciones con tablatura y práctica de cambios de acorde.

El audio se analiza solo en tu dispositivo: nunca se graba ni se envía a ningún servidor.

## Funciones

- **Afinador**: detecta la cuerda automáticamente o en modo manual (algoritmo YIN).
- **Lecciones**: cuerdas al aire, primeras notas y melodías sencillas, con calificación de 1 a 3 estrellas.
- **Acordes**: diagramas y ejercicios de cambio de acorde a tiempo, con metrónomo.
- **Perfiles locales**: varios perfiles por dispositivo, cada uno con su progreso y su racha diaria.
- **Calibración de latencia**: compensa el retraso del micrófono.

## Tecnologías

React 18 · TypeScript · Vite 8 · Vitest 5 · Web Audio API. Sin backend: los datos se guardan en `localStorage`.

## Requisitos

- Node.js 20.19 o superior (o 22.12+).
- Un navegador actual (Chrome, Edge, Firefox o Safari) con micrófono.
- El micrófono solo funciona en `https` o en `localhost`.

## Instalación y uso

El código de la aplicación está en la carpeta `app/`. Todos los comandos se ejecutan desde ahí:

```powershell
cd app
```

```powershell
npm install
```

```powershell
npx vite
```

Abre la dirección que muestra la terminal (normalmente http://localhost:5173).

| Comando | Qué hace |
| --- | --- |
| `npm test` | Ejecuta las pruebas (Vitest). |
| `npm run build` | Revisa tipos y genera el sitio estático en `dist/`. |
| `npx vite preview` | Sirve la versión de `dist/` para probarla. |

`dist/` es un sitio estático (rutas con `#/`), así que se puede publicar en cualquier hosting estático con HTTPS.

## Estructura

```
app/
  index.html  página de entrada
  public/     favicon
  src/        código fuente (detalle abajo)
```

```
app/src/
  audio/      detección de tono (YIN), ataques, croma y micrófono
  game/       calificación, detección de aciertos, tablatura y acordes
  lessons/    lecciones en JSON (data/) y su validación
  chords/     acordes y ejercicios en JSON
  screens/    pantallas: Inicio, Afinador, Lecciones, Acordes, Perfil
  components/ logo, iconos, diagramas y calibración
  storage/    perfiles, progreso y racha en localStorage
```

### Añadir una lección

Crea un archivo `.json` en `app/src/lessons/data/` siguiendo `app/src/lessons/schema.ts`. Se carga automáticamente; si tiene errores, se ignora y se muestra el motivo en la consola.

## Datos guardados

Las claves de `localStorage` usan el prefijo `guitalab.`. Los datos de la versión anterior (prefijo `traste.`, cuando la app se llamaba Traste) se migran solos al abrir la app.
