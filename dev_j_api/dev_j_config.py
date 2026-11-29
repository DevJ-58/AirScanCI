"""Configuration centrale lue depuis les variables d'environnement (.env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

RACINE_API = Path(__file__).resolve().parent
RACINE_PROJET = RACINE_API.parent
load_dotenv(RACINE_API / ".env")

# Supabase : chaîne « Session pooler » (postgresql://...). Par défaut : SQLite local.
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(RACINE_API / 'dev_j_local.db').as_posix()}")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-a-changer")
JWT_DUREE_MIN = int(os.getenv("JWT_DUREE_MIN", "480"))
SERVICE_API_KEY = os.getenv("SERVICE_API_KEY", "dev-service-key")
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@airscan.ci")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "Admin2026!")
# Combinaison secrète (Ctrl maintenu + lettres) qui révèle l'espace d'administration sur le web.
ADMIN_SEQUENCE = os.getenv("ADMIN_SEQUENCE", "frejus").strip().lower()
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

CHEMIN_MODELE = Path(os.getenv("CHEMIN_MODELE", RACINE_PROJET / "dev_j_ia" / "modeles" / "dev_j_modele.joblib"))
CHEMIN_CSV = RACINE_PROJET / "dev_j_data" / "39_environnement_qualite_air.csv"

# Le seed charge l'historique jusqu'à cette date ; la suite est rejouée par la simulation.
DATE_COUPURE_SEED = os.getenv("DATE_COUPURE_SEED", "2026-09-23 23:00:00")
