// Client unique de l'API REST centrale (le web ne parle jamais directement à la base).
import { useCallback, useEffect, useRef, useState } from "react";

export const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const P = `${API_URL}/api/v1`;

export const jeton = {
  lire: () => { try { return localStorage.getItem("airscan_jeton"); } catch { return null; } },
  ecrire: (t) => { try { t ? localStorage.setItem("airscan_jeton", t) : localStorage.removeItem("airscan_jeton"); } catch { /* stockage indisponible */ } },
};

export async function api(chemin, { methode = "GET", corps, admin = false, brut = false } = {}) {
  const headers = {};
  if (corps && !(corps instanceof FormData)) headers["Content-Type"] = "application/json";
  if (admin && jeton.lire()) headers.Authorization = `Bearer ${jeton.lire()}`;
  const r = await fetch(P + chemin, { method: methode, headers, body: corps instanceof FormData ? corps : corps ? JSON.stringify(corps) : undefined });
  if (r.status === 401 && admin) jeton.ecrire(null);
  if (!r.ok) {
    let msg = `Erreur ${r.status}`;
    try { const j = await r.json(); msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail); } catch { /* corps vide */ }
    throw new Error(msg);
  }
  return brut ? r : r.json();
}

export const urlExport = (params) => `${P}/export/mesures.csv?${new URLSearchParams(params)}`;

/** Charge une ressource et la rafraîchit périodiquement (temps réel simulé, sans recharger la page). */
export function useApi(chemin, { intervalle = 0, actif = true } = {}) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [chargement, setChargement] = useState(true);
  const monte = useRef(true);
  const charger = useCallback(async () => {
    if (!chemin || !actif) return;
    try {
      const d = await api(chemin);
      if (monte.current) { setDonnees(d); setErreur(null); }
    } catch (e) {
      if (monte.current) setErreur(e.message);
    } finally {
      if (monte.current) setChargement(false);
    }
  }, [chemin, actif]);
  useEffect(() => {
    monte.current = true;
    setChargement(true);
    charger();
    if (!intervalle) return () => { monte.current = false; };
    const id = setInterval(charger, intervalle);
    return () => { monte.current = false; clearInterval(id); };
  }, [charger, intervalle]);
  return { donnees, erreur, chargement, recharger: charger };
}

export const fmtDate = (iso, opts = { dateStyle: "medium", timeStyle: "short" }) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { ...opts, timeZone: "UTC" }).format(new Date(iso + (iso.endsWith("Z") ? "" : "Z"))) : "—";
export const fmtHeure = (iso) => fmtDate(iso, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
export const fmtJour = (iso) => fmtDate(iso, { day: "2-digit", month: "short", timeZone: "UTC" });
export const fmt = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? "—" : Number(v).toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d }));
