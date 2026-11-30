// Système visuel mobile, aligné sur le web : nuit profonde + un seul bleu ciel vif + vraie photo.
export const C = {
  nuit: "#0a0a0a", nuit2: "#0b1d30", vif: "#4cc9ff", vifFonce: "#0284c7", vifDoux: "#e3f5ff",
  ciel50: "#f0f9ff", ciel100: "#e0f2fe", ciel400: "#38bdf8", ciel500: "#0ea5e9", ciel600: "#0284c7", ciel700: "#0369a1",
  fond: "#ffffff", surface: "#ffffff", surface2: "#f4f4f2", bord: "#e7e7e4", bordFort: "#d5e0ea",
  encre: "#0a0a0a", texte: "#27272a", doux: "#57575e", pale: "#8ea1b4", grille: "#f0f0ee",
  surNuit: "#eaf6ff", surNuitDoux: "rgba(234,246,255,0.66)", danger: "#dc2626", violet: "#8b5cf6",
};

export const CATEGORIES = {
  bon: { niveau: 1, libelle: "Bon", phrase: "L'air est bon", resume: "Profitez-en, aucune précaution.", couleur: "#10b981", texte: "#047857", fond: "#d1fae5" },
  moyen: { niveau: 2, libelle: "Correct", phrase: "L'air est correct", resume: "Vie normale. Les personnes fragiles restent attentives.", couleur: "#eab308", texte: "#854d0e", fond: "#fef3c7" },
  degrade: { niveau: 3, libelle: "Peu sain", phrase: "L'air est peu sain", resume: "Réduisez les efforts dehors, surtout si vous êtes fragile.", couleur: "#f97316", texte: "#c2410c", fond: "#ffedd5" },
  mauvais: { niveau: 4, libelle: "Mauvais", phrase: "L'air est mauvais", resume: "Évitez le sport dehors et protégez les enfants.", couleur: "#ef4444", texte: "#b91c1c", fond: "#fee2e2" },
  tres_mauvais: { niveau: 5, libelle: "Très mauvais", phrase: "L'air est très mauvais", resume: "Restez à l'intérieur autant que possible.", couleur: "#8b5cf6", texte: "#6d28d9", fond: "#ede9fe" },
};

// Conseils concrets (oui / prudence / non) pour 4 situations du quotidien.
export const CONSEILS = {
  bon: { sport: ["oui", "Sport dehors", "allez-y"], enfants: ["oui", "Enfants dehors", "sans problème"], fenetres: ["oui", "Fenêtres", "aérez la maison"], masque: ["non", "Masque", "inutile"] },
  moyen: { sport: ["oui", "Sport dehors", "oui"], enfants: ["oui", "Enfants dehors", "oui"], fenetres: ["oui", "Fenêtres", "vous pouvez aérer"], masque: ["non", "Masque", "pas nécessaire"] },
  degrade: { sport: ["prudence", "Sport dehors", "sans forcer"], enfants: ["prudence", "Enfants dehors", "pas trop longtemps"], fenetres: ["prudence", "Fenêtres", "aérez tôt le matin"], masque: ["prudence", "Masque", "conseillé si fragile"] },
  mauvais: { sport: ["non", "Sport dehors", "à éviter"], enfants: ["non", "Enfants", "plutôt à l'intérieur"], fenetres: ["non", "Fenêtres", "gardez-les fermées"], masque: ["oui", "Masque", "conseillé dehors"] },
  tres_mauvais: { sport: ["non", "Sport dehors", "non"], enfants: ["non", "Enfants", "à l'intérieur"], fenetres: ["non", "Fenêtres", "fermées"], masque: ["oui", "Masque", "indispensable dehors"] },
};

export function evolution(codeActuel, codePrevu) {
  const a = CATEGORIES[codeActuel]?.niveau, b = CATEGORIES[codePrevu]?.niveau;
  if (!a || !b) return "";
  return b === a ? "Pas de changement" : b < a ? "Ça s'améliore" : "Ça se dégrade";
}

export function phrasePic(p, h) {
  if (p == null) return null;
  if (p >= 0.7) return `Pic de pollution attendu dans les ${h} prochaines heures`;
  if (p >= 0.3) return `Pic de pollution possible dans les ${h} prochaines heures`;
  return `Pas de pic de pollution prévu dans les ${h} prochaines heures`;
}

export const codePm25 = (v) => (v <= 15 ? "bon" : v <= 35 ? "moyen" : v <= 55 ? "degrade" : v <= 75 ? "mauvais" : "tres_mauvais");
export const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export const codeIndice = (i) => (i == null ? null : i <= 50 ? "bon" : i <= 100 ? "moyen" : i <= 150 ? "degrade" : i <= 200 ? "mauvais" : "tres_mauvais");
export const couleurIndice = (i) => (i == null ? "#94a3b8" : CATEGORIES[codeIndice(i)].couleur);
export const risque = (p) => (p == null ? null : p >= 0.7 ? { mot: "Élevé", couleur: "#8b5cf6" } : p >= 0.3 ? { mot: "Possible", couleur: "#f97316" } : { mot: "Faible", couleur: "#10b981" });

export const POLLUANTS = {
  pm25: { nom: "Particules fines", couleur: "#0369a1" },
  pm10: { nom: "Poussières", couleur: "#38bdf8" },
  no2: { nom: "Gaz des moteurs", couleur: "#f59e0b" },
};

export const PHOTO_HERO = "https://commons.wikimedia.org/wiki/Special:FilePath/Le_Plateau_depuis_le_Pont_ADO_%E2%80%93_Abidjan.jpg?width=1200";

export const F = {
  titre: "Sora_700Bold", titreFort: "Sora_800ExtraBold", titreMi: "Sora_600SemiBold", corps: "Inter_400Regular", corpsMi: "Inter_500Medium", corpsGras: "Inter_600SemiBold",
};

export const ombre = {
  shadowColor: "#0a1b2c", shadowOpacity: 0.08, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 2,
};
