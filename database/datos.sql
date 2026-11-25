-- ============================================================================
-- Reto BI: del ETL al dashboard decisional  -  Inteligencia de Negocios (UPSE)
-- Autor: Miguel Eduardo Montoya Espin  -  Periodo 2026-2
-- database/datos.sql  ->  Esquema + datos reales provenientes del Reto ETL previo
-- ----------------------------------------------------------------------------
-- La tabla reto_etl.decision_destinos es la salida del proceso ETL de la
-- actividad anterior ("Reto ETL: dos fuentes, una decision"). Contiene, por
-- escenario, cada destino costero evaluado con sus indicadores y su
-- clasificacion segun la regla de decision (lluvia <= 90% y poblacion >= 30000).
-- Los tres escenarios (base, prueba_altera, prueba_conserva) se cargan tal como
-- los produjo el ETL; la aplicacion NO los modifica.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS reto_etl;

DROP TABLE IF EXISTS reto_etl.decision_destinos;
CREATE TABLE reto_etl.decision_destinos(
  id_escenario      TEXT        NOT NULL,
  canton            TEXT        NOT NULL,
  provincia         TEXT        NOT NULL,
  cabecera          TEXT        NOT NULL,
  poblacion_canton  INT,
  poblacion_cabecera INT        NOT NULL,
  lat               NUMERIC(9,5),
  lon               NUMERIC(9,5),
  dias_finde        INT         NOT NULL,
  temp_max_prom     NUMERIC(4,1) NOT NULL,
  lluvia_prob_max   INT         NOT NULL,
  precip_total      NUMERIC(6,1),
  indice_comodidad  NUMERIC(6,2) NOT NULL,
  recomendado       BOOLEAN     NOT NULL,
  prioridad         INT,
  PRIMARY KEY(id_escenario, canton)
);

COMMENT ON TABLE  reto_etl.decision_destinos IS 'Salida del Reto ETL: destinos costeros evaluados por escenario';
COMMENT ON COLUMN reto_etl.decision_destinos.id_escenario     IS 'base | prueba_altera | prueba_conserva';
COMMENT ON COLUMN reto_etl.decision_destinos.lluvia_prob_max  IS 'Prob. maxima de lluvia del fin de semana (variable 1 de la regla)';
COMMENT ON COLUMN reto_etl.decision_destinos.poblacion_cabecera IS 'Habitantes de la cabecera (variable 2 de la regla)';
COMMENT ON COLUMN reto_etl.decision_destinos.indice_comodidad IS 'temp_max_prom - 0.1 * lluvia_prob_max (mayor = mejor)';
COMMENT ON COLUMN reto_etl.decision_destinos.recomendado      IS 'TRUE si lluvia_prob_max <= 90 Y poblacion_cabecera >= 30000';

INSERT INTO reto_etl.decision_destinos
(id_escenario, canton, provincia, cabecera, poblacion_canton, poblacion_cabecera, lat, lon, dias_finde, temp_max_prom, lluvia_prob_max, precip_total, indice_comodidad, recomendado, prioridad) VALUES
('base', 'Cantón Atacames', 'Esmeraldas', 'Atacames', 51204, 18948, 0.86666667, -79.83333333, 2, 30.4, 100, 7.4, 20.4, FALSE, NULL),
('base', 'Cantón Esmeraldas', 'Esmeraldas', 'Esmeraldas', 211848, 155487, 1.05, -79.2, 2, 30.6, 76, 41.9, 23.0, TRUE, 1),
('base', 'Cantón La Libertad', 'Santa Elena', 'La Libertad', 112247, 95942, -2.23333333, -80.9, 2, 29.5, 100, 22.0, 19.5, FALSE, NULL),
('base', 'Cantón Machala', 'El Oro', 'Machala', 306309, 231260, -3.26666667, -79.96666667, 2, 30.4, 94, 40.1, 21.0, FALSE, NULL),
('base', 'Cantón Manta', 'Manabí', 'Manta', 271145, 258697, -0.95002222, -80.7162, 2, 29.0, 88, 11.7, 20.2, TRUE, 3),
('base', 'Cantón Montecristi', 'Manabí', 'Montecristi', 99937, 71066, -1.03333, -80.65, 2, 30.8, 88, 16.1, 22.0, TRUE, 2),
('base', 'Cantón Playas', 'Guayas', 'General Villamil', 58768, 34409, -2.62333, -80.3875, 2, 31.8, 94, 39.7, 22.4, FALSE, NULL),
('base', 'Cantón Puerto López', 'Manabí', 'Puerto López', 25630, 12598, -1.54, -80.8, 2, 29.9, 77, 5.6, 22.2, FALSE, NULL),
('base', 'Cantón Salinas', 'Santa Elena', 'Salinas', 86801, 34719, -2.21666667, -80.95, 2, 29.4, 100, 22.0, 19.4, FALSE, NULL),
('base', 'Cantón Santa Elena', 'Santa Elena', 'Santa Elena', 186687, 39681, -2.2267, -80.8583, 2, 29.5, 100, 22.0, 19.5, FALSE, NULL),
('base', 'Cantón Santa Rosa', 'El Oro', 'Santa Rosa', 80299, 48929, -3.45222222, -79.96166667, 2, 32.8, 94, 23.4, 23.4, FALSE, NULL),
('base', 'Cantón Sucre', 'Manabí', 'Bahía de Caráquez', 22209, 22209, -0.6, -80.41666667, 2, 31.3, 81, 7.4, 23.2, FALSE, NULL),
('prueba_altera', 'Cantón Atacames', 'Esmeraldas', 'Atacames', 51204, 18948, 0.86666667, -79.83333333, 2, 30.4, 100, 7.4, 20.4, FALSE, NULL),
('prueba_altera', 'Cantón Esmeraldas', 'Esmeraldas', 'Esmeraldas', 211848, 155487, 1.05, -79.2, 2, 30.6, 76, 41.9, 23.0, TRUE, 1),
('prueba_altera', 'Cantón La Libertad', 'Santa Elena', 'La Libertad', 112247, 95942, -2.23333333, -80.9, 2, 29.5, 100, 22.0, 19.5, FALSE, NULL),
('prueba_altera', 'Cantón Machala', 'El Oro', 'Machala', 306309, 231260, -3.26666667, -79.96666667, 2, 30.4, 94, 40.1, 21.0, FALSE, NULL),
('prueba_altera', 'Cantón Manta', 'Manabí', 'Manta', 271145, 258697, -0.95002222, -80.7162, 2, 29.0, 88, 11.7, 20.2, TRUE, 2),
('prueba_altera', 'Cantón Montecristi', 'Manabí', 'Montecristi', 99937, 71066, -1.03333, -80.65, 2, 30.8, 96, 16.1, 21.2, FALSE, NULL),
('prueba_altera', 'Cantón Playas', 'Guayas', 'General Villamil', 58768, 34409, -2.62333, -80.3875, 2, 31.8, 94, 39.7, 22.4, FALSE, NULL),
('prueba_altera', 'Cantón Puerto López', 'Manabí', 'Puerto López', 25630, 12598, -1.54, -80.8, 2, 29.9, 77, 5.6, 22.2, FALSE, NULL),
('prueba_altera', 'Cantón Salinas', 'Santa Elena', 'Salinas', 86801, 34719, -2.21666667, -80.95, 2, 29.4, 100, 22.0, 19.4, FALSE, NULL),
('prueba_altera', 'Cantón Santa Elena', 'Santa Elena', 'Santa Elena', 186687, 39681, -2.2267, -80.8583, 2, 29.5, 100, 22.0, 19.5, FALSE, NULL),
('prueba_altera', 'Cantón Santa Rosa', 'El Oro', 'Santa Rosa', 80299, 48929, -3.45222222, -79.96166667, 2, 32.8, 94, 23.4, 23.4, FALSE, NULL),
('prueba_altera', 'Cantón Sucre', 'Manabí', 'Bahía de Caráquez', 22209, 22209, -0.6, -80.41666667, 2, 31.3, 81, 7.4, 23.2, FALSE, NULL),
('prueba_conserva', 'Cantón Atacames', 'Esmeraldas', 'Atacames', 51204, 18948, 0.86666667, -79.83333333, 2, 30.4, 100, 7.4, 20.4, FALSE, NULL),
('prueba_conserva', 'Cantón Esmeraldas', 'Esmeraldas', 'Esmeraldas', 211848, 155487, 1.05, -79.2, 2, 30.6, 76, 41.9, 23.0, TRUE, 1),
('prueba_conserva', 'Cantón La Libertad', 'Santa Elena', 'La Libertad', 112247, 95942, -2.23333333, -80.9, 2, 29.5, 100, 22.0, 19.5, FALSE, NULL),
('prueba_conserva', 'Cantón Machala', 'El Oro', 'Machala', 306309, 231260, -3.26666667, -79.96666667, 2, 30.4, 94, 40.1, 21.0, FALSE, NULL),
('prueba_conserva', 'Cantón Manta', 'Manabí', 'Manta', 271145, 258697, -0.95002222, -80.7162, 4, 29.0, 88, 23.4, 20.2, TRUE, 3),
('prueba_conserva', 'Cantón Montecristi', 'Manabí', 'Montecristi', 99937, 71066, -1.03333, -80.65, 2, 30.8, 88, 16.1, 22.0, TRUE, 2),
('prueba_conserva', 'Cantón Playas', 'Guayas', 'General Villamil', 58768, 34409, -2.62333, -80.3875, 2, 31.8, 94, 39.7, 22.4, FALSE, NULL),
('prueba_conserva', 'Cantón Puerto López', 'Manabí', 'Puerto López', 25630, 12598, -1.54, -80.8, 2, 29.9, 77, 5.6, 22.2, FALSE, NULL),
('prueba_conserva', 'Cantón Salinas', 'Santa Elena', 'Salinas', 86801, 34719, -2.21666667, -80.95, 2, 29.4, 100, 22.0, 19.4, FALSE, NULL),
('prueba_conserva', 'Cantón Santa Elena', 'Santa Elena', 'Santa Elena', 186687, 39681, -2.2267, -80.8583, 2, 29.5, 100, 22.0, 19.5, FALSE, NULL),
('prueba_conserva', 'Cantón Santa Rosa', 'El Oro', 'Santa Rosa', 80299, 48929, -3.45222222, -79.96166667, 2, 32.8, 94, 23.4, 23.4, FALSE, NULL),
('prueba_conserva', 'Cantón Sucre', 'Manabí', 'Bahía de Caráquez', 22209, 22209, -0.6, -80.41666667, 2, 31.3, 81, 7.4, 23.2, FALSE, NULL);
