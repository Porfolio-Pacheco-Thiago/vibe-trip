// Script para debuggear qué devuelve el backend
const testUrls = [
  '/uploads/owners/1_xxx.png',
  'uploads/owners/1_xxx.png',
  '/api/v1/uploads/owners/1_xxx.png',
  'api/v1/uploads/owners/1_xxx.png',
  'https://rpletec.fun/uploads/owners/1_xxx.png'
];

function getOwnerProfilePictureUrl(profilePictureUrl) {
  if (!profilePictureUrl || profilePictureUrl.trim() === '') {
    return null;
  }
  
  let url = profilePictureUrl.trim();
  
  // Si ya es una URL completa (http/https), retornarla tal cual
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  
  // NORMALIZAR LA RUTA
  // 1. Asegurar que empiece con slash
  if (!url.startsWith('/')) {
    url = `/${url}`;
  }
  
  // 2. Remover /api/v1/ si existe (las imágenes no usan este prefijo)
  if (url.startsWith('/api/v1/')) {
    url = url.replace('/api/v1/', '/');
  }
  
  // 3. Construir la URL completa con el dominio del API (sin /api/v1/)
  const apiUrl = 'https://rpletec.fun';
  return `${apiUrl}${url}`;
}

console.log('Testing URL transformations:\n');
testUrls.forEach(testUrl => {
  const result = getOwnerProfilePictureUrl(testUrl);
  console.log(`Input:  "${testUrl}"`);
  console.log(`Output: "${result}"`);
  console.log('---');
});
