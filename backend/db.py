"""
Capa de conexión a PostgreSQL.

La conexión es real y se realiza desde el servidor (nunca desde el frontend).
Las credenciales se leen de variables de entorno (.env); no se exponen al cliente.
"""
import os
from functools import lru_cache

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

load_dotenv()

# Cadena de conexión. Prioridad: BI_CONEX completa; si no, se arma desde partes.
_DEFAULT = "postgresql+psycopg2://bi_user:bi_password@localhost:5432/bi_database"


def _url() -> str:
    if os.getenv("BI_CONEX"):
        return os.environ["BI_CONEX"]
    user = os.getenv("POSTGRES_USER", "bi_user")
    pwd = os.getenv("POSTGRES_PASSWORD", "bi_password")
    host = os.getenv("POSTGRES_HOST", "localhost")
    port = os.getenv("POSTGRES_PORT", "5432")
    db = os.getenv("POSTGRES_DB", "bi_database")
    return f"postgresql+psycopg2://{user}:{pwd}@{host}:{port}/{db}"


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    # pool_pre_ping evita usar conexiones muertas tras inactividad.
    return create_engine(_url(), pool_pre_ping=True, future=True)


def ping() -> bool:
    """Comprueba que la base responde (se usa en el estado de salud)."""
    with get_engine().connect() as cx:
        cx.execute(text("SELECT 1"))
    return True
