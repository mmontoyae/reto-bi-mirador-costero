"""
Capa de presentación (API) + servidor de archivos estáticos del frontend.

Mirador Costero BI — aplicación analítica del Reto BI (Inteligencia de Negocios, UPSE).
La API expone los indicadores, gráficos, tabla de detalle, simulador y comparación
de escenarios a partir de la conexión real con PostgreSQL.
"""
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import logic
from .db import ping

app = FastAPI(title="Mirador Costero BI", version="1.0")

FRONTEND = Path(__file__).resolve().parent.parent / "frontend"


def _provincias(provincias: Optional[str]) -> Optional[list[str]]:
    if not provincias:
        return None
    vals = [p.strip() for p in provincias.split(",") if p.strip()]
    return vals or None


@app.get("/api/salud")
def salud():
    try:
        ping()
        return {"estado": "ok", "base_datos": "conectada",
                "actualizacion": datetime.now().isoformat(timespec="seconds")}
    except Exception as e:  # noqa: BLE001
        return JSONResponse(status_code=503,
                            content={"estado": "error", "detalle": str(e)})


@app.get("/api/meta")
def meta():
    try:
        return {
            "escenarios": [{"id": k, "nombre": v} for k, v in logic.ESCENARIOS.items()],
            "provincias": logic.provincias_disponibles(),
            "umbrales_default": {"lluvia": logic.U_LLUVIA_DEF,
                                 "poblacion": logic.U_POBLACION_DEF},
            "actualizacion": datetime.now().isoformat(timespec="seconds"),
        }
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"Sin conexión a la base: {e}")


@app.get("/api/tablero")
def tablero(
    escenario: str = Query("base"),
    u_lluvia: int = Query(logic.U_LLUVIA_DEF, ge=0, le=100),
    u_poblacion: int = Query(logic.U_POBLACION_DEF, ge=0, le=300000),
    provincias: Optional[str] = Query(None),
    clasificacion: str = Query("todos"),
):
    try:
        return logic.construir_tablero(
            escenario, u_lluvia, u_poblacion, _provincias(provincias), clasificacion)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"Error de consulta: {e}")


@app.get("/api/simulador")
def simulador(
    escenario: str = Query("base"),
    u_lluvia: int = Query(..., ge=0, le=100),
    u_poblacion: int = Query(..., ge=0, le=300000),
    provincias: Optional[str] = Query(None),
):
    try:
        return logic.simular(escenario, u_lluvia, u_poblacion, _provincias(provincias))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"Error de consulta: {e}")


@app.get("/api/comparacion")
def comparacion():
    try:
        return logic.comparar_escenarios()
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"Error de consulta: {e}")


@app.get("/api/detalle/{escenario}/{canton}")
def detalle(escenario: str, canton: str,
            u_lluvia: int = Query(logic.U_LLUVIA_DEF, ge=0, le=100),
            u_poblacion: int = Query(logic.U_POBLACION_DEF, ge=0, le=300000)):
    try:
        return logic.detalle_canton(escenario, canton, u_lluvia, u_poblacion)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=503, detail=f"Error de consulta: {e}")


# --- Frontend estático ---
@app.get("/")
def raiz():
    return FileResponse(FRONTEND / "index.html")


app.mount("/", StaticFiles(directory=str(FRONTEND)), name="frontend")
