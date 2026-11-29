# Rapport d'évaluation du modèle v1.0-20261129

Apprentissage : 2025-01-01 -> 2025-12-31 ; test : 2026-01-01 -> 2026-09-30 (découpage chronologique, aucun mélange).

## Tâche A : régression de PM2,5

| Horizon | Modèle | MAE | RMSE | R² |
|---|---|---|---|---|
| h1 | persistance | 8.552 | 11.154 | 0.6333 |
| h1 | moyenne_saisonniere | 4.856 | 6.093 | 0.8906 |
| h1 | ridge | 5.097 | 6.413 | 0.8788 |
| h1 | foret_aleatoire | 4.842 | 6.085 | 0.8909 |
| h1 | gradient_boosting | 4.844 | 6.08 | 0.891 |
| h6 | persistance | 12.892 | 15.838 | 0.2603 |
| h6 | moyenne_saisonniere | 4.855 | 6.092 | 0.8906 |
| h6 | ridge | 5.138 | 6.473 | 0.8765 |
| h6 | foret_aleatoire | 4.842 | 6.088 | 0.8907 |
| h6 | gradient_boosting | 4.845 | 6.092 | 0.8906 |
| h24 | persistance | 6.832 | 8.672 | 0.7772 |
| h24 | moyenne_saisonniere | 4.856 | 6.091 | 0.8901 |
| h24 | ridge | 5.136 | 6.485 | 0.8754 |
| h24 | foret_aleatoire | 4.859 | 6.116 | 0.8892 |
| h24 | gradient_boosting | 4.847 | 6.088 | 0.8902 |

## Tâche B : probabilité de pic (PM2,5 > 75 µg/m³)

| Fenêtre | Approche | Précision | Rappel | F1 | AUC-PR |
|---|---|---|---|---|---|
| h6 | classifieur_dedie | 0.9573 | 0.7752 | 0.8567 | 0.9664 |
| h6 | seuil_sur_regression | 0.9492 | 0.3878 | 0.5506 | 0.8423 |
| h6 | persistance | 0.6445 | 0.9644 | 0.7726 | 0.6254 |
| h24 | classifieur_dedie | 0.8916 | 0.9703 | 0.9293 | 0.9809 |
| h24 | seuil_sur_regression | 1.0 | 0.281 | 0.4387 | 0.8455 |
| h24 | persistance | 0.914 | 0.9258 | 0.9199 | 0.8583 |

## Variables les plus importantes (forêt aléatoire)

- **h1** : pm25_cible_m24 (0.7397), pm25_m24 (0.147), cible_pointe (0.0598), cible_harmattan (0.0126), pm25_max24 (0.0055), st_Koumassi (0.0033), st_Plateau (0.0028), pm25_l24 (0.0022), pm25_m6 (0.002), pm25_l6 (0.002)
- **h6** : pm25_cible_m24 (0.7409), pm25_m24 (0.1434), cible_pointe (0.0597), cible_harmattan (0.0129), pm25_max24 (0.0069), st_Koumassi (0.003), st_Plateau (0.0027), pm25_m6 (0.0025), pm25_l24 (0.0025), pm25_m3 (0.0021)
- **h24** : pm25_cible_m24 (0.3551), pm25_l0 (0.3474), pm25_m24 (0.1294), pm25_l24 (0.0461), pointe (0.0287), cible_pointe (0.026), pm25_m3 (0.0143), cible_harmattan (0.0127), no2_l0 (0.0038), st_Koumassi (0.0028)

Critères de réussite (Tableau 17) : RMSE du modèle principal < RMSE de la moyenne saisonnière ; rappel des pics ≥ 70 % avec précision ≥ 60 %.