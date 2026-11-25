"""
Capa de procesamiento analítico.

Lee los datos reales desde PostgreSQL y aplica, sobre esas columnas, la regla de
decisión parametrizable (dos variables: probabilidad de lluvia y población de la
cabecera). Las simulaciones solo cambian los umbrales en memoria: NUNCA modifican
los datos almacenados.

Regla de decisión:
    recomendado  <=>  lluvia_prob_max <= u_lluvia  Y  poblacion_cabecera >= u_poblacion
Indicador derivado (ya calculado en el ETL):
    indice_comodidad = temp_max_prom - 0.1 * lluvia_prob_max   (mayor = mejor)
"""
from __future__ import annotations

from typing import Optional

from sqlalchemy import text

from .db import get_engine

# Umbrales originales del proceso ETL (escenario base). Son el punto de referencia.
U_LLUVIA_DEF = 90
U_POBLACION_DEF = 30000

ESCENARIOS = {
    "base": "Escenario base",
    "prueba_altera": "Cambio que altera la decisión",
    "prueba_conserva": "Cambio que conserva la decisión",
}

_COLS = [
    "id_escenario", "canton", "provincia", "cabecera",
    "poblacion_canton", "poblacion_cabecera", "lat", "lon",
    "dias_finde", "temp_max_prom", "lluvia_prob_max", "precip_total",
    "indice_comodidad",
]


# --------------------------------------------------------------------------- #
# Lectura de datos (consulta real a PostgreSQL)
# --------------------------------------------------------------------------- #
def leer_escenario(escenario: str) -> list[dict]:
    """Devuelve las filas crudas de un escenario (una fila = un cantón)."""
    sql = text(f"""
        SELECT {", ".join(_COLS)}
        FROM reto_etl.decision_destinos
        WHERE id_escenario = :esc
        ORDER BY canton
    """)
    with get_engine().connect() as cx:
        filas = [dict(r._mapping) for r in cx.execute(sql, {"esc": escenario})]
    # Normaliza tipos numéricos (NUMERIC llega como Decimal).
    for f in filas:
        for k in ("lat", "lon", "temp_max_prom", "precip_total", "indice_comodidad"):
            if f[k] is not None:
                f[k] = float(f[k])
    return filas


def provincias_disponibles() -> list[str]:
    sql = text("SELECT DISTINCT provincia FROM reto_etl.decision_destinos ORDER BY provincia")
    with get_engine().connect() as cx:
        return [r[0] for r in cx.execute(sql)]


# --------------------------------------------------------------------------- #
# Regla de decisión (parametrizable) aplicada sobre los datos reales
# --------------------------------------------------------------------------- #
def clasificar(filas: list[dict], u_lluvia: int, u_poblacion: int) -> list[dict]:
    """Recalcula 'recomendado' y 'prioridad' con los umbrales indicados."""
    out = []
    for f in filas:
        g = dict(f)
        g["recomendado"] = (f["lluvia_prob_max"] <= u_lluvia) and (f["poblacion_cabecera"] >= u_poblacion)
        g["prioridad"] = None
        out.append(g)
    # Prioridad entre los recomendados: mayor índice de comodidad primero.
    recs = [g for g in out if g["recomendado"]]
    recs.sort(key=lambda g: (-g["indice_comodidad"], g["canton"]))
    for i, g in enumerate(recs, start=1):
        g["prioridad"] = i
    return out


def _aplicar_filtros(filas: list[dict], provincias: Optional[list[str]]) -> list[dict]:
    if provincias:
        prov = set(provincias)
        return [f for f in filas if f["provincia"] in prov]
    return filas


# --------------------------------------------------------------------------- #
# Indicadores clave de desempeño (KPIs)
# --------------------------------------------------------------------------- #
def _promedio(valores: list[float]) -> Optional[float]:
    return round(sum(valores) / len(valores), 2) if valores else None


def calcular_kpis(evaluados: list[dict], recomendados_base: int) -> list[dict]:
    n_eval = len(evaluados)
    recs = [f for f in evaluados if f["recomendado"]]
    n_rec = len(recs)
    tasa = round(100 * n_rec / n_eval, 1) if n_eval else 0.0
    idx_prom = _promedio([f["indice_comodidad"] for f in recs]) \
        if recs else _promedio([f["indice_comodidad"] for f in evaluados])
    lluvia_prom = round(sum(f["lluvia_prob_max"] for f in evaluados) / n_eval, 1) if n_eval else 0.0
    variacion = n_rec - recomendados_base

    return [
        {"clave": "evaluados", "titulo": "Destinos evaluados",
         "valor": n_eval, "unidad": "", "formato": "entero",
         "ayuda": "Cantones costeros bajo análisis en el escenario y filtros actuales."},
        {"clave": "recomendados", "titulo": "Destinos recomendados",
         "valor": n_rec, "unidad": "", "formato": "entero",
         "ayuda": "Cumplen la regla: lluvia ≤ umbral y población ≥ umbral."},
        {"clave": "tasa", "titulo": "Tasa de recomendación",
         "valor": tasa, "unidad": "%", "formato": "porcentaje",
         "ayuda": "Recomendados sobre el total de destinos evaluados."},
        {"clave": "indice", "titulo": "Índice de comodidad (recom.)",
         "valor": idx_prom if idx_prom is not None else 0, "unidad": "", "formato": "decimal",
         "ayuda": "Promedio del índice de comodidad de los destinos recomendados."},
        {"clave": "lluvia", "titulo": "Prob. de lluvia promedio",
         "valor": lluvia_prom, "unidad": "%", "formato": "porcentaje",
         "ayuda": "Promedio de la probabilidad máxima de lluvia del fin de semana."},
        {"clave": "variacion", "titulo": "Variación vs. base",
         "valor": variacion, "unidad": "", "formato": "signo",
         "ayuda": "Diferencia de recomendados respecto al escenario base original (3)."},
    ]


# --------------------------------------------------------------------------- #
# Datos para las visualizaciones
# --------------------------------------------------------------------------- #
def _graficos(evaluados: list[dict], u_lluvia: int, u_poblacion: int) -> dict:
    # 1) Ranking por índice de comodidad (barras ordenadas)
    ranking = sorted(evaluados, key=lambda f: -f["indice_comodidad"])
    g_ranking = {
        "labels": [f["canton"].replace("Cantón ", "") for f in ranking],
        "valores": [f["indice_comodidad"] for f in ranking],
        "recomendado": [f["recomendado"] for f in ranking],
    }

    # 2) Mapa de decisión (dispersión): lluvia vs población, con las dos variables de la regla
    g_dispersion = {
        "puntos": [
            {"x": f["lluvia_prob_max"], "y": f["poblacion_cabecera"],
             "canton": f["canton"].replace("Cantón ", ""),
             "recomendado": f["recomendado"]}
            for f in evaluados
        ],
        "umbral_lluvia": u_lluvia,
        "umbral_poblacion": u_poblacion,
    }

    # 3) Composición por provincia (barras apiladas: recomendados vs no recomendados)
    provs: dict[str, dict] = {}
    for f in evaluados:
        d = provs.setdefault(f["provincia"], {"rec": 0, "no": 0})
        d["rec" if f["recomendado"] else "no"] += 1
    labels = sorted(provs)
    g_provincia = {
        "labels": labels,
        "recomendados": [provs[p]["rec"] for p in labels],
        "no_recomendados": [provs[p]["no"] for p in labels],
    }

    return {"ranking": g_ranking, "dispersion": g_dispersion, "provincia": g_provincia}


def _tabla(evaluados: list[dict]) -> list[dict]:
    filas = sorted(
        evaluados,
        key=lambda f: (f["prioridad"] if f["prioridad"] is not None else 9999,
                       -f["indice_comodidad"]),
    )
    campos = ["prioridad", "canton", "provincia", "cabecera", "poblacion_cabecera",
              "temp_max_prom", "lluvia_prob_max", "precip_total",
              "indice_comodidad", "recomendado"]
    return [{k: f[k] for k in campos} for f in filas]


# --------------------------------------------------------------------------- #
# Construcción del tablero (sirve para la vista normal y para el simulador)
# --------------------------------------------------------------------------- #
def construir_tablero(escenario: str, u_lluvia: int, u_poblacion: int,
                      provincias: Optional[list[str]] = None,
                      clasificacion: str = "todos") -> dict:
    if escenario not in ESCENARIOS:
        raise ValueError("Escenario no válido")

    crudas = leer_escenario(escenario)
    if not crudas:
        raise LookupError("Escenario sin datos")

    # Referencia: recomendados del escenario base con umbrales originales.
    base = clasificar(leer_escenario("base"), U_LLUVIA_DEF, U_POBLACION_DEF)
    recomendados_base = sum(1 for f in base if f["recomendado"])

    # Clasificación con los umbrales indicados, sobre el universo filtrado por provincia.
    clasificadas = clasificar(crudas, u_lluvia, u_poblacion)
    evaluados = _aplicar_filtros(clasificadas, provincias)

    kpis = calcular_kpis(evaluados, recomendados_base)
    graficos = _graficos(evaluados, u_lluvia, u_poblacion)

    # El filtro de clasificación solo afecta a la tabla de detalle.
    tabla_base = evaluados
    if clasificacion == "recomendados":
        tabla_base = [f for f in evaluados if f["recomendado"]]
    elif clasificacion == "no_recomendados":
        tabla_base = [f for f in evaluados if not f["recomendado"]]
    tabla = _tabla(tabla_base)

    es_sim = (u_lluvia != U_LLUVIA_DEF) or (u_poblacion != U_POBLACION_DEF)

    return {
        "escenario": {"id": escenario, "nombre": ESCENARIOS[escenario]},
        "umbrales": {"lluvia": u_lluvia, "poblacion": u_poblacion,
                     "originales": {"lluvia": U_LLUVIA_DEF, "poblacion": U_POBLACION_DEF}},
        "filtros": {"provincias": provincias or [], "clasificacion": clasificacion},
        "es_simulacion": es_sim,
        "kpis": kpis,
        "graficos": graficos,
        "tabla": tabla,
        "n_evaluados": len(evaluados),
        "n_recomendados": sum(1 for f in evaluados if f["recomendado"]),
    }


# --------------------------------------------------------------------------- #
# Simulador: compara la selección original con la simulada
# --------------------------------------------------------------------------- #
def simular(escenario: str, u_lluvia: int, u_poblacion: int,
            provincias: Optional[list[str]] = None) -> dict:
    crudas = leer_escenario(escenario)
    if not crudas:
        raise LookupError("Escenario sin datos")

    original = _aplicar_filtros(
        clasificar(crudas, U_LLUVIA_DEF, U_POBLACION_DEF), provincias)
    simulado = _aplicar_filtros(
        clasificar(crudas, u_lluvia, u_poblacion), provincias)

    set_orig = {f["canton"] for f in original if f["recomendado"]}
    set_sim = {f["canton"] for f in simulado if f["recomendado"]}

    entran = sorted(c.replace("Cantón ", "") for c in (set_sim - set_orig))
    salen = sorted(c.replace("Cantón ", "") for c in (set_orig - set_sim))

    return {
        "escenario": escenario,
        "umbrales_originales": {"lluvia": U_LLUVIA_DEF, "poblacion": U_POBLACION_DEF},
        "umbrales_simulados": {"lluvia": u_lluvia, "poblacion": u_poblacion},
        "seleccion_original": len(set_orig),
        "seleccion_simulada": len(set_sim),
        "entran": entran,
        "salen": salen,
    }


# --------------------------------------------------------------------------- #
# Comparación de escenarios (base vs variantes)
# --------------------------------------------------------------------------- #
def comparar_escenarios() -> dict:
    datos = {esc: clasificar(leer_escenario(esc), U_LLUVIA_DEF, U_POBLACION_DEF)
             for esc in ESCENARIOS}

    # Conteo de recomendados por escenario.
    conteo = {esc: sum(1 for f in filas if f["recomendado"]) for esc, filas in datos.items()}

    # Matriz de prioridad por cantón y escenario (para detectar entradas/salidas/cambios).
    cantones = sorted({f["canton"] for f in datos["base"]})
    prioridad = {}
    for esc, filas in datos.items():
        prioridad[esc] = {f["canton"]: f["prioridad"] for f in filas}

    filas_matriz = []
    for c in cantones:
        fila = {"canton": c.replace("Cantón ", "")}
        for esc in ESCENARIOS:
            fila[esc] = prioridad[esc].get(c)
        # Diferencia respecto al base.
        base_p = prioridad["base"].get(c)
        difs = {}
        for esc in ("prueba_altera", "prueba_conserva"):
            p = prioridad[esc].get(c)
            if base_p is not None and p is None:
                difs[esc] = "sale"
            elif base_p is None and p is not None:
                difs[esc] = "entra"
            elif base_p != p:
                difs[esc] = "cambia"
            else:
                difs[esc] = "igual"
        fila["dif"] = difs
        # Solo interesa mostrar cantones que participan en alguna lista.
        if any(prioridad[e].get(c) is not None for e in ESCENARIOS):
            filas_matriz.append(fila)

    filas_matriz.sort(key=lambda r: (r["base"] is None, r["base"] if r["base"] else 99))

    return {
        "escenarios": [{"id": e, "nombre": ESCENARIOS[e], "recomendados": conteo[e]}
                       for e in ESCENARIOS],
        "matriz": filas_matriz,
    }


def detalle_canton(escenario: str, canton_corto: str,
                   u_lluvia: int = U_LLUVIA_DEF, u_poblacion: int = U_POBLACION_DEF) -> dict:
    filas = clasificar(leer_escenario(escenario), u_lluvia, u_poblacion)
    objetivo = "Cantón " + canton_corto
    for f in filas:
        if f["canton"] == objetivo:
            # Motivos de la clasificación.
            cumple_lluvia = f["lluvia_prob_max"] <= u_lluvia
            cumple_pobl = f["poblacion_cabecera"] >= u_poblacion
            f = dict(f)
            f["motivos"] = {
                "cumple_lluvia": cumple_lluvia,
                "cumple_poblacion": cumple_pobl,
                "texto": _motivo_texto(cumple_lluvia, cumple_pobl, f, u_lluvia, u_poblacion),
            }
            return f
    raise LookupError("Cantón no encontrado en el escenario")


def _motivo_texto(cl: bool, cp: bool, f: dict, ul: int, up: int) -> str:
    if cl and cp:
        return (f"Recomendado: la lluvia ({f['lluvia_prob_max']}%) no supera el umbral "
                f"({ul}%) y la población ({f['poblacion_cabecera']:,}) alcanza el mínimo "
                f"({up:,}).")
    faltas = []
    if not cl:
        faltas.append(f"la lluvia ({f['lluvia_prob_max']}%) supera el umbral de {ul}%")
    if not cp:
        faltas.append(f"la población ({f['poblacion_cabecera']:,}) no alcanza el mínimo de {up:,}")
    return "No recomendado: " + " y ".join(faltas) + "."
