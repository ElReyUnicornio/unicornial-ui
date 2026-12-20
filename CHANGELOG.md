# Changelog

Los cambios relevantes de `unicornial-ui` se documentan en este archivo. El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

Cambios desde la versión 1.2.0. **Incluye cambios incompatibles:** revisa la sección siguiente antes de actualizar.

### ⚠️ Cambios incompatibles

#### `colors.header` ahora se llama `colors.surface`

El color no lo usaba solo `Header`, también `Sidebar` y los campos con `variant="filled"`. El cambio aplica a `colors` y a `dark.colors`, y no se mantiene `header` como alias.

```diff
 colors: {
-  header: { background: "#ffffff", border: "#e4e4e7" },
+  surface: { background: "#ffffff", border: "#e4e4e7" },
 }
```

Actualiza también:

| Antes | Ahora |
|---|---|
| `useTheme().currentColors.header` | `useTheme().currentColors.surface` |
| `setColors({ header })` | `setColors({ surface })` |
| `--theme-header-background` | `--theme-surface-background` |
| `--theme-header-border` | `--theme-surface-border` |

En JavaScript, una configuración que siga usando `header` se ignora sin ningún aviso, igual que un estilo que use las variables CSS anteriores.

A pesar del nombre, el componente `Surface` no usa `colors.surface`, sino `colors.background` y `colors.border`. La parte `header` de las variantes (`variants.<nombre>.header`) no cambia: sigue dando estilo al componente `Header`.

#### Una variante llamada `default` ahora se aplica a todos los componentes

`"default"` es el valor inicial de la nueva variante global. Si definiste `variants.default` en tu configuración, sus estilos se aplican ahora a todos los componentes que no reciben `themeVariant`, mientras la variante global sea `"default"`. Para evitarlo, cambia el nombre de tu variante.

#### Tipos `ThemeConfig` y `ThemeContextValue`

`ThemeConfig` incluye la propiedad obligatoria `themeVariant`, y `ThemeContextValue` incluye además `setThemeVariant`. Solo te afecta si construyes esos objetos completos, por ejemplo en un mock para pruebas.

### Añadido

#### Variante global

El tema guarda la variante activa y todos los componentes la usan por defecto, incluidos los creados con `showModal`, `showAlert`, `showDrawer` y `showToast`. Ya no hace falta repetir `themeVariant` en cada componente.

```tsx
<ThemeProvider config={{ theme: { themeVariant: "glass" } }}>
  <App />
</ThemeProvider>
```

```tsx
const { themeVariant, setThemeVariant } = useTheme();

setThemeVariant("glass"); // cambia la variante global
```

- La prop `themeVariant` de un componente tiene prioridad sobre la global.
- `themeVariant="default"` devuelve un componente al aspecto base.
- `useVariant` también usa la variante global cuando no recibe una, así que tus componentes propios la respetan.
- `setThemeVariant` cambia la variante activa; `setVariant`, que ya existía, define o amplía los estilos de una variante.

#### Clase `solid` en la variante `glass`

`className="solid"` convierte un `Surface` o un `Modal` en un panel liso y casi opaco, en modo claro y oscuro.

```tsx
<Surface themeVariant="glass" className="solid">
  Contenido
</Surface>
```

- La clase no se hereda: un `Surface` anidado sigue translúcido salvo que también la tenga.
- Tu prop `style` sigue teniendo prioridad.
- En el aspecto base, la variante `glass` no interviene y la clase no aplica estos estilos.
- `showModal` no acepta clases. Para abrir un modal sólido desde código, usa `instantiate`:

```tsx
instantiate(({ close }) => (
  <Modal title="Título" themeVariant="glass" className="solid" onClose={close}>
    <p>Contenido</p>
  </Modal>
));
```

#### `Sortable`: reordenar listas arrastrando

Lista que se reordena con mouse, pantalla táctil o pluma, y también con el teclado. No tiene dependencias.

```tsx
import { Sortable } from "unicornial-ui";

<Sortable
  items={categories}
  getId={(category) => category.id}
  getLabel={(category) => category.name}
  onReorder={(ids) => saveOrder(ids)}
  renderItem={(category, { handleProps, dragging }) => (
    <div style={{ opacity: dragging ? 0.8 : 1 }}>
      <span {...handleProps}>⠿</span>
      {category.name}
    </div>
  )}
/>
```

- El arrastre empieza en el elemento que recibe `handleProps`: puede ser una manija o la fila entera. `handleProps` aplica `touch-action: none` para que el navegador no haga scroll mientras arrastras.
- `onReorder(ids)` recibe los ids en el nuevo orden. Solo se llama al soltar, y solo si el orden cambió.
- Teclado: espacio o Enter levanta y suelta el elemento, las flechas lo mueven y Escape cancela.
- Hace scroll automático al acercarse al borde.
- `direction` acepta `"vertical"` (por defecto) o `"horizontal"`. `disabled` desactiva el arrastre.
- Anuncia cada movimiento a los lectores de pantalla. Los textos vienen en inglés; tradúcelos con `messages` (`instructions`, `lifted`, `moved`, `dropped`, `canceled`).
