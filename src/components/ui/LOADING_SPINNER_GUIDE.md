# LoadingSpinner - Guía de uso

## Descripción

El componente `LoadingSpinner` es el loader centralizado de VibeTrip con una animación moderna y personalizable.

## Ubicación

`src/components/ui/loading-spinner.tsx`

## Importación

```tsx
import { LoadingSpinner } from '@/components/ui/loading-spinner';
```

## Uso básico

### Pequeño (para botones)
```tsx
<LoadingSpinner size="sm" color="white" />
```

### Mediano (default)
```tsx
<LoadingSpinner />
```

### Grande (para páginas completas)
```tsx
<LoadingSpinner size="lg" color="#30CFCF" />
```

## Props

| Prop      | Tipo                    | Default      | Descripción                                |
|-----------|-------------------------|---------------|--------------------------------------------|
| `size`    | 'sm' \| 'md' \| 'lg'   | 'md'          | Tamaño del spinner                         |
| `color`   | string                  | 'currentColor'| Color del spinner (CSS color o hex)       |
| `speed`   | number                  | 2             | Velocidad de rotación en segundos          |
| `showText`| boolean                 | false         | Mostrar texto de carga                     |
| `text`    | string                  | 'Cargando...' | Texto a mostrar si `showText` es true     |
| `className` | string                | -             | Clases CSS adicionales                     |

## Ejemplos prácticos

### En un botón de envío
```tsx
<button type="submit" disabled={isLoading} className="flex items-center gap-2">
  {isLoading ? (
    <>
      <LoadingSpinner size="sm" color="white" />
      <span>Enviando...</span>
    </>
  ) : (
    <span>Enviar</span>
  )}
</button>
```

### En una página completa
```tsx
if (loading) {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner 
        size="lg" 
        color="#30CFCF" 
        showText 
        text="Cargando datos..." 
      />
    </div>
  );
}
```

### En una sección
```tsx
{loading ? (
  <div className="py-20 flex justify-center">
    <LoadingSpinner size="md" color="#30CFCF" />
  </div>
) : (
  <YourContent />
)}
```

## Casos de uso ya implementados

- ✅ Página principal (Home) - `src/app/page.tsx`
- ✅ Listado de actividades - `src/app/activity/page.tsx`
- ✅ Login - `src/app/auth/login/page.tsx`
- ✅ Registro - `src/app/auth/register/page.tsx`
- ✅ Dashboard turista - `src/app/tourist/page.tsx`
- ✅ Dashboard establecimiento - `src/app/establishment/page.tsx`
- ✅ Reviews establecimiento - `src/app/establishment/reviews/page.tsx`
- ✅ Perfil establecimiento - `src/app/establishment/profile/page.tsx`
- ✅ Editar actividad - `src/app/activity/[id]/edit/page.tsx`

## Colores recomendados

- Color principal: `#30CFCF` (cyan principal de VibeTrip)
- Blanco para botones: `white`
- Color actual: `currentColor` (hereda del contexto)

## Personalizaciones

El spinner usa CSS variables internas que se pueden personalizar:

```tsx
<LoadingSpinner 
  size="lg" 
  color="#FF0000"    // Rojo
  speed={1}          // Rotación más rápida
/>
```

## Reemplazos previos

Se han reemplazado todos los loaders inline anteriores:
- `animate-spin rounded-full border-t border-b`
- `border-2 border-white/30 border-t-white rounded-full animate-spin`
- Spinners personalizados con keyframes

Ahora todo utiliza el componente centralizado.
