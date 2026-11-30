// Jetons partagés et formulations en langage courant (aucun terme technique côté habitant).

// Les 5 niveaux d'air, du meilleur au pire.
export const CATEGORIES = {
  bon: { niveau: 1, libelle: "Bon", phrase: "L'air est bon", resume: "Profitez-en, aucune précaution.", couleur: "#10b981", texte: "#047857", fond: "#d1fae5" },
  moyen: { niveau: 2, libelle: "Correct", phrase: "L'air est correct", resume: "Vie normale. Les personnes fragiles restent attentives.", couleur: "#eab308", texte: "#854d0e", fond: "#fef3c7" },
  degrade: { niveau: 3, libelle: "Peu sain", phrase: "L'air est peu sain", resume: "Réduisez les efforts dehors, surtout si vous êtes fragile.", couleur: "#f97316", texte: "#c2410c", fond: "#ffedd5" },
  mauvais: { niveau: 4, libelle: "Mauvais", phrase: "L'air est mauvais", resume: "Évitez le sport dehors et protégez les enfants.", couleur: "#ef4444", texte: "#b91c1c", fond: "#fee2e2" },
  tres_mauvais: { niveau: 5, libelle: "Très mauvais", phrase: "L'air est très mauvais", resume: "Restez à l'intérieur autant que possible.", couleur: "#8b5cf6", texte: "#6d28d9", fond: "#ede9fe" },
};

// Conseils concrets : oui / prudence / non, pour 4 situations du quotidien.
export const CONSEILS = {
  bon: { sport: ["oui", "Sport dehors : allez-y"], enfants: ["oui", "Enfants dehors : sans problème"], fenetres: ["oui", "Fenêtres : aérez la maison"], masque: ["non", "Masque : inutile"] },
  moyen: { sport: ["oui", "Sport dehors : oui"], enfants: ["oui", "Enfants dehors : oui"], fenetres: ["oui", "Fenêtres : vous pouvez aérer"], masque: ["non", "Masque : pas nécessaire"] },
  degrade: { sport: ["prudence", "Sport dehors : sans forcer"], enfants: ["prudence", "Enfants dehors : pas trop longtemps"], fenetres: ["prudence", "Fenêtres : aérez tôt le matin"], masque: ["prudence", "Masque : conseillé si fragile"] },
  mauvais: { sport: ["non", "Sport dehors : à éviter"], enfants: ["non", "Enfants : plutôt à l'intérieur"], fenetres: ["non", "Fenêtres : gardez-les fermées"], masque: ["oui", "Masque : conseillé dehors"] },
  tres_mauvais: { sport: ["non", "Sport dehors : non"], enfants: ["non", "Enfants : à l'intérieur"], fenetres: ["non", "Fenêtres : fermées"], masque: ["oui", "Masque : indispensable dehors"] },
};

export const COULEURS = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.couleur]));
export const LIBELLES = Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.libelle]));

export const codeIndice = (i) => (i == null ? null : i <= 50 ? "bon" : i <= 100 ? "moyen" : i <= 150 ? "degrade" : i <= 200 ? "mauvais" : "tres_mauvais");
export const couleurIndice = (i) => (i == null ? "#94a3b8" : COULEURS[codeIndice(i)]);
export const codePm25 = (v) => (v <= 15 ? "bon" : v <= 35 ? "moyen" : v <= 55 ? "degrade" : v <= 75 ? "mauvais" : "tres_mauvais");
export const couleurPm25 = (v) => COULEURS[codePm25(v)];

/** Risque de pic en mots. */
export const risque = (p) => (p == null ? null : p >= 0.7 ? { mot: "Élevé", couleur: "#8b5cf6" } : p >= 0.3 ? { mot: "Possible", couleur: "#f97316" } : { mot: "Faible", couleur: "#10b981" });

/** Phrase d'évolution : compare le niveau prévu au niveau actuel. */
export function evolution(codeActuel, codePrevu) {
  const a = CATEGORIES[codeActuel]?.niveau, b = CATEGORIES[codePrevu]?.niveau;
  if (!a || !b) return "";
  if (b === a) return "Pas de changement";
  return b < a ? "Ça s'améliore" : "Ça se dégrade";
}

/** Phrase sur le risque de pic de pollution, pour un horizon donné. */
export function phrasePic(p, h) {
  if (p == null) return null;
  if (p >= 0.7) return `Pic de pollution attendu dans les ${h} prochaines heures`;
  if (p >= 0.3) return `Pic de pollution possible dans les ${h} prochaines heures`;
  return `Pas de pic de pollution prévu dans les ${h} prochaines heures`;
}

export const POLLUANTS = {
  pm25: { nom: "Particules fines", court: "PM2,5", couleur: "#0369a1" },
  pm10: { nom: "Poussières", court: "PM10", couleur: "#38bdf8" },
  no2: { nom: "Gaz des moteurs", court: "NO₂", couleur: "#f59e0b" },
};

export const PALETTE_STATIONS = ["#0284c7", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6"];

export const AXE = { stroke: "var(--pale)", fontSize: 12, tickLine: false, axisLine: false };

// Image de l'accueil : fichier du projet (public/hero-pollution.jpg), avec la photo du Plateau en secours.
export const PHOTO_HERO = "/hero-pollution.jpg";
export const PHOTO_SECOURS = "https://commons.wikimedia.org/wiki/Special:FilePath/Le_Plateau_depuis_le_Pont_ADO_%E2%80%93_Abidjan.jpg?width=1400";

export const court = (n) => n?.replace(" zone industrielle", " ZI");
export const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
