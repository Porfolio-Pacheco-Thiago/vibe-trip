# 📊 Sistema de Estadísticas VibeTrip - Documentación Completa

## 📑 Tabla de Contenidos

1. [Introducción](#introducción)
2. [Estadísticas de Compañía (Owner)](#estadísticas-de-compañía-owner)
3. [Estadísticas de Restaurante](#estadísticas-de-restaurante)
4. [Estadísticas de Agencia de Tours](#estadísticas-de-agencia-de-tours)
5. [Estadísticas de Tour Individual](#estadísticas-de-tour-individual)
6. [Filtros y Controles Globales](#filtros-y-controles-globales)
7. [Funcionalidades de Exportación](#funcionalidades-de-exportación)
8. [Métricas y KPIs](#métricas-y-kpis)

---

## 🎯 Introducción

El sistema de estadísticas de VibeTrip proporciona una suite completa de análisis y visualización de datos para propietarios de negocios turísticos. El sistema está organizado en cuatro niveles jerárquicos, cada uno con funcionalidades específicas:

- **Vista de Compañía**: Panorama agregado de todos los establecimientos
- **Vista de Restaurante**: Análisis detallado de un restaurante específico
- **Vista de Agencia de Tours**: Análisis agregado de todos los tours de una agencia
- **Vista de Tour Individual**: Análisis detallado de un tour específico

### Características Principales

✅ **Filtrado Dinámico por Fechas**: Todos los gráficos y métricas responden a filtros de fecha  
✅ **Comparación de Períodos**: Análisis vs período anterior automático  
✅ **Exportación a CSV**: Descarga de datos de cualquier gráfico  
✅ **Visualizaciones Interactivas**: Gráficos con ECharts altamente interactivos  
✅ **Métricas en Tiempo Real**: Datos actualizados desde la API  
✅ **Análisis de Tendencias**: Indicadores de crecimiento/decrecimiento  

---

## 🏢 Estadísticas de Compañía (Owner)

**URL**: `http://localhost:3000/company/statistics`

### 🎨 Descripción General

Vista agregada que muestra el rendimiento consolidado de **todos los establecimientos** (restaurantes y agencias de tours) del propietario. Ideal para tener una visión estratégica del negocio completo.

### 📊 Métricas Principales (4 tarjetas superiores)

#### 1. **Reservas Confirmadas**
- 📈 **Valor**: Número total de reservas confirmadas
- 📍 **Subtítulo**: "De X totales"
- 🔄 **Tendencia**: Porcentaje vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 2. **Total Huéspedes/Pasajeros**
- 👥 **Valor**: Suma de asistentes de todas las reservas
- 📍 **Subtítulo**: "Promedio X por reserva"
- 🔄 **Tendencia**: Porcentaje vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 3. **Rating Promedio Verificadas**
- ⭐ **Valor**: Promedio de reseñas verificadas (1-5)
- 📍 **Subtítulo**: "X reseñas verificadas"
- 🔄 **Tendencia**: No aplica (no hay comparación histórica)
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha
- 💡 **Nota**: Las reseñas verificadas están vinculadas a reservas reales

#### 4. **Total Establecimientos**
- 🏪 **Valor**: Número total de restaurantes + agencias
- 📍 **Subtítulo**: "X restaurantes • Y agencias"
- 🔄 **Tendencia**: No aplica
- 🎯 **Filtrable**: ❌ Valor estático

### 📊 Métricas Secundarias (4 tarjetas inferiores)

#### 5. **Rating Promedio No Verificadas**
- ⭐ **Valor**: Promedio de reseñas no verificadas
- 📍 **Subtítulo**: "X reseñas no verificadas"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 6. **Tasa de Cancelación**
- 📉 **Valor**: Porcentaje de reservas canceladas
- 📍 **Subtítulo**: "X de Y reservas"
- 🔄 **Tendencia**: Diferencia vs período anterior (negativo es mejor)
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 7. **Capacidad Promedio**
- 👥 **Valor**: Promedio de personas por reserva
- 📍 **Subtítulo**: "Rango: min-max"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 8. **Días con Actividad**
- 📅 **Valor**: Número de días únicos con reservas
- 📍 **Subtítulo**: Descripción del período
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

### 🎨 Gráficos y Visualizaciones

#### **Sección: Métricas Generales**

##### 1. 🏆 **Mejor Establecimiento** (Tarjeta Destacada)
- **Tipo**: Tarjeta especial con borde dorado
- **Contenido**: 
  - Nombre del establecimiento con mejor rating
  - Rating promedio verificado
  - Tipo de establecimiento (Restaurante/Agencia)
- **Filtrado**: ✅ Se actualiza con filtro de fecha
- **Objetivo**: Destacar el establecimiento top performer

##### 2. 📈 **Tendencia Comparada** (Líneas)
- **Tipo**: Gráfico de líneas múltiples
- **Ejes**:
  - X: Días o Meses (según rango de fecha)
  - Y: Número de reservas confirmadas
- **Series**: Una línea por establecimiento (hasta todos)
- **Colores**: Asignados dinámicamente por establecimiento
- **Interactividad**:
  - Hover: Muestra valor exacto
  - Click en leyenda: Oculta/muestra establecimiento
- **Filtrado**: ✅ Diario si ≤31 días, mensual si >31 días
- **Exportación**: ✅ CSV con datos por establecimiento y fecha

##### 3. 🆚 **Rating por Establecimiento: Verificadas vs No Verificadas** (Barras Horizontales)
- **Tipo**: Gráfico de barras horizontales apiladas
- **Ejes**:
  - X: Rating (0-5)
  - Y: Nombres de establecimientos
- **Series**: 
  - 🟡 Amarillo: Reseñas verificadas
  - ⚪ Gris: Reseñas no verificadas
- **Labels**: Muestra rating con ⭐ en cada barra
- **Ordenamiento**: De mayor a menor rating total
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con ratings por establecimiento

##### 4. 🕐 **Horas Pico** (Barras Verticales)
- **Tipo**: Gráfico de barras múltiples
- **Ejes**:
  - X: Horas del día (00:00-23:00)
  - Y: Número de huéspedes
- **Series**:
  - Serie general (todas las reservas)
  - Serie por establecimiento (opcional)
- **Colores**: Distintivos por establecimiento
- **Rotación de labels**: 45° para legibilidad
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con distribución horaria

#### **Sección: Patrones Semanales**

##### 5. 📅 **Reservas por Día de la Semana** (Barras con Toggle)
- **Tipo**: Gráfico de barras con dos vistas
- **Vista Agregada**:
  - Barras confirmadas (verde) vs canceladas (rojo)
  - Por cada día de la semana
- **Vista por Establecimientos**:
  - Barras agrupadas por establecimiento
  - Un grupo por día de la semana
- **Toggle**: Selector para cambiar entre vistas
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV según vista activa

##### 6. 📊 **Distribución de Comensales** (Barras Verticales)
- **Tipo**: Gráfico de barras
- **Ejes**:
  - X: Número de comensales/pasajeros
  - Y: Cantidad de reservas
- **Límite**: Top 15 tamaños de grupo más comunes
- **Color**: Cian (#06b6d4)
- **Labels**: Muestra cantidad en cada barra
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con distribución completa

#### **Sección: Análisis Comparativo**

##### 7. 🎯 **Análisis de Rendimiento** (Radar Chart)
- **Tipo**: Gráfico de radar multivariable
- **Ejes** (5 dimensiones):
  1. Rating (0-5)
  2. Asistentes (normalizado a 100)
  3. Reservas (normalizado a 100)
  4. Reseñas (normalizado a 100)
  5. Retención % (0-100)
- **Series**: Una por establecimiento
- **Tooltip**: Muestra valores absolutos y tipo
- **Filtrado**: ✅ Responde a filtro de fecha
- **Objetivo**: Comparación holística de rendimiento

##### 8. 📈 **Anticipación de Reservas** (Barras Apiladas con Toggle)
- **Tipo**: Gráfico de barras apiladas o agrupadas
- **Rangos**: 0-1, 2-3, 4-7, 8-14, 15-30, 30+ días
- **Vista Agregada**: Distribución total
- **Vista por Establecimientos**: Series por establecimiento
- **Filtrado**: ✅ Responde a filtro de fecha
- **Toggle**: Selector de vista
- **Exportación**: ✅ CSV con lead times

##### 9. 🥧 **Ocupación por Establecimiento** (Pie Chart)
- **Tipo**: Gráfico circular (donut)
- **Datos**: Porcentaje de asistentes por establecimiento
- **Tooltip**: Muestra asistentes, % ocupación, capacidad estimada
- **Colores**: Asignados por establecimiento
- **Filtrado**: ✅ Responde a filtro de fecha
- **Objetivo**: Visualizar distribución de tráfico

#### **Sección: Tarjetas Individuales de Establecimientos**

##### 10. 🏪 **Grid de Establecimientos** (Cards Interactivas)
- **Tipo**: Tarjetas clicables en grid responsivo
- **Contenido por tarjeta**:
  - Nombre del establecimiento
  - Tipo (Restaurante/Agencia de Tours)
  - Número de reservas confirmadas
  - Total de asistentes
  - Rating promedio con ⭐
  - Badge de estado
- **Acción**: Click redirige a estadísticas individuales
- **Filtrado**: ✅ Números responden a filtro de fecha
- **Diseño**: 3 columnas en desktop, responsive

### 🎛️ Controles Especiales

#### **Selector de Vista de Tendencia**
- **Ubicación**: Sobre gráfico de tendencia comparada
- **Opciones**:
  - 📊 "Diaria" (si rango ≤ 31 días)
  - 📅 "Mensual" (si rango > 31 días)
- **Efecto**: Cambia granularidad del eje X

#### **Selector de Vista de Día de Semana**
- **Ubicación**: Sobre gráfico de días de semana
- **Opciones**:
  - "Agregado": Confirmadas vs Canceladas
  - "Por Establecimientos": Desglose detallado

#### **Selector de Vista de Lead Time**
- **Ubicación**: Sobre gráfico de anticipación
- **Opciones**:
  - "Agregado": Distribución total
  - "Por Establecimientos": Comparación entre negocios

---

## 🍽️ Estadísticas de Restaurante

**URL**: `http://localhost:3000/restaurant/1/statistics`

### 🎨 Descripción General

Vista detallada del rendimiento de un **restaurante específico**. Incluye análisis de reservas, reseñas, patrones de comensales y comportamiento temporal.

### 📊 Métricas Principales (4 tarjetas superiores)

#### 1. **Reservas Confirmadas**
- 📈 **Valor**: Total de reservas confirmadas
- 📍 **Subtítulo**: "De X totales"
- 🔄 **Tendencia**: % vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 2. **Total Comensales**
- 👥 **Valor**: Suma de todos los asistentes
- 📍 **Subtítulo**: "Promedio X por reserva"
- 🔄 **Tendencia**: % vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 3. **Rating Promedio Verificadas**
- ⭐ **Valor**: Promedio de reseñas verificadas
- 📍 **Subtítulo**: "X reseñas verificadas"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha
- 📝 **Dinámico**: Calculado en tiempo real desde reseñas

#### 4. **Rating Promedio No Verificadas**
- ⭐ **Valor**: Promedio de reseñas no verificadas
- 📍 **Subtítulo**: "X reseñas no verificadas"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha
- 📝 **Dinámico**: Calculado en tiempo real

### 📊 Métricas Secundarias (4 tarjetas inferiores)

#### 5. **Hora Pico**
- 🕐 **Valor**: Hora con más comensales (formato 24h)
- 📍 **Subtítulo**: "X comensales"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 6. **Día Más Popular**
- 📅 **Valor**: Día de la semana con más actividad
- 📍 **Subtítulo**: "X comensales"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 7. **Reservas Promedio Diario**
- 📊 **Valor**: Promedio de reservas por día activo
- 📍 **Subtítulo**: "X días con reservas"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha
- 📝 **Cálculo**: Total reservas / días únicos con actividad

#### 8. **Capacidad Promedio**
- 👥 **Valor**: Promedio de personas por reserva
- 📍 **Subtítulo**: "Rango: min-max"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

### 🎨 Gráficos y Visualizaciones

#### **Sección: Tendencias Temporales**

##### 1. 📅 **Reservas por Mes** (Líneas Suaves)
- **Tipo**: Gráfico de líneas de área
- **Ejes**:
  - X: Meses (Ene, Feb, Mar...)
  - Y: Número de reservas
- **Series**:
  - 🟢 Verde: Reservas confirmadas
  - 🟠 Naranja: Reservas canceladas
- **Área**: Relleno semi-transparente bajo líneas
- **Animación**: Smooth con delay progresivo
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con confirmadas, canceladas y total

##### 2. 📊 **Reservas por Día de la Semana** (Barras)
- **Tipo**: Gráfico de barras verticales
- **Ejes**:
  - X: Días (Lun, Mar, Mié...)
  - Y: Número de reservas
- **Series**:
  - 🟢 Confirmadas
  - 🔴 Canceladas
- **Bordes**: Redondeados superiores
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV por día de semana

#### **Sección: Calidad y Satisfacción**

##### 3. ⭐ **Distribución de Rating: Verificadas** (Barras)
- **Tipo**: Gráfico de barras horizontales
- **Ejes**:
  - X: Estrellas (5⭐, 4⭐, 3⭐, 2⭐, 1⭐)
  - Y: Cantidad de reseñas
- **Color**: 🟡 Amarillo (#eab308)
- **Labels**: Cantidad en cada barra
- **Filtrado**: ✅ Usa reseñas filtradas por fecha
- **Exportación**: ✅ CSV con distribución

##### 4. ⭐ **Distribución de Rating: No Verificadas** (Barras)
- **Tipo**: Gráfico de barras horizontales
- **Ejes**: Igual que verificadas
- **Color**: ⚪ Gris (#9ca3af)
- **Filtrado**: ✅ Usa reseñas filtradas por fecha
- **Exportación**: ✅ CSV con distribución

#### **Sección: Análisis de Clientes**

##### 5. 👥 **Distribución de Comensales** (Barras)
- **Tipo**: Gráfico de barras verticales
- **Ejes**:
  - X: Número de comensales (1, 2, 3, 4...)
  - Y: Cantidad de reservas
- **Límite**: Top 15 tamaños más comunes
- **Color**: Cian
- **Labels**: Cantidad en cada barra
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV completo

##### 6. 🕐 **Distribución por Hora** (Barras con Labels Rotados)
- **Tipo**: Gráfico de barras verticales
- **Ejes**:
  - X: Horas (00:00-23:00)
  - Y: Número de comensales
- **Color**: Azul
- **Rotación**: Labels X a 45°
- **Padding**: Extra en bottom para labels
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV horario

#### **Sección: Análisis Detallado**

##### 7. 🔥 **Mapa de Calor Semanal** (Heatmap)
- **Tipo**: Matriz de calor (heatmap)
- **Ejes**:
  - X: Horas del día (00:00-23:00)
  - Y: Días de la semana (Dom-Sáb)
- **Valores**: Número de comensales
- **Escala de color**: 
  - Claro: Poca actividad
  - Oscuro: Alta actividad
  - Gradiente: Verde
- **Tooltip**: "Dom 14:00 - X comensales"
- **Filtrado**: ✅ Responde a filtro de fecha
- **Objetivo**: Identificar patrones día-hora

##### 8. 🥧 **Estado de las Reservas** (Donut Chart)
- **Tipo**: Gráfico circular con agujero central
- **Datos**:
  - 🟢 Confirmadas: % y cantidad
  - 🔴 Canceladas: % y cantidad
- **Labels**: Nombre y porcentaje
- **Animación**: Escala elástica
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con estado

### 🔧 Funcionalidades Especiales

- **Paginación de Reseñas**: Sistema automático que carga todas las reseñas en páginas de 100
- **Cálculo Dinámico**: Ratings calculados en cliente desde reseñas individuales
- **Fin de Día Inclusivo**: Filtros incluyen hasta las 23:59:59 del último día

---

## 🚐 Estadísticas de Agencia de Tours

**URL**: `http://localhost:3000/tours-agency/7/statistics`

### 🎨 Descripción General

Vista agregada que consolida el rendimiento de **todos los tours** de una agencia. Permite analizar el portfolio completo y comparar tours entre sí.

### 📊 Métricas Principales (4 tarjetas superiores)

#### 1. **Reservas Confirmadas**
- 📈 **Valor**: Total de reservas confirmadas de todos los tours
- 📍 **Subtítulo**: "De X totales"
- 🔄 **Tendencia**: % vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 2. **Total Pasajeros**
- 👥 **Valor**: Suma de pasajeros de todos los tours
- 📍 **Subtítulo**: "Promedio X por reserva"
- 🔄 **Tendencia**: % vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 3. **Tours Activos**
- 🎯 **Valor**: Número total de tours de la agencia
- 📍 **Subtítulo**: "X reservas en el más popular"
- 🎯 **Filtrable**: ❌ Cantidad estática, subtítulo dinámico

#### 4. **Rating Promedio Verificadas**
- ⭐ **Valor**: Promedio agregado de reseñas verificadas
- 📍 **Subtítulo**: "X reseñas verificadas"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha
- 📝 **Agregación**: Calculado desde todos los tours

### 📊 Métricas Secundarias (4 tarjetas inferiores)

#### 5. **Rating Promedio No Verificadas**
- ⭐ **Valor**: Promedio de reseñas no verificadas
- 📍 **Subtítulo**: "X reseñas no verificadas"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 6. **Reservas Promedio Diario**
- 📊 **Valor**: Promedio de reservas por día
- 📍 **Subtítulo**: "X días con actividad"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 7. **Hora Pico**
- 🕐 **Valor**: Hora con más pasajeros
- 📍 **Subtítulo**: "X pasajeros"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 8. **Día Más Popular**
- 📅 **Valor**: Día de la semana favorito
- 📍 **Subtítulo**: "X pasajeros"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

### 🎨 Gráficos y Visualizaciones

#### **Sección: Tendencias Temporales**

##### 1. 📅 **Reservas por Mes** (Líneas de Área)
- **Tipo**: Gráfico de líneas suaves con área
- **Ejes**:
  - X: Meses
  - Y: Número de reservas
- **Series**:
  - 🔵 Azul: Confirmadas
  - 🟠 Naranja: Canceladas
- **Animación**: Delay progresivo por serie
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV mensual

##### 2. 🏆 **Tours Más Reservados** (Barras Horizontales)
- **Tipo**: Gráfico de barras horizontales
- **Datos**: Top 8 tours por número de reservas
- **Color**: Verde (#10b981)
- **Labels**: Cantidad en cada barra
- **Ordenamiento**: De mayor a menor
- **Filtrado**: ✅ **IMPORTANTE**: Ahora respeta filtro de fecha
- **Exportación**: ✅ CSV con tours y reservas

#### **Sección: Análisis de Rendimiento**

##### 3. 🆚 **Rating por Tour: Verificadas vs No Verificadas** (Barras Horizontales Comparativas)
- **Tipo**: Gráfico de barras horizontales dobles
- **Ejes**:
  - X: Rating (0-5)
  - Y: Nombre de cada tour
- **Series**:
  - 🟡 Amarillo: Reseñas verificadas
  - ⚪ Gris: Reseñas no verificadas
- **Labels**: Rating con ⭐ para verificadas
- **Ordenamiento**: Por suma de ratings
- **Filtrado**: ✅ Usa ReviewSummary de cada tour
- **Objetivo**: Comparar calidad percibida entre tours
- **Exportación**: ✅ CSV con ambos ratings

##### 4. 🥧 **Estado de las Reservas** (Pie Chart)
- **Tipo**: Gráfico circular tipo donut
- **Datos**:
  - 🟢 Confirmadas
  - 🔴 Canceladas
- **Labels**: Porcentaje y nombre
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con cantidades

#### **Sección: Análisis Detallado**

##### 5. 🔥 **Mapa de Calor Semanal** (Heatmap)
- **Tipo**: Matriz de calor
- **Ejes**:
  - X: Horas (00:00-23:00)
  - Y: Días de la semana
- **Valores**: Pasajeros totales
- **Escala**: Verde (claro a oscuro)
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con matriz completa

#### **Sección: Análisis de Pasajeros e Ingresos**

##### 6. 👥 **Distribución de Pasajeros** (Barras Verticales)
- **Tipo**: Gráfico de barras
- **Ejes**:
  - X: Número de pasajeros por reserva
  - Y: Cantidad de reservas
- **Límite**: Top 15 tamaños de grupo
- **Color**: Cian (#06b6d4)
- **Labels**: Cantidad en barras
- **Filtrado**: ✅ Responde a filtro de fecha
- **Objetivo**: Entender tamaños de grupo típicos
- **Exportación**: ✅ CSV completo

##### 7. 💰 **Ingresos por Tour** (Barras Horizontales)
- **Tipo**: Gráfico de barras horizontales
- **Datos**: Top 10 tours por ingresos
- **Ejes**:
  - X: Ingresos ($)
  - Y: Nombre del tour
- **Cálculo**: `precio × pasajeros confirmados`
- **Color**: Verde (#10b981)
- **Labels**: Formato "$Xk" (miles)
- **Tooltip**:
  - Ingresos totales
  - Número de pasajeros
  - Precio unitario
- **Filtrado**: ✅ **IMPORTANTE**: Responde a filtro de fecha
- **Objetivo**: Identificar tours más rentables
- **Exportación**: ✅ CSV con tour, precio, pasajeros e ingresos

#### **Sección: Estadísticas por Tour**

##### 8. 🎴 **Grid de Tours** (Cards Clicables)
- **Tipo**: Tarjetas en grid responsivo (3 columnas)
- **Contenido por tarjeta**:
  - Nombre del tour
  - Número de reservas confirmadas
  - Total de pasajeros
  - Rating promedio con ⭐
  - Precio por pasajero
- **Hover**: Efecto de escala y sombra
- **Click**: Redirige a `/tour/{id}/statistics`
- **Filtrado**: ❌ Muestra datos SIN filtrar
- **Objetivo**: Navegación rápida a tours individuales

### 🔧 Funcionalidades Especiales

- **Paginación de Reseñas**: Límite correcto de 100 por página (API maximum)
- **Cálculo de Ingresos**: Dinámico basado en precio y pasajeros confirmados
- **Comparación de Tours**: Facilita identificar best performers

---

## 🎯 Estadísticas de Tour Individual

**URL**: `http://localhost:3000/tour/13/statistics`

### 🎨 Descripción General

Vista detallada del rendimiento de un **tour específico**. Análisis profundo de reservas, reseñas, patrones de reserva y métricas financieras.

### 📊 Métricas Principales (4 tarjetas superiores)

#### 1. **Reservas Confirmadas**
- 📈 **Valor**: Total confirmadas para este tour
- 📍 **Subtítulo**: "De X totales"
- 🔄 **Tendencia**: % vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 2. **Total Pasajeros**
- 👥 **Valor**: Suma de pasajeros
- 📍 **Subtítulo**: "Promedio X por reserva"
- 🔄 **Tendencia**: % vs período anterior
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 3. **Ingresos Totales**
- 💰 **Valor**: `precio × pasajeros confirmados`
- 📍 **Subtítulo**: "$X por pasajero"
- 🔄 **Tendencia**: No aplica
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha
- 📝 **Nota**: Muestra "N/A" si no hay precio definido

#### 4. **Rating Promedio Verificadas**
- ⭐ **Valor**: Promedio de reseñas verificadas
- 📍 **Subtítulo**: "X reseñas verificadas"
- 🎯 **Filtrable**: ✅ **CORREGIDO**: Ahora responde a filtro de fecha
- 📝 **Dinámico**: Calculado desde reseñas individuales

### 📊 Métricas Secundarias (4 tarjetas inferiores)

#### 5. **Rating Promedio No Verificadas**
- ⭐ **Valor**: Promedio de reseñas no verificadas
- 📍 **Subtítulo**: "X reseñas no verificadas"
- 🎯 **Filtrable**: ✅ **CORREGIDO**: Ahora responde a filtro de fecha

#### 6. **Capacidad Utilizada**
- 📊 **Valor**: Porcentaje de ocupación
- 📍 **Subtítulo**: "Capacidad: X pasajeros"
- 🔄 **Cálculo**: `(pasajeros / capacidad) × 100`
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 7. **Hora Pico**
- 🕐 **Valor**: Hora más popular
- 📍 **Subtítulo**: "X pasajeros"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

#### 8. **Día Más Popular**
- 📅 **Valor**: Día de la semana preferido
- 📍 **Subtítulo**: "X pasajeros"
- 🎯 **Filtrable**: ✅ Responde a filtro de fecha

### 🎨 Gráficos y Visualizaciones

#### **Sección: Tendencias Temporales**

##### 1. 📅 **Reservas por Mes** (Líneas Suaves)
- **Tipo**: Gráfico de líneas de área
- **Ejes**:
  - X: Meses
  - Y: Número de reservas
- **Series**:
  - 🟢 Verde: Confirmadas
  - 🟠 Naranja: Canceladas
- **Animación**: Cubic in-out
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV mensual

##### 2. 📊 **Reservas por Día de la Semana** (Barras)
- **Tipo**: Gráfico de barras verticales
- **Ejes**:
  - X: Días (Dom-Sáb)
  - Y: Número de reservas
- **Series**:
  - 🟢 Confirmadas
  - 🔴 Canceladas
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV semanal

#### **Sección: Análisis Financiero**

##### 3. 💰 **Ingresos Mensuales** (Barras)
- **Tipo**: Gráfico de barras verticales
- **Ejes**:
  - X: Meses
  - Y: Ingresos ($)
- **Cálculo**: `confirmadas × promedio_pasajeros × precio`
- **Color**: Verde
- **Labels**: Formato "$Xk"
- **Filtrado**: ✅ Responde a filtro de fecha
- **Condición**: Solo si el tour tiene precio definido
- **Exportación**: ✅ CSV con reservas, pasajeros e ingresos

##### 4. 🥧 **Estado de las Reservas** (Donut)
- **Tipo**: Gráfico circular
- **Datos**:
  - 🟢 Confirmadas: % y cantidad
  - 🔴 Canceladas: % y cantidad
- **Animación**: Escala elástica
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV con estado

#### **Sección: Análisis Horario y Semanal**

##### 5. 🔥 **Mapa de Calor Semanal** (Heatmap)
- **Tipo**: Matriz de calor
- **Ejes**:
  - X: Horas (00:00-23:00)
  - Y: Días de la semana
- **Valores**: Número de pasajeros
- **Escala**: Verde claro → verde oscuro
- **VisualMap**: Barra horizontal inferior
- **Filtrado**: ✅ Responde a filtro de fecha
- **Exportación**: ✅ CSV de matriz completa

##### 6. ⭐ **Distribución de Rating** (Barras Verticales)
- **Tipo**: Gráfico de barras
- **Ejes**:
  - X: Estrellas (5⭐ a 1⭐)
  - Y: Cantidad de reseñas
- **Color**: Naranja (#f59e0b)
- **Labels**: Cantidad en cada barra
- **Filtrado**: ✅ **CORREGIDO**: Ahora usa reseñas filtradas por fecha
- **Cálculo**: Dinámico desde `filteredReviews`
- **Exportación**: ✅ CSV con distribución filtrada

### 🔧 Funcionalidades Especiales

- **Carga Completa de Reseñas**: Paginación automática (100 por página)
- **Filtrado Cliente-Side**: Reseñas filtradas por `created_at`
- **Cálculos Dinámicos**: Ratings y distribuciones en tiempo real
- **Inclusión de Fin de Día**: Filtros incluyen 23:59:59.999

---

## 🎛️ Filtros y Controles Globales

### 📅 **Selector de Rango de Fechas**

Disponible en **todas las vistas** de estadísticas.

#### **Presets Rápidos**

##### 1. **Todo el tiempo** (Predeterminado)
- 🕐 **Rango**: Sin filtro, muestra todos los datos históricos
- 📊 **Efecto**: Máxima visión histórica
- 🎯 **Uso**: Vista general del negocio completo

##### 2. **Últimos 7 días**
- 🕐 **Rango**: Desde hace 7 días hasta hoy
- 📊 **Efecto**: Vista semanal reciente
- 🎯 **Uso**: Monitoreo de corto plazo

##### 3. **Últimos 30 días**
- 🕐 **Rango**: Último mes natural
- 📊 **Efecto**: Vista mensual reciente
- 🎯 **Uso**: Análisis mensual estándar

##### 4. **Últimos 3 meses**
- 🕐 **Rango**: Últimos 90 días
- 📊 **Efecto**: Vista trimestral
- 🎯 **Uso**: Análisis de tendencias trimestrales

##### 5. **Este año**
- 🕐 **Rango**: Desde 1 de enero hasta hoy
- 📊 **Efecto**: Vista anual en curso
- 🎯 **Uso**: Análisis de año fiscal

##### 6. **Personalizado** (Calendar Picker)
- 🗓️ **Interfaz**: Calendario interactivo doble
- 📅 **Funcionalidad**:
  - Click en fecha inicial
  - Click en fecha final
  - Rango se marca visualmente
- 🔄 **Aplicación**: Automática al seleccionar
- 🎯 **Uso**: Análisis de períodos específicos (ej: temporada alta)

### 🔄 **Comparación de Períodos**

#### **Funcionamiento Automático**

Cuando seleccionas un rango personalizado, el sistema automáticamente:

1. 📊 **Calcula período anterior** de igual duración
2. 📈 **Genera métricas comparativas**
3. 🔢 **Muestra tendencias con %**

#### **Ejemplo**:
```
Seleccionado: 1 Dic - 7 Dic (7 días)
↓
Comparación automática: 24 Nov - 30 Nov (7 días anteriores)
↓
Resultado: +15.3% vs período anterior
```

#### **Métricas con Tendencia**:
- Reservas confirmadas
- Total huéspedes/pasajeros
- Tasa de cancelación
- (Otras según vista)

### 🎨 **Indicadores Visuales de Tendencia**

#### **Positivo** (Verde)
- 📈 Flecha arriba
- Color verde
- Ejemplo: "+36.7% vs período"

#### **Negativo** (Rojo)
- 📉 Flecha abajo
- Color rojo
- Ejemplo: "-12.4% vs período"

#### **Neutral** (Gris)
- ➡️ Sin cambio
- Color gris
- Ejemplo: "0.0% vs período"

### 🔍 **Comportamiento de Filtros**

#### **Métricas Afectadas** ✅
- Todas las tarjetas numéricas (excepto las estáticas)
- Todos los gráficos de series temporales
- Distribuciones y heatmaps
- Cálculos de ratings dinámicos
- Tendencias comparativas

#### **Elementos No Afectados** ❌
- Número total de establecimientos
- Número de tours activos
- Información estática del negocio
- Cards de navegación (sin filtro en subtítulos)

#### **Granularidad Automática**

El sistema ajusta la granularidad según el rango:

- **≤ 31 días**: Vista diaria (día por día)
- **> 31 días**: Vista mensual (agregación mensual)

---

## 📤 Funcionalidades de Exportación

### 📊 **Exportación a CSV**

Disponible en **todos los gráficos** mediante el botón de exportación.

#### **Características**:
- 📥 **Descarga instantánea**: Archivo CSV directo al navegador
- 🎯 **Datos filtrados**: Respeta el rango de fechas activo
- 🔤 **Formato estándar**: Compatible con Excel, Google Sheets, etc.
- 📋 **Nombre descriptivo**: `{tipo_grafico}_{fecha}.csv`

#### **Ejemplos de Archivos**:

##### **reservas_mensuales.csv**
```csv
Mes,Confirmadas,Canceladas,Total
Ene 2025,45,5,50
Feb 2025,52,3,55
Mar 2025,60,4,64
```

##### **distribucion_rating.csv**
```csv
Estrellas,Cantidad
5,120
4,85
3,25
2,10
1,5
```

##### **ingresos_por_tour_agencia.csv**
```csv
Tour,Precio,Pasajeros,Ingresos
City Tour Premium,1500,450,675000
Aventura Extrema,2000,320,640000
Tour Histórico,1200,280,336000
```

### 🖨️ **Casos de Uso**:

#### **1. Reportes para Stakeholders**
- Exporta gráficos clave
- Crea presentaciones con datos reales
- Comparte análisis con socios

#### **2. Análisis Avanzado Externo**
- Importa a Excel/Sheets
- Aplica fórmulas personalizadas
- Crea pivots y análisis cruzados

#### **3. Auditorías y Compliance**
- Mantén registros históricos
- Documenta rendimiento por período
- Respaldo de métricas clave

#### **4. Comparaciones Inter-Períodos**
- Exporta mismo gráfico en diferentes fechas
- Compara meses o trimestres
- Analiza estacionalidad

---

## 📈 Métricas y KPIs

### 🎯 **KPIs Principales**

#### **1. Tasa de Conversión de Reservas**
- **Fórmula**: `(Confirmadas / Totales) × 100`
- **Objetivo**: > 85%
- **Interpretación**: 
  - Alta (>90%): Excelente gestión
  - Media (80-90%): Normal
  - Baja (<80%): Requiere atención

#### **2. Rating Promedio Verificado**
- **Escala**: 1.0 - 5.0
- **Objetivo**: > 4.0
- **Interpretación**:
  - Excelente (4.5-5.0): Calidad premium
  - Bueno (4.0-4.5): Calidad estándar
  - Regular (<4.0): Mejora necesaria

#### **3. Capacidad Promedio**
- **Fórmula**: `Total Pasajeros / Total Reservas`
- **Objetivo**: Variable por negocio
- **Uso**: Optimizar tamaño de mesas/grupos

#### **4. Tasa de Cancelación**
- **Fórmula**: `(Canceladas / Totales) × 100`
- **Objetivo**: < 15%
- **Interpretación**:
  - Óptima (<10%): Excelente
  - Aceptable (10-15%): Normal
  - Alta (>15%): Revisar políticas

#### **5. Crecimiento Período a Período**
- **Fórmula**: `((Actual - Anterior) / Anterior) × 100`
- **Objetivo**: Positivo y sostenible
- **Uso**: Evaluar estrategias y estacionalidad

### 📊 **Métricas Secundarias**

#### **6. Reservas Promedio Diario**
- **Fórmula**: `Total Reservas / Días Únicos Activos`
- **Uso**: Evaluar consistencia de demanda

#### **7. Ingresos por Pasajero**
- **Fórmula**: `Ingresos Totales / Total Pasajeros`
- **Uso**: Optimizar pricing

#### **8. Hora Pico**
- **Valor**: Hora con más asistentes
- **Uso**: Staffing y recursos operativos

#### **9. Día Más Popular**
- **Valor**: Día de semana con más actividad
- **Uso**: Planificación de personal y stock

#### **10. Anticipación Promedio**
- **Valor**: Días entre reserva y fecha del servicio
- **Uso**: Estrategias de marketing y promociones

### 📉 **Indicadores de Alerta**

#### **🔴 Críticos (Acción Inmediata)**
- Tasa de cancelación > 25%
- Rating promedio < 3.0
- Caída de reservas > 30% vs período anterior

#### **🟡 Advertencia (Monitorear)**
- Tasa de cancelación 15-25%
- Rating promedio 3.0-3.5
- Caída de reservas 15-30%

#### **🟢 Saludables (Continuar)**
- Tasa de cancelación < 15%
- Rating promedio > 4.0
- Crecimiento sostenido

---

## 🎓 Tips y Mejores Prácticas

### 💡 **Para Análisis Efectivo**

#### **1. Usa Rangos de Fechas Inteligentes**
```
✅ Correcto: 1 Dic - 31 Dic (análisis mensual completo)
❌ Evitar: 3 Dic - 18 Dic (rango irregular difícil de comparar)
```

#### **2. Compara Períodos Similares**
```
✅ Correcto: Dic 2024 vs Dic 2023 (misma estacionalidad)
❌ Evitar: Dic 2024 vs Jul 2024 (diferentes temporadas)
```

#### **3. Revisa Múltiples Métricas**
No te bases en un solo KPI. Combina:
- Rating + Volumen de reservas
- Ingresos + Tasa de cancelación
- Hora pico + Día popular

#### **4. Exporta Regularmente**
Crea rutina mensual:
- Exporta datos al cierre de mes
- Mantén histórico en carpeta organizada
- Compara mes a mes

### 🔍 **Patrones a Buscar**

#### **Estacionalidad**
- Identifica meses altos y bajos
- Planifica inventario y staff
- Ajusta precios dinámicamente

#### **Días y Horas Pico**
- Optimiza horarios de apertura
- Aumenta personal en picos
- Promociona horas valle

#### **Tendencias de Rating**
- Monitorea cambios después de cambios operativos
- Correlaciona con eventos externos
- Actúa rápido ante caídas

### 📱 **Navegación Rápida**

#### **Flujo Típico de Análisis**

```mermaid
Company Statistics (Vista general)
    ↓
Identificar establecimiento de interés
    ↓
Click en tarjeta del establecimiento
    ↓
Vista detallada (Restaurante o Agencia)
    ↓
Exportar datos relevantes
    ↓
Tomar decisiones basadas en datos
```

---

## 🚀 Casos de Uso Prácticos

### **Caso 1: Evaluación de Rendimiento Mensual**

**Objetivo**: Revisar desempeño del último mes

**Pasos**:
1. Ir a `/company/statistics`
2. Seleccionar "Últimos 30 días"
3. Revisar métricas principales
4. Identificar establecimiento con mayor crecimiento
5. Click en tarjeta para ver detalle
6. Exportar gráficos clave a CSV
7. Crear reporte mensual

**Métricas clave**:
- Crecimiento de reservas vs mes anterior
- Rating promedio verificado
- Tasa de cancelación

---

### **Caso 2: Optimización de Horarios**

**Objetivo**: Ajustar horarios de servicio

**Pasos**:
1. Ir a estadística del establecimiento específico
2. Seleccionar "Todo el tiempo" para máxima data
3. Revisar "Mapa de Calor Semanal"
4. Identificar horas con poca actividad
5. Revisar "Distribución por Hora"
6. Exportar datos horarios
7. Proponer cambios de horario

**Métricas clave**:
- Hora pico
- Heatmap día-hora
- Distribución horaria de clientes

---

### **Caso 3: Análisis de Temporada Alta/Baja**

**Objetivo**: Entender estacionalidad del negocio

**Pasos**:
1. Ir a estadística del establecimiento
2. Seleccionar "Este año"
3. Revisar "Reservas por Mes"
4. Identificar picos y valles
5. Exportar datos mensuales
6. Planificar estrategias de marketing
7. Ajustar staffing según demanda

**Métricas clave**:
- Reservas confirmadas por mes
- Ingresos mensuales
- Días con actividad

---

### **Caso 4: Evaluación de Tours/Menús Populares**

**Objetivo**: Identificar productos estrella

**Pasos**:
1. Ir a `/tours-agency/{id}/statistics`
2. Seleccionar rango relevante
3. Revisar "Tours Más Reservados"
4. Revisar "Ingresos por Tour"
5. Identificar top performers
6. Exportar datos de tours
7. Duplicar estrategias exitosas

**Métricas clave**:
- Número de reservas por tour
- Ingresos generados
- Rating por tour

---

### **Caso 5: Respuesta a Caída de Ratings**

**Objetivo**: Investigar y corregir problemas de calidad

**Pasos**:
1. Detectar caída en métrica de rating
2. Ir a vista detallada del establecimiento
3. Filtrar por "Últimos 7 días"
4. Revisar "Distribución de Rating"
5. Identificar si es en verificadas o no verificadas
6. Exportar reseñas del período
7. Contactar clientes afectados
8. Implementar acciones correctivas
9. Monitorear cambios en próximos 7 días

**Métricas clave**:
- Rating verificado vs no verificado
- Distribución por estrellas
- Tendencia temporal

---

## 📝 Glosario de Términos

### **A**
- **Anticipación**: Días entre la fecha de reserva y la fecha del servicio

### **C**
- **Capacidad Promedio**: Número promedio de personas por reserva
- **Comensales**: Personas que asisten a un restaurante
- **Comparación de Períodos**: Análisis vs período anterior de igual duración

### **E**
- **Establecimiento**: Restaurante o agencia de tours

### **F**
- **Filtro de Fecha**: Selector de rango temporal para análisis

### **H**
- **Heatmap**: Mapa de calor que muestra intensidad de actividad
- **Hora Pico**: Hora del día con mayor número de asistentes

### **K**
- **KPI**: Key Performance Indicator (Indicador Clave de Rendimiento)

### **P**
- **Pasajeros**: Personas que participan en un tour
- **Preset**: Rango de fecha predefinido (ej: últimos 7 días)

### **R**
- **Rating Verificado**: Calificación vinculada a reserva confirmada
- **Rating No Verificado**: Calificación sin vinculación a reserva
- **Reserva Confirmada**: Reserva activa no cancelada

### **T**
- **Tasa de Cancelación**: Porcentaje de reservas canceladas sobre el total
- **Tendencia**: Indicador de cambio vs período anterior

---

## 🎬 Conclusión

El sistema de estadísticas de VibeTrip proporciona una suite completa de herramientas para el análisis y toma de decisiones basada en datos. Con filtros dinámicos, visualizaciones interactivas y capacidades de exportación, permite a los propietarios de negocios turísticos:

✅ **Monitorear** el rendimiento en tiempo real  
✅ **Identificar** tendencias y patrones  
✅ **Optimizar** operaciones y recursos  
✅ **Comparar** períodos y establecimientos  
✅ **Exportar** datos para análisis externos  
✅ **Tomar decisiones** informadas  

### 🚀 Próximos Pasos

Para aprovechar al máximo el sistema:

1. **Familiarízate** con todas las vistas disponibles
2. **Experimenta** con diferentes rangos de fechas
3. **Exporta** datos regularmente para mantener históricos
4. **Establece rutinas** de revisión (semanal, mensual)
5. **Combina métricas** para análisis profundos
6. **Actúa** sobre los insights descubiertos

---

**Fecha de documentación**: Diciembre 3, 2025  
**Versión**: 1.0  
**Plataforma**: VibeTrip Statistics Dashboard  
**Contacto**: Equipo de Desarrollo VibeTrip

---
