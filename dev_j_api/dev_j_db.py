"""Modèle de données (§6.3, complété selon les remarques eB36 : appareils, journal, imports)."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint,
                        create_engine)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

from dev_j_config import DATABASE_URL

_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {"prepare_threshold": None}
engine = create_engine(DATABASE_URL, connect_args=_args, pool_pre_ping=True, pool_size=5 if not DATABASE_URL.startswith("sqlite") else 5)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def maintenant() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


class Station(Base):
    __tablename__ = "stations"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nom: Mapped[str] = mapped_column(String(120), unique=True)
    commune: Mapped[str | None] = mapped_column(String(80))
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    creee_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)


class Mesure(Base):
    __tablename__ = "mesures"
    __table_args__ = (UniqueConstraint("station_id", "horodatage", name="uq_mesure_station_horodatage"),
                      Index("ix_mesures_station_horodatage", "station_id", "horodatage"))
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    station_id: Mapped[int] = mapped_column(ForeignKey("stations.id", ondelete="CASCADE"))
    horodatage: Mapped[datetime] = mapped_column(DateTime)
    pm25: Mapped[float] = mapped_column(Float)
    pm10: Mapped[float] = mapped_column(Float)
    no2: Mapped[float] = mapped_column(Float)
    temperature_c: Mapped[float] = mapped_column(Float)
    vent_kmh: Mapped[float] = mapped_column(Float)
    indice: Mapped[int | None] = mapped_column(Integer)
    categorie: Mapped[str | None] = mapped_column(String(20))
    drapeau_qualite: Mapped[str] = mapped_column(String(12), default="ok")
    source: Mapped[str] = mapped_column(String(20), default="historique")
    station: Mapped[Station] = relationship()


class Prevision(Base):
    __tablename__ = "previsions"
    __table_args__ = (Index("ix_previsions_station_base", "station_id", "horodatage_base"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    station_id: Mapped[int] = mapped_column(ForeignKey("stations.id", ondelete="CASCADE"))
    horodatage_base: Mapped[datetime] = mapped_column(DateTime)
    horodatage_cible: Mapped[datetime] = mapped_column(DateTime)
    horizon_h: Mapped[int] = mapped_column(Integer)
    pm25_prevu: Mapped[float | None] = mapped_column(Float)
    probabilite_pic: Mapped[float | None] = mapped_column(Float)
    categorie_prevue: Mapped[str | None] = mapped_column(String(20))
    version_modele: Mapped[str] = mapped_column(String(40))
    creee_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)


class Alerte(Base):
    __tablename__ = "alertes"
    __table_args__ = (Index("ix_alertes_station_active", "station_id", "active"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    station_id: Mapped[int] = mapped_column(ForeignKey("stations.id", ondelete="CASCADE"))
    type: Mapped[str] = mapped_column(String(20))        # "observee" | "pic_prevu"
    niveau: Mapped[str] = mapped_column(String(20))      # code de catégorie ou "pic"
    message: Mapped[str] = mapped_column(Text)
    horodatage_mesure: Mapped[datetime] = mapped_column(DateTime)
    valeur: Mapped[float | None] = mapped_column(Float)
    creee_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    cloturee_le: Mapped[datetime | None] = mapped_column(DateTime)
    station: Mapped[Station] = relationship()


class Utilisateur(Base):
    __tablename__ = "utilisateurs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(160), unique=True)
    mot_de_passe_hache: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default="admin")
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)


class Parametre(Base):
    __tablename__ = "parametres"
    cle: Mapped[str] = mapped_column(String(60), primary_key=True)
    valeur: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)


class Appareil(Base):
    """Appareil mobile abonné aux alertes d'une station favorite (BF-07, BF-08)."""
    __tablename__ = "appareils"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    identifiant: Mapped[str] = mapped_column(String(200), unique=True)
    jeton_push: Mapped[str | None] = mapped_column(String(300))
    plateforme: Mapped[str] = mapped_column(String(20), default="android")
    station_favorite_id: Mapped[int | None] = mapped_column(ForeignKey("stations.id", ondelete="SET NULL"))
    notifications: Mapped[bool] = mapped_column(Boolean, default=True)
    seuil_notification: Mapped[str] = mapped_column(String(20), default="mauvais")
    maj_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)


class JournalCorrection(Base):
    """Traçabilité de chaque correction de donnée (§4.2)."""
    __tablename__ = "journal_corrections"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    station_id: Mapped[int] = mapped_column(ForeignKey("stations.id", ondelete="CASCADE"))
    horodatage: Mapped[datetime] = mapped_column(DateTime)
    champ: Mapped[str] = mapped_column(String(30))
    ancienne_valeur: Mapped[float | None] = mapped_column(Float)
    nouvelle_valeur: Mapped[float | None] = mapped_column(Float)
    motif: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(String(20))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)


class ImportFichier(Base):
    """Rapport de chaque import CSV (BF-12)."""
    __tablename__ = "imports"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    fichier: Mapped[str] = mapped_column(String(200))
    lignes_total: Mapped[int] = mapped_column(Integer)
    acceptees: Mapped[int] = mapped_column(Integer)
    corrigees: Mapped[int] = mapped_column(Integer)
    rejetees: Mapped[int] = mapped_column(Integer)
    details: Mapped[dict] = mapped_column(JSON)
    auteur: Mapped[str] = mapped_column(String(160))
    cree_le: Mapped[datetime] = mapped_column(DateTime, default=maintenant)


PARAMETRES_DEFAUT = {
    "seuil_alerte_categorie": ("mauvais", "Catégorie observée à partir de laquelle une alerte est créée (au changement de catégorie)."),
    "seuil_probabilite_pic": ("0.70", "Probabilité de pic au-delà de laquelle une alerte de pic prévu est créée."),
    "horizon_alerte_pic_h": ("6", "Fenêtre (heures) utilisée pour l'alerte de pic prévu : 6 ou 24."),
    "seuil_pic_pm25": ("75", "Définition d'un pic (µg/m³ PM2,5). Figée pour le modèle ; modifier impose un ré-entraînement."),
}


def obtenir_session():
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()
