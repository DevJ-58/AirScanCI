# AirScan CI : qualité de l'air à Abidjan (thème 39, APP L3 IGL, UIYA)

Plateforme web et mobile. Elle rend lisible la qualité de l'air de 4 stations d'Abidjan et prévoit les pics de PM2,5 grâce à un modèle d'apprentissage automatique.

**En ligne**
- Site web : https://airscan-web.onrender.com
- API : https://airscan-api.onrender.com/api/v1/ (documentation : https://airscan-api.onrender.com/docs)
- Base de données : Supabase (PostgreSQL, Europe)
- Application Android : APK généré par EAS Build (projet Expo `@devj_07/airscan-ci`)
- Espace administrateur : sur le site, maintenir **Ctrl**, taper la combinaison secrète (`ADMIN_SEQUENCE`), relâcher **Ctrl**.

Plan gratuit Render : l'API s'endort après 15 min d'inactivité ; ouvrir son adresse une minute avant une démonstration.

```
data/         jeu de données fourni + données nettoyées + journal des corrections
ia/           entraînement et évaluation du modèle (rapport + métriques + modèle joblib)
api/          API REST centrale FastAPI (Supabase PostgreSQL / SQLite en local) + tests
simulation/   rejeu temps réel de l'historique vers l'API
web/          application web React (carte, station, prévisions, tableau de bord, administration)
mobile/       application mobile React Native / Expo (Android)
render.yaml         déploiement Render (API + site web)
```

## Architecture

```
CSV historique ─┐                       ┌─> Application web (React, Leaflet, Recharts)
Rejeu temps réel ┼─> API REST FastAPI ──┤
Import CSV admin ┘   │  nettoyage        └─> Application mobile (Expo, cache hors ligne, notifications)
                     │  indice
                     │  modèle IA (scikit-learn) -> prévisions + probabilité de pic
                     │  alertes
                     v
              Supabase (PostgreSQL)
```

Toute écriture passe par l'API. Le web et le mobile n'accèdent jamais directement à la base (remarque eB34).

## 1. Lancer en local (5 minutes)

Prérequis : Python 3.13 (`py`), Node.js 20 ou plus.

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r api\requirements.txt
.\.venv\Scripts\python.exe ia\entrainement.py        # (facultatif) ré-entraîne le modèle, ~3 min
cd api ; ..\.venv\Scripts\python.exe seed.py --reinit   # crée la base locale SQLite
..\.venv\Scripts\python.exe -m uvicorn main:app --port 8000   # API -> http://127.0.0.1:8000/docs
```

Dans un deuxième terminal :

```powershell
cd web ; npm install ; npm run dev        # site -> http://localhost:5173
```

Dans un troisième terminal (simulation temps réel : 1 heure simulée toutes les 5 s) :

```powershell
.\.venv\Scripts\python.exe simulation\rejeu.py
```

Compte administrateur par défaut en local : défini par `ADMIN_EMAIL` et `ADMIN_PASSWORD` (voir `api/config.py` ou votre `.env`).

## 2. Brancher Supabase

1. Créer un projet sur supabase.com (région Europe).
2. *Project Settings → Database → Connection string → URI*, mode **Session pooler**. Copier l'URI en remplaçant `[YOUR-PASSWORD]`.
3. Copier `api/.env.example` en `api/.env` et remplir `DATABASE_URL`, `JWT_SECRET`, `SERVICE_API_KEY` et `ADMIN_PASSWORD`.
4. Charger la base distante : `cd api ; ..\.venv\Scripts\python.exe seed.py --reinit` (environ 1 à 2 min).
5. Relancer l'API : elle utilise maintenant Supabase.

Le schéma SQL équivalent est dans `api/schema.sql`. Le seed crée les tables automatiquement.

## 3. Mettre en ligne (Render, gratuit)

1. Pousser le dépôt sur GitHub.
2. Sur render.com : *New → Blueprint* puis choisir le dépôt. Render lit `render.yaml`.
3. Renseigner les variables :
   - API : `DATABASE_URL` (Supabase) et `SERVICE_API_KEY`.
   - Site : `VITE_API_URL` = URL de l'API (par exemple `https://airscan-api.onrender.com`).
4. Lancer la simulation vers l'API en ligne :
   `.\.venv\Scripts\python.exe simulation\rejeu.py --api https://airscan-api.onrender.com --cle VOTRE_CLE`

Le plan gratuit de Render met l'API en veille : ouvrez `/api/v1/` une minute avant la soutenance pour la réveiller.

## 4. Application mobile

```powershell
cd mobile
"EXPO_PUBLIC_API_URL=https://airscan-api.onrender.com" | Out-File -Encoding utf8 .env
npx expo start            # scanner le QR code avec Expo Go (Android)
```

En local, utilisez l'IP du PC sur le Wi-Fi à la place de l'URL Render (`ipconfig`) : `EXPO_PUBLIC_API_URL=http://192.168.x.x:8000`, et lancez l'API avec `--host 0.0.0.0`.

Pour générer l'APK : `npm i -g eas-cli ; eas login ; eas build -p android --profile preview` (compte Expo gratuit requis).

## 5. Scénario de démonstration (de la mesure à l'alerte)

1. Ouvrir le site : la carte montre les 4 stations colorées avec leur indice.
2. Lancer `rejeu.py` : les valeurs changent toutes les 5 s sans recharger la page.
3. Injecter un pic : `rejeu.py --pic Koumassi`. Une alerte « Très mauvais » apparaît sur le site (bandeau) et sur le mobile (notification si Koumassi est la station favorite).
4. Ouvrir Prévisions : courbe prévue et mesurée, probabilité de pic.
5. Ouvrir Tableau de bord : indicateurs, comparaison des stations, performance du modèle.
6. Ouvrir Administration : import d'un CSV avec erreurs (rapport accepté / corrigé / rejeté), seuils, journal.

## 6. Tests de recette automatisés

```powershell
cd api ; ..\.venv\Scripts\python.exe -m pytest -q
```

Ils couvrent les scénarios 1, 2, 3, 5, 6, 7 et 8 du Tableau 27, ainsi que le nettoyage, le tableau de bord et l'enregistrement des appareils. Lancez-les sur une base locale de test, car ils ajoutent des mesures.

## 7. Résultats du modèle (test sur janvier à septembre 2026)

Le détail est dans `ia/rapport_evaluation.md`.

- **Régression PM2,5** : le gradient boosting atteint un RMSE d'environ 6,08 µg/m³. La moyenne saisonnière fait environ 6,09 et la persistance 11,2 (à +1 h). Le modèle bat à peine la référence saisonnière, car les données sont très régulières (profil en créneaux). C'est le résultat anticipé au §5.4 du cahier des charges.
- **Pic dans les 6 h** : précision 0,96, rappel 0,78. L'objectif (rappel ≥ 0,70 et précision ≥ 0,60) est atteint.
- **Pic dans les 24 h** : précision 0,89, rappel 0,97.

## 8. Corrections du cahier des charges intégrées au code

| Remarque | Correction |
|---|---|
| eB25 | Dépassements OMS calculés sur moyennes **journalières** (tableau de bord) |
| eB26, eB28 | Alertes et notifications traitées comme essentielles ; entité `appareils` + `POST /appareils` |
| eB27 | Coordonnées des stations chargées par le seed ; gestion des stations dans l'administration |
| eB30 | Bornes de l'indice sans chevauchement : ]a ; b] |
| eB31 | Seuil de pic figé pour le modèle (75) ; seuil d'alerte réglable séparément |
| eB32 | Alerte observée à partir de « Mauvais » (réglable), uniquement au changement de catégorie |
| eB34 | Toute ingestion passe par l'API (rejeu, import, POST /mesures) |
| eB36 | Tables `journal_corrections`, `imports`, `appareils` |
| eB37 | Endpoints ajoutés : stations (POST, PUT, DELETE), paramètres, qualité des données, recalcul, export, appareils |
| eB38 | Route `/stations/{id}/indice` (en français) |
| eB39 | Accès « Service » = clé `X-API-Key` (`SERVICE_API_KEY`) |
| eB40 | Seuil de notification personnel sur le mobile, stocké avec l'appareil |
| eB47 | Mise à jour sans rechargement de page (interrogation périodique) |

## Crédits

Photo de la page d’accueil : *Le Plateau depuis le pont Alassane-Ouattara*, Edison McCullen, licence CC BY 4.0, via Wikimedia Commons.
