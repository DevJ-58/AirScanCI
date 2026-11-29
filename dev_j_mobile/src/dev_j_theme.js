// Système visuel mobile, aligné sur le web : nuit profonde + un seul bleu ciel vif + vraie photo.
export const C = {
  nuit: "#06121f", nuit2: "#0b1d30", vif: "#4cc9ff", vifFonce: "#0284c7", vifDoux: "#e3f5ff",
  ciel50: "#f0f9ff", ciel100: "#e0f2fe", ciel400: "#38bdf8", ciel500: "#0ea5e9", ciel600: "#0284c7", ciel700: "#0369a1",
  fond: "#f3f7fa", surface: "#ffffff", surface2: "#f6f9fc", bord: "#e6edf3", bordFort: "#d5e0ea",
  encre: "#0a1b2c", texte: "#2a3d52", doux: "#5b7086", pale: "#8ea1b4", grille: "#eef2f6",
  surNuit: "#eaf6ff", surNuitDoux: "rgba(234,246,255,0.66)", danger: "#dc2626", violet: "#8b5cf6",
};

export const CATEGORIES = {
  bon: { libelle: "Bon", phrase: "L'air est bon", couleur: "#10b981", texte: "#047857", fond: "#d1fae5" },
  moyen: { libelle: "Correct", phrase: "L'air est correct", couleur: "#eab308", texte: "#854d0e", fond: "#fef3c7" },
  degrade: { libelle: "Dégradé", phrase: "L'air est dégradé", couleur: "#f97316", texte: "#c2410c", fond: "#ffedd5" },
  mauvais: { libelle: "Mauvais", phrase: "L'air est mauvais", couleur: "#ef4444", texte: "#b91c1c", fond: "#fee2e2" },
  tres_mauvais: { libelle: "Très mauvais", phrase: "L'air est très mauvais", couleur: "#8b5cf6", texte: "#6d28d9", fond: "#ede9fe" },
};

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
