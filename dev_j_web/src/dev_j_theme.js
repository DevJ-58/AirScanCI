// Jetons partagés : catégories, polluants, stations, et formulations en langage courant.
export const CATEGORIES = {
  bon: { libelle: "Bon", phrase: "L'air est bon", couleur: "#10b981", texte: "#047857", plage: "0–50" },
  moyen: { libelle: "Correct", phrase: "L'air est correct", couleur: "#eab308", texte: "#854d0e", plage: "51–100" },
  degrade: { libelle: "Dégradé", phrase: "L'air est dégradé", couleur: "#f97316", texte: "#c2410c", plage: "101–150" },
  mauvais: { libelle: "Mauvais", phrase: "L'air est mauvais", couleur: "#ef4444", texte: "#b91c1c", plage: "151–200" },
  tres_mauvais: { libelle: "Très mauvais", phrase: "L'air est très mauvais", couleur: "#8b5cf6", texte: "#6d28d9", plage: "201 et +" },
};

export const COULEURS = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.couleur]));
export const LIBELLES = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.libelle]));

export const codeIndice = (i) => (i == null ? null : i <= 50 ? "bon" : i <= 100 ? "moyen" : i <= 150 ? "degrade" : i <= 200 ? "mauvais" : "tres_mauvais");
export const couleurIndice = (i) => (i == null ? "#94a3b8" : COULEURS[codeIndice(i)]);
export const couleurPm25 = (v) => (v <= 15 ? COULEURS.bon : v <= 35 ? COULEURS.moyen : v <= 55 ? COULEURS.degrade : v <= 75 ? COULEURS.mauvais : COULEURS.tres_mauvais);

/** Risque de pic exprimé en mots plutôt qu'en pourcentage brut. */
export const risque = (p) => (p == null ? null : p >= 0.7 ? { mot: "Élevé", couleur: "#8b5cf6" } : p >= 0.3 ? { mot: "Possible", couleur: "#f97316" } : { mot: "Faible", couleur: "#10b981" });

export const POLLUANTS = {
  pm25: { nom: "Particules fines", court: "PM2,5", couleur: "#0369a1" },
  pm10: { nom: "Poussières", court: "PM10", couleur: "#38bdf8" },
  no2: { nom: "Gaz des moteurs", court: "NO₂", couleur: "#f59e0b" },
};

export const PALETTE_STATIONS = ["#0284c7", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6"];

export const AXE = { stroke: "var(--pale)", fontSize: 12, tickLine: false, axisLine: false };

export const PHOTO_HERO = "https://commons.wikimedia.org/wiki/Special:FilePath/Le_Plateau_depuis_le_Pont_ADO_%E2%80%93_Abidjan.jpg?width=2400";
export const CREDIT_PHOTO = "Photo : Le Plateau depuis le pont Alassane-Ouattara, Edison McCullen, CC BY 4.0 (Wikimedia Commons)";
