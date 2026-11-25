# Validación de resultados

Se comprobó la correspondencia entre los datos almacenados en PostgreSQL y lo que muestra el
dashboard. Las consultas están en [`../database/validaciones.sql`](../database/validaciones.sql)
y se ejecutan con `psql -U bi_user -d bi_database -f database/validaciones.sql`.

Para cada verificación se indica la condición evaluada, el resultado esperado, el resultado
observado y la evidencia (salida real de la consulta).

---

## V1 · Los cinco KPIs del escenario base
- **Condición:** calcular los KPIs del escenario base con la regla (umbrales 90 % / 30 000)
  mediante una consulta independiente del backend.
- **Esperado:** evaluados 12, recomendados 3, tasa 25.0 %, índice promedio 21.73, lluvia
  promedio 91.0 %.
- **Observado:** coincide con lo mostrado en las tarjetas KPI del dashboard.

```
 destinos_evaluados | recomendados | tasa_recomendacion_pct | indice_prom_recomendados | lluvia_prom_pct
--------------------+--------------+------------------------+--------------------------+-----------------
                 12 |            3 |                   25.0 |                    21.73 |            91.0
```
✔ **Correcto.**

## V2 · Los tres escenarios coinciden con el proceso ETL
- **Condición:** contar los recomendados por escenario y listar los cantones.
- **Esperado (del ETL):** base = 3 (Esmeraldas, Montecristi, Manta); prueba_altera = 2
  (Esmeraldas, Manta); prueba_conserva = 3 (idéntico al base).
- **Observado:**

```
  id_escenario   | recomendados_etl |             lista
-----------------+------------------+--------------------------------
 base            |                3 | Esmeraldas, Montecristi, Manta
 prueba_altera   |                2 | Esmeraldas, Manta
 prueba_conserva |                3 | Esmeraldas, Montecristi, Manta
```
Además, la columna `recomendado` almacenada coincide con la regla recalculada (0 discrepancias
en los tres escenarios). ✔ **Correcto.** La prueba que *altera* la decisión saca a Montecristi;
la que *conserva* la decisión mantiene la lista idéntica al base.

## V3 · Simulador contrastado con SQL
- **Condición:** bajar el umbral de lluvia a 85 % en el escenario base y contrastar el conteo
  del simulador con una consulta SQL equivalente.
- **Esperado:** quedan recomendados solo los destinos con lluvia ≤ 85 % y población ≥ 30 000.
- **Observado:**

```
   canton   | lluvia_prob_max | poblacion_cabecera
------------+-----------------+--------------------
 Esmeraldas |              76 |             155487
```
El simulador reporta **selección simulada = 1** y “salen: Manta, Montecristi” (ambos con lluvia
88 % > 85 %). ✔ **Coincide con la consulta SQL.**

## V4 · Comportamiento de los filtros
- **Condición:** filtrar por provincia (Manabí) en el escenario base.
- **Esperado:** 4 destinos de Manabí; recomendados Montecristi y Manta.
- **Observado:**

```
    canton    | recomendado | prioridad | lluvia_prob_max | poblacion_cabecera
--------------+-------------+-----------+-----------------+--------------------
 Montecristi  | t           |         2 |              88 |              71066
 Manta        | t           |         3 |              88 |             258697
 Sucre        | f           |           |              81 |              22209
 Puerto López | f           |           |              77 |              12598
```
Al aplicar el filtro de provincia, los KPIs, los gráficos y la tabla se actualizan al
subconjunto de Manabí. ✔ **Correcto.**

## V5 · Selección sin resultados
- **Condición:** exigir una población mínima de 300 000 habitantes (ninguna cabecera la alcanza).
- **Esperado:** 0 recomendados; el dashboard debe mostrar el estado “sin resultados”.
- **Observado:**

```
 recomendados
--------------
            0
```
Con el filtro de clasificación en “Solo recomendados”, la tabla muestra el mensaje
*“Sin resultados para la selección actual.”* y los KPIs reflejan 0 recomendados sin romperse.
✔ **Correcto.**

---

### Resumen

| # | Verificación | Resultado |
| --- | --- | --- |
| V1 | Cinco KPIs del base | ✔ |
| V2 | Escenarios vs. ETL | ✔ |
| V3 | Simulador vs. SQL | ✔ |
| V4 | Filtros | ✔ |
| V5 | Selección vacía | ✔ |

La calidad visual no reemplaza la verificación: estas consultas confirman que los números del
dashboard provienen de los datos reales en PostgreSQL.
