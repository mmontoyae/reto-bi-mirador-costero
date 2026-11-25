# Hallazgos y toma de decisiones

A partir de la exploración de los datos con la aplicación se presentan dos hallazgos analíticos
y una acción recomendada. Son observaciones **descriptivas**: no se atribuye causalidad.

## Hallazgo 1 · Esmeraldas es el destino prioritario y el más robusto
- **Situación observada:** Esmeraldas encabeza la lista de recomendados en los tres escenarios
  y es el único cuya probabilidad de lluvia está claramente por debajo del umbral, mientras los
  otros recomendados quedan justo en el límite.
- **Indicador / visualización:** ranking de comodidad y mapa de decisión; tabla de comparación
  de escenarios (prioridad 1 en base, prueba_altera y prueba_conserva).
- **Valores que lo respaldan:** índice de comodidad 23.0; lluvia 76 %; población 155 487. Los
  otros dos recomendados (Montecristi y Manta) tienen lluvia 88 %, al borde del umbral de 90 %.
- **Escenario y filtros:** escenario base, sin filtros (se mantiene al cambiar de escenario).
- **Limitaciones:** el índice de comodidad es una medida simple (temperatura penalizada por
  lluvia); no considera oleaje, distancia ni costos.

## Hallazgo 2 · La recomendación es sensible al umbral de lluvia
- **Situación observada:** dos de los tres destinos recomendados dependen de un margen muy
  pequeño frente al umbral de lluvia. Un cambio menor en ese umbral o en el pronóstico modifica
  la lista.
- **Indicador / visualización:** simulador de decisiones y escenario “prueba_altera”.
- **Valores que lo respaldan:** Montecristi y Manta están en 88 % (umbral 90 %). En el escenario
  que altera la decisión, Montecristi sube a 96 % y sale (recomendados pasan de 3 a 2). En el
  simulador, con umbral 85 % salen Montecristi y Manta y solo queda Esmeraldas (de 3 a 1).
- **Escenario y filtros:** escenario base para la simulación; prueba_altera para el cambio real.
- **Limitaciones:** el pronóstico es puntual para el fin de semana del 21–22 nov 2026; puede
  variar antes de la salida. La probabilidad de lluvia es “máxima del fin de semana”, no por día.

## Acción recomendada
- **Acción propuesta:** priorizar la salida hacia **Esmeraldas** por ser la opción más estable, y
  mantener **Manta** como alternativa (mayor ciudad, más servicios) y Montecristi como segunda
  opción mientras se confirme el pronóstico.
- **Quién la ejecuta:** la persona que planifica la salida de fin de semana.
- **Evidencia que la sustenta:** KPIs (3 recomendados, lluvia promedio 91 %), ranking de
  comodidad, mapa de decisión y el simulador, que muestran la fragilidad de los destinos al
  borde del umbral.
- **Seguimiento:** reevaluar el pronóstico de lluvia antes de viajar; si empeora, usar el
  simulador para ver qué destinos resisten un umbral de lluvia más exigente.

> No se atribuye causalidad: la relación entre población y recomendación es parte de la regla de
> negocio definida, no una conclusión causal derivada de los datos.
