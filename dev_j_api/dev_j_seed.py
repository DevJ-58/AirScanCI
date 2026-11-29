"""Initialise la base (locale ou Supabase) : tables, paramètres, admin, stations, historique nettoyé, prévisions.

Usage : .venv\\Scripts\\python.exe dev_j_api\\dev_j_seed.py [--reinit]
  --reinit : supprime et recrée toutes les tables.
L'historique est chargé jusqu'à DATE_COUPURE_SEED ; la suite sert au rejeu temps réel (dev_j_simulation).
"""
from __future__ import annotations

import sys
import time

import bcrypt
import pandas as pd
from sqlalchemy import func, insert, select

from dev_j_config import ADMIN_EMAIL, ADMIN_PASSWORD, DATABASE_URL, DATE_COUPURE_SEED, RACINE_PROJET
from dev_j_db import (Base, JournalCorrection, Mesure, Parametre, PARAMETRES_DEFAUT, SessionLocal, Station, Utilisateur,
                      engine)
from dev_j_nettoyage import nettoyer_lot
from dev_j_service import lignes_mesures_vectorisees, rafraichir_station

# Coordonnées approximatives (absentes du fichier fourni, cf. remarque eB27).
STATIONS = [
    ("Plateau", "Plateau", 5.3236, -4.0198),
    ("Cocody Riviera", "Cocody", 5.3602, -3.9606),
    ("Koumassi", "Koumassi", 5.2978, -3.9487),
    ("Yopougon zone industrielle", "Yopougon", 5.3567, -4.0955),
]


def main(reinit: bool):
    t0 = time.time()
    print("Base :", DATABASE_URL.split("@")[-1])
    if reinit:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        for cle, (val, desc) in PARAMETRES_DEFAUT.items():
            if not s.get(Parametre, cle):
                s.add(Parametre(cle=cle, valeur=val, description=desc))
        if not s.scalar(select(Utilisateur).where(Utilisateur.email == ADMIN_EMAIL)):
            s.add(Utilisateur(email=ADMIN_EMAIL, role="admin",
                              mot_de_passe_hache=bcrypt.hashpw(ADMIN_PASSWORD.encode(), bcrypt.gensalt()).decode()))
        for nom, commune, lat, lon in STATIONS:
            if not s.scalar(select(Station).where(Station.nom == nom)):
                s.add(Station(nom=nom, commune=commune, latitude=lat, longitude=lon, active=True))
        s.commit()
        ids = {st.nom: st.id for st in s.scalars(select(Station))}

        if s.scalar(select(func.count(Mesure.id))):
            print("Mesures déjà présentes : chargement ignoré (utiliser --reinit pour repartir de zéro).")
        else:
            brut = pd.read_csv(RACINE_PROJET / "dev_j_data" / "39_environnement_qualite_air.csv", encoding="utf-8-sig")
            propre, journal, _ = nettoyer_lot(brut)
            coupure = pd.Timestamp(DATE_COUPURE_SEED)
            propre = propre[propre["horodatage"] <= coupure]
            lignes = lignes_mesures_vectorisees(propre, ids, "historique")
            for i in range(0, len(lignes), 5000):
                s.execute(insert(Mesure), lignes[i:i + 5000])
                s.commit()
                print(f"  mesures : {min(i + 5000, len(lignes))}/{len(lignes)}")
            j = [{"station_id": ids[e["station"]], "horodatage": pd.Timestamp(e["horodatage"]).to_pydatetime(), "champ": e["champ"],
                  "ancienne_valeur": e["ancienne"], "nouvelle_valeur": e["nouvelle"], "motif": e["motif"], "source": "import_initial"}
                 for e in journal if pd.Timestamp(e["horodatage"]) <= coupure]
            if j:
                s.execute(insert(JournalCorrection), j)
            s.commit()
            print(f"  {len(lignes)} mesures et {len(j)} corrections enregistrées")

        for st in s.scalars(select(Station)).all():
            rafraichir_station(s, st, retro_h=72)
            print(f"  prévisions calculées : {st.nom}")
    print(f"Terminé en {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main("--reinit" in sys.argv)
