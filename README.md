# AirScan CI : qualitÃ© de l'air Ã  Abidjan (thÃ¨me 39, APP L3 IGL, UIYA)

Plateforme web et mobile. Elle rend lisible la qualitÃ© de l'air de 4 stations d'Abidjan et prÃ©voit les pics de PM2,5 grÃ¢ce Ã  un modÃ¨le d'apprentissage automatique.

**En ligne**
- Site web : https://airscan-web.onrender.com
- API : https://airscan-api.onrender.com/api/v1/ (documentation : https://airscan-api.onrender.com/docs)
- Base de donnÃ©es : Supabase (PostgreSQL, Europe)
- Espace administrateur : sur le site, maintenir **Ctrl**, taper la combinaison secrÃ¨te (`ADMIN_SEQUENCE`), relÃ¢cher **Ctrl**.

Plan gratuit Render : l'API s'endort aprÃ¨s 15 min d'inactivitÃ© ; ouvrir son adresse une minute avant une dÃ©monstration.

```
data/         jeu de donnÃ©es fourni + donnÃ©es nettoyÃ©es + journal des corrections
ia/           entraÃ®nement et Ã©valuation du modÃ¨le (rapport + mÃ©triques + modÃ¨le joblib)
api/          API REST centrale FastAPI (Supabase PostgreSQL / SQLite en local) + tests
simulation/   rejeu temps rÃ©el de l'historique vers l'API
web/          application web React (carte, station, prÃ©visions, tableau de bord, administration)
mobile/       application mobile React Native / Expo (Android)
render.yaml         dÃ©ploiement Render (API + site web)
```

## Architecture

```
CSV historique â”€â”                       â”Œâ”€> Application web (React, Leaflet, Recharts)
Rejeu temps rÃ©el â”¼â”€> API REST FastAPI â”€â”€â”¤
Import CSV admin â”˜   â”‚  nettoyage        â””â”€> Application mobile (Expo, cache hors ligne, notifications)
                     â”‚  indice
                     â”‚  modÃ¨le IA (scikit-learn) -> prÃ©visions + probabilitÃ© de pic
                     â”‚  alertes
                     v
              Supabase (PostgreSQL)
```

Toute Ã©criture passe par l'API. Le web et le mobile n'accÃ¨dent jamais directement Ã  la base (remarque eB34).

## 1. Lancer en local (5 minutes)

PrÃ©requis : Python 3.13 (`py`), Node.js 20 ou plus.

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r api\requirements.txt
.\.venv\Scripts\python.exe ia\entrainement.py        # (facultatif) rÃ©-entraÃ®ne le modÃ¨le, ~3 min
cd api ; ..\.venv\Scripts\python.exe seed.py --reinit   # crÃ©e la base locale SQLite
..\.venv\Scripts\python.exe -m uvicorn main:app --port 8000   # API -> http://127.0.0.1:8000/docs
```

Dans un deuxiÃ¨me terminal :

```powershell
cd web ; npm install ; npm run dev        # site -> http://localhost:5173
```

Dans un troisiÃ¨me terminal (simulation temps rÃ©el : 1 heure simulÃ©e toutes les 5 s) :

```powershell
.\.venv\Scripts\python.exe simulation\rejeu.py
```

Compte administrateur par dÃ©faut en local : dÃ©fini par `ADMIN_EMAIL` et `ADMIN_PASSWORD` (voir `api/config.py` ou votre `.env`).

## 2. Brancher Supabase

1. CrÃ©er un projet sur supabase.com (rÃ©gion Europe).
2. *Project Settings â†’ Database â†’ Connection string â†’ URI*, mode **Session pooler**. Copier l'URI en remplaÃ§ant `[YOUR-PASSWORD]`.
3. Copier `api/.env.example` en `api/.env` et remplir `DATABASE_URL`, `JWT_SECRET`, `SERVICE_API_KEY` et `ADMIN_PASSWORD`.
4. Charger la base distante : `cd api ; ..\.venv\Scripts\python.exe seed.py --reinit` (environ 1 Ã  2 min).
5. Relancer l'API : elle utilise maintenant Supabase.

Le schÃ©ma SQL Ã©quivalent est dans `api/schema.sql`. Le seed crÃ©e les tables automatiquement.

## 3. Mettre en ligne (Render, gratuit)

1. Pousser le dÃ©pÃ´t sur GitHub.
2. Sur render.com : *New â†’ Blueprint* puis choisir le dÃ©pÃ´t. Render lit `render.yaml`.
3. Renseigner les variables :
   - API : `DATABASE_URL` (Supabase) et `SERVICE_API_KEY`.
   - Site : `VITE_API_URL` = URL de l'API (par exemple `https://airscan-api.onrender.com`).
4. Lancer la simulation vers l'API en ligne :
   `.\.venv\Scripts\python.exe simulation\rejeu.py --api https://airscan-api.onrender.com --cle VOTRE_CLE`

Le plan gratuit de Render met l'API en veille : ouvrez `/api/v1/` une minute avant la soutenance pour la rÃ©veiller.

## 4. Application mobile

```powershell
cd mobile
"EXPO_PUBLIC_API_URL=https://airscan-api.onrender.com" | Out-File -Encoding utf8 .env
npx expo start            # scanner le QR code avec Expo Go (Android)
```

En local, utilisez l'IP du PC sur le Wi-Fi Ã  la place de l'URL Render (`ipconfig`) : `EXPO_PUBLIC_API_URL=http://192.168.x.x:8000`, et lancez l'API avec `--host 0.0.0.0`.

Pour gÃ©nÃ©rer l'APK : `npm i -g eas-cli ; eas login ; eas build -p android --profile preview` (compte Expo gratuit requis).

## 5. ScÃ©nario de dÃ©monstration (de la mesure Ã  l'alerte)

1. Ouvrir le site : la carte montre les 4 stations colorÃ©es avec leur indice.
2. Lancer `rejeu.py` : les valeurs changent toutes les 5 s sans recharger la page.
3. Injecter un pic : `rejeu.py --pic Koumassi`. Une alerte Â« TrÃ¨s mauvais Â» apparaÃ®t sur le site (bandeau) et sur le mobile (notification si Koumassi est la station favorite).
4. Ouvrir PrÃ©visions : courbe prÃ©vue et mesurÃ©e, probabilitÃ© de pic.
5. Ouvrir Tableau de bord : indicateurs, comparaison des stations, performance du modÃ¨le.
6. Ouvrir Administration : import d'un CSV avec erreurs (rapport acceptÃ© / corrigÃ© / rejetÃ©), seuils, journal.

## 6. Tests de recette automatisÃ©s

```powershell
cd api ; ..\.venv\Scripts\python.exe -m pytest -q
```

Ils couvrent les scÃ©narios 1, 2, 3, 5, 6, 7 et 8 du Tableau 27, ainsi que le nettoyage, le tableau de bord et l'enregistrement des appareils. Lancez-les sur une base locale de test, car ils ajoutent des mesures.

## 7. RÃ©sultats du modÃ¨le (test sur janvier Ã  septembre 2026)

Le dÃ©tail est dans `ia/rapport_evaluation.md`.

- **RÃ©gression PM2,5** : le gradient boosting atteint un RMSE d'environ 6,08 Âµg/mÂ³. La moyenne saisonniÃ¨re fait environ 6,09 et la persistance 11,2 (Ã  +1 h). Le modÃ¨le bat Ã  peine la rÃ©fÃ©rence saisonniÃ¨re, car les donnÃ©es sont trÃ¨s rÃ©guliÃ¨res (profil en crÃ©neaux). C'est le rÃ©sultat anticipÃ© au Â§5.4 du cahier des charges.
- **Pic dans les 6 h** : prÃ©cision 0,96, rappel 0,78. L'objectif (rappel â‰¥ 0,70 et prÃ©cision â‰¥ 0,60) est atteint.
- **Pic dans les 24 h** : prÃ©cision 0,89, rappel 0,97.

## 8. Corrections du cahier des charges intÃ©grÃ©es au code

| Remarque | Correction |
|---|---|
| eB25 | DÃ©passements OMS calculÃ©s sur moyennes **journaliÃ¨res** (tableau de bord) |
| eB26, eB28 | Alertes et notifications traitÃ©es comme essentielles ; entitÃ© `appareils` + `POST /appareils` |
| eB27 | CoordonnÃ©es des stations chargÃ©es par le seed ; gestion des stations dans l'administration |
| eB30 | Bornes de l'indice sans chevauchement : ]a ; b] |
| eB31 | Seuil de pic figÃ© pour le modÃ¨le (75) ; seuil d'alerte rÃ©glable sÃ©parÃ©ment |
| eB32 | Alerte observÃ©e Ã  partir de Â« Mauvais Â» (rÃ©glable), uniquement au changement de catÃ©gorie |
| eB34 | Toute ingestion passe par l'API (rejeu, import, POST /mesures) |
| eB36 | Tables `journal_corrections`, `imports`, `appareils` |
| eB37 | Endpoints ajoutÃ©s : stations (POST, PUT, DELETE), paramÃ¨tres, qualitÃ© des donnÃ©es, recalcul, export, appareils |
| eB38 | Route `/stations/{id}/indice` (en franÃ§ais) |
| eB39 | AccÃ¨s Â« Service Â» = clÃ© `X-API-Key` (`SERVICE_API_KEY`) |
| eB40 | Seuil de notification personnel sur le mobile, stockÃ© avec l'appareil |
| eB47 | Mise Ã  jour sans rechargement de page (interrogation pÃ©riodique) |
