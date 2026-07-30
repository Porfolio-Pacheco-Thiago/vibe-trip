# Debug: Social Networks y Website en Tours Agency

## Problema Reportado
Al crear una agencia de tours con página web y redes sociales, estos datos no aparecen al editar.

## Cambios Realizados
He agregado logs de diagnóstico detallados en `business-profile-editor.tsx` para rastrear exactamente dónde se pierden los datos.

## Pasos para Diagnosticar

### 1. Crear una nueva agencia de tours
1. Abre la consola del navegador (F12 → Console)
2. Crea una nueva agencia de tours
3. Ingresa:
   - Nombre
   - Descripción
   - Website (ej: https://example.com)
   - Facebook (ej: https://facebook.com/myagency)
   - Instagram (ej: https://instagram.com/myagency)
   - Twitter (ej: https://twitter.com/myagency)
4. Haz click en "Guardar"

### 2. Buscar estos logs en la consola

#### Durante el guardado:
```
🔍 [DEBUG-SAVE] profile.socialMedia: {facebook: "...", instagram: "...", twitter: "..."}
🔍 [DEBUG-SAVE] profile.website: "https://example.com"
🔍 [DEBUG-SAVE] social_networks array: ["https://facebook.com/...", "https://instagram.com/...", ...]
🔍 [DEBUG-SAVE] payload.social_networks: ["https://facebook.com/...", ...]
🔍 [DEBUG-SAVE] payload.website: "https://example.com"
```

**Esto confirma que el frontend ESTÁ enviando los datos correctamente.**

#### Respuesta del backend:
```
✅ [DEBUG-SAVE] Respuesta del backend para tours_agency: {...}
✅ [DEBUG-SAVE] social_networks en respuesta: ["https://facebook.com/...", ...]
✅ [DEBUG-SAVE] website en respuesta: "https://example.com"
```

**Si estos logs NO muestran los datos, el problema está en el BACKEND.**

### 3. Editar la agencia recién creada
1. Haz click en "Editar" en la agencia
2. Busca estos logs en la consola:

```
🔍 [DEBUG-LOAD] Raw data.social_networks: ["https://facebook.com/...", ...]
🔍 [DEBUG-LOAD] Raw data.website: "https://example.com"
🔍 [DEBUG-LOAD] Mapped socialMedia: {facebook: "...", instagram: "...", twitter: "..."}
```

**Si estos logs NO muestran los datos, el endpoint GET no los está devolviendo.**

## Análisis de Resultados

### Caso A: Backend NO guarda los datos
**Síntomas:**
- ✅ Logs `[DEBUG-SAVE] payload.*` muestran los datos
- ❌ Logs `[DEBUG-SAVE] Respuesta del backend` NO muestran los datos

**Solución:** El problema está en el backend. Los endpoints PUT para tours-agencies no están persistiendo `social_networks` y `website`.

**Verificar en backend:**
```python
# En el endpoint PUT /api/v1/tours-agencies/{id}
# Verificar que se estén guardando estos campos:
tours_agency.website = data.website
tours_agency.social_networks = data.social_networks
```

### Caso B: Backend guarda pero GET no devuelve
**Síntomas:**
- ✅ Logs `[DEBUG-SAVE] Respuesta del backend` muestran los datos
- ❌ Logs `[DEBUG-LOAD] Raw data.*` NO muestran los datos

**Solución:** El endpoint GET no está incluyendo estos campos en la respuesta.

**Verificar en backend:**
```python
# En el endpoint GET /api/v1/tours-agencies/{id}
# Verificar que se estén incluyendo en el schema de respuesta:
class ToursAgencyOut(BaseModel):
    ...
    website: Optional[str] = None
    social_networks: Optional[List[str]] = None
```

### Caso C: Frontend no mapea correctamente
**Síntomas:**
- ✅ Logs `[DEBUG-LOAD] Raw data.*` muestran los datos
- ❌ Los inputs en la UI están vacíos

**Solución:** Hay un problema en el mapeo del frontend (poco probable con los logs actuales).

## Verificación Directa en Base de Datos

Si tienes acceso a la base de datos:

```sql
-- Ver los datos de una agencia específica
SELECT id, title, website, social_networks 
FROM tours_agencies 
WHERE id = [ID_DE_TU_AGENCIA];

-- Ver todas las columnas
SELECT * FROM tours_agencies WHERE id = [ID_DE_TU_AGENCIA];
```

## Próximos Pasos

1. **Realiza el test de creación y edición** siguiendo los pasos anteriores
2. **Copia todos los logs** que aparezcan en la consola
3. **Compártelos conmigo** para que pueda identificar exactamente dónde está el problema
4. Si tienes acceso al backend, **revisa los endpoints** mencionados arriba

## Nota Importante

Los logs solo aparecerán si:
- Tienes la consola del navegador abierta (F12)
- Estás usando el código actualizado (con los nuevos console.log)
- Los datos se están enviando/recibiendo

Si no ves ningún log, significa que esa parte del código no se está ejecutando.

