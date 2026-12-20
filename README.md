# GuitaLab

Aplicación web para aprender guitarra o bajo desde cero. Escucha tu instrumento por el micrófono y te guía con un afinador, lecciones y canciones con tablatura, y práctica de cambios de acorde.

El audio se analiza solo en tu dispositivo: nunca se graba ni se envía a ningún servidor.

## Funciones

- **Instrumentos**: guitarra acústica o eléctrica de 6 cuerdas, guitarra de 7 cuerdas, de 12 cuerdas y bajo de 4 cuerdas. Se elige en el afinador, en el reproductor o en el perfil.
- **Afinador**: detecta la cuerda automáticamente o en modo manual (algoritmo YIN), con las cuerdas del instrumento elegido. En la de 12 cuerdas incluye las cuerdas de octava.
- **Lecciones**: cuerdas al aire, primeras notas y melodías sencillas, con calificación de 1 a 3 estrellas.
- **Canciones**: melodías de dominio público (Jingle Bells, Cumpleaños feliz, Para Elisa…) por dificultad, todas abiertas desde el principio.
- **Acordes**: diagramas y ejercicios de cambio de acorde a tiempo, con metrónomo (solo guitarras).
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
  audio/      detección de tono (YIN), ataques, croma, micrófono e instrumentos (instruments.ts)
  game/       calificación, detección de aciertos, tablatura y acordes
  lessons/    lecciones en JSON (data/), su validación y la colocación de notas por instrumento
  songs/      canciones en JSON (data/), mismo formato que las lecciones
  chords/     acordes y ejercicios en JSON
  screens/    pantallas: Inicio, Afinador, Lecciones, Canciones, Acordes, Perfil
  components/ logo, iconos, diagramas, selector de instrumento y calibración
  storage/    perfiles, progreso y racha en localStorage
```

### Añadir una lección

Crea un archivo `.json` en `app/src/lessons/data/` siguiendo `app/src/lessons/schema.ts`. Se carga automáticamente; si tiene errores, se ignora y se muestra el motivo en la consola.

Las lecciones y canciones se escriben siempre para guitarra de 6 cuerdas en afinación estándar (`string` de 1 a 6). Al tocarlas con otro instrumento, GuitaLab coloca cada nota en sus cuerdas: en las guitarras de 7 y 12 cuerdas quedan igual, y en el bajo suenan una octava más grave en sus 4 cuerdas.

### Añadir una canción

Igual que una lección, pero en `app/src/songs/data/`. Aquí `level` es la dificultad (1 fácil, 2 media, 3 difícil). Solo se aceptan melodías de **dominio público**: indica autor y año en `credit`.

### Añadir un instrumento

Añade una entrada en `INSTRUMENTS` (`app/src/audio/instruments.ts`) con sus cuerdas, el rango de frecuencias del detector y, si suena en otra octava, `octaveShift`.

## Datos guardados

Las claves de `localStorage` usan el prefijo `guitalab.`. El instrumento elegido se guarda en `guitalab.settings.v1`. Los datos de la versión anterior (prefijo `traste.`, cuando la app se llamaba Traste) se migran solos al abrir la app.
