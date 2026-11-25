-- ============================================================================
-- validaciones.sql  -  Reto BI: del ETL al dashboard decisional (UPSE 2026-2)
-- Autor: Miguel Eduardo Montoya Espin
-- ----------------------------------------------------------------------------
-- Comprueba, con consultas SQL independientes, que lo que muestra el dashboard
-- coincide con los datos almacenados en PostgreSQL. Cada bloque corresponde a
-- un punto de la seccion 7 (Validacion de resultados) de la consigna.
-- Ejecutar con:  psql -U bi_user -d bi_database -f database/validaciones.sql
-- ============================================================================

\echo '== V1. Los cinco KPIs del escenario base (umbrales 90% / 30000) =='
SELECT
  COUNT(*)                                                         AS destinos_evaluados,
  COUNT(*) FILTER (WHERE lluvia_prob_max <= 90
                     AND poblacion_cabecera >= 30000)              AS recomendados,
  ROUND(100.0 * COUNT(*) FILTER (WHERE lluvia_prob_max <= 90
                     AND poblacion_cabecera >= 30000) / COUNT(*),1) AS tasa_recomendacion_pct,
  ROUND(AVG(indice_comodidad) FILTER (WHERE lluvia_prob_max <= 90
                     AND poblacion_cabecera >= 30000),2)           AS indice_prom_recomendados,
  ROUND(AVG(lluvia_prob_max),1)                                    AS lluvia_prom_pct
FROM reto_etl.decision_destinos
WHERE id_escenario = 'base';
-- Esperado: 12 | 3 | 25.0 | 21.73 | 91.0

\echo ''
\echo '== V2. Recomendados por escenario: deben coincidir con el proceso ETL =='
SELECT id_escenario,
       COUNT(*) FILTER (WHERE recomendado)                        AS recomendados_etl,
       STRING_AGG(CASE WHEN recomendado THEN replace(canton,'Cantón ','') END,
                  ', ' ORDER BY prioridad)                        AS lista
FROM reto_etl.decision_destinos
GROUP BY id_escenario
ORDER BY id_escenario;
-- Esperado: base=3 (Esmeraldas, Montecristi, Manta) | prueba_altera=2 (Esmeraldas, Manta)
--           prueba_conserva=3 (Esmeraldas, Montecristi, Manta)

\echo ''
\echo '== V2b. La columna recomendado almacenada coincide con la regla recalculada =='
SELECT id_escenario,
       COUNT(*) FILTER (WHERE recomendado
              <> (lluvia_prob_max <= 90 AND poblacion_cabecera >= 30000)) AS discrepancias
FROM reto_etl.decision_destinos
GROUP BY id_escenario ORDER BY id_escenario;
-- Esperado: 0 discrepancias en los tres escenarios

\echo ''
\echo '== V3. Simulador: bajar el umbral de lluvia a 85% en el escenario base =='
SELECT replace(canton,'Cantón ','') AS canton, lluvia_prob_max, poblacion_cabecera
FROM reto_etl.decision_destinos
WHERE id_escenario = 'base'
  AND lluvia_prob_max <= 85 AND poblacion_cabecera >= 30000
ORDER BY indice_comodidad DESC;
-- Esperado: solo Esmeraldas (76%). Manta y Montecristi (88%) quedan fuera -> coincide
--           con el simulador (seleccion simulada = 1; salen Manta y Montecristi).

\echo ''
\echo '== V4. Filtro por provincia (Manabi) en el escenario base =='
SELECT replace(canton,'Cantón ','') AS canton, recomendado, prioridad, lluvia_prob_max, poblacion_cabecera
FROM reto_etl.decision_destinos
WHERE id_escenario = 'base' AND provincia = 'Manabí'
ORDER BY recomendado DESC, indice_comodidad DESC;
-- Esperado: Manabi tiene 4 destinos; recomendados = Montecristi y Manta.

\echo ''
\echo '== V5. Seleccion sin resultados: poblacion minima de 300000 habitantes =='
SELECT COUNT(*) FILTER (WHERE lluvia_prob_max <= 90
                          AND poblacion_cabecera >= 300000) AS recomendados
FROM reto_etl.decision_destinos
WHERE id_escenario = 'base';
-- Esperado: 0 (ninguna cabecera llega a 300000). El dashboard muestra el estado "sin resultados".
