# 📚 Documentación Completa de Endpoints - VibeTrip Backend

# 📚 Documentación Completa de Endpoints - VibeTrip Backend

## ⚙️ Configuración Base

### API Deployada (Producción)
```
https://rpletec.fun
```

### Base URL de la API
```
https://rpletec.fun/api/v1
```

### Documentación Interactiva (Swagger)
```
https://rpletec.fun/docs
```

### API Prefix
```
/api/v1
```

### URLs Completas de los Endpoints
```
https://rpletec.fun/api/v1/[endpoint]
```

### Health Check
```
GET https://rpletec.fun/api/v1/health
```
Respuesta:
```json
{
  "status": "healthy",
  "message": "API and database are working correctly",
  "database": "connected"
}
```

### CORS
- ✅ CORS habilitado para todos los orígenes
- Puedes cambiar esto en el backend si quieres restringir a un dominio específico

### Desarrollo Local (Opcional)
```
http://localhost:8000/api/v1
```
Para usar desarrollo local, cambia `NEXT_PUBLIC_API_URL` en `.env.local`

---

## 🔐 Autenticación

### Token JWT
- **Tipo**: Bearer Token en header `Authorization: Bearer <token>`
- **Duración**: Configurada en `core/config.py`
- **Formato**: JWT con campos `sub` (user_id) y `role` (TOURIST o ESTABLISHMENT)

---

# 📋 ENDPOINTS DETALLADOS

---

## 1️⃣ AUTENTICACIÓN - `/auth`

### 📝 1.1 Login (Obtener Token)
```
POST /api/v1/auth/token
```

**Descripción**: Obtiene un JWT token para acceder a endpoints protegidos

**Autenticación**: ❌ No requerida

**Headers**:
```
Content-Type: application/x-www-form-urlencoded
```

**Body** (form-data):
```
username=usuario@ejemplo.com
password=MiContraseña123!
```

**Response (200 OK)**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

**Errores Posibles**:
- `401 Unauthorized`: Credenciales inválidas
  ```json
  {
    "detail": "Credenciales inválidas"
  }
  ```

**Ejemplo JavaScript**:
```javascript
const response = await fetch('http://localhost:8000/api/v1/auth/token', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded'
  },
  body: new URLSearchParams({
    username: 'usuario@ejemplo.com',
    password: 'MiContraseña123!'
  })
});

const data = await response.json();
const token = data.access_token; // Usar en próximas peticiones
```

---

### 📝 1.2 Obtener Usuario Actual
```
GET /api/v1/auth/me
```

**Descripción**: Obtiene los datos del usuario actualmente autenticado (Turista o Establecimiento)

**Autenticación**: ✅ Requerida (Bearer Token)

**Headers**:
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Body**: Ninguno

**Response (200 OK) - Si es Turista**:
```json
{
  "id": 1,
  "email": "turista@ejemplo.com",
  "role": "TOURIST"
}
```

**Response (200 OK) - Si es Establecimiento**:
```json
{
  "id": 1,
  "email": "establecimiento@ejemplo.com",
  "contact_phone": "+54 9 11 1234-5678",
  "contact_email": "contacto@establecimiento.com",
  "name": "Mi Establecimiento",
  "social_networks": ["https://instagram.com/myaccount", "https://facebook.com/mypage"],
  "website": "https://www.miestablecimiento.com",
  "description": "Descripción del establecimiento",
  "type": "RESTAURANT",
  "role": "ESTABLISHMENT"
}
```

**Errores Posibles**:
- `401 Unauthorized`: Token inválido o expirado
- `403 Forbidden`: Sin permisos

**Ejemplo JavaScript**:
```javascript
const token = localStorage.getItem('token');
const response = await fetch('http://localhost:8000/api/v1/auth/me', {
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});

const userData = await response.json();
console.log(userData);
```

---

## 2️⃣ TURISTAS - `/tourists`

### 📝 2.1 Crear Turista (Registrarse)
```
POST /api/v1/tourists/
```

**Descripción**: Crea una nueva cuenta de turista

**Autenticación**: ❌ No requerida

**Headers**:
```
Content-Type: application/json
```

**Body** (JSON):
```json
{
  "email": "nuevo_turista@ejemplo.com",
  "password": "MiContraseña123!"
}
```

**Validaciones de Contraseña**:
- ✅ Mínimo 8 caracteres
- ✅ Máximo 255 caracteres
- ✅ Debe contener al menos 1 número
- ✅ Debe contener al menos 1 carácter especial (!@#$%^&*()_+-=[]...etc)

**Response (201 Created)**:
```json
{
  "id": 1,
  "email": "nuevo_turista@ejemplo.com"
}
```

**Errores Posibles**:
- `409 Conflict`: Email ya registrado
  ```json
  {
    "detail": "Email ya registrado"
  }
  ```
- `422 Unprocessable Entity`: Validación fallida
  ```json
  {
    "detail": "La contraseña debe tener al menos 8 caracteres"
  }
  ```
  ```json
  {
    "detail": "La contraseña debe contener al menos un número"
  }
  ```
  ```json
  {
    "detail": "La contraseña debe contener al menos un carácter especial"
  }
  ```

**Ejemplo JavaScript**:
```javascript
const response = await fetch('http://localhost:8000/api/v1/tourists/', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    email: 'nuevo_turista@ejemplo.com',
    password: 'MiContraseña123!'
  })
});

const newTourist = await response.json();
console.log(newTourist);
```

---

## 3️⃣ ESTABLECIMIENTOS - `/establishments`

### 📝 3.1 Crear Establecimiento
```
POST /api/v1/establishments/
```

**Descripción**: Crea una nueva cuenta de establecimiento

**Autenticación**: ❌ No requerida

**Headers**:
```
Content-Type: application/json
```

**Body** (JSON):
```json
{
  "email": "mi_establecimiento@ejemplo.com",
  "password": "MiContraseña123!",
  "name": "Mi Restaurante"
}
```

**Validaciones**:
- Email: Debe ser un email válido
- Password: Mismo que en turistas (8+ chars, número, carácter especial)
- Name: Opcional, máximo 150 caracteres

**Response (201 Created)**:
```json
{
  "id": 1,
  "email": "mi_establecimiento@ejemplo.com",
  "contact_phone": null,
  "contact_email": null,
  "name": "Mi Restaurante",
  "social_networks": null,
  "website": null,
  "description": null,
  "type": null
}
```

**Errores Posibles**:
- `409 Conflict`: Email ya registrado
- `422 Unprocessable Entity`: Validación fallida

**Ejemplo JavaScript**:
```javascript
const response = await fetch('http://localhost:8000/api/v1/establishments/', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    email: 'mi_establecimiento@ejemplo.com',
    password: 'MiContraseña123!',
    name: 'Mi Restaurante'
  })
});

const newEstablishment = await response.json();
console.log(newEstablishment);
```

---

### 📝 3.2 Actualizar Establecimiento
```
PUT /api/v1/establishments/{establishment_id}
```

**Descripción**: Actualiza datos del establecimiento (solo el propietario puede hacerlo)

**Autenticación**: ✅ Requerida (Bearer Token - debe ser el propietario)

**Headers**:
```
Authorization: Bearer <token>
Content-Type: application/json
```

**URL Example**:
```
PUT /api/v1/establishments/1
```

**Body** (JSON - todos los campos opcionales):
```json
{
  "contact_phone": "+54 9 11 1234-5678",
  "contact_email": "contacto@miestablecimiento.com",
  "name": "Mi Restaurante Actualizado",
  "social_networks": ["https://instagram.com/myaccount", "https://facebook.com/mypage"],
  "website": "https://www.miestablecimiento.com",
  "description": "Descripción del establecimiento",
  "type": "RESTAURANT"
}
```

**Validaciones**:
- **contact_phone**: 10-15 dígitos, puede tener +, espacios, guiones
- **contact_email**: Debe ser email válido
- **name**: 1-150 caracteres
- **social_networks**: Array de URLs (deben empezar con http:// o https://)
- **website**: URL (debe empezar con http:// o https://)
- **type**: Enum (RESTAURANT, HOTEL, etc.)

**Response (200 OK)**:
```json
{
  "id": 1,
  "email": "mi_establecimiento@ejemplo.com",
  "contact_phone": "+54 9 11 1234-5678",
  "contact_email": "contacto@miestablecimiento.com",
  "name": "Mi Restaurante Actualizado",
  "social_networks": ["https://instagram.com/myaccount", "https://facebook.com/mypage"],
  "website": "https://www.miestablecimiento.com",
  "description": "Descripción del establecimiento",
  "type": "RESTAURANT"
}
```

**Errores Posibles**:
- `403 Forbidden`: No tienes permiso (no eres el propietario)
- `404 Not Found`: Establecimiento no encontrado
- `422 Unprocessable Entity`: Validación fallida

**Ejemplo JavaScript**:
```javascript
const token = localStorage.getItem('token');
const establishmentId = 1;

const response = await fetch(`http://localhost:8000/api/v1/establishments/${establishmentId}`, {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'Mi Restaurante Actualizado',
    contact_phone: '+54 9 11 1234-5678',
    contact_email: 'contacto@miestablecimiento.com',
    website: 'https://www.miestablecimiento.com',
    type: 'RESTAURANT'
  })
});

const updatedEstablishment = await response.json();
console.log(updatedEstablishment);
```

---

## 4️⃣ ACTIVIDADES - `/activities`

### 📝 4.1 Listar Todas las Actividades
```
GET /api/v1/activities/
```

**Descripción**: Obtiene todas las actividades registradas en la BD

**Autenticación**: ❌ No requerida

**Headers**:
```
Content-Type: application/json
```

**Body**: Ninguno

**Response (200 OK)**:
```json
[
  {
    "id": 1,
    "titulo": "Actividad 1",
    "descripcion": "Descripción de la actividad 1",
    "tipo": "tipo1",
    "ubicacion": "ubicación1",
    "precio": 100.00,
    "telefono": "123456789",
    "email": "actividad1@ejemplo.com"
  },
  {
    "id": 2,
    "titulo": "Actividad 2",
    "descripcion": "Descripción de la actividad 2",
    "tipo": "tipo2",
    "ubicacion": "ubicación2",
    "precio": 200.00,
    "telefono": "987654321",
    "email": "actividad2@ejemplo.com"
  }
]
```

**Ejemplo JavaScript**:
```javascript
const response = await fetch('http://localhost:8000/api/v1/activities/', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json'
  }
});

const activities = await response.json();
console.log(activities);
```

**Ejemplo Axios**:
```javascript
import axios from 'axios';

axios.get('http://localhost:8000/api/v1/activities/')
  .then(response => console.log(response.data))
  .catch(error => console.error('Error:', error));
```

---

### 📝 4.2 Obtener Actividad por ID
```
GET /api/v1/activities/{activity_id}
```

**Descripción**: Obtiene una actividad específica

**Autenticación**: ❌ No requerida

**Headers**:
```
Content-Type: application/json
```

**URL Example**:
```
GET /api/v1/activities/1
```

**Body**: Ninguno

**Response (200 OK)**:
```json
{
  "id": 1,
  "titulo": "Actividad 1",
  "descripcion": "Descripción de la actividad 1",
  "tipo": "tipo1",
  "ubicacion": "ubicación1",
  "precio": 100.00,
  "telefono": "123456789",
  "email": "actividad1@ejemplo.com"
}
```

**Errores Posibles**:
- `404 Not Found`: Actividad no encontrada
  ```json
  {
    "detail": "Activity no encontrada"
  }
  ```

**Ejemplo JavaScript**:
```javascript
const activityId = 1;

const response = await fetch(`http://localhost:8000/api/v1/activities/${activityId}`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json'
  }
});

const activity = await response.json();
console.log(activity);
```

---

### 📝 4.3 Crear Actividad
```
POST /api/v1/activities/
```

**Descripción**: Crea una nueva actividad (solo establecimientos autenticados)

**Autenticación**: ✅ Requerida (Bearer Token - debe ser establecimiento)

**Headers**:
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Body** (JSON):
```json
{
  "titulo": "Nueva Actividad",
  "descripcion": "Descripción de la nueva actividad",
  "tipo": "tipo1",
  "ubicacion": "ubicación1",
  "precio": 150.50,
  "telefono": "123456789",
  "email": "actividad@ejemplo.com"
}
```

**Validaciones**:
- **titulo**: Requerido, único (no puede haber dos actividades con el mismo título)
- **descripcion**: Requerido
- **tipo**: Requerido, debe ser un ActivityType válido
- **ubicacion**: Requerido
- **precio**: Requerido, debe ser >= 0
- **telefono**: Opcional
- **email**: Opcional

**Response (201 Created)**:
```json
{
  "id": 11,
  "titulo": "Nueva Actividad",
  "descripcion": "Descripción de la nueva actividad",
  "tipo": "tipo1",
  "ubicacion": "ubicación1",
  "precio": 150.50,
  "telefono": "123456789",
  "email": "actividad@ejemplo.com"
}
```

**Errores Posibles**:
- `400 Bad Request`: Validación fallida
  ```json
  {
    "detail": "Ya existe una actividad con ese título."
  }
  ```
- `401 Unauthorized`: Token inválido
- `500 Internal Server Error`: Error inesperado

**Ejemplo JavaScript**:
```javascript
const token = localStorage.getItem('token');

const response = await fetch('http://localhost:8000/api/v1/activities/', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    titulo: 'Nueva Actividad',
    descripcion: 'Descripción de la nueva actividad',
    tipo: 'tipo1',
    ubicacion: 'ubicación1',
    precio: 150.50,
    telefono: '123456789',
    email: 'actividad@ejemplo.com'
  })
});

const newActivity = await response.json();
console.log(newActivity);
```

---

### 📝 4.4 Actualizar Actividad
```
PUT /api/v1/activities/{activity_id}
```

**Descripción**: Actualiza una actividad existente (solo el establecimiento propietario puede hacerlo)

**Autenticación**: ✅ Requerida (Bearer Token - debe ser el propietario)

**Headers**:
```
Authorization: Bearer <token>
Content-Type: application/json
```

**URL Example**:
```
PUT /api/v1/activities/1
```

**Body** (JSON - todos los campos opcionales):
```json
{
  "titulo": "Actividad Actualizada",
  "descripcion": "Descripción actualizada",
  "tipo": "tipo2",
  "ubicacion": "nueva ubicación",
  "precio": 200.00,
  "telefono": "987654321",
  "email": "nueva_email@ejemplo.com"
}
```

**Validaciones**:
- Todos los campos son opcionales
- **precio**: Debe ser >= 0 si se proporciona
- **titulo**: Debe ser único si se actualiza

**Response (200 OK)**:
```json
{
  "id": 1,
  "titulo": "Actividad Actualizada",
  "descripcion": "Descripción actualizada",
  "tipo": "tipo2",
  "ubicacion": "nueva ubicación",
  "precio": 200.00,
  "telefono": "987654321",
  "email": "nueva_email@ejemplo.com"
}
```

**Errores Posibles**:
- `403 Forbidden`: No tienes permiso (no eres el propietario)
- `404 Not Found`: Actividad no encontrada
- `400 Bad Request`: Validación fallida

**Ejemplo JavaScript**:
```javascript
const token = localStorage.getItem('token');
const activityId = 1;

const response = await fetch(`http://localhost:8000/api/v1/activities/${activityId}`, {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    titulo: 'Actividad Actualizada',
    descripcion: 'Descripción actualizada',
    precio: 200.00
  })
});

const updatedActivity = await response.json();
console.log(updatedActivity);
```

---

## 5️⃣ HORARIOS DE APERTURA - `/establishment-opening-hours`

### 📝 5.1 Crear Horarios de Apertura
```
POST /api/v1/establishment-opening-hours/
```

**Descripción**: Crea horarios de apertura para un establecimiento

**Autenticación**: ❌ No requerida (aunque debería estarlo - revisar)

**Headers**:
```
Content-Type: application/json
```

**Body** (JSON):
```json
{
  "establishment_id": 1,
  "monday_open_hour": "09:00",
  "monday_close_hour": "18:00",
  "tuesday_open_hour": "09:00",
  "tuesday_close_hour": "18:00",
  "wednesday_open_hour": "09:00",
  "wednesday_close_hour": "18:00",
  "thursday_open_hour": "09:00",
  "thursday_close_hour": "18:00",
  "friday_open_hour": "09:00",
  "friday_close_hour": "18:00",
  "saturday_open_hour": "10:00",
  "saturday_close_hour": "20:00",
  "sunday_open_hour": null,
  "sunday_close_hour": null
}
```

**Validaciones**:
- Todos los campos de hora son opcionales
- Formato: `HH:MM` (24 horas)
- La hora de cierre debe ser posterior a la hora de apertura

**Response (201 Created)**:
```json
{
  "id": 1,
  "establishment_id": 1,
  "monday_open_hour": "09:00",
  "monday_close_hour": "18:00",
  "tuesday_open_hour": "09:00",
  "tuesday_close_hour": "18:00",
  "wednesday_open_hour": "09:00",
  "wednesday_close_hour": "18:00",
  "thursday_open_hour": "09:00",
  "thursday_close_hour": "18:00",
  "friday_open_hour": "09:00",
  "friday_close_hour": "18:00",
  "saturday_open_hour": "10:00",
  "saturday_close_hour": "20:00",
  "sunday_open_hour": null,
  "sunday_close_hour": null
}
```

**Errores Posibles**:
- `404 Not Found`: Establecimiento no encontrado
- `409 Conflict`: Horarios ya existen para este establecimiento (usar PUT para actualizar)
- `422 Unprocessable Entity`: Validación fallida

**Ejemplo JavaScript**:
```javascript
const response = await fetch('http://localhost:8000/api/v1/establishment-opening-hours/', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    establishment_id: 1,
    monday_open_hour: '09:00',
    monday_close_hour: '18:00',
    tuesday_open_hour: '09:00',
    tuesday_close_hour: '18:00',
    // ... resto de días
  })
});

const openingHours = await response.json();
console.log(openingHours);
```

---

### 📝 5.2 Actualizar Horarios de Apertura
```
PUT /api/v1/establishment-opening-hours/{establishment_id}
```

**Descripción**: Actualiza los horarios de apertura de un establecimiento

**Autenticación**: ❌ No requerida (aunque debería estarlo - revisar)

**Headers**:
```
Content-Type: application/json
```

**URL Example**:
```
PUT /api/v1/establishment-opening-hours/1
```

**Body** (JSON):
```json
{
  "monday_open_hour": "08:00",
  "monday_close_hour": "19:00",
  "saturday_open_hour": "10:00",
  "saturday_close_hour": "21:00"
}
```

**Response (200 OK)**:
```json
{
  "id": 1,
  "establishment_id": 1,
  "monday_open_hour": "08:00",
  "monday_close_hour": "19:00",
  // ... resto de horarios
}
```

**Errores Posibles**:
- `404 Not Found`: Establecimiento o horarios no encontrados

---

### 📝 5.3 Obtener Horarios de Apertura
```
GET /api/v1/establishment-opening-hours/{establishment_id}
```

**Descripción**: Obtiene los horarios de apertura de un establecimiento

**Autenticación**: ❌ No requerida

**Headers**:
```
Content-Type: application/json
```

**URL Example**:
```
GET /api/v1/establishment-opening-hours/1
```

**Body**: Ninguno

**Response (200 OK)**:
```json
{
  "id": 1,
  "establishment_id": 1,
  "monday_open_hour": "09:00",
  "monday_close_hour": "18:00",
  "tuesday_open_hour": "09:00",
  "tuesday_close_hour": "18:00",
  "wednesday_open_hour": "09:00",
  "wednesday_close_hour": "18:00",
  "thursday_open_hour": "09:00",
  "thursday_close_hour": "18:00",
  "friday_open_hour": "09:00",
  "friday_close_hour": "18:00",
  "saturday_open_hour": "10:00",
  "saturday_close_hour": "20:00",
  "sunday_open_hour": null,
  "sunday_close_hour": null
}
```

**Errores Posibles**:
- `404 Not Found`: Establecimiento o horarios no encontrados

---

# 🛠️ HEADERS RECOMENDADOS

### Para requests sin autenticación:
```
Content-Type: application/json
```

### Para requests con autenticación:
```
Authorization: Bearer <token_jwt>
Content-Type: application/json
```

### Para form-data (login):
```
Content-Type: application/x-www-form-urlencoded
```

---

# 🚀 FLUJO DE USO RECOMENDADO PARA EL FRONTEND

## 1. Registro de Usuario
```
POST /api/v1/tourists/         (para turistas)
POST /api/v1/establishments/   (para establecimientos)
```

## 2. Login
```
POST /api/v1/auth/token
```
→ Guardar token en localStorage

## 3. Obtener Datos del Usuario Actual
```
GET /api/v1/auth/me
Header: Authorization: Bearer <token>
```

## 4. Ver Actividades
```
GET /api/v1/activities/        (sin auth)
GET /api/v1/activities/{id}    (sin auth)
```

## 5. Crear/Editar Actividades (Solo establecimientos)
```
POST /api/v1/activities/       (con auth - token de establecimiento)
PUT /api/v1/activities/{id}    (con auth - token de establecimiento)
```

## 6. Actualizar Perfil
```
PUT /api/v1/establishments/{id}  (para establecimientos)
```

## 7. Gestionar Horarios
```
POST /api/v1/establishment-opening-hours/
PUT /api/v1/establishment-opening-hours/{id}
GET /api/v1/establishment-opening-hours/{id}
```

---

# 📦 TIPOS DE DATOS

## ActivityType (enum)
```
tipo1, tipo2, tipo3, tipo4, tipo5, tipo6, tipo7, tipo8, tipo9, tipo10
```

## EstablishmentType (enum)
```
RESTAURANT, HOTEL, etc.
```

## Roles (enum)
```
TOURIST
ESTABLISHMENT
```

---

# ⚠️ NOTAS IMPORTANTES

1. **CORS**: Está habilitado para todos los orígenes. En producción, cambiar a dominio específico.

2. **Autenticación**: Usar Bearer Token en header `Authorization`.

3. **Contraseñas**:
   - Mínimo 8 caracteres
   - Al menos 1 número
   - Al menos 1 carácter especial

4. **Errores HTTP**:
   - `200 OK`: Éxito
   - `201 Created`: Creado exitosamente
   - `400 Bad Request`: Validación fallida
   - `401 Unauthorized`: Token inválido/expirado
   - `403 Forbidden`: Sin permisos
   - `404 Not Found`: Recurso no encontrado
   - `409 Conflict`: Conflicto (ej: email duplicado)
   - `422 Unprocessable Entity`: Validación fallida
   - `500 Internal Server Error`: Error del servidor

5. **Base de Datos**: SQLite (dev.db)

---

# 📞 SOPORTE

Para más información, revisar:
- `/docs` - Documentación interactiva de FastAPI
- `/redoc` - Documentación alternativa

Accesibles en: `http://localhost:8000/docs`
