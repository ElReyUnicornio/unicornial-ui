# Changelog

Los cambios relevantes de `unicornial-ui` se documentan en este archivo. El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

Cambios desde la versión 1.2.0. **Incluye cambios incompatibles:** revisa la sección siguiente antes de actualizar.

### ⚠️ Cambios incompatibles

#### Tipos `ThemeConfig` y `ThemeContextValue`

`ThemeConfig` incluye la propiedad obligatoria `themeVariant`, y `ThemeContextValue` incluye además `setThemeVariant`. Solo te afecta si construyes esos objetos completos, por ejemplo en un mock para pruebas.

### Añadido

#### Editor de imágenes en `ImageInput`

La vista previa tiene un botón de edición que abre un modal con un canvas para recortar la imagen. La relación de aspecto y el redondeo se definen con props:

```tsx
<ImageInput label="Avatar" aspectRatio={1} borderRadius={50} onChange={setAvatar} />
```

- `aspectRatio` es ancho / alto (por ejemplo, `16 / 9`). Sin ella, el recorte es libre.
- `borderRadius` va de 0 a 50 y es un porcentaje del lado más corto.
- Ambas se aplican al editar: una imagen que no se edita se entrega tal como se eligió.
- Al aplicar, `onChange` recibe el archivo editado, y es también el que se envía con el formulario.
- Volver a editar parte siempre de la imagen original.
- El recorte conserva la resolución y el formato. Con esquinas redondeadas, un JPEG pasa a PNG para tener transparencia; los formatos que el navegador no puede escribir (GIF, SVG...) también pasan a PNG.
- `maxSize` se comprueba también sobre la imagen editada.
- `editable={false}` oculta el botón. También funciona en `UnicornialImageInput`.

### Cambiado

- `glass`: en modo claro, los campos son planos, con fondo uniforme y borde nítido, sin sombras internas.
- `glass`: las esquinas son menos redondeadas en todos los componentes.
- `glass`: `Sidebar` y `Drawer` tienen las esquinas rectas.

### Corregido

- `glass`: los campos vuelven a mostrar el anillo de foco.
- `ImageInput`: pulsar Enter o espacio en el botón de quitar ya no abre el selector de archivos.
- `Modal` y `Drawer` ya no se cierran al soltar fuera un arrastre que empezó dentro.
