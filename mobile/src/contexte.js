// État global : identifiant de l'appareil, station favorite, préférences, notifications (BF-07, BF-08).
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { envoyer, obtenir } from "./api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false, shouldShowAlert: true }),
});

const Ctx = createContext(null);
export const usePrefs = () => useContext(Ctx);

// Gravité de chaque niveau d'alerte (codes de catégorie de l'API).
const RANG = { bon: 1, moyen: 2, degrade: 3, mauvais: 4, tres_mauvais: 5 };

const genererId =() => "and-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);

export function FournisseurPrefs({ children }) {
  const [prefs, setPrefs] = useState(null);
  const [nouvelles, setNouvelles] = useState([]);
  const dernierId = useRef(0);

  useEffect(() => {
    (async () => {
      const brut = await AsyncStorage.getItem("prefs").catch(() => null);
      const p = brut ? JSON.parse(brut) : { identifiant: genererId(), favori: null, notifications: true, seuil: "mauvais" };
      dernierId.current = Number(await AsyncStorage.getItem("dernier_alerte_id").catch(() => 0)) || 0;
      setPrefs(p);
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("alertes", { name: "Alertes qualité de l'air", importance: Notifications.AndroidImportance.HIGH });
      }
      await Notifications.requestPermissionsAsync().catch(() => {});
    })();
  }, []);

  const maj = useCallback(async (changes) => {
    const p = { ...prefs, ...changes };
    setPrefs(p);
    await AsyncStorage.setItem("prefs", JSON.stringify(p));
    if (p.favori) {
      envoyer("/appareils", { identifiant: p.identifiant, station_favorite_id: p.favori, plateforme: Platform.OS,
        notifications: p.notifications, seuil_notification: p.seuil }).catch(() => {});
    }
  }, [prefs]);

  // Interrogation périodique des alertes de TOUS les quartiers -> notification locale au-dessus du seuil choisi.
  // (Avant : seule la station favorite était suivie, et rien sans favori : un pic provoqué ailleurs passait inaperçu.)
  const verifier = useCallback(async () => {
    if (!prefs?.notifications) return;
    try {
      const { donnees, horsLigne } = await obtenir("/alertes?limite=20");
      if (horsLigne || !donnees?.length) return;
      const seuil = RANG[prefs.seuil] ?? 3;
      const fraiches = donnees.filter((a) => a.id > dernierId.current && (a.type === "pic_prevu" || (RANG[a.niveau] ?? 0) >= seuil));
      const plusRecent = Math.max(dernierId.current, ...donnees.map((a) => a.id));
      if (!fraiches.length) { dernierId.current = plusRecent; AsyncStorage.setItem("dernier_alerte_id", String(plusRecent)).catch(() => {}); return; }
      if (!fraiches.length) return;
      const premiere = dernierId.current === 0;
      dernierId.current = plusRecent;
      AsyncStorage.setItem("dernier_alerte_id", String(dernierId.current)).catch(() => {});
      setNouvelles((n) => [...fraiches, ...n].slice(0, 50));
      if (premiere) return; // pas de rafale de notifications au premier lancement
      for (const a of fraiches.slice(0, 3)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: a.type === "pic_prevu" ? "⚠️ Pic de pollution prévu" : `${a.categorie?.icone ?? ""} Qualité de l'air : ${a.categorie?.libelle ?? a.niveau}`,
            body: a.message, data: { alerteId: a.id } },
          trigger: Platform.OS === "android" ? { channelId: "alertes" } : null,
        });
      }
    } catch { /* hors ligne */ }
  }, [prefs]);

  useEffect(() => {
    if (!prefs) return;
    if (prefs.favori) {
      envoyer("/appareils", { identifiant: prefs.identifiant, station_favorite_id: prefs.favori, plateforme: Platform.OS,
        notifications: prefs.notifications, seuil_notification: prefs.seuil }).catch(() => {});
    }
    verifier();
    const id = setInterval(verifier, 8000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && verifier());
    return () => { clearInterval(id); sub.remove(); };
  }, [prefs?.favori, prefs?.notifications, prefs?.seuil, verifier]);

  if (!prefs) return null;
  return <Ctx.Provider value={{ prefs, maj, nouvelles }}>{children}</Ctx.Provider>;
}
