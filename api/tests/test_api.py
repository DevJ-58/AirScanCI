"""Tests de recette automatisés de l'API (scénarios du Tableau 27). Base locale SQLite seedée requise.

Usage : cd api ; ..\\.venv\\Scripts\\python.exe -m pytest tests -q
"""
import io
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient  # noqa: E402

from config import ADMIN_EMAIL, ADMIN_PASSWORD, SERVICE_API_KEY  # noqa: E402
from indice import calculer_indice  # noqa: E402
from main import app  # noqa: E402
from nettoyage import valider_mesure  # noqa: E402

c = TestClient(app)
P = "/api/v1"


def jeton():
    r = c.post(P + "/auth/login", json={"email": ADMIN_EMAIL, "mot_de_passe": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_1_stations_carte():
    r = c.get(P + "/stations")
    assert r.status_code == 200
    st = r.json()
    assert len(st) == 4
    for s in st:
        assert s["latitude"] and s["longitude"]
        assert s["derniere_mesure"]["categorie"]["couleur"].startswith("#")
        assert s["derniere_mesure"]["categorie"]["libelle"]  # jamais la seule couleur


def test_2_historique_7j_rapide():
    sid = c.get(P + "/stations").json()[0]["id"]
    t0 = time.time()
    r = c.get(P + f"/stations/{sid}/mesures", params={"pas": "heure"})
    assert r.status_code == 200
    assert time.time() - t0 < 3
    assert 160 <= len(r.json()["series"]) <= 170
    assert {"pm25", "pm10", "no2"} <= set(r.json()["series"][0])


def test_3_grille_indice():
    cas = [(10, "bon"), (15, "bon"), (15.1, "moyen"), (35, "moyen"), (40, "degrade"), (60, "mauvais"), (75, "mauvais"), (80, "tres_mauvais")]
    for pm25, attendu in cas:
        assert calculer_indice(pm25, pm25, 1)["categorie"] == attendu, pm25
    # indice global = polluant le plus défavorable
    assert calculer_indice(10, 200, 5)["categorie"] == "tres_mauvais"


def test_5_previsions():
    sid = c.get(P + "/stations").json()[0]["id"]
    r = c.get(P + "/previsions", params={"station_id": sid})
    assert r.status_code == 200
    d = r.json()
    assert {p["horizon_h"] for p in d["previsions"]} == {1, 6, 24}
    assert any(p["probabilite_pic"] is not None for p in d["previsions"])
    assert len(d["historique"]) > 24


def test_6_alerte_sur_depassement():
    st = {s["nom"]: s for s in c.get(P + "/stations").json()}["Cocody Riviera"]
    t = c.get(P + "/").json()["horloge_simulee"]
    import pandas as pd
    h = (pd.Timestamp(t) + pd.Timedelta(hours=1)).isoformat()
    r = c.post(P + "/mesures", headers={"X-API-Key": SERVICE_API_KEY},
               json={"station": "Cocody Riviera", "horodatage": h, "pm25": 95, "pm10": 140, "no2": 50, "temperature_c": 28, "vent_kmh": 3})
    assert r.status_code == 200, r.text
    assert r.json()["categorie"] == "tres_mauvais"
    actives = c.get(P + "/alertes", params={"actives": True, "station_id": st["id"]}).json()
    assert any(a["type"] == "observee" and a["niveau"] == "tres_mauvais" for a in actives)
    # pas de répétition : même catégorie l'heure suivante -> pas de nouvelle alerte observée
    h2 = (pd.Timestamp(h) + pd.Timedelta(hours=1)).isoformat()
    r2 = c.post(P + "/mesures", headers={"X-API-Key": SERVICE_API_KEY},
                json={"station": "Cocody Riviera", "horodatage": h2, "pm25": 92, "pm10": 130, "no2": 48, "temperature_c": 28, "vent_kmh": 3})
    assert not any("très mauvais" in m.lower() for m in r2.json()["alertes_creees"])


def test_7_import_csv_avec_erreurs():
    csv = ("horodatage,station,pm25,pm10,no2,temperature_c,vent_kmh\n"
           "2030-01-01 00:00:00,Plateau,20,30,10,27,5\n"        # acceptée
           "2030-01-01 01:00:00,Plateau,20,-3,10,27,5\n"        # corrigée (PM10 négatif)
           "2030-01-01 02:00:00,Plateau,abc,30,10,27,5\n"       # rejetée
           "2030-01-01 03:00:00,Inconnue,20,30,10,27,5\n")      # rejetée (station)
    r = c.post(P + "/import", headers=jeton(), files={"fichier": ("test.csv", io.BytesIO(csv.encode()), "text/csv")})
    assert r.status_code == 200, r.text
    d = r.json()
    assert (d["acceptees"], d["corrigees"], d["rejetees"]) == (1, 1, 2)


def test_8_admin_sans_connexion_refuse():
    assert c.post(P + "/import", files={"fichier": ("x.csv", b"a", "text/csv")}).status_code == 401
    assert c.put(P + "/parametres", json=[]).status_code == 401
    assert c.post(P + "/mesures", json={}).status_code in (401, 422)
    assert c.post(P + "/auth/login", json={"email": ADMIN_EMAIL, "mot_de_passe": "faux"}).status_code == 401


def test_combinaison_admin():
    from config import ADMIN_SEQUENCE
    assert c.post(P + "/acces-admin", json={"sequence": "mauvais"}).json() == {"acces": False}
    assert c.post(P + "/acces-admin", json={"sequence": ADMIN_SEQUENCE.upper()}).json() == {"acces": True}


def test_nettoyage_unitaire():
    m, corr, motif = valider_mesure({"horodatage": "2026-01-01 10:00", "station": "Plateau", "pm25": 30, "pm10": 20, "no2": 10,
                                     "temperature_c": 28, "vent_kmh": 5})
    assert m["pm10"] == 30 and m["drapeau_qualite"] == "corrige" and corr
    assert valider_mesure({"horodatage": "x", "station": "Plateau"})[0] is None


def test_stats_resume():
    r = c.get(P + "/stats/resume")
    assert r.status_code == 200
    d = r.json()
    for k in ("qualite_actuelle", "moyenne_24h", "depassements_oms_jours_pct", "pics_par_mois", "profil_horaire",
              "evolution_mensuelle", "classement", "qualite_donnees", "performance_modele"):
        assert d[k], k


def test_appareil_et_alertes_mobile():
    sid = c.get(P + "/stations").json()[0]["id"]
    r = c.post(P + "/appareils", json={"identifiant": "test-appareil-0001", "station_favorite_id": sid, "seuil_notification": "degrade"})
    assert r.status_code == 200
    assert c.get(P + "/appareils/test-appareil-0001/alertes").status_code == 200


def test_simulation_pic_et_retour_au_calme():
    h = jeton()
    sid = c.get(P + "/stations").json()[0]["id"]
    assert c.post(P + "/simulation/pic", json={"station_ids": [sid], "scenario": "tres_mauvais"}).status_code == 401
    r = c.post(P + "/simulation/pic", json={"station_ids": [sid], "scenario": "tres_mauvais"}, headers=h)
    assert r.status_code == 200, r.text
    res = r.json()["resultats"][0]
    assert res["statut"] in ("acceptee", "corrigee")
    assert res["categorie"] == "tres_mauvais"
    assert c.get(P + f"/stations/{sid}").json()["derniere_mesure"]["categorie"]["code"] == "tres_mauvais"
    r = c.post(P + "/simulation/pic", json={"station_ids": [sid], "scenario": "calme"}, headers=h)
    assert r.json()["resultats"][0]["categorie"] == "bon"
