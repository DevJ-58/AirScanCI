"""Entraînement et évaluation du module d'IA (§5 du cahier des charges).

Usage : .venv\\Scripts\\python.exe dev_j_ia\\dev_j_entrainement.py

Produit :
- dev_j_data/dev_j_mesures_nettoyees.csv et dev_j_data/dev_j_journal_corrections.csv
- dev_j_ia/modeles/dev_j_modele.joblib     (modèles déployés, ré-entraînés sur toute la période)
- dev_j_ia/modeles/dev_j_metriques.json    (évaluation honnête : apprentissage 2025, test 2026)
- dev_j_ia/dev_j_rapport_evaluation.md
"""
from __future__ import annotations

import json
import sys
import time
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import (average_precision_score, confusion_matrix, f1_score, mean_absolute_error,
                             mean_squared_error, precision_score, r2_score, recall_score)
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE / "dev_j_api"))
from dev_j_features import (HORIZONS, HORIZONS_PIC, SEUIL_PIC_MODELE, STATIONS_CONNUES, cibles,  # noqa: E402
                            colonnes_features, construire_features)
from dev_j_nettoyage import nettoyer_lot  # noqa: E402

DATA = RACINE / "dev_j_data"
MODELES = RACINE / "dev_j_ia" / "modeles"
DEBUT_TEST = pd.Timestamp("2026-01-01")
VERSION = "v1.0-" + datetime.now().strftime("%Y%m%d")


def charger_et_nettoyer() -> pd.DataFrame:
    brut = pd.read_csv(DATA / "39_environnement_qualite_air.csv", encoding="utf-8-sig")
    propre, journal, rejets = nettoyer_lot(brut)
    propre.to_csv(DATA / "dev_j_mesures_nettoyees.csv", index=False)
    pd.DataFrame(journal).to_csv(DATA / "dev_j_journal_corrections.csv", index=False)
    print(f"Nettoyage : {len(brut)} lignes, {len(propre)} conservées, {len(journal)} corrections, {len(rejets)} rejets")
    print(propre["drapeau_qualite"].value_counts().to_dict())
    return propre


def jeu(propre: pd.DataFrame, h: int) -> tuple[pd.DataFrame, list[str]]:
    morceaux, cols = [], None
    for station, d in propre.groupby("station"):
        X = construire_features(d, station, h)
        cols = colonnes_features(X)
        Y = cibles(d)[["horodatage", f"pm25_h{h}"] + ([f"pic_h{h}"] if h in HORIZONS_PIC else [])]
        m = X.merge(Y, on="horodatage")
        m["station"] = station
        morceaux.append(m)
    return pd.concat(morceaux, ignore_index=True).dropna(), cols


def metr_reg(y, p) -> dict:
    return {"mae": round(float(mean_absolute_error(y, p)), 3), "rmse": round(float(np.sqrt(mean_squared_error(y, p))), 3),
            "r2": round(float(r2_score(y, p)), 4)}


def metr_clf(y, proba, seuil) -> dict:
    pred = (proba >= seuil).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    return {"seuil_decision": round(float(seuil), 3), "precision": round(float(precision_score(y, pred, zero_division=0)), 4),
            "rappel": round(float(recall_score(y, pred, zero_division=0)), 4), "f1": round(float(f1_score(y, pred, zero_division=0)), 4),
            "auc_pr": round(float(average_precision_score(y, proba)), 4), "matrice": {"vn": int(tn), "fp": int(fp), "fn": int(fn), "vp": int(tp)},
            "prevalence": round(float(np.mean(y)), 4)}


def moyenne_saisonniere(train: pd.DataFrame, test: pd.DataFrame, h: int) -> np.ndarray:
    def cle(df):
        c = df["horodatage"] + pd.Timedelta(hours=h)
        return pd.DataFrame({"station": df["station"].values, "heure": c.dt.hour.values, "mois": c.dt.month.values})
    ktr = cle(train)
    ktr["y"] = train[f"pm25_h{h}"].values
    table = ktr.groupby(["station", "heure", "mois"])["y"].mean()
    par_station = ktr.groupby(["station", "heure"])["y"].mean()
    kte = cle(test)
    vals = []
    for s, hr, mo in kte.itertuples(index=False):
        v = table.get((s, hr, mo))
        vals.append(v if v is not None and not np.isnan(v) else par_station.get((s, hr), np.nan))
    return np.array(vals, dtype=float)


def regler_hgb(Xtr, ytr) -> dict:
    grille = [{"learning_rate": lr, "max_leaf_nodes": ml} for lr in (0.05, 0.1) for ml in (31, 63)]
    meilleur, score = grille[0], np.inf
    for params in grille:
        erreurs = []
        for i_tr, i_va in TimeSeriesSplit(n_splits=3).split(Xtr):
            m = HistGradientBoostingRegressor(max_iter=300, random_state=0, **params).fit(Xtr.iloc[i_tr], ytr.iloc[i_tr])
            erreurs.append(np.sqrt(mean_squared_error(ytr.iloc[i_va], m.predict(Xtr.iloc[i_va]))))
        if np.mean(erreurs) < score:
            meilleur, score = params, float(np.mean(erreurs))
    return meilleur


def choisir_seuil(y, proba, rappel_min=0.70) -> float:
    """Seuil qui maximise la précision tout en gardant un rappel >= rappel_min (sinon meilleur F1)."""
    meilleur, best_f1 = 0.5, -1
    candidats = []
    for s in np.linspace(0.05, 0.95, 91):
        pred = proba >= s
        r = recall_score(y, pred, zero_division=0)
        p = precision_score(y, pred, zero_division=0)
        f = f1_score(y, pred, zero_division=0)
        if r >= rappel_min:
            candidats.append((p, s))
        if f > best_f1:
            meilleur, best_f1 = s, f
    return max(candidats)[1] if candidats else meilleur


def main():
    t0 = time.time()
    MODELES.mkdir(parents=True, exist_ok=True)
    propre = charger_et_nettoyer()
    metriques = {"version": VERSION, "date": datetime.now().isoformat(timespec="seconds"),
                 "decoupage": {"apprentissage": "2025-01-01 -> 2025-12-31", "test": "2026-01-01 -> 2026-09-30"},
                 "seuil_pic": SEUIL_PIC_MODELE, "regression": {}, "classification": {}, "par_station": {}, "importance": {}}
    deploye = {"version": VERSION, "seuil_pic": SEUIL_PIC_MODELE, "regresseurs": {}, "classifieurs": {}, "seuils_decision": {},
               "features": None, "stations": STATIONS_CONNUES}

    for h in HORIZONS:
        df, cols = jeu(propre, h)
        deploye["features"] = cols if deploye["features"] is None else deploye["features"]
        # Pas de fuite : en apprentissage, la cible doit aussi être antérieure au début du test.
        train = df[df["horodatage"] + pd.Timedelta(hours=h) < DEBUT_TEST]
        test = df[df["horodatage"] >= DEBUT_TEST]
        Xtr, ytr, Xte, yte = train[cols], train[f"pm25_h{h}"], test[cols], test[f"pm25_h{h}"]
        res = {"persistance": metr_reg(yte, test["pm25_l0"]),
               "moyenne_saisonniere": metr_reg(yte, moyenne_saisonniere(train, test, h))}
        ridge = make_pipeline(StandardScaler(), Ridge(alpha=1.0)).fit(Xtr, ytr)
        res["ridge"] = metr_reg(yte, ridge.predict(Xte))
        rf = RandomForestRegressor(n_estimators=120, max_depth=14, min_samples_leaf=5, n_jobs=-1, random_state=0).fit(Xtr, ytr)
        res["foret_aleatoire"] = metr_reg(yte, rf.predict(Xte))
        params = regler_hgb(Xtr, ytr)
        hgb = HistGradientBoostingRegressor(max_iter=300, random_state=0, **params).fit(Xtr, ytr)
        p_hgb = hgb.predict(Xte)
        res["gradient_boosting"] = {**metr_reg(yte, p_hgb), "hyperparametres": params}
        metriques["regression"][f"h{h}"] = res
        metriques["par_station"][f"h{h}"] = {
            s: metr_reg(yte[test["station"] == s], p_hgb[(test["station"] == s).values]) for s in STATIONS_CONNUES}
        imp = pd.Series(rf.feature_importances_, index=cols).sort_values(ascending=False).head(10)
        metriques["importance"][f"h{h}"] = {k: round(float(v), 4) for k, v in imp.items()}
        print(f"h={h:>2} | " + " | ".join(f"{k}: RMSE {v['rmse']}" for k, v in res.items()))
        # Modèle déployé : mêmes hyperparamètres, ré-entraîné sur toute la période disponible.
        deploye["regresseurs"][h] = HistGradientBoostingRegressor(max_iter=300, random_state=0, **params).fit(df[cols], df[f"pm25_h{h}"])

        if h in HORIZONS_PIC:
            ytr_c, yte_c = train[f"pic_h{h}"].astype(int), test[f"pic_h{h}"].astype(int)
            # Validation interne : 2 derniers mois de 2025 pour fixer le seuil de décision.
            fin_app = train["horodatage"] < pd.Timestamp("2025-11-01")
            clf_v = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, class_weight="balanced", random_state=0)
            clf_v.fit(Xtr[fin_app], ytr_c[fin_app])
            seuil = choisir_seuil(ytr_c[~fin_app], clf_v.predict_proba(Xtr[~fin_app])[:, 1])
            clf = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, class_weight="balanced", random_state=0).fit(Xtr, ytr_c)
            proba = clf.predict_proba(Xte)[:, 1]
            # Référence : seuil appliqué à la prévision de régression (max non dispo -> valeur prévue à t+h)
            p_reg = np.clip((p_hgb - 40) / 70, 0, 1)
            metriques["classification"][f"h{h}"] = {
                "classifieur_dedie": metr_clf(yte_c, proba, seuil),
                "seuil_sur_regression": metr_clf(yte_c, p_reg, (SEUIL_PIC_MODELE - 40) / 70),
                "persistance": metr_clf(yte_c, (test["pm25_max24"] > SEUIL_PIC_MODELE).astype(float).values, 0.5),
            }
            c = metriques["classification"][f"h{h}"]["classifieur_dedie"]
            print(f"   pic {h} h : précision {c['precision']}, rappel {c['rappel']}, F1 {c['f1']}, AUC-PR {c['auc_pr']} (seuil {seuil:.2f})")
            deploye["classifieurs"][h] = HistGradientBoostingClassifier(
                max_iter=300, learning_rate=0.05, class_weight="balanced", random_state=0).fit(df[cols], df[f"pic_h{h}"].astype(int))
            deploye["seuils_decision"][h] = float(seuil)

    joblib.dump(deploye, MODELES / "dev_j_modele.joblib", compress=3)
    (MODELES / "dev_j_metriques.json").write_text(json.dumps(metriques, indent=2, ensure_ascii=False), encoding="utf-8")
    ecrire_rapport(metriques)
    print(f"Terminé en {time.time() - t0:.0f} s -> {MODELES / 'dev_j_modele.joblib'}")


def ecrire_rapport(m: dict):
    l = [f"# Rapport d'évaluation du modèle {m['version']}", "",
         f"Apprentissage : {m['decoupage']['apprentissage']} ; test : {m['decoupage']['test']} (découpage chronologique, aucun mélange).", "",
         "## Tâche A : régression de PM2,5", "", "| Horizon | Modèle | MAE | RMSE | R² |", "|---|---|---|---|---|"]
    for h, res in m["regression"].items():
        for nom, v in res.items():
            l.append(f"| {h} | {nom} | {v['mae']} | {v['rmse']} | {v['r2']} |")
    l += ["", "## Tâche B : probabilité de pic (PM2,5 > 75 µg/m³)", "", "| Fenêtre | Approche | Précision | Rappel | F1 | AUC-PR |", "|---|---|---|---|---|---|"]
    for h, res in m["classification"].items():
        for nom, v in res.items():
            l.append(f"| {h} | {nom} | {v['precision']} | {v['rappel']} | {v['f1']} | {v['auc_pr']} |")
    l += ["", "## Variables les plus importantes (forêt aléatoire)", ""]
    for h, imp in m["importance"].items():
        l.append(f"- **{h}** : " + ", ".join(f"{k} ({v})" for k, v in imp.items()))
    l += ["", "Critères de réussite (Tableau 17) : RMSE du modèle principal < RMSE de la moyenne saisonnière ; rappel des pics ≥ 70 % avec précision ≥ 60 %."]
    (RACINE / "dev_j_ia" / "dev_j_rapport_evaluation.md").write_text("\n".join(l), encoding="utf-8")


if __name__ == "__main__":
    main()
