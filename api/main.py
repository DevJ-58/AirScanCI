"""API REST centrale AirScan CI (§6.4). Documentation OpenAPI : /docs

Lancement local : .venv\\Scripts\\python.exe -m uvicorn main:app --reload --app-dir api
"""
from __future__ import annotations

import io
import json
import logging
import threading
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

import bcrypt
import pandas as pd
from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, insert, select
from sqlalchemy.orm import Session

import hmac

from config import ADMIN_SEQUENCE, CHEMIN_MODELE, CORS_ORIGINS, JWT_DUREE_MIN, JWT_SECRET, SERVICE_API_KEY
from db import (Alerte, Appareil, Base, ImportFichier, JournalCorrection, Mesure, Parametre, PARAMETRES_DEFAUT,
                      Prevision, Station, Utilisateur, engine, maintenant, obtenir_session)
from indice import calculer_indice, grille_publique, info_categorie, rang_categorie
from nettoyage import nettoyer_lot
from service import (horloge, ingerer_mesure, lignes_mesures_vectorisees, modele, parametre, rafraichir_station,
                           recharger_modele)

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("airscan")


def _prechauffer():
    """Calcule les statistiques du tableau de bord en arrière-plan, pour que la première visite soit rapide."""
    from db import SessionLocal
    try:
        t0 = time.time()
        with SessionLocal() as s:
            stats_resume(s)
        log.info("Statistiques préchauffées en %.1f s", time.time() - t0)
    except Exception:  # noqa: BLE001
        log.exception("Préchauffage des statistiques impossible")


@asynccontextmanager
async def cycle_de_vie(_app):
    Base.metadata.create_all(engine)
    modele()
    threading.Thread(target=_prechauffer, daemon=True).start()
    yield


app = FastAPI(title="AirScan CI — API", version="1.0.0", lifespan=cycle_de_vie,
              description="API REST centrale de la plateforme AirScan CI (qualité de l'air à Abidjan, thème 39).")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
app.add_middleware(GZipMiddleware, minimum_size=1000)
P = "/api/v1"
SessionDep = Annotated[Session, Depends(obtenir_session)]
bearer = HTTPBearer(auto_error=False)
GUIDES_OMS = {"pm25": 15, "pm10": 45, "no2": 25}


# ================================================================ sécurité
def admin_requis(cred: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    if cred is None:
        raise HTTPException(401, "Authentification requise")
    try:
        data = jwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])
    except JWTError:
        raise HTTPException(401, "Jeton invalide ou expiré") from None
    if data.get("role") != "admin":
        raise HTTPException(403, "Accès réservé aux administrateurs")
    return data["sub"]


def service_requis(x_api_key: str | None = Header(default=None), cred: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    """Accès « Service » (eB39) : clé d'API X-API-Key (script de simulation/ingestion) ou jeton admin."""
    if x_api_key and x_api_key == SERVICE_API_KEY:
        return "service"
    if cred is not None:
        return admin_requis(cred)
    raise HTTPException(401, "Clé d'API de service (X-API-Key) requise")


# ================================================================ sérialisation
def iso(d: datetime | None) -> str | None:
    return d.isoformat(timespec="minutes") if d else None


def ser_mesure(m: Mesure | None) -> dict | None:
    if m is None:
        return None
    return {"horodatage": iso(m.horodatage), "pm25": m.pm25, "pm10": m.pm10, "no2": m.no2, "temperature_c": m.temperature_c,
            "vent_kmh": m.vent_kmh, "indice": m.indice, "categorie": info_categorie(m.categorie), "drapeau_qualite": m.drapeau_qualite}


def ser_station(s: Station, derniere: Mesure | None = None, nb_alertes: int = 0) -> dict:
    return {"id": s.id, "nom": s.nom, "commune": s.commune, "latitude": s.latitude, "longitude": s.longitude, "active": s.active,
            "derniere_mesure": ser_mesure(derniere), "alertes_actives": nb_alertes}


def ser_alerte(a: Alerte) -> dict:
    return {"id": a.id, "station_id": a.station_id, "station": a.station.nom if a.station else None, "type": a.type, "niveau": a.niveau,
            "categorie": info_categorie(a.niveau), "message": a.message, "valeur": a.valeur, "horodatage_mesure": iso(a.horodatage_mesure),
            "creee_le": iso(a.creee_le), "active": a.active, "cloturee_le": iso(a.cloturee_le)}


def dernieres_mesures(session: Session) -> dict[int, Mesure]:
    sub = select(Mesure.station_id, func.max(Mesure.horodatage).label("hmax")).group_by(Mesure.station_id).subquery()
    rows = session.scalars(select(Mesure).join(sub, and_(Mesure.station_id == sub.c.station_id, Mesure.horodatage == sub.c.hmax))).all()
    return {m.station_id: m for m in rows}


def station_ou_404(session: Session, sid: int) -> Station:
    s = session.get(Station, sid)
    if s is None:
        raise HTTPException(404, "Station introuvable")
    return s


# ================================================================ public
@app.get(P + "/", tags=["Général"])
def etat(session: SessionDep):
    m = modele()
    return {"service": "AirScan CI", "version_api": app.version, "version_modele": m["version"] if m else None,
            "horloge_simulee": iso(horloge(session)), "documentation": "/docs"}


@app.get(P + "/categories", tags=["Général"])
def categories():
    """Grille de l'indice (catégories, couleurs, icônes, messages, recommandations)."""
    return grille_publique()


@app.get(P + "/stations", tags=["Stations"])
def lister_stations(session: SessionDep, toutes: bool = False, tendance_h: int = Query(0, ge=0, le=72)):
    """Stations + dernière mesure. `tendance_h` > 0 ajoute la série PM2,5 des dernières heures (sparklines)."""
    q = select(Station).order_by(Station.nom)
    if not toutes:
        q = q.where(Station.active.is_(True))
    derniers = dernieres_mesures(session)
    nb = dict(session.execute(select(Alerte.station_id, func.count()).where(Alerte.active.is_(True)).group_by(Alerte.station_id)).all())
    tendances: dict[int, list] = {}
    h = horloge(session)
    if tendance_h and h:
        for sid, t, v in session.execute(select(Mesure.station_id, Mesure.horodatage, Mesure.pm25)
                                         .where(Mesure.horodatage > h - timedelta(hours=tendance_h)).order_by(Mesure.horodatage)):
            tendances.setdefault(sid, []).append({"t": iso(t), "pm25": v})
    out = []
    for s in session.scalars(q):
        d = ser_station(s, derniers.get(s.id), nb.get(s.id, 0))
        if tendance_h:
            d["tendance"] = tendances.get(s.id, [])
        out.append(d)
    return out


@app.get(P + "/stations/{sid}", tags=["Stations"])
def detail_station(sid: int, session: SessionDep):
    s = station_ou_404(session, sid)
    d = session.scalar(select(Mesure).where(Mesure.station_id == sid).order_by(Mesure.horodatage.desc()).limit(1))
    nb = session.scalar(select(func.count()).select_from(Alerte).where(Alerte.station_id == sid, Alerte.active.is_(True)))
    return ser_station(s, d, nb or 0)


@app.get(P + "/stations/{sid}/indice", tags=["Stations"])
def indice_station(sid: int, session: SessionDep):
    """Indice courant, catégorie, polluant dominant et recommandations (BF-02, BF-09)."""
    s = station_ou_404(session, sid)
    d = session.scalar(select(Mesure).where(Mesure.station_id == sid).order_by(Mesure.horodatage.desc()).limit(1))
    if d is None:
        raise HTTPException(404, "Aucune mesure pour cette station")
    ind = calculer_indice(d.pm25, d.pm10, d.no2)
    return {"station_id": s.id, "station": s.nom, "horodatage": iso(d.horodatage), "indice": d.indice,
            "polluant_dominant": ind.get("polluant_dominant"), "categorie": info_categorie(d.categorie)}


def _charger_df(session: Session, station_ids: list[int] | None, debut: datetime | None, fin: datetime | None) -> pd.DataFrame:
    q = select(Mesure.station_id, Mesure.horodatage, Mesure.pm25, Mesure.pm10, Mesure.no2, Mesure.temperature_c, Mesure.vent_kmh,
               Mesure.drapeau_qualite)
    if station_ids:
        q = q.where(Mesure.station_id.in_(station_ids))
    if debut:
        q = q.where(Mesure.horodatage >= debut)
    if fin:
        q = q.where(Mesure.horodatage <= fin)
    df = pd.DataFrame(session.execute(q).all(),
                      columns=["station_id", "horodatage", "pm25", "pm10", "no2", "temperature_c", "vent_kmh", "drapeau_qualite"])
    df["horodatage"] = pd.to_datetime(df["horodatage"])
    return df


FREQ = {"heure": "h", "jour": "D", "mois": "MS"}


def _agreger(df: pd.DataFrame, pas: str) -> list[dict]:
    if df.empty:
        return []
    num = ["pm25", "pm10", "no2", "temperature_c", "vent_kmh"]
    g = df.set_index("horodatage")[num].resample(FREQ[pas]).mean().dropna(how="all").round(1)
    out = []
    for t, r in g.iterrows():
        ind = calculer_indice(r.pm25, r.pm10, r.no2)
        out.append({"t": t.isoformat(timespec="minutes"), **{c: (None if pd.isna(r[c]) else float(r[c])) for c in num},
                    "indice": ind["indice"], "categorie": ind["categorie"]})
    return out


def _periode(session: Session, debut: datetime | None, fin: datetime | None, defaut_jours: int):
    fin = fin or horloge(session) or datetime.now()
    debut = debut or fin - timedelta(days=defaut_jours)
    return debut, fin


@app.get(P + "/stations/{sid}/mesures", tags=["Stations"])
def historique(sid: int, session: SessionDep, debut: datetime | None = None, fin: datetime | None = None,
               pas: Literal["heure", "jour", "mois"] = "heure"):
    """Historique agrégé (BF-04). Par défaut : 7 derniers jours au pas horaire."""
    s = station_ou_404(session, sid)
    debut, fin = _periode(session, debut, fin, {"heure": 7, "jour": 90, "mois": 730}[pas])
    if pas == "heure" and (fin - debut) > timedelta(days=93):
        raise HTTPException(400, "Au pas horaire, la période est limitée à 93 jours : utilisez pas=jour ou pas=mois")
    return {"station_id": s.id, "station": s.nom, "debut": iso(debut), "fin": iso(fin), "pas": pas,
            "series": _agreger(_charger_df(session, [sid], debut, fin), pas)}


@app.get(P + "/comparaison", tags=["Stations"])
def comparaison(session: SessionDep, stations: str = Query(..., description="ids séparés par des virgules"),
                polluant: Literal["pm25", "pm10", "no2"] = "pm25", debut: datetime | None = None, fin: datetime | None = None,
                pas: Literal["heure", "jour", "mois"] = "jour"):
    """Comparaison de plusieurs stations sur un même graphique (BF-05)."""
    ids = [int(x) for x in stations.split(",") if x.strip()]
    debut, fin = _periode(session, debut, fin, {"heure": 7, "jour": 90, "mois": 730}[pas])
    df = _charger_df(session, ids, debut, fin)
    noms = {s.id: s.nom for s in session.scalars(select(Station).where(Station.id.in_(ids)))}
    if df.empty:
        return {"polluant": polluant, "series": []}
    piv = df.pivot_table(index="horodatage", columns="station_id", values=polluant).resample(FREQ[pas]).mean().round(1)
    series = [{"t": t.isoformat(timespec="minutes"), **{noms.get(c, str(c)): (None if pd.isna(v) else float(v)) for c, v in r.items()}}
              for t, r in piv.iterrows()]
    return {"polluant": polluant, "stations": [noms[i] for i in ids if i in noms], "guide_oms": GUIDES_OMS[polluant], "series": series}


@app.get(P + "/previsions", tags=["Prévisions"])
def previsions(session: SessionDep, station_id: int, horizon: int | None = None, retro_h: int = 48):
    """Dernières prévisions (BF-06) + historique « prévision à 1 h vs réel » sur `retro_h` heures."""
    s = station_ou_404(session, station_id)
    base = session.scalar(select(func.max(Prevision.horodatage_base)).where(Prevision.station_id == station_id))
    if base is None:
        return {"station_id": s.id, "station": s.nom, "base": None, "previsions": [], "historique": []}
    q = select(Prevision).where(Prevision.station_id == station_id, Prevision.horodatage_base == base)
    if horizon:
        q = q.where(Prevision.horizon_h == horizon)
    prevs = session.scalars(q.order_by(Prevision.horizon_h)).all()
    derniere = session.scalar(select(Mesure).where(Mesure.station_id == station_id, Mesure.horodatage == base))
    h1 = session.scalars(select(Prevision).where(Prevision.station_id == station_id, Prevision.horizon_h == 1,
                                                 Prevision.horodatage_cible > base - timedelta(hours=retro_h))
                         .order_by(Prevision.horodatage_cible)).all()
    reels = dict(session.execute(select(Mesure.horodatage, Mesure.pm25).where(
        Mesure.station_id == station_id, Mesure.horodatage > base - timedelta(hours=retro_h))).all())
    hist = [{"t": iso(p.horodatage_cible), "prevu": p.pm25_prevu, "reel": reels.get(p.horodatage_cible)} for p in h1]
    seuil = float(parametre(session, "seuil_probabilite_pic"))
    return {"station_id": s.id, "station": s.nom, "base": iso(base), "pm25_actuel": derniere.pm25 if derniere else None,
            "seuil_probabilite_pic": seuil, "seuil_pic_pm25": float(parametre(session, "seuil_pic_pm25")),
            "previsions": [{"horizon_h": p.horizon_h, "horodatage_cible": iso(p.horodatage_cible), "pm25_prevu": p.pm25_prevu,
                            "probabilite_pic": p.probabilite_pic, "pic_probable": p.probabilite_pic is not None and p.probabilite_pic >= seuil,
                            "categorie": info_categorie(p.categorie_prevue), "version_modele": p.version_modele} for p in prevs],
            "historique": hist}


@app.get(P + "/alertes", tags=["Alertes"])
def alertes(session: SessionDep, actives: bool | None = None, station_id: int | None = None, limite: int = Query(50, le=500)):
    q = select(Alerte).order_by(Alerte.creee_le.desc(), Alerte.id.desc()).limit(limite)
    if actives is not None:
        q = q.where(Alerte.active.is_(actives))
    if station_id:
        q = q.where(Alerte.station_id == station_id)
    return [ser_alerte(a) for a in session.scalars(q)]


_cache_stats: dict = {}


@app.get(P + "/stats/resume", tags=["Tableau de bord"])
def stats_resume(session: SessionDep, station_id: int | None = None, debut: datetime | None = None, fin: datetime | None = None):
    """Indicateurs clés du tableau de bord (§7.3, BF-21, BF-22). Dépassements OMS calculés sur moyennes journalières (eB25)."""
    cle = (station_id, debut, fin, horloge(session), session.scalar(select(func.count(Mesure.id))))
    if cle in _cache_stats:
        return _cache_stats[cle]
    noms = {s.id: s.nom for s in session.scalars(select(Station))}
    df = _charger_df(session, [station_id] if station_id else None, debut, fin)
    seuil_pic = float(parametre(session, "seuil_pic_pm25"))
    res: dict = {"filtre": {"station_id": station_id, "debut": iso(debut), "fin": iso(fin)}, "seuil_pic_pm25": seuil_pic,
                 "guides_oms": GUIDES_OMS}
    if df.empty:
        return {**res, "vide": True}
    df["station"] = df["station_id"].map(noms)
    fin_reelle = df["horodatage"].max()
    res["periode"] = {"debut": iso(df["horodatage"].min()), "fin": iso(fin_reelle), "nb_mesures": int(len(df))}
    derniers = dernieres_mesures(session)
    res["qualite_actuelle"] = [{"station_id": sid, "station": noms.get(sid), "indice": m.indice, "pm25": m.pm25,
                                "categorie": info_categorie(m.categorie), "horodatage": iso(m.horodatage)}
                               for sid, m in derniers.items() if not station_id or sid == station_id]
    d24 = df[df["horodatage"] > fin_reelle - pd.Timedelta(hours=24)]
    res["moyenne_24h"] = [{"station": s, "pm25": round(float(v), 1), "guide": 15} for s, v in d24.groupby("station")["pm25"].mean().items()]
    jour = df.groupby(["station", df["horodatage"].dt.floor("D")])[["pm25", "pm10", "no2"]].mean().reset_index()
    jour["mois"] = jour["horodatage"].dt.strftime("%Y-%m")
    dep = []
    for (s, mo), g in jour.groupby(["station", "mois"]):
        dep.append({"station": s, "mois": mo, **{p: round(float((g[p] > GUIDES_OMS[p]).mean() * 100), 1) for p in GUIDES_OMS}})
    res["depassements_oms_jours_pct"] = dep
    res["depassements_oms_global"] = {p: round(float((jour[p] > GUIDES_OMS[p]).mean() * 100), 1) for p in GUIDES_OMS}
    df["mois"] = df["horodatage"].dt.strftime("%Y-%m")
    pics = df[df["pm25"] > seuil_pic].groupby(["mois", "station"]).size().unstack(fill_value=0)
    res["pics_par_mois"] = [{"mois": mo, **{s: int(v) for s, v in r.items()}} for mo, r in pics.iterrows()]
    res["nb_heures_pic"] = int((df["pm25"] > seuil_pic).sum())
    prof = df.groupby([df["horodatage"].dt.hour, "station"])["pm25"].mean().unstack().round(1)
    res["profil_horaire"] = [{"heure": int(h), **{s: float(v) for s, v in r.items()}} for h, r in prof.iterrows()]
    mens = df.groupby("mois")[["pm25", "pm10", "no2"]].mean().round(1)
    res["evolution_mensuelle"] = [{"mois": mo, **{c: float(v) for c, v in r.items()}} for mo, r in mens.iterrows()]
    cl = df.groupby("station").agg(pm25=("pm25", "mean"), pm10=("pm10", "mean"), no2=("no2", "mean"),
                                   pics=("pm25", lambda x: int((x > seuil_pic).sum()))).sort_values("pm25", ascending=False).round(1)
    res["classement"] = [{"rang": i + 1, "station": s, **{k: (int(v) if k == "pics" else float(v)) for k, v in r.items()}}
                         for i, (s, r) in enumerate(cl.iterrows())]
    q = df.groupby("station")["drapeau_qualite"].value_counts(normalize=True).unstack(fill_value=0) * 100
    res["qualite_donnees"] = [{"station": s, "ok_pct": round(float(r.get("ok", 0)), 2), "corrige_pct": round(float(r.get("corrige", 0)), 2),
                               "suspect_pct": round(float(r.get("suspect", 0)), 2)} for s, r in q.iterrows()]
    res["performance_modele"] = _resume_metriques()
    if len(_cache_stats) > 50:
        _cache_stats.clear()
    _cache_stats[cle] = res
    return res


def _metriques() -> dict | None:
    f = CHEMIN_MODELE.parent / "metriques.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def _resume_metriques() -> dict | None:
    m = _metriques()
    if not m:
        return None
    r1, r24 = m["regression"]["h1"], m["regression"]["h24"]
    c6 = m["classification"]["h6"]["classifieur_dedie"]
    return {"version": m["version"], "mae_h1": r1["gradient_boosting"]["mae"], "rmse_h1": r1["gradient_boosting"]["rmse"],
            "rmse_h1_reference": r1["moyenne_saisonniere"]["rmse"], "rmse_h24": r24["gradient_boosting"]["rmse"],
            "rmse_h24_reference": r24["moyenne_saisonniere"]["rmse"], "rappel_pic_6h": c6["rappel"], "precision_pic_6h": c6["precision"]}


@app.get(P + "/modele", tags=["Prévisions"])
def metriques_modele():
    """Évaluation complète du modèle (période de test 2026)."""
    m = _metriques()
    if not m:
        raise HTTPException(404, "Métriques indisponibles")
    return m


@app.get(P + "/export/mesures.csv", tags=["Tableau de bord"])
def export_csv(session: SessionDep, station_id: int | None = None, debut: datetime | None = None, fin: datetime | None = None):
    """Export CSV des mesures filtrées (BF-23)."""
    debut, fin = _periode(session, debut, fin, 30)
    df = _charger_df(session, [station_id] if station_id else None, debut, fin)
    noms = {s.id: s.nom for s in session.scalars(select(Station))}
    df.insert(1, "station", df.pop("station_id").map(noms))
    buf = io.StringIO()
    df.sort_values(["station", "horodatage"]).to_csv(buf, index=False)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=airscan_mesures.csv"})


# ================================================================ appareils mobiles (BF-07, BF-08)
class AppareilIn(BaseModel):
    identifiant: str = Field(min_length=8, max_length=200)
    station_favorite_id: int | None = None
    jeton_push: str | None = None
    plateforme: str = "android"
    notifications: bool = True
    seuil_notification: str = "mauvais"


@app.post(P + "/appareils", tags=["Mobile"])
def enregistrer_appareil(body: AppareilIn, session: SessionDep):
    if body.station_favorite_id is not None:
        station_ou_404(session, body.station_favorite_id)
    if rang_categorie(body.seuil_notification) < 0:
        raise HTTPException(422, "Catégorie de seuil inconnue")
    a = session.scalar(select(Appareil).where(Appareil.identifiant == body.identifiant)) or Appareil(identifiant=body.identifiant)
    for k, v in body.model_dump().items():
        setattr(a, k, v)
    a.maj_le = maintenant()
    session.add(a)
    session.commit()
    return {"id": a.id, **body.model_dump()}


@app.get(P + "/appareils/{identifiant}/alertes", tags=["Mobile"])
def alertes_appareil(identifiant: str, session: SessionDep, apres_id: int = 0):
    """Nouvelles alertes de la station favorite au-dessus du seuil personnel (interrogation périodique du mobile)."""
    a = session.scalar(select(Appareil).where(Appareil.identifiant == identifiant))
    if a is None or a.station_favorite_id is None or not a.notifications:
        return []
    rows = session.scalars(select(Alerte).where(Alerte.station_id == a.station_favorite_id, Alerte.id > apres_id)
                           .order_by(Alerte.id.desc()).limit(20)).all()
    seuil = rang_categorie(a.seuil_notification)
    return [ser_alerte(x) for x in rows if x.type == "pic_prevu" or rang_categorie(x.niveau) >= seuil]


# ================================================================ ingestion (Service)
class MesureIn(BaseModel):
    station: str | None = Field(None, description="Nom de la station (ou station_id)")
    station_id: int | None = None
    horodatage: datetime
    pm25: float
    pm10: float
    no2: float
    temperature_c: float
    vent_kmh: float


@app.post(P + "/mesures", tags=["Ingestion"])
def ajouter_mesures(body: MesureIn | list[MesureIn], session: SessionDep, _: str = Depends(service_requis)):
    """Ajout d'une ou plusieurs mesures : nettoyage, indice, prévisions et alertes (BF-16 à BF-20)."""
    lot = body if isinstance(body, list) else [body]
    if len(lot) > 500:
        raise HTTPException(413, "500 mesures maximum par appel ; utilisez /import pour un fichier")
    resultats = [ingerer_mesure(session, m.model_dump(), source="api") for m in lot]
    _cache_stats.clear()
    return resultats if isinstance(body, list) else resultats[0]


# ================================================================ administration
class SequenceIn(BaseModel):
    sequence: str = Field(max_length=40)


_essais_sequence: list[float] = []


@app.post(P + "/acces-admin", tags=["Administration"])
def verifier_sequence(body: SequenceIn):
    """Vérifie la combinaison secrète (Ctrl + lettres) qui ouvre l'espace admin. Limité à 10 essais par minute."""
    global _essais_sequence
    _essais_sequence = [t for t in _essais_sequence if time.time() - t < 60]
    if len(_essais_sequence) >= 10:
        raise HTTPException(429, "Trop d'essais")
    _essais_sequence.append(time.time())
    ok = hmac.compare_digest(body.sequence.strip().lower().encode(), ADMIN_SEQUENCE.encode())
    return {"acces": ok}


class LoginIn(BaseModel):
    email: str
    mot_de_passe: str


_tentatives: dict[str, list[float]] = {}


@app.post(P + "/auth/login", tags=["Administration"])
def login(body: LoginIn, session: SessionDep):
    recent = [t for t in _tentatives.get(body.email, []) if time.time() - t < 300]
    if len(recent) >= 5:
        raise HTTPException(429, "Trop de tentatives : réessayez dans 5 minutes")
    u = session.scalar(select(Utilisateur).where(Utilisateur.email == body.email.strip().lower()))
    if not u or not bcrypt.checkpw(body.mot_de_passe.encode(), u.mot_de_passe_hache.encode()):
        _tentatives[body.email] = recent + [time.time()]
        raise HTTPException(401, "Identifiants incorrects")
    _tentatives.pop(body.email, None)
    exp = datetime.now(timezone.utc) + timedelta(minutes=JWT_DUREE_MIN)
    token = jwt.encode({"sub": u.email, "role": u.role, "exp": exp}, JWT_SECRET, algorithm="HS256")
    return {"access_token": token, "token_type": "bearer", "expire_le": exp.isoformat(timespec="minutes"), "email": u.email, "role": u.role}


@app.get(P + "/auth/moi", tags=["Administration"])
def moi(email: str = Depends(admin_requis)):
    return {"email": email, "role": "admin"}


class StationIn(BaseModel):
    nom: str = Field(min_length=2, max_length=120)
    commune: str | None = None
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)
    active: bool = True


@app.post(P + "/stations", tags=["Administration"], status_code=201)
def creer_station(body: StationIn, session: SessionDep, _: str = Depends(admin_requis)):
    if session.scalar(select(Station).where(func.lower(Station.nom) == body.nom.lower())):
        raise HTTPException(409, "Une station porte déjà ce nom")
    s = Station(**body.model_dump())
    session.add(s)
    session.commit()
    return ser_station(s)


@app.put(P + "/stations/{sid}", tags=["Administration"])
def modifier_station(sid: int, body: StationIn, session: SessionDep, _: str = Depends(admin_requis)):
    s = station_ou_404(session, sid)
    for k, v in body.model_dump().items():
        setattr(s, k, v)
    session.commit()
    _cache_stats.clear()
    return ser_station(s)


@app.delete(P + "/stations/{sid}", tags=["Administration"])
def desactiver_station(sid: int, session: SessionDep, _: str = Depends(admin_requis)):
    """Désactivation (les mesures sont conservées)."""
    s = station_ou_404(session, sid)
    s.active = False
    session.commit()
    return ser_station(s)


@app.post(P + "/import", tags=["Administration"])
async def importer_csv(session: SessionDep, fichier: UploadFile = File(...), email: str = Depends(admin_requis)):
    """Import CSV avec rapport de validation : lignes acceptées, corrigées, rejetées (BF-12)."""
    contenu = await fichier.read()
    if len(contenu) > 20 * 1024 * 1024:
        raise HTTPException(413, "Fichier trop volumineux (20 Mo maximum)")
    try:
        brut = pd.read_csv(io.BytesIO(contenu), encoding="utf-8-sig", dtype=str)
        propre, journal, rejets = nettoyer_lot(brut)
    except (ValueError, pd.errors.ParserError, UnicodeDecodeError) as e:
        raise HTTPException(422, f"Fichier illisible : {e}") from None
    stations = {s.nom.lower(): s for s in session.scalars(select(Station))}
    inconnues = ~propre["station"].str.lower().isin(stations)
    for st in propre.loc[inconnues, "station"].unique():
        rejets.append({"ligne": None, "motif": f"station inconnue : {st} ({int((propre['station'] == st).sum())} lignes)"})
    propre = propre[~inconnues].copy()
    propre["station"] = propre["station"].str.lower().map(lambda n: stations[n].nom)
    ids = {s.nom: s.id for s in stations.values()}
    deja = 0
    if not propre.empty:
        existants = set(session.execute(select(Mesure.station_id, Mesure.horodatage).where(
            Mesure.station_id.in_({ids[n] for n in propre["station"].unique()}),
            Mesure.horodatage.between(propre["horodatage"].min().to_pydatetime(), propre["horodatage"].max().to_pydatetime()))).all())
        cles = list(zip(propre["station"].map(ids), propre["horodatage"].dt.to_pydatetime()))
        masque = [k in existants for k in cles]
        deja = int(sum(masque))
        if deja:
            rejets.append({"ligne": None, "motif": f"{deja} mesures déjà présentes en base (ignorées)"})
        propre = propre[[not x for x in masque]]
    lignes = lignes_mesures_vectorisees(propre, ids, "import")
    for i in range(0, len(lignes), 5000):
        session.execute(insert(Mesure), lignes[i:i + 5000])
    gardes = set(zip(propre["station"], propre["horodatage"]))
    j = [{"station_id": ids[e["station"]], "horodatage": pd.Timestamp(e["horodatage"]).to_pydatetime(), "champ": e["champ"],
          "ancienne_valeur": e["ancienne"], "nouvelle_valeur": e["nouvelle"], "motif": e["motif"], "source": "import"}
         for e in journal if (e["station"], e["horodatage"]) in gardes]
    if j:
        session.execute(insert(JournalCorrection), j)
    corrigees = int((propre["drapeau_qualite"] == "corrige").sum())
    nb_rejets = len([r for r in rejets if r["ligne"] is not None]) + deja + int(inconnues.sum())
    rapport = ImportFichier(fichier=fichier.filename or "import.csv", lignes_total=len(brut), acceptees=len(propre) - corrigees,
                            corrigees=corrigees, rejetees=nb_rejets, auteur=email,
                            details={"rejets": rejets[:200], "corrections": [{**c, "horodatage": str(c["horodatage"])} for c in journal[:200]]})
    session.add(rapport)
    session.commit()
    for nom in propre["station"].unique():
        rafraichir_station(session, session.get(Station, ids[nom]), retro_h=24)
    _cache_stats.clear()
    return {"id": rapport.id, "fichier": rapport.fichier, "lignes_total": rapport.lignes_total, "acceptees": rapport.acceptees,
            "corrigees": rapport.corrigees, "rejetees": rapport.rejetees, "details": rapport.details}


@app.get(P + "/imports", tags=["Administration"])
def lister_imports(session: SessionDep, _: str = Depends(admin_requis)):
    return [{"id": i.id, "fichier": i.fichier, "lignes_total": i.lignes_total, "acceptees": i.acceptees, "corrigees": i.corrigees,
             "rejetees": i.rejetees, "auteur": i.auteur, "cree_le": iso(i.cree_le)}
            for i in session.scalars(select(ImportFichier).order_by(ImportFichier.id.desc()).limit(50))]


@app.get(P + "/parametres", tags=["Administration"])
def lire_parametres(session: SessionDep):
    vals = {p.cle: p for p in session.scalars(select(Parametre))}
    return [{"cle": k, "valeur": vals[k].valeur if k in vals else d, "description": desc} for k, (d, desc) in PARAMETRES_DEFAUT.items()]


class ParametreIn(BaseModel):
    cle: str
    valeur: str


@app.put(P + "/parametres", tags=["Administration"])
def modifier_parametres(body: list[ParametreIn], session: SessionDep, _: str = Depends(admin_requis)):
    """Seuils d'alerte et définition du pic (BF-13)."""
    for p in body:
        if p.cle not in PARAMETRES_DEFAUT:
            raise HTTPException(422, f"Paramètre inconnu : {p.cle}")
        if p.cle == "seuil_alerte_categorie" and rang_categorie(p.valeur) < 0:
            raise HTTPException(422, "Catégorie inconnue")
        if p.cle == "seuil_probabilite_pic" and not 0 < float(p.valeur) < 1:
            raise HTTPException(422, "La probabilité doit être entre 0 et 1")
        if p.cle == "horizon_alerte_pic_h" and p.valeur not in ("6", "24"):
            raise HTTPException(422, "Horizon possible : 6 ou 24")
        if p.cle == "seuil_pic_pm25" and not 0 < float(p.valeur) < 1000:
            raise HTTPException(422, "Seuil invalide")
        obj = session.get(Parametre, p.cle) or Parametre(cle=p.cle, description=PARAMETRES_DEFAUT[p.cle][1])
        obj.valeur = p.valeur
        session.add(obj)
    session.commit()
    _cache_stats.clear()
    return lire_parametres(session)


@app.get(P + "/qualite-donnees", tags=["Administration"])
def qualite_donnees(session: SessionDep, _: str = Depends(admin_requis)):
    """Indicateur de qualité des données par station + dernières corrections (BF-14)."""
    noms = {s.id: s.nom for s in session.scalars(select(Station))}
    rows = session.execute(select(Mesure.station_id, Mesure.drapeau_qualite, func.count()).group_by(Mesure.station_id, Mesure.drapeau_qualite)).all()
    par: dict = {}
    for sid, d, n in rows:
        par.setdefault(sid, {"station": noms.get(sid), "ok": 0, "corrige": 0, "suspect": 0})[d] = n
    for v in par.values():
        tot = v["ok"] + v["corrige"] + v["suspect"]
        v["total"] = tot
        v["taux_fiabilite_pct"] = round(v["ok"] / tot * 100, 2) if tot else None
    journal = session.scalars(select(JournalCorrection).order_by(JournalCorrection.id.desc()).limit(100)).all()
    return {"par_station": list(par.values()),
            "corrections_recentes": [{"station": noms.get(j.station_id), "horodatage": iso(j.horodatage), "champ": j.champ,
                                      "ancienne_valeur": j.ancienne_valeur, "nouvelle_valeur": j.nouvelle_valeur, "motif": j.motif,
                                      "source": j.source} for j in journal],
            "total_corrections": session.scalar(select(func.count(JournalCorrection.id)))}


@app.post(P + "/modele/recalcul", tags=["Administration"])
def recalcul(session: SessionDep, _: str = Depends(admin_requis)):
    """Recharge le modèle et recalcule les prévisions de toutes les stations (BF-15)."""
    version = recharger_modele()
    for s in session.scalars(select(Station).where(Station.active.is_(True))).all():
        rafraichir_station(session, s, retro_h=48)
    _cache_stats.clear()
    return {"version_modele": version, "recalcule_le": iso(maintenant())}


# ================================================================ simulation (démonstration)
# Valeurs choisies pour tomber pile dans chaque niveau de la grille (vérifié avec calculer_indice).
SCENARIOS_PIC = {
    "calme": {"pm25": 13.0, "pm10": 25.0, "no2": 12.0, "temperature_c": 27.0, "vent_kmh": 12.0},
    "peu_sain": {"pm25": 46.0, "pm10": 70.0, "no2": 30.0, "temperature_c": 29.0, "vent_kmh": 4.0},
    "mauvais": {"pm25": 66.0, "pm10": 110.0, "no2": 45.0, "temperature_c": 30.0, "vent_kmh": 3.0},
    "tres_mauvais": {"pm25": 96.0, "pm10": 150.0, "no2": 58.0, "temperature_c": 31.0, "vent_kmh": 2.5},
}


class SimulationIn(BaseModel):
    station_ids: list[int] = Field(min_length=1, max_length=50)
    scenario: Literal["calme", "peu_sain", "mauvais", "tres_mauvais"] = "tres_mauvais"


@app.post(P + "/simulation/pic", tags=["Administration"])
def simuler_pic(body: SimulationIn, session: SessionDep, _: str = Depends(admin_requis)):
    """Provoque un pic (ou un retour au calme) sur une ou plusieurs stations, pour une démonstration.

    Envoie, pour chaque station, une mesure une heure après la dernière mesure de la plateforme : elle suit
    exactement le même chemin qu'une vraie mesure (nettoyage, indice, prévisions, alertes), comme `rejeu.py --pic`.
    """
    h = horloge(session) or datetime.now().replace(minute=0, second=0, microsecond=0)
    t = h + timedelta(hours=1)
    resultats = []
    for sid in body.station_ids:
        station_ou_404(session, sid)
        r = ingerer_mesure(session, {"station_id": sid, "horodatage": t.isoformat(), **SCENARIOS_PIC[body.scenario]}, source="simulation")
        resultats.append(r)
    _cache_stats.clear()
    return {"horodatage": iso(t), "scenario": body.scenario, "resultats": resultats}
