"""Indice de qualité de l'air (§4.3 du cahier des charges, bornes corrigées sans chevauchement).

Chaque polluant a une grille à 5 catégories, intervalles ]a ; b]. L'indice numérique (0-300)
est interpolé linéairement dans la catégorie, à la manière de l'AQI. L'indice global
d'une station est celui du polluant le plus défavorable.
"""
from __future__ import annotations

CATEGORIES = [
    # (code, libellé, couleur, icône, plage d'indice, message sanitaire)
    ("bon", "Bon", "#10b981", "😊", (0, 50), "Profitez-en, aucune précaution."),
    ("moyen", "Correct", "#eab308", "🙂", (51, 100), "Vie normale. Les personnes fragiles restent attentives."),
    ("degrade", "Peu sain", "#f97316", "😐", (101, 150), "Réduisez les efforts dehors, surtout si vous êtes fragile."),
    ("mauvais", "Mauvais", "#ef4444", "😷", (151, 200), "Évitez le sport dehors et protégez les enfants."),
    ("tres_mauvais", "Très mauvais", "#8b5cf6", "⚠️", (201, 300), "Restez à l'intérieur autant que possible, fenêtres fermées."),
]

RECOMMANDATIONS = {
    "bon": {"general": "Profitez des activités extérieures.", "sensibles": "Aucune précaution particulière."},
    "moyen": {"general": "Activités normales.", "sensibles": "Asthmatiques, enfants, personnes âgées : surveillez les symptômes (toux, essoufflement)."},
    "degrade": {"general": "Réduisez les efforts prolongés (course, sport) aux heures de pointe.", "sensibles": "Limitez les sorties prolongées, gardez votre traitement à portée de main."},
    "mauvais": {"general": "Évitez le sport en extérieur ; privilégiez l'intérieur.", "sensibles": "Restez à l'intérieur, évitez les axes à fort trafic."},
    "tres_mauvais": {"general": "Restez à l'intérieur si possible, fenêtres fermées.", "sensibles": "Ne sortez pas sans nécessité ; consultez un médecin en cas de gêne respiratoire."},
}

# Bornes hautes incluses de chaque catégorie (la dernière est ouverte).
GRILLES = {
    "pm25": [15, 35, 55, 75, 150],     # grille de travail du Tableau 14
    "pm10": [45, 75, 100, 150, 250],   # alignée sur la valeur guide OMS 24 h (45)
    "no2": [25, 50, 100, 200, 400],    # alignée sur la valeur guide OMS 24 h (25)
}


def sous_indice(polluant: str, valeur: float | None) -> tuple[int, int] | None:
    """Retourne (indice 0-300, rang de catégorie 0-4) pour un polluant."""
    if valeur is None:
        return None
    valeur = max(float(valeur), 0.0)
    bornes = GRILLES[polluant]
    bas = 0.0
    for rang, haut in enumerate(bornes):
        if valeur <= haut or rang == len(bornes) - 1:
            i_bas, i_haut = CATEGORIES[rang][4]
            frac = min((valeur - bas) / (haut - bas), 1.0) if haut > bas else 1.0
            return round(i_bas + frac * (i_haut - i_bas)), rang
        bas = haut
    return None  # pragma: no cover


def calculer_indice(pm25: float | None, pm10: float | None, no2: float | None) -> dict:
    """Indice global = polluant le plus défavorable."""
    resultats = {p: sous_indice(p, v) for p, v in (("pm25", pm25), ("pm10", pm10), ("no2", no2))}
    valides = {p: r for p, r in resultats.items() if r is not None}
    if not valides:
        return {"indice": None, "categorie": None}
    polluant, (indice, rang) = max(valides.items(), key=lambda kv: kv[1][0])
    return {"indice": indice, "categorie": CATEGORIES[rang][0], "polluant_dominant": polluant}


def info_categorie(code: str | None) -> dict | None:
    for rang, (c, libelle, couleur, icone, plage, message) in enumerate(CATEGORIES):
        if c == code:
            return {"code": c, "libelle": libelle, "couleur": couleur, "icone": icone, "rang": rang,
                    "message": message, "recommandations": RECOMMANDATIONS[c]}
    return None


def rang_categorie(code: str | None) -> int:
    info = info_categorie(code)
    return info["rang"] if info else -1


def grille_publique() -> list[dict]:
    out = []
    for c, libelle, couleur, icone, plage, message in CATEGORIES:
        rang = rang_categorie(c)
        out.append({
            "code": c, "libelle": libelle, "couleur": couleur, "icone": icone, "indice": plage, "message": message,
            "recommandations": RECOMMANDATIONS[c],
            "bornes": {p: [0 if rang == 0 else g[rang - 1], None if rang == 4 else g[rang]] for p, g in GRILLES.items()},
        })
    return out
