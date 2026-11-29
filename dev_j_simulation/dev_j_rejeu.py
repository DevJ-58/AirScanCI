"""Simulation du temps réel (BF-17, OS6) : rejoue le fichier historique heure par heure vers l'API.

Chaque « heure simulée » envoie les mesures des 4 stations à POST /api/v1/mesures (clé de service),
ce qui déclenche nettoyage, indice, prévisions et alertes, comme une vraie station.

Exemples :
  .venv\\Scripts\\python.exe dev_j_simulation\\dev_j_rejeu.py                       # 1 heure simulée toutes les 5 s
  .venv\\Scripts\\python.exe dev_j_simulation\\dev_j_rejeu.py --intervalle 2 --heures 24
  .venv\\Scripts\\python.exe dev_j_simulation\\dev_j_rejeu.py --api https://mon-api.onrender.com --cle MA_CLE
  .venv\\Scripts\\python.exe dev_j_simulation\\dev_j_rejeu.py --pic Koumassi        # injecte un pic (scénario de recette n° 6)
"""
from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

import httpx
import pandas as pd

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE / "dev_j_api"))
from dev_j_config import SERVICE_API_KEY  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description="Rejeu temps réel AirScan CI")
    ap.add_argument("--api", default=os.getenv("API_URL", "http://127.0.0.1:8000"))
    ap.add_argument("--cle", default=SERVICE_API_KEY)
    ap.add_argument("--intervalle", type=float, default=5.0, help="secondes réelles par heure simulée")
    ap.add_argument("--heures", type=int, default=0, help="nombre d'heures à rejouer (0 = jusqu'à la fin du fichier)")
    ap.add_argument("--pic", help="nom de station : injecte une heure de forte pollution juste après la dernière mesure")
    a = ap.parse_args()
    base = a.api.rstrip("/") + "/api/v1"
    client = httpx.Client(timeout=60, headers={"X-API-Key": a.cle})

    etat = client.get(base + "/").json()
    courant = pd.Timestamp(etat["horloge_simulee"]) if etat.get("horloge_simulee") else None
    print(f"API : {a.api} | horloge simulée actuelle : {courant} | modèle : {etat.get('version_modele')}")

    if a.pic:
        t = (courant or pd.Timestamp.now().floor("h")) + pd.Timedelta(hours=1)
        r = client.post(base + "/mesures", json={"station": a.pic, "horodatage": t.isoformat(), "pm25": 96.0, "pm10": 150.0,
                                                 "no2": 58.0, "temperature_c": 29.0, "vent_kmh": 2.5})
        print(r.status_code, r.json())
        return

    df = pd.read_csv(RACINE / "dev_j_data" / "39_environnement_qualite_air.csv", encoding="utf-8-sig", parse_dates=["horodatage"])
    if courant is not None:
        # >= : l'heure courante est renvoyée (mise à jour idempotente) au cas où une station n'aurait pas encore reçu sa mesure
        df = df[df["horodatage"] >= courant]
    heures = sorted(df["horodatage"].unique())
    if a.heures:
        heures = heures[: a.heures]
    if not heures:
        print("Rien à rejouer : la base contient déjà tout le fichier.")
        return
    print(f"{len(heures)} heures à rejouer ({pd.Timestamp(heures[0])} -> {pd.Timestamp(heures[-1])}), une toutes les {a.intervalle} s. Ctrl+C pour arrêter.")
    for h in heures:
        lot = df[df["horodatage"] == h]
        corps = [{**r, "horodatage": pd.Timestamp(r["horodatage"]).isoformat()} for r in lot.to_dict("records")]
        t0 = time.time()
        r = client.post(base + "/mesures", json=corps)
        if r.status_code != 200:
            print("Erreur", r.status_code, r.text[:300])
            time.sleep(a.intervalle)
            continue
        resume = " | ".join(f"{x.get('station', '?')[:10]}: {x.get('categorie') or x.get('motif')}" for x in r.json())
        alertes = [m for x in r.json() for m in x.get("alertes_creees", [])]
        print(f"{pd.Timestamp(h)}  {resume}" + (f"\n   ALERTE(S) : {' / '.join(alertes)}" if alertes else ""))
        time.sleep(max(0.0, a.intervalle - (time.time() - t0)))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nSimulation arrêtée.")
