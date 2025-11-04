// Script de ejemplo para geocodificar actividades existentes
// Ejecutar en el navegador o en Node.js con fetch

interface Activity {
  id: number;
  ubicacion: string;
  latitude?: number;
  longitude?: number;
}

// Función para geocodificar una dirección usando OpenStreetMap Nominatim
async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    // Agregar "Argentina" si no está en la dirección para mejor precisión
    const searchQuery = address.includes('Argentina') ? address : `${address}, Argentina`;
    
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?` +
      `q=${encodeURIComponent(searchQuery)}&` +
      `format=json&` +
      `limit=1&` +
      `countrycodes=ar` // Limitar a Argentina
    );
    
    const data = await response.json();
    
    if (data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon)
      };
    }
    
    return null;
  } catch (error) {
    console.error('Error geocodificando:', address, error);
    return null;
  }
}

// Función para procesar todas las actividades
async function geocodeActivities(activities: Activity[]): Promise<Activity[]> {
  const results: Activity[] = [];
  
  for (const activity of activities) {
    // Esperar 1 segundo entre peticiones (política de uso de Nominatim)
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    console.log(`🔍 Geocodificando: ${activity.ubicacion}`);
    
    const coords = await geocodeAddress(activity.ubicacion);
    
    if (coords) {
      console.log(`✅ Coordenadas encontradas: ${coords.lat}, ${coords.lng}`);
      results.push({
        ...activity,
        latitude: coords.lat,
        longitude: coords.lng
      });
    } else {
      console.log(`❌ No se encontraron coordenadas para: ${activity.ubicacion}`);
      // Usar coordenadas del Obelisco como fallback
      results.push({
        ...activity,
        latitude: -34.6037,
        longitude: -58.3816
      });
    }
  }
  
  return results;
}

// Ejemplo de uso:
async function main() {
  // Obtener actividades de tu API
  const response = await fetch('http://localhost:8000/api/v1/activities/');
  const activities: Activity[] = await response.json();
  
  console.log(`📊 Total actividades: ${activities.length}`);
  
  // Geocodificar todas
  const geocoded = await geocodeActivities(activities);
  
  console.log('✅ Geocodificación completa!');
  console.log(JSON.stringify(geocoded, null, 2));
  
  // Ahora podrías enviar estos datos de vuelta al backend para actualizar
  // O guardarlos en un archivo JSON
}

// Para ejecutar en el navegador:
// main().then(() => console.log('Done!'));

// Alternativa: Geocodificar solo una actividad
async function testGeocode() {
  const coords = await geocodeAddress('Palermo, Buenos Aires');
  console.log('Coordenadas:', coords);
}

// testGeocode();

export { geocodeAddress, geocodeActivities };
