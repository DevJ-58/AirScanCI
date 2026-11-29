"""Logique métier partagée : ingestion, indice, prévisions et alertes (§6.1, étapes 2 à 5)."""
from __future__ import annotations

import logging
from datetime import timedelta
from functools import lru_cache

import joblib
import numpy as np
import pandas as pd
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from dev_j_config import CHEMIN_MODELE
from dev_j_db import Alerte, JournalCorrection, Mesure, Parametre, PARAMETRES_DEFAUT, Prevision, Station, maintenant
from dev_j_features import HISTORIQUE_MIN_H, construire_features
from dev_j_indice import calculer_indice, info_categorie, rang_categorie, sous_indice
from dev_j_nettoyage import valider_mesure

log = logging.getLogger("airscan")


# ---------------------------------------------------------------- modèle
@lru_cache(maxsize=1)
def modele() -> dict | None:
    if not CHEMIN_MODELE.exists():
        log.warning("Modèle introuvable : %s", CHEMIN_MODELE)
        return None
    return joblib.load(CHEMIN_MODELE)


def recharger_modele() -> str | None:
    modele.cache_clear()
    m = modele()
    return m["version"] if m else None


def parametre(session: Session, cle: str) -> str:
    p = session.get(Parametre, cle)
    return p.valeur if p else PARAMETRES_DEFAUT[cle][0]


def horloge(session: Session):
    """Instant « courant » de la plateforme = dernière mesure reçue (temps réel simulé par rejeu)."""
    return session.scalar(select(func.max(Mesure.horodatage)))


# ---------------------------------------------------------------- prévisions
def _historique(session: Session, station_id: int, jusqua, heures: int) -> pd.DataFrame:
    rows = session.execute(
        select(Mesure.horodatage, Mesure.pm25, Mesure.pm10, Mesure.no2, Mesure.temperature_c, Mesure.vent_kmh)
        .where(Mesure.station_id == station_id, Mesure.horodatage <= jusqua,
               Mesure.horodatage > jusqua - timedelta(hours=heures))
        .order_by(Mesure.horodatage)).all()
    return pd.DataFrame(rows, columns=["horodatage", "pm25", "pm10", "no2", "temperature_c", "vent_kmh"])


def predire(session: Session, station: Station, base, n_points: int = 1) -> list[dict]:
    """Prévisions pour les `n_points` derniers instants jusqu'à `base` (inclus)."""
    m = modele()
    if m is None:
        return []
    hist = _historique(session, station.id, base, HISTORIQUE_MIN_H + n_points + 2)
    if len(hist) < HISTORIQUE_MIN_H:
        return []
    sorties: dict = {}
    for h, reg in m["regresseurs"].items():
        X = construire_features(hist, station.nom, h).dropna().tail(n_points)
        if X.empty:
            continue
        pred = reg.predict(X[m["features"]])
        proba = m["classifieurs"][h].predict_proba(X[m["features"]])[:, 1] if h in m["classifieurs"] else [None] * len(X)
        for t, p, pr in zip(X["horodatage"], pred, proba):
            p = float(max(p, 0.0))
            r = sous_indice("pm25", p)
            sorties.setdefault(t, []).append({
                "horizon_h": int(h), "horodatage_base": t.to_pydatetime(), "horodatage_cible": (t + pd.Timedelta(hours=h)).to_pydatetime(),
                "pm25_prevu": round(p, 1), "probabilite_pic": None if pr is None else round(float(pr), 4),
                "categorie_prevue": info_categorie_code(r[1]) if r else None, "version_modele": m["version"]})
    return [x for t in sorted(sorties) for x in sorties[t]]


def info_categorie_code(rang: int) -> str:
    from dev_j_indice import CATEGORIES
    return CATEGORIES[rang][0]


def enregistrer_previsions(session: Session, station: Station, base, n_points: int = 1) -> list[Prevision]:
    prevs = predire(session, station, base, n_points)
    if not prevs:
        return []
    bases = {p["horodatage_base"] for p in prevs}
    session.execute(delete(Prevision).where(Prevision.station_id == station.id, Prevision.horodatage_base.in_(bases)))
    objets = [Prevision(station_id=station.id, **p) for p in prevs]
    session.add_all(objets)
    return [o for o in objets if o.horodatage_base == max(bases)]


# ---------------------------------------------------------------- alertes
def evaluer_alertes(session: Session, station: Station, mesure: Mesure, previsions: list[Prevision]) -> list[Alerte]:
    """Règles §4.3 corrigées (eB32) : alerte au passage à la catégorie seuil ou au-delà, sans répétition."""
    creees: list[Alerte] = []
    seuil_cat = parametre(session, "seuil_alerte_categorie")
    seuil_proba = float(parametre(session, "seuil_probabilite_pic"))
    horizon = int(parametre(session, "horizon_alerte_pic_h"))

    actives = session.scalars(select(Alerte).where(Alerte.station_id == station.id, Alerte.active.is_(True))).all()
    obs = [a for a in actives if a.type == "observee"]
    pic = [a for a in actives if a.type == "pic_prevu"]

    if mesure.categorie and rang_categorie(mesure.categorie) >= rang_categorie(seuil_cat):
        if not any(a.niveau == mesure.categorie for a in obs):
            for a in obs:
                a.active, a.cloturee_le = False, maintenant()
            info = info_categorie(mesure.categorie)
            creees.append(Alerte(station_id=station.id, type="observee", niveau=mesure.categorie, horodatage_mesure=mesure.horodatage,
                                 valeur=mesure.pm25, message=f"{station.nom} : qualité de l'air « {info['libelle']} » "
                                 f"(indice {mesure.indice}, PM2,5 {mesure.pm25:.0f} µg/m³). {info['message']}"))
    else:
        for a in obs:
            a.active, a.cloturee_le = False, maintenant()

    cible = next((p for p in previsions if p.horizon_h == horizon and p.probabilite_pic is not None), None)
    if cible is not None:
        if cible.probabilite_pic >= seuil_proba:
            if not pic:
                creees.append(Alerte(station_id=station.id, type="pic_prevu", niveau="pic", horodatage_mesure=mesure.horodatage,
                                     valeur=cible.probabilite_pic, message=f"{station.nom} : pic de pollution probable dans les "
                                     f"{horizon} prochaines heures ({cible.probabilite_pic:.0%}). Personnes sensibles : anticipez."))
        else:
            for a in pic:
                a.active, a.cloturee_le = False, maintenant()
    session.add_all(creees)
    return creees


# ---------------------------------------------------------------- ingestion
def station_par_nom_ou_id(session: Session, nom: str | None = None, sid: int | None = None) -> Station | None:
    if sid is not None:
        return session.get(Station, sid)
    if nom:
        return session.scalar(select(Station).where(func.lower(Station.nom) == nom.strip().lower()))
    return None


def ingerer_mesure(session: Session, donnees: dict, source: str = "api") -> dict:
    """Valide, enregistre, calcule l'indice, prévoit et alerte pour une mesure (BF-16, BF-18, BF-19, BF-20)."""
    station = station_par_nom_ou_id(session, donnees.get("station"), donnees.get("station_id"))
    if station is None:
        return {"statut": "rejetee", "motif": "station inconnue"}
    if not station.active:
        return {"statut": "rejetee", "motif": "station désactivée"}
    precedente = session.scalar(select(Mesure).where(Mesure.station_id == station.id).order_by(Mesure.horodatage.desc()).limit(1))
    prec = {c: getattr(precedente, c) for c in ("pm25", "pm10", "no2")} if precedente else None
    propre, corrections, motif = valider_mesure({**donnees, "station": station.nom}, prec)
    if propre is None:
        return {"statut": "rejetee", "motif": motif}
    ind = calculer_indice(propre["pm25"], propre["pm10"], propre["no2"])
    existante = session.scalar(select(Mesure).where(Mesure.station_id == station.id, Mesure.horodatage == propre["horodatage"]))
    m = existante or Mesure(station_id=station.id, horodatage=propre["horodatage"])
    for c in ("pm25", "pm10", "no2", "temperature_c", "vent_kmh", "drapeau_qualite"):
        setattr(m, c, propre[c])
    m.indice, m.categorie, m.source = ind["indice"], ind["categorie"], source
    session.add(m)
    for c in corrections:
        session.add(JournalCorrection(station_id=station.id, horodatage=propre["horodatage"], champ=c["champ"],
                                      ancienne_valeur=c["ancienne"], nouvelle_valeur=c["nouvelle"], motif=c["motif"], source=source))
    session.flush()
    alertes: list[Alerte] = []
    previsions: list[Prevision] = []
    est_derniere = precedente is None or propre["horodatage"] >= precedente.horodatage
    if est_derniere:
        previsions = enregistrer_previsions(session, station, propre["horodatage"])
        alertes = evaluer_alertes(session, station, m, previsions)
    session.commit()
    return {"statut": "corrigee" if corrections else "acceptee", "mesure_id": m.id, "station": station.nom,
            "indice": m.indice, "categorie": m.categorie, "drapeau_qualite": m.drapeau_qualite,
            "corrections": corrections, "previsions": len(previsions), "alertes_creees": [a.message for a in alertes]}


def lignes_mesures_vectorisees(df: pd.DataFrame, ids: dict[str, int], source: str) -> list[dict]:
    """Prépare l'insertion en masse (seed / import) avec calcul de l'indice."""
    lignes = []
    for r in df.itertuples(index=False):
        ind = calculer_indice(r.pm25, r.pm10, r.no2)
        lignes.append({"station_id": ids[r.station], "horodatage": pd.Timestamp(r.horodatage).to_pydatetime(),
                       "pm25": float(r.pm25), "pm10": float(r.pm10), "no2": float(r.no2), "temperature_c": float(r.temperature_c),
                       "vent_kmh": float(r.vent_kmh), "indice": ind["indice"], "categorie": ind["categorie"],
                       "drapeau_qualite": r.drapeau_qualite, "source": source})
    return lignes


def rafraichir_station(session: Session, station: Station, retro_h: int = 72):
    """Recalcule les prévisions (avec un historique de `retro_h` heures pour la courbe prévision/réel) et les alertes."""
    base = session.scalar(select(func.max(Mesure.horodatage)).where(Mesure.station_id == station.id))
    if base is None:
        return
    prevs = enregistrer_previsions(session, station, base, n_points=retro_h)
    derniere = session.scalar(select(Mesure).where(Mesure.station_id == station.id, Mesure.horodatage == base))
    evaluer_alertes(session, station, derniere, prevs)
    session.commit()


def nan_vers_none(x):
    return None if x is None or (isinstance(x, float) and np.isnan(x)) else x
