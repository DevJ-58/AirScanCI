// Client de l'API REST centrale + cache local hors connexion (AsyncStorage).
import AsyncStorage from "@react-native-async-storage/async-storage";

// Sur téléphone, « localhost » ne marche pas : mettre l'URL de l'API déployée (Render)
// ou l'IP du PC sur le Wi-Fi, dans .env : EXPO_PUBLIC_API_URL=http://192.168.x.x:8000
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:8000").replace(/\/$/, "");
const P = `${API_URL}/api/v1`;

/** GET avec cache : en cas d'échec réseau, renvoie la dernière réponse connue et son heure. */
export async function obtenir(chemin) {
  const cle = `cache:${chemin}`;
  try {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch(P + chemin, { signal: ctrl.signal });
    clearTimeout(minuteur);
    if (!r.ok) throw new Error(`Erreur ${r.status}`);
    const donnees = await r.json();
    const recu = new Date().toISOString();
    AsyncStorage.setItem(cle, JSON.stringify({ donnees, recu })).catch(() => {});
    return { donnees, recu, horsLigne: false };
  } catch (e) {
    const brut = await AsyncStorage.getItem(cle).catch(() => null);
    if (brut) return { ...JSON.parse(brut), horsLigne: true };
    throw new Error("Pas de connexion et aucune donnée en cache.");
  }
}

export async function envoyer(chemin, corps) {
  const r = await fetch(P + chemin, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  if (!r.ok) throw new Error(`Erreur ${r.status}`);
  return r.json();
}

export const COULEURS = { bon: "#2e9d4f", moyen: "#d9a400", degrade: "#ef7d22", mauvais: "#d63a3a", tres_mauvais: "#7b3fa0" };
export const LIBELLES = { bon: "Bon", moyen: "Moyen", degrade: "Dégradé", mauvais: "Mauvais", tres_mauvais: "Très mauvais" };
export const ICONES = { bon: "😊", moyen: "🙂", degrade: "😐", mauvais: "😷", tres_mauvais: "⚠️" };

const z = (iso) => new Date(iso + (iso?.endsWith("Z") ? "" : "Z"));
export const fmtDate = (iso) => (iso ? z(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "—");
export const fmtHeure = (iso) => (iso ? z(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "—");
export const fmt = (v, d = 1) => (v === null || v === undefined ? "—" : Number(v).toFixed(d).replace(".", ","));
