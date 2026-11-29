"""Pipeline de nettoyage tracé (§3.4). Utilisé par le nettoyage hors ligne, l'import CSV et POST /mesures.

Règles :
- valeur manquante ou non numérique sur une colonne obligatoire -> ligne rejetée ;
- polluant négatif -> invalide, imputé (interpolation dans un lot, sinon valeur précédente) -> « corrige » ;
- PM10 < PM2,5 (physiquement impossible) -> PM10 ramené à PM2,5 -> « corrige » ;
- vent > 60 km/h -> conservé (rafale plausible) mais signalé « suspect » ;
- valeurs hors bornes physiques (PM > 1000, T hors [-10 ; 60], vent > 150) -> rejet.
Chaque correction produit une entrée de journal.
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd

COLONNES = ["horodatage", "station", "pm25", "pm10", "no2", "temperature_c", "vent_kmh"]
NUMERIQUES = ["pm25", "pm10", "no2", "temperature_c", "vent_kmh"]
BORNES = {"pm25": (-50, 1000), "pm10": (-50, 2000), "no2": (-50, 1000), "temperature_c": (-10, 60), "vent_kmh": (0, 150)}
VENT_SUSPECT = 60.0


def _num(v):
    try:
        f = float(v)
        return None if math.isnan(f) else f
    except (TypeError, ValueError):
        return None


def valider_mesure(m: dict, precedente: dict | None = None) -> tuple[dict | None, list[dict], str | None]:
    """Valide une mesure unitaire. Retourne (mesure propre | None, corrections, motif_rejet)."""
    corrections: list[dict] = []
    propre = {"horodatage": m.get("horodatage"), "station": m.get("station")}
    if not propre["station"]:
        return None, [], "station manquante"
    try:
        propre["horodatage"] = pd.Timestamp(propre["horodatage"]).tz_localize(None).floor("h").to_pydatetime()
    except Exception:  # noqa: BLE001
        return None, [], "horodatage invalide"
    for c in NUMERIQUES:
        v = _num(m.get(c))
        if v is None:
            return None, [], f"{c} manquant ou non numérique"
        lo, hi = BORNES[c]
        if not lo <= v <= hi:
            return None, [], f"{c} hors bornes physiques ({v})"
        propre[c] = v
    drapeau = "ok"
    for c in ("pm25", "pm10", "no2"):
        if propre[c] < 0:
            remplacement = _num((precedente or {}).get(c))
            if remplacement is None or remplacement < 0:
                remplacement = 0.0
            corrections.append({"champ": c, "ancienne": propre[c], "nouvelle": remplacement, "motif": f"{c} négatif"})
            propre[c] = remplacement
            drapeau = "corrige"
    if propre["pm10"] < propre["pm25"]:
        corrections.append({"champ": "pm10", "ancienne": propre["pm10"], "nouvelle": propre["pm25"], "motif": "PM10 inférieur à PM2,5"})
        propre["pm10"] = propre["pm25"]
        drapeau = "corrige"
    if propre["vent_kmh"] > VENT_SUSPECT and drapeau == "ok":
        drapeau = "suspect"
    propre["drapeau_qualite"] = drapeau
    return propre, corrections, None


def nettoyer_lot(df: pd.DataFrame) -> tuple[pd.DataFrame, list[dict], list[dict]]:
    """Nettoie un DataFrame complet. Retourne (propre, journal_corrections, rejets).

    Les polluants négatifs sont imputés par interpolation temporelle par station.
    """
    df = df.copy()
    df.columns = [c.strip().lower().lstrip("﻿") for c in df.columns]
    manquantes = [c for c in COLONNES if c not in df.columns]
    if manquantes:
        raise ValueError(f"Colonnes manquantes : {', '.join(manquantes)}")
    df = df[COLONNES]
    df["_ligne"] = np.arange(2, len(df) + 2)  # n° de ligne dans le fichier (en-tête = 1)
    rejets: list[dict] = []

    df["horodatage"] = pd.to_datetime(df["horodatage"], errors="coerce")
    for c in NUMERIQUES:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["station"] = df["station"].astype(str).str.strip()

    masque_rejet = df["horodatage"].isna() | df[NUMERIQUES].isna().any(axis=1) | (df["station"].isin(["", "nan"]))
    for c, (lo, hi) in BORNES.items():
        masque_rejet |= ~df[c].between(lo, hi)
    for _, r in df[masque_rejet].iterrows():
        rejets.append({"ligne": int(r["_ligne"]), "motif": "valeur manquante, invalide ou hors bornes physiques"})
    df = df[~masque_rejet]

    doublons = df.duplicated(["station", "horodatage"], keep="first")
    for _, r in df[doublons].iterrows():
        rejets.append({"ligne": int(r["_ligne"]), "motif": "doublon (station, horodatage)"})
    df = df[~doublons].sort_values(["station", "horodatage"]).reset_index(drop=True)
    df["horodatage"] = df["horodatage"].dt.floor("h")
    df["drapeau_qualite"] = "ok"

    journal: list[dict] = []
    for c in ("pm25", "pm10", "no2"):
        neg = df[c] < 0
        if neg.any():
            anciennes = df.loc[neg, c].copy()
            df.loc[neg, c] = np.nan
            df[c] = df.groupby("station")[c].transform(lambda s: s.interpolate(limit_direction="both"))
            df[c] = df[c].fillna(0.0).round(1)
            for i in anciennes.index:
                journal.append(_entree(df.loc[i], c, anciennes[i], df.loc[i, c], f"{c} négatif : imputé par interpolation"))
            df.loc[neg, "drapeau_qualite"] = "corrige"

    inf = df["pm10"] < df["pm25"]
    for i in df.index[inf]:
        journal.append(_entree(df.loc[i], "pm10", df.loc[i, "pm10"], df.loc[i, "pm25"], "PM10 inférieur à PM2,5 : ramené à PM2,5"))
    df.loc[inf, "pm10"] = df.loc[inf, "pm25"]
    df.loc[inf, "drapeau_qualite"] = "corrige"

    df.loc[(df["vent_kmh"] > VENT_SUSPECT) & (df["drapeau_qualite"] == "ok"), "drapeau_qualite"] = "suspect"
    return df.drop(columns="_ligne"), journal, rejets


def _entree(row, champ, ancienne, nouvelle, motif) -> dict:
    return {"station": row["station"], "horodatage": row["horodatage"], "champ": champ,
            "ancienne": float(ancienne), "nouvelle": float(nouvelle), "motif": motif}
