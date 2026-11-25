# Mirador Costero BI — del ETL al dashboard decisional

Aplicación web de inteligencia de negocios que transforma los datos integrados en el proceso
ETL previo en una herramienta interactiva para **priorizar destinos costeros de Ecuador para una
salida de fin de semana**. Convierte el flujo **DATO → SEÑAL → EXPLICACIÓN → ACCIÓN** en un
tablero que permite explorar, simular y decidir sin ejecutar notebooks ni escribir SQL.

> Reto BI (Unidad 3) · Inteligencia de Negocios · Ingeniería en Software · UPSE · Período 2026-2
> Autor: **Miguel Montoya** ([@mmontoyae](https://github.com/mmontoyae))

**Enlace al video de demostración:** `PENDIENTE` <!-- reemplazar por el enlace al video -->

---

## 1. Problema, audiencia y objetivo de negocio

- **Problema:** con un pronóstico de fin de semana muy lluvioso en toda la costa, ¿a qué destinos
  conviene ir? Hacen falta dos fuentes que por separado no bastan: el tamaño del destino (nivel
  de servicios) y el clima.
- **Audiencia:** una persona que planifica una salida turística de fin de semana por la costa.
- **Objetivo de negocio:** seleccionar y priorizar los destinos que cumplen una regla de decisión
  de dos variables, y evaluar qué pasa si cambian los supuestos.

La **regla de decisión** (parametrizable) es:

```
recomendado  =  lluvia_prob_max ≤ U_LLUVIA  Y  poblacion_cabecera ≥ U_POBLACION
                (umbrales originales: 90 %  y  30 000 habitantes)
```

El indicador derivado `indice_comodidad = temp_max_prom − 0.1 × lluvia_prob_max` ordena a los
destinos recomendados por prioridad.

## 2. Tecnologías utilizadas

| Capa | Tecnología |
| --- | --- |
| Presentación | HTML + CSS + JavaScript (vanilla) · **Chart.js** |
| Procesamiento analítico | **FastAPI** (Python) · **SQLAlchemy** |
| Base de datos | **PostgreSQL** (reutiliza el esquema `reto_etl` del ETL) |
| Despliegue | **Docker + Docker Compose** |

No se usan plataformas de dashboard preexistentes (Power BI, Streamlit, Tableau, Looker Studio,
Metabase, Superset, Grafana, Dash, Shiny). La justificación del stack está en
[`docs/diseno.md`](docs/diseno.md).

## 3. Arquitectura de la solución

Arquitectura cliente–servidor en tres capas. El frontend consume una API REST; la conexión a
PostgreSQL ocurre solo en el servidor y las credenciales se leen de variables de entorno (nunca
se exponen en el cliente).

```
Navegador (HTML/CSS/JS + Chart.js)
      │  HTTP / JSON (API REST)
FastAPI + SQLAlchemy  (regla de decisión, agregaciones)
      │  conexión real (psycopg2)
PostgreSQL · reto_etl.decision_destinos  (datos y 3 escenarios del ETL)
```

Detalle y diagrama completo en [`docs/diseno.md`](docs/diseno.md).

## 4. Capturas de pantalla

| Vista general (escenario base) | Simulador de decisiones |
| --- | --- |
| ![Dashboard](screenshots/01_dashboard_base.png) | ![Simulador](screenshots/03_simulador.png) |

Más capturas en la carpeta [`screenshots/`](screenshots/): escenario que altera la decisión y
mapa de decisión.

## 5. Funcionalidades implementadas

- **Conexión real a PostgreSQL** desde la capa de servidor; sin arreglos estáticos.
- **6 indicadores (KPI)** calculados en el servidor — ver [`docs/indicadores.md`](docs/indicadores.md).
- **3 visualizaciones** que responden preguntas distintas:
  - Ranking de comodidad (barras ordenadas) — comparar destinos.
  - Mapa de decisión (dispersión con líneas de umbral) — relacionar las dos variables de la regla.
  - Composición por provincia (barras apiladas) — ver dónde se concentran los destinos aptos.
- **Tabla de detalle** con clasificación y prioridad, y **drill-down** por destino.
- **Interactividad:** selector de escenario, filtro por provincia, filtro por clasificación,
  navegación al detalle y botón de restablecer (relación con OLAP: *slice, dice, drill-down,
  roll-up* en [`docs/diseno.md`](docs/diseno.md)).
- **Comparación de escenarios** (base vs. variantes) con las entidades afectadas.
- **Simulador de decisiones:** ajusta los dos umbrales de la regla, recalcula la clasificación y
  compara la selección original con la simulada (entidades que entran/salen). No modifica los
  datos almacenados.
- **Estados de carga, error y “sin resultados”**, e identificación del escenario, los filtros y la
  última actualización.

## 6. Instalación y ejecución

### Opción A — Docker (recomendada)

```bash
cp .env.example .env         # valores de demostración para la base local
docker compose up --build
```

- La base se inicializa automáticamente con `database/datos.sql` la primera vez.
- Aplicación: <http://localhost:8000>

### Opción B — Local (sin Docker)

Requisitos: Python 3.10+ y un PostgreSQL accesible.

```bash
# 1) Dependencias
pip install -r requirements.txt

# 2) Variables de entorno
cp .env.example .env         # ajuste usuario/clave/host si es necesario

# 3) Inicializar la base de datos (ver sección 7)
psql -U bi_user -d bi_database -f database/datos.sql

# 4) Ejecutar el servidor (sirve API + frontend)
uvicorn backend.main:app --reload --port 8000
```

Abrir <http://localhost:8000>.

## 7. Inicialización de la base de datos

Los datos provienen del proceso ETL anterior (no se vuelve a extraer). El script
[`database/datos.sql`](database/datos.sql) crea el esquema `reto_etl`, la tabla
`decision_destinos` y carga las **36 filas** (12 destinos × 3 escenarios: `base`,
`prueba_altera`, `prueba_conserva`).

```bash
# Con Docker, se ejecuta solo al crear el volumen por primera vez.
# De forma manual:
createdb -U bi_user bi_database        # si la base no existe
psql -U bi_user -d bi_database -f database/datos.sql
```

Verificación rápida:

```sql
SELECT id_escenario, COUNT(*) FROM reto_etl.decision_destinos GROUP BY 1;
-- base=12, prueba_altera=12, prueba_conserva=12
```

## 8. Validación

Las consultas de validación están en [`database/validaciones.sql`](database/validaciones.sql) y
su documentación (condición, esperado, observado, evidencia) en
[`docs/validaciones.md`](docs/validaciones.md).

```bash
psql -U bi_user -d bi_database -f database/validaciones.sql
```

## 9. Documentación complementaria

- [`docs/diseno.md`](docs/diseno.md) — audiencia, decisión, alcance, preguntas, wireframe, stack y OLAP.
- [`docs/indicadores.md`](docs/indicadores.md) — diccionario de los 6 KPI.
- [`docs/validaciones.md`](docs/validaciones.md) — verificación de resultados.
- [`docs/hallazgos.md`](docs/hallazgos.md) — hallazgos analíticos y acción recomendada.
- [`docs/wireframe.png`](docs/wireframe.png) — wireframe del dashboard.

## 10. Estructura del repositorio

```
reto-bi-mirador-costero/
├── backend/            # FastAPI: db.py (conexión), logic.py (regla/KPIs), main.py (API)
├── frontend/           # index.html, css/, js/ (Chart.js por CDN)
├── database/
│   ├── datos.sql       # esquema + datos de los 3 escenarios (salida del ETL)
│   └── validaciones.sql
├── docs/               # diseño, indicadores, validaciones, hallazgos, wireframe
├── screenshots/        # capturas del dashboard
├── .env.example        # plantilla de configuración (sin credenciales reales)
├── docker-compose.yml  # PostgreSQL + aplicación
├── Dockerfile
└── requirements.txt
```

---

> Un dashboard no es una colección de gráficos: es una herramienta para comprender la información
> y tomar mejores decisiones.
