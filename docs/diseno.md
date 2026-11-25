# Diseño de la aplicación — Mirador Costero BI

Antes de implementar se definieron los elementos que orientan el dashboard. La regla de
partida es el principio de diseño de la consigna: *ningún componente visual se incorpora si
no responde una pregunta analítica o no contribuye a la decisión*.

## 1. Definición del tablero

| Elemento | Definición |
| --- | --- |
| **Audiencia** | Una persona que planifica una salida turística de fin de semana por la costa de Ecuador (uso personal / familiar), con conocimientos básicos de lectura de indicadores. |
| **Decisión** | Seleccionar y priorizar a qué destinos costeros conviene ir el fin de semana del 21–22 de noviembre de 2026. |
| **Alcance** | Operativo: apoya una decisión concreta y de corto plazo sobre un conjunto fijo de destinos. |
| **Frecuencia** | Puntual, al planificar la salida; se reconsulta si cambia el pronóstico del fin de semana. |

### Preguntas de negocio que responde el dashboard
1. ¿Qué destinos costeros cumplen la regla de decisión y en qué orden de prioridad?
2. ¿Cómo separan las dos variables de la regla (lluvia y población) a los destinos aptos de los no aptos?
3. ¿Cómo cambia la selección si se ajustan los umbrales de la regla (simulación)?
4. ¿En qué se diferencian el escenario base y sus variantes, y qué entidades lo explican?

Cada componente del tablero está asociado a una de estas preguntas; no se incluyen gráficos
decorativos.

## 2. Wireframe

La organización inicial de indicadores, gráficos, filtros, simulador y tabla de detalle se
documentó en el siguiente wireframe:

![Wireframe del dashboard](wireframe.png)

La implementación final respeta esta distribución (ver capturas en `../screenshots/`).

## 3. Correspondencia componente → pregunta

| Componente | Tipo | Pregunta que responde |
| --- | --- | --- |
| 6 tarjetas KPI | Indicadores | Estado general de la decisión (cuántos, qué proporción, qué tan cómodos) |
| Ranking de comodidad | Barras ordenadas | P1 — comparar destinos y ver cuáles cumplen la regla |
| Mapa de decisión | Dispersión | P2 — relacionar las dos variables de la regla con líneas de umbral |
| Composición por provincia | Barras apiladas | P1 — en qué provincias se concentran los destinos aptos |
| Simulador | Controles + tarjetas | P3 — efecto de cambiar los umbrales |
| Comparación de escenarios | Barras + tabla | P4 — diferencias entre base y variantes |
| Tabla de detalle | Tabla + drill-down | Detalle por entidad y su clasificación |

> **Nota sobre tendencias temporales:** los datos están agregados al fin de semana (no hay
> serie de días en la tabla cargada) y los escenarios no representan períodos de tiempo. Por
> eso **no se incluyen gráficos de líneas temporales**, como advierte la consigna.

## 4. Tecnologías y arquitectura

La solución es una **aplicación web personalizada**, no la configuración de una plataforma
preexistente. No se utilizan herramientas como Power BI, Streamlit, Tableau, Looker Studio,
Metabase, Superset, Grafana, Dash o Shiny.

### Stack elegido

| Capa | Tecnología |
| --- | --- |
| Capa de presentación | HTML + CSS + JavaScript (vanilla) con **Chart.js** para los gráficos |
| Capa de procesamiento analítico | **FastAPI** (Python) + **SQLAlchemy** |
| Base de datos | **PostgreSQL** (obligatorio) — reutiliza el esquema `reto_etl` del ETL |
| Despliegue | **Docker + Docker Compose** (recomendado, no obligatorio) |

### Justificación (conectividad, desarrollo, personalización, mantenibilidad, despliegue)
- **Conectividad:** FastAPI + SQLAlchemy se conectan directamente a PostgreSQL desde el
  servidor con `psycopg2`; es el mismo lenguaje (Python) usado en el ETL anterior, lo que da
  continuidad al proyecto.
- **Facilidad de desarrollo:** el frontend en JavaScript puro no requiere un paso de
  compilación (sin `npm build`), por lo que cualquiera puede ejecutarlo y reproducirlo.
- **Personalización:** al no depender de una plataforma, la interfaz, los componentes y las
  interacciones (simulador, drill-down, mapa de decisión con líneas de umbral) se construyen
  a la medida del problema.
- **Mantenibilidad:** separación clara en tres capas (`backend/db.py`, `backend/logic.py`,
  `backend/main.py` y `frontend/`), con la regla de decisión en un solo lugar.
- **Despliegue:** `docker compose up` levanta la base y la aplicación juntas; también puede
  ejecutarse de forma local sin Docker.

### Arquitectura (cliente–servidor en tres capas)

```
┌───────────────────────────────────────────────┐
│ Capa de presentación (navegador)               │
│ KPIs · gráficos · filtros · simulador · tabla  │   HTML/CSS/JS + Chart.js
└───────────────▲───────────────────────────────┘
                │  HTTP / JSON  (API REST)
┌───────────────┴───────────────────────────────┐
│ Capa de procesamiento analítico (servidor)     │
│ Consultas, agregaciones, regla de decisión     │   FastAPI + SQLAlchemy
└───────────────▲───────────────────────────────┘
                │  conexión real (psycopg2)
┌───────────────┴───────────────────────────────┐
│ PostgreSQL — reto_etl.decision_destinos        │
│ Datos integrados, indicadores y escenarios ETL │
└────────────────────────────────────────────────┘
```

Las credenciales viven en variables de entorno (`.env`), nunca en el frontend. El cliente solo
consume la API; no conoce la cadena de conexión.

## 5. Relación con operaciones OLAP

Aunque los datos son un cubo pequeño, las interacciones se relacionan con las operaciones OLAP
clásicas:

| Operación OLAP | En la aplicación |
| --- | --- |
| **Slice** | Fijar un escenario (`id_escenario`) con el selector de escenario. |
| **Dice** | Combinar filtros: provincia + clasificación (recomendados / no). |
| **Drill-down** | Pasar de la vista general al detalle de un cantón (clic en la tabla o en el gráfico). |
| **Roll-up** | Volver de un cantón a la vista general / por provincia con “Restablecer”. |
