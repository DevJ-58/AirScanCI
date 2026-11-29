"""Construction des variables explicatives (Tableau 15), partagée entre l'entraînement et l'API.

Règle anti-fuite : pour prédire t+h, seules les informations disponibles à l'instant t sont
utilisées. Les seules variables « futures » sont calendaires (heure et mois de l'instant cible),
qui sont connues à l'avance.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

STATIONS_CONNUES = ["Plateau", "Cocody Riviera", "Koumassi", "Yopougon zone industrielle"]
HORIZONS = [1, 6, 24]
HORIZONS_PIC = [6, 24]
SEUIL_PIC_MODELE = 75.0  # figé pour le modèle (le seuil d'ALERTE reste réglable, cf. remarque eB31)
HISTORIQUE_MIN_H = 25    # heures d'historique nécessaires pour calculer toutes les variables
MOIS_HARMATTAN = {12, 1, 2}


def _est_pointe(heures: pd.Series) -> pd.Series:
    return heures.isin([7, 8, 9, 17, 18, 19, 20]).astype(int)


def regulariser(df: pd.DataFrame) -> pd.DataFrame:
    """Une ligne par heure (trous comblés par propagation, au plus 3 h)."""
    df = df.sort_values("horodatage").drop_duplicates("horodatage").set_index("horodatage")
    index = pd.date_range(df.index.min(), df.index.max(), freq="h")
    df = df.reindex(index)
    num = ["pm25", "pm10", "no2", "temperature_c", "vent_kmh"]
    df[num] = df[num].interpolate(limit=3, limit_direction="forward").ffill()
    df.index.name = "horodatage"
    return df.reset_index()


def construire_features(df: pd.DataFrame, station: str, h: int) -> pd.DataFrame:
    """Variables pour une station et un horizon h. `df` : historique horaire de la station."""
    d = regulariser(df[["horodatage", "pm25", "pm10", "no2", "temperature_c", "vent_kmh"]].copy())
    t = d["horodatage"]
    cible = t + pd.Timedelta(hours=h)
    X = pd.DataFrame(index=d.index)
    X["heure_sin"] = np.sin(2 * np.pi * t.dt.hour / 24)
    X["heure_cos"] = np.cos(2 * np.pi * t.dt.hour / 24)
    X["cible_heure_sin"] = np.sin(2 * np.pi * cible.dt.hour / 24)
    X["cible_heure_cos"] = np.cos(2 * np.pi * cible.dt.hour / 24)
    X["cible_pointe"] = _est_pointe(cible.dt.hour)
    X["mois_sin"] = np.sin(2 * np.pi * cible.dt.month / 12)
    X["mois_cos"] = np.cos(2 * np.pi * cible.dt.month / 12)
    X["cible_harmattan"] = cible.dt.month.isin(MOIS_HARMATTAN).astype(int)
    X["jour_semaine"] = t.dt.day_of_week
    X["pointe"] = _est_pointe(t.dt.hour)
    for s in STATIONS_CONNUES:
        X[f"st_{s}"] = int(station == s)
    p = d["pm25"]
    for lag in (0, 1, 2, 3, 6, 12, 24):
        X[f"pm25_l{lag}"] = p.shift(lag)
    X["pm25_cible_m24"] = p.shift(24 - h) if h < 24 else p  # même heure, la veille de la cible
    for w in (3, 6, 24):
        X[f"pm25_m{w}"] = p.rolling(w).mean()
    X["pm25_max24"] = p.rolling(24).max()
    X["no2_l0"] = d["no2"]
    X["no2_l1"] = d["no2"].shift(1)
    X["pm10_l0"] = d["pm10"]
    X["temperature"] = d["temperature_c"]
    X["vent"] = d["vent_kmh"]
    X["vent_m6"] = d["vent_kmh"].rolling(6).mean()
    X.insert(0, "horodatage", t)
    return X


def colonnes_features(X: pd.DataFrame) -> list[str]:
    return [c for c in X.columns if c != "horodatage"]


def cibles(df: pd.DataFrame) -> pd.DataFrame:
    """Cibles décalées : pm25 à t+h et présence d'un pic dans ]t ; t+h]."""
    d = regulariser(df[["horodatage", "pm25", "pm10", "no2", "temperature_c", "vent_kmh"]].copy())
    Y = pd.DataFrame({"horodatage": d["horodatage"]})
    for h in HORIZONS:
        Y[f"pm25_h{h}"] = d["pm25"].shift(-h)
    for h in HORIZONS_PIC:
        futur_max = d["pm25"][::-1].rolling(h).max()[::-1].shift(-1)
        Y[f"pic_h{h}"] = (futur_max > SEUIL_PIC_MODELE).astype(float)
        Y.loc[futur_max.isna(), f"pic_h{h}"] = np.nan
    return Y
