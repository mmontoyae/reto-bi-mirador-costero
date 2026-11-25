# Diccionario de indicadores (KPI)

La aplicación implementa **seis indicadores** (la consigna pide al menos cinco). Todos se
calculan en la capa de servidor sobre los datos reales de `reto_etl.decision_destinos`, para
el escenario, los filtros y los umbrales seleccionados.

**Granularidad base de los datos:** una fila = un cantón costero dentro de un escenario
(`id_escenario`). Los indicadores se agregan sobre el conjunto de cantones evaluados.

**Regla de decisión (parametrizable):**
`recomendado = (lluvia_prob_max ≤ U_LLUVIA) Y (poblacion_cabecera ≥ U_POBLACION)`
con umbrales originales `U_LLUVIA = 90 %` y `U_POBLACION = 30 000`.

---

### KPI 1 · Destinos evaluados
- **Significado:** cantidad de destinos costeros bajo análisis.
- **Fórmula:** `COUNT(cantones)` en el escenario y filtros actuales. **Unidad:** número entero.
- **Granularidad / filtros:** responde al escenario y al filtro de provincia.
- **Referencia:** 12 destinos (universo completo sin filtros).
- **Dirección esperada:** informativo (no “mejor” si sube o baja); define el denominador.
- **Interpretación / responsable / acción:** marca el tamaño del universo; si al filtrar queda
  muy pocos, la persona que planifica debe ampliar el criterio antes de decidir.

### KPI 2 · Destinos recomendados
- **Significado:** destinos que cumplen la regla de decisión.
- **Fórmula:** `COUNT(cantones WHERE lluvia_prob_max ≤ U_LLUVIA AND poblacion_cabecera ≥ U_POBLACION)`. **Unidad:** número entero.
- **Granularidad / filtros:** escenario, provincia y umbrales (incluida la simulación).
- **Referencia:** 3 en el escenario base original.
- **Dirección esperada:** depende del objetivo; más recomendados = más opciones de salida.
- **Interpretación / responsable / acción:** es el resultado central; la persona que planifica
  elige entre estos destinos. Si es 0, debe relajar los umbrales en el simulador.

### KPI 3 · Tasa de recomendación
- **Significado:** proporción de destinos evaluados que resultan recomendados.
- **Fórmula:** `recomendados / evaluados × 100`. **Unidad:** porcentaje.
- **Granularidad / filtros:** escenario, provincia y umbrales.
- **Referencia:** 25 % en el escenario base (3 de 12).
- **Dirección esperada:** una tasa muy baja indica criterios estrictos; muy alta, criterios laxos.
- **Interpretación / responsable / acción:** ayuda a calibrar si la regla es razonable; orienta
  a ajustar umbrales en el simulador.

### KPI 4 · Índice de comodidad de los recomendados
- **Significado:** nivel de comodidad promedio de los destinos recomendados.
- **Fórmula:** `AVG(indice_comodidad)` sobre los recomendados, donde
  `indice_comodidad = temp_max_prom − 0.1 × lluvia_prob_max`. **Unidad:** adimensional (°C ajustados).
- **Granularidad / filtros:** escenario, provincia y umbrales.
- **Referencia:** 21.73 en el escenario base.
- **Dirección esperada:** mayor es mejor (más calor con menos lluvia).
- **Interpretación / responsable / acción:** si baja, aunque haya recomendados su comodidad es
  menor; la persona puede preferir el destino con mayor índice individual (prioridad 1).

### KPI 5 · Probabilidad de lluvia promedio
- **Significado:** riesgo climático medio del conjunto evaluado para el fin de semana.
- **Fórmula:** `AVG(lluvia_prob_max)`. **Unidad:** porcentaje.
- **Granularidad / filtros:** escenario y provincia.
- **Referencia:** 91 % en el escenario base (fin de semana muy lluvioso en general).
- **Dirección esperada:** menor es mejor.
- **Interpretación / responsable / acción:** contextualiza la decisión; con un promedio alto,
  conviene priorizar el destino de menor lluvia individual.

### KPI 6 · Variación vs. base
- **Significado:** cuántos destinos recomendados se ganan o pierden respecto al escenario base.
- **Fórmula:** `recomendados_actuales − recomendados_base_original` (base = 3). **Unidad:** número entero con signo.
- **Granularidad / filtros:** escenario, provincia y umbrales.
- **Referencia:** 0 en el escenario base original; −1 en el escenario que altera la decisión.
- **Dirección esperada:** informativo; un valor negativo señala pérdida de opciones.
- **Interpretación / responsable / acción:** resume el impacto de un cambio de escenario o de
  umbrales en una sola cifra; alerta cuando una variación en los datos reduce las opciones.
