# Inventario de arbolado

Aplicación web para el inventario de arbolado en campo: mapas IGN, SIGPAC y Mapa Forestal,
conteo de pies con detección asistida de copas, clases diamétricas por especie, resumen en
PDF y exportación KMZ de los pies con clase. Funciona sin cobertura una vez abierta con red.

En **Parcela** se trabaja con parcelas circulares (8, 12,5, 25 o 56,4 m): el centro se fija con el GPS y no
se mueve hasta eliminarlo, se cuentan las copas del círculo, a cada una se le pone diámetro, especie y
clase diamétrica, y se exportan en KMZ y en un resumen PDF. La pantalla se adapta a vertical y horizontal.

## Versiones

| Archivo | Para |
|---|---|
| `index.html` | Móvil |
| `inventario-tablet.html` | Tablet |
| `inventario-ipad.html` | iPad (Apple Pencil, hoja de Compartir) |

## Archivos

Todos van juntos en la raíz del repositorio:

- `index.html`, `inventario-tablet.html`, `inventario-ipad.html`: la app.
- `sw.js`: guarda la app y los mapas en el dispositivo para usarla sin red.
- `manifest*.webmanifest` e `icon-*.png`: para instalarla en la pantalla de inicio.
- `.nojekyll`: hace que GitHub Pages sirva los archivos tal cual.

## Publicar en GitHub Pages (subida manual)

1. En GitHub: **New repository** → nombre (p. ej. `inventario-arbolado`) → **Public** → *Create repository*.
2. En el repositorio vacío: **uploading an existing file** (o *Add file → Upload files*).
3. Arrastra **todos los archivos de esta carpeta** (no la carpeta en sí). En macOS, `.nojekyll`
   está oculto: pulsa `Cmd + Shift + .` en el Finder para verlo y arrastrarlo también.
4. **Commit changes**.
5. **Settings → Pages** → *Source*: **Deploy from a branch** → Branch **main** y carpeta **/ (root)** → *Save*.
6. Al cabo de un minuto la app está en:
   - Móvil: `https://<tu-usuario>.github.io/inventario-arbolado/`
   - Tablet: `https://<tu-usuario>.github.io/inventario-arbolado/inventario-tablet.html`
   - iPad: `https://<tu-usuario>.github.io/inventario-arbolado/inventario-ipad.html`

Ábrela una vez con cobertura y, en el menú del navegador, **Añadir a pantalla de inicio**.

## Actualizar

Sube los archivos nuevos encima de los anteriores (*Add file → Upload files*, mismos nombres).
Cambia también `VERSION` en `sw.js` para que los teléfonos que ya la tienen instalada
descarten la copia vieja; la versión nueva les llega la próxima vez que la abran con red.
