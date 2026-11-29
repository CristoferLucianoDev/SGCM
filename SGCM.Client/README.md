# SGCM.Client

Aplicación web del SGCM en Angular (componentes standalone, signals y carga diferida por área). Los
estilos salen del prototipo aprobado; no usa librerías de UI.

## Desarrollo local

Requisitos: Node.js 22 o superior y el backend corriendo en `https://localhost:7126`.

```bash
npm ci
npm start
```

La app queda en `http://localhost:4200`. `proxy.conf.json` envía `/api` al backend, así que en local
la API también queda en el mismo origen que la web y las cookies de sesión funcionan igual que en
producción.

Otros comandos: `npm run build` (compilación de producción en `dist/sgcm-client/browser`) y
`npm run watch`.

## Despliegue en Netlify

`netlify.toml` ya trae la configuración:

- Base `SGCM.Client`, comando `npm ci && npm run build` y publicación de `dist/sgcm-client/browser`.
- `/api/*` se redirige como proxy (status 200) a `https://sgcm-2i44.onrender.com/api/`, de modo que el
  navegador nunca ve la API en otro origen.
- `/*` se sirve como `/index.html` (status 200) para que las URLs limpias, como `/login` o
  `/cuenta/confirmar?token=...`, funcionen al recargar.
- Encabezados de seguridad para todo el sitio.

Basta con conectar el repositorio en Netlify; no hace falta ninguna variable de entorno.

## Estructura

- `src/app/core`: sesión, interceptores, guards, errores de la API y servicios globales.
- `src/app/shared`: componentes reutilizables.
- `src/app/features/<área>`: `publico`, `acceso`, `paciente`, `medico` y `admin`, una carpeta por
  pantalla. Los datos de ejemplo de las pantallas que aún no usan la API están en `*.mock.ts`.
