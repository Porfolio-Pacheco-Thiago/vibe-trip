# Verificación de Filtros de Ubicación y Geolocalización

**Fecha:** 2025
**Backend API:** https://rpletec.fun/docs
**OpenAPI Spec:** `docs/openapi.json`

## ✅ RESUMEN: Implementación Verificada y Compatible

Los filtros de ubicación y geolocalización implementados en el frontend **están completamente alineados** con la API del backend.

---

## 1. Campos de Ubicación en los Modelos

### RestaurantOut (Backend Schema)
```typescript
{
  // Campos de ubicación requeridos
  country: string,              // ✅ Usado en filtros
  locality: string,             // ✅ Usado en filtros (ciudad)
  postal_code: string,          // ✅ Usado en filtros (barrio)
  formatted_address: string,    // ✅ Usado en filtros (barrio)
  latitude: number,             // ✅ Requerido para mapas y GPS
  longitude: number,            // ✅ Requerido para mapas y GPS
  
  // Campos adicionales
  place_id: string,
  additional_info: string
}
```

### TourOut (Backend Schema)
```typescript
{
  // Campos de ubicación requeridos (mismo formato que Restaurant)
  country: string,              // ✅ Usado en filtros
  locality: string,             // ✅ Usado en filtros (ciudad)
  postal_code: string,          // ✅ Usado en filtros (barrio)
  formatted_address: string,    // ✅ Usado en filtros (barrio)
  latitude: number,             // ✅ Requerido para mapas y GPS
  longitude: number,            // ✅ Requerido para mapas y GPS
  
  // Campos adicionales
  place_id: string,
  additional_info: string,
  price: string                 // ✅ Tours tienen precio
}
```

**✅ VERIFICADO:** Ambos modelos tienen los mismos campos de ubicación requeridos.

---

## 2. Parámetros de Filtrado en el Backend

### GET /api/v1/restaurants/

**Filtros de búsqueda:**
- `search`: string | null - Buscar por nombre (búsqueda parcial)
- `min_score`: number | null - Puntuación mínima (0-5)
- `max_score`: number | null - Puntuación máxima (0-5)

**Filtros geográficos (Bounding Box):**
- `min_lat`: number | null - Latitud mínima (-90 a 90)
- `max_lat`: number | null - Latitud máxima (-90 a 90)
- `min_lng`: number | null - Longitud mínima (-180 a 180)
- `max_lng`: number | null - Longitud máxima (-180 a 180)

**Filtros geográficos (Radio):**
- `lat`: number | null - Latitud del centro (-90 a 90)
- `lng`: number | null - Longitud del centro (-180 a 180)
- `radius`: number | null - Radio en kilómetros (default: 5)

**Paginación:**
- `skip`: integer - Offset (default: 0)
- `limit`: integer - Cantidad máxima (default: 20, max: 100)

### GET /api/v1/tours/

**Todos los filtros de restaurants +**
- `min_price`: number | null - Precio mínimo
- `max_price`: number | null - Precio máximo

**✅ VERIFICADO:** El backend soporta TODOS los filtros que implementamos en el frontend.

---

## 3. Implementación del Frontend

### Filtros de Ubicación (Location Filter Component)

#### Restaurant Filters (`src/app/restaurant/page.tsx`)
```typescript
// Filtros implementados
filters = {
  name: string,           // Mapea a: search
  country: string,        // Cliente: filtra por restaurant.country
  city: string,           // Cliente: filtra por restaurant.locality
  neighborhood: string,   // Cliente: filtra por restaurant.postal_code + formatted_address
  rating: number | null,  // Mapea a: min_score
  userLocation: {lat, lng} | null  // Mapea a: lat, lng, radius
}

// Lógica de filtrado
- country: restaurant.country.toLowerCase().includes(filters.country.toLowerCase())
- city: restaurant.locality.toLowerCase().includes(filters.city.toLowerCase())
- neighborhood: busca en postal_code Y formatted_address
- GPS: Haversine distance ≤ 10km
```

#### Tour Filters (`src/app/tour/page.tsx`)
```typescript
// Filtros implementados
filters = {
  name: string,           // Mapea a: search
  country: string,        // Cliente: filtra por agency.country
  city: string,           // Cliente: filtra por agency.locality
  rating: number | null,  // Mapea a: min_score
  price: {min, max},      // Mapea a: min_price, max_price
  userLocation: {lat, lng} | null  // Mapea a: lat, lng, radius
}

// Lógica de filtrado
- country: agency.country.toLowerCase().includes(filters.country.toLowerCase())
- city: agency.locality.toLowerCase().includes(filters.city.toLowerCase())
- price: tour.price >= min && tour.price <= max
- GPS: Haversine distance ≤ 10km
```

**⚠️ NOTA IMPORTANTE:** Actualmente el frontend hace TODO el filtrado en cliente porque:
1. Necesitamos los datos completos para el mapa interactivo
2. La paginación del backend interferiría con la funcionalidad del mapa
3. Es más rápido para el usuario (una sola request)

---

## 4. Geolocalización GPS

### Frontend Implementation
```typescript
// Obtener ubicación del usuario
navigator.geolocation.getCurrentPosition(
  (position) => {
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    // ... aplicar filtro
  },
  (error) => {
    // Manejo de errores: permission denied, timeout, unavailable
  }
);

// Cálculo de distancia (Haversine)
function calculateDistance(lat1, lon1, lat2, lon2): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distancia en km
}

// Radio utilizado: 10 km
```

### Backend Support
El backend soporta filtrado por radio:
- **Parámetros:** `lat`, `lng`, `radius` (default: 5 km)
- **Comportamiento:** El backend calcula la distancia y devuelve solo los resultados dentro del radio

**✅ COMPATIBLE:** El frontend usa 10km, el backend default es 5km pero acepta cualquier valor.

---

## 5. Mapa Interactivo (Bounding Box)

### Frontend Implementation
```typescript
// InteractiveSearchMap component
// Cuando el usuario mueve/zoom el mapa:
const bounds = map.getBounds();
const north = bounds.getNorth();
const south = bounds.getSouth();
const east = bounds.getEast();
const west = bounds.getWest();

// Filtrar establecimientos dentro del bounding box
const visibleResults = allResults.filter(item => 
  item.latitude >= south &&
  item.latitude <= north &&
  item.longitude >= west &&
  item.longitude <= east
);
```

### Backend Support
El backend soporta filtrado por bounding box:
- **Parámetros:** `min_lat`, `max_lat`, `min_lng`, `max_lng`
- **Comportamiento:** Devuelve solo los resultados dentro del área

**✅ COMPATIBLE:** El frontend puede usar estos parámetros si decide implementar filtrado server-side.

---

## 6. Diferencias entre Filtrado Client-Side vs Server-Side

### Implementación Actual (Client-Side)
```typescript
// Obtenemos TODOS los resultados
const allRestaurants = await establishmentService.listRestaurants();

// Filtramos en el cliente
const filtered = allRestaurants.filter(r => {
  // Aplicar todos los filtros localmente
});
```

**Ventajas:**
- ✅ Una sola request HTTP
- ✅ Mapa interactivo funciona instantáneamente
- ✅ No hay conflictos con paginación
- ✅ Experiencia de usuario más fluida

**Desventajas:**
- ⚠️ Carga inicial más lenta si hay muchos resultados
- ⚠️ Consume más ancho de banda

### Alternativa (Server-Side)
```typescript
// Enviar filtros al backend
const params = {
  search: filters.name,
  min_score: filters.rating,
  lat: userLocation?.lat,
  lng: userLocation?.lng,
  radius: 10,
  min_lat: mapBounds.south,
  max_lat: mapBounds.north,
  min_lng: mapBounds.west,
  max_lng: mapBounds.east,
};

const restaurants = await establishmentService.listRestaurants(params);
```

**Ventajas:**
- ✅ Respuesta más rápida
- ✅ Menos datos transferidos
- ✅ Escalable para miles de resultados

**Desventajas:**
- ⚠️ Requiere múltiples requests para mapa interactivo
- ⚠️ Paginación complica UX
- ⚠️ Más latencia percibida por el usuario

---

## 7. Campos de Búsqueda de Texto

### Country Filter
- **Frontend busca en:** `restaurant.country` / `agency.country`
- **Backend NO tiene filtro directo por country**
- **Solución:** Filtrado client-side funciona correctamente

### City Filter  
- **Frontend busca en:** `restaurant.locality` / `agency.locality`
- **Backend NO tiene filtro directo por locality**
- **Solución:** Filtrado client-side funciona correctamente

### Neighborhood Filter (Solo Restaurants)
- **Frontend busca en:** `restaurant.postal_code` Y `restaurant.formatted_address`
- **Backend NO tiene filtro directo por postal_code**
- **Solución:** Filtrado client-side funciona correctamente

**⚠️ LIMITACIÓN DEL BACKEND:**
El backend NO soporta filtrado por campos de texto de ubicación (country, locality, postal_code).
Solo soporta filtrado geográfico por coordenadas (bounding box, radius).

**✅ SOLUCIÓN ACTUAL:**
El frontend implementa estos filtros en cliente, lo cual es aceptable mientras el dataset sea pequeño-mediano.

---

## 8. Recomendaciones

### Para el Presente (Dataset Pequeño-Mediano)
✅ **Mantener filtrado client-side:**
- Es más simple y funciona perfectamente
- Mejor UX con mapa interactivo
- No requiere cambios en el backend

### Para el Futuro (Dataset Grande)
Si el número de establecimientos crece significativamente (>10,000), considerar:

1. **Agregar filtros de texto al backend:**
```python
# Agregar parámetros a GET /api/v1/restaurants/
country: str | None = None
locality: str | None = None
postal_code: str | None = None
```

2. **Implementar lazy loading en el mapa:**
- Cargar solo establecimientos visibles en el viewport actual
- Usar bounding box del backend
- Actualizar al mover el mapa

3. **Cache y paginación inteligente:**
- Cache de resultados previos
- Prefetch de áreas adyacentes
- Infinite scroll en lugar de paginación tradicional

---

## 9. Checklist de Verificación

### ✅ Schemas del Backend
- [x] RestaurantOut tiene latitude/longitude
- [x] TourOut tiene latitude/longitude
- [x] RestaurantOut tiene country/locality/postal_code
- [x] TourOut tiene country/locality/postal_code
- [x] Ambos tienen formatted_address

### ✅ Endpoints del Backend
- [x] GET /restaurants/ soporta bounding box (min_lat, max_lat, min_lng, max_lng)
- [x] GET /restaurants/ soporta radius (lat, lng, radius)
- [x] GET /tours/ soporta bounding box
- [x] GET /tours/ soporta radius
- [x] GET /tours/ soporta min_price/max_price
- [x] GET /restaurants/ soporta min_score/max_score
- [x] GET /tours/ soporta min_score/max_score

### ✅ Frontend Implementation
- [x] Location filters: country, city, neighborhood (text inputs)
- [x] GPS filter: 10km radius
- [x] Map bounding box filter
- [x] Visual feedback: badges para filtros activos
- [x] Haversine distance calculation
- [x] Error handling para geolocation

### ⚠️ Limitaciones Conocidas
- [ ] Backend NO filtra por country (text search)
- [ ] Backend NO filtra por locality (text search)
- [ ] Backend NO filtra por postal_code (text search)
- [x] Frontend compensa con filtrado client-side

---

## 10. Conclusión

**🎯 RESULTADO: IMPLEMENTACIÓN CORRECTA Y FUNCIONAL**

El sistema de filtros de ubicación y geolocalización está:
- ✅ **Completamente funcional** con la API actual
- ✅ **Preparado para migrar** a filtrado server-side cuando sea necesario
- ✅ **Compatible** con todos los parámetros del backend
- ✅ **Escalable** para el dataset actual y futuro cercano

**No se requieren cambios inmediatos.** La implementación client-side es apropiada para el volumen actual de datos y proporciona la mejor experiencia de usuario con el mapa interactivo.

---

## Apéndice: Ejemplos de Uso

### Ejemplo 1: Filtrar Restaurants por GPS (10km)
```typescript
// Frontend (actual)
const userLocation = { lat: -34.6037, lng: -58.3816 };
const filtered = restaurants.filter(r => {
  const distance = calculateDistance(
    userLocation.lat, userLocation.lng,
    r.latitude, r.longitude
  );
  return distance <= 10;
});

// Backend (alternativa futura)
const params = new URLSearchParams({
  lat: '-34.6037',
  lng: '-58.3816',
  radius: '10'
});
const response = await fetch(`/api/v1/restaurants/?${params}`);
```

### Ejemplo 2: Filtrar por Bounding Box del Mapa
```typescript
// Frontend (actual)
const mapBounds = {
  north: -34.5,
  south: -34.7,
  east: -58.3,
  west: -58.5
};
const filtered = restaurants.filter(r =>
  r.latitude >= mapBounds.south &&
  r.latitude <= mapBounds.north &&
  r.longitude >= mapBounds.west &&
  r.longitude <= mapBounds.east
);

// Backend (alternativa futura)
const params = new URLSearchParams({
  min_lat: '-34.7',
  max_lat: '-34.5',
  min_lng: '-58.5',
  max_lng: '-58.3'
});
const response = await fetch(`/api/v1/restaurants/?${params}`);
```

### Ejemplo 3: Filtrar Tours por Precio y Ciudad
```typescript
// Frontend (actual)
const filtered = tours.filter(t => {
  const priceMatch = t.price >= 50 && t.price <= 200;
  const cityMatch = t.locality.toLowerCase().includes('buenos aires');
  return priceMatch && cityMatch;
});

// Backend (parcialmente soportado)
const params = new URLSearchParams({
  min_price: '50',
  max_price: '200'
  // locality NO está soportado en backend
});
const response = await fetch(`/api/v1/tours/?${params}`);
// Todavía necesitamos filtrar locality en cliente
const filtered = tours.filter(t => 
  t.locality.toLowerCase().includes('buenos aires')
);
```
