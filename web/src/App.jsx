import { Activity, BarChart3, BellRing, House, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api, fmtDate, jeton, useApi } from "./api";
import PageAccueil from "./PageAccueil";
import PageAdmin from "./PageAdmin";
import PagePrevisions from "./PagePrevisions";
import PageStation from "./PageStation";
import PageTableauBord from "./PageTableauBord";
import { useRevele } from "./ambiance";

const NAV = [
  { to: "/", label: "Accueil", icone: House, end: true },
  { to: "/previsions", label: "Prévisions", icone: Activity },
  { to: "/tableau-de-bord", label: "Bon à savoir", icone: BarChart3 },
];
const NAV_ADMIN = { to: "/admin", label: "Admin", icone: ShieldCheck };

const acces = {
  lire: () => { try { return sessionStorage.getItem("airscan_acces") === "1" || !!jeton.lire(); } catch { return !!jeton.lire(); } },
  ecrire: (v) => { try { v ? sessionStorage.setItem("airscan_acces", "1") : sessionStorage.removeItem("airscan_acces"); } catch { /* indisponible */ } },
};

/**
 * Combinaison secrète de l'espace admin, vérifiée par l'API (la séquence n'est pas dans le code du site).
 * - Mode 1 : maintenir Ctrl, taper les lettres, relâcher Ctrl. Les raccourcis du navigateur sont bloqués pendant la saisie.
 * - Mode 2 (secours) : appuyer deux fois vite sur Ctrl, puis taper les lettres normalement (validation après une courte pause).
 */
const RACCOURCIS_LAISSES = new Set(["c", "v", "x", "a", "z", "y"]);
const dansUnChamp = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;

function useCombinaisonAdmin(onOk) {
  useEffect(() => {
    let tampon = "", seule = false, dernierCtrl = 0, armeJusqua = 0, minuteur = null;
    const verifier = async (sequence) => {
      if (sequence.length < 3) return;
      try {
        const r = await api("/acces-admin", { methode: "POST", corps: { sequence } });
        if (r.acces) onOk();
      } catch { /* silencieux */ }
    };
    const bas = (e) => {
      if (dansUnChamp(e)) return;
      if (e.key === "Control") { if (!e.repeat) { seule = true; tampon = ""; } return; }
      seule = false;
      const lettre = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : null;
      if (!lettre || e.altKey || e.metaKey) return;
      if (e.ctrlKey) {                                   // mode 1
        tampon = (tampon + lettre).slice(-40);
        if (!RACCOURCIS_LAISSES.has(lettre)) { e.preventDefault(); e.stopPropagation(); }
      } else if (Date.now() < armeJusqua) {              // mode 2
        e.preventDefault();
        tampon = (tampon + lettre).slice(-40);
        clearTimeout(minuteur);
        minuteur = setTimeout(() => { armeJusqua = 0; const s = tampon; tampon = ""; verifier(s); }, 900);
      }
    };
    const haut = (e) => {
      if (e.key !== "Control" || dansUnChamp(e)) return;
      if (tampon.length >= 3 && !armeJusqua) { const s = tampon; tampon = ""; verifier(s); return; }
      if (seule) {                                       // appui sur Ctrl seul
        const maintenant = Date.now();
        if (maintenant - dernierCtrl < 500) { armeJusqua = maintenant + 6000; tampon = ""; dernierCtrl = 0; }
        else dernierCtrl = maintenant;
      }
    };
    window.addEventListener("keydown", bas, true);
    window.addEventListener("keyup", haut, true);
    return () => { clearTimeout(minuteur); window.removeEventListener("keydown", bas, true); window.removeEventListener("keyup", haut, true); };
  }, [onOk]);
}

/** Logo AirScan : le Plateau d'Abidjan et sa lagune dans une bulle d'air. */
export function Logo({ taille = 36 }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="logo" viewBox="0 0 64 64" width={taille} height={taille} aria-hidden="true">
      <defs><clipPath id={id}><circle cx="32" cy="32" r="30" /></clipPath></defs>
      <circle cx="32" cy="32" r="30" fill="#4cc9ff" />
      <g clipPath={`url(#${id})`}>
        <g fill="#06121f">
          <rect x="15.5" y="27" width="7" height="21" rx="1" />
          <rect x="24.5" y="14" width="8.5" height="34" rx="1" />
          <rect x="28" y="8.5" width="1.6" height="6" />
          <path d="M34.5 48 L41 26.5 L47.5 48 Z" />
          <rect x="48.5" y="33" width="6" height="15" rx="1" />
        </g>
        <path d="M0 46.5c5-3 9 3 14 0s9-3 14 0 9 3 14 0 9-3 14 0 6 2 8 1V64H0Z" fill="#0284c7" />
        <path d="M8.5 21.5c3.8-3.4 8 1.6 12.3-0.9" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function Introuvable() {
  return <div className="etat">Cette page n'existe pas. <NavLink to="/">Retour à l'accueil</NavLink></div>;
}

export default function App() {
  const etat = useApi("/", { intervalle: 5000 });
  const alertes = useApi("/alertes?actives=true", { intervalle: 8000 });
  const nb = alertes.donnees?.length || 0;
  const { pathname } = useLocation();
  const naviguer = useNavigate();
  const [admin, setAdmin] = useState(acces.lire);
  const ouvrirAdmin = useCallback(() => { acces.ecrire(true); setAdmin(true); naviguer("/admin"); }, [naviguer]);
  useCombinaisonAdmin(ouvrirAdmin);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  useRevele(pathname);
  const quitterAdmin = () => { acces.ecrire(false); setAdmin(false); naviguer("/"); };
  const enLigne = !!etat.donnees && !etat.erreur;
  const nav = admin ? [...NAV, NAV_ADMIN] : NAV;

  return (
    <div className="app">
      <header className="entete">
        <NavLink to="/" className="marque"><Logo /><span>AirScan</span></NavLink>
        <nav className="nav" aria-label="Navigation principale">
          {nav.map(({ to, label, icone: I, end }) => (
            <NavLink key={to} to={to} end={end}><I size={17} strokeWidth={2.2} /><span>{label}</span></NavLink>
          ))}
        </nav>
        <span className={`live ${enLigne ? "" : "hors"}`} title={`Dernière mesure : ${fmtDate(etat.donnees?.horloge_simulee)}`}>
          <i />{enLigne ? "En direct" : "Hors ligne"}
          {nb > 0 && <b><BellRing size={13} /> {nb}</b>}
        </span>
      </header>

      <main className={`contenu ${pathname === "/" ? "contenu-accueil" : ""}`} key={pathname}>
        <Routes>
          <Route path="/" element={<PageAccueil />} />
          <Route path="/station/:id" element={<PageStation />} />
          <Route path="/previsions" element={<PagePrevisions />} />
          <Route path="/tableau-de-bord" element={<PageTableauBord />} />
          <Route path="/admin" element={admin ? <PageAdmin onQuitter={quitterAdmin} /> : <Introuvable />} />
          <Route path="*" element={<Introuvable />} />
        </Routes>
      </main>

      <footer className="pied">
        <div className="pied-marque"><Logo taille={32} /><b>AirScan CI</b></div>
        <p>La qualité de l'air d'Abidjan, heure par heure. Informations indicatives, sans valeur médicale. Repères : lignes directrices de l'OMS (2021).</p>      </footer>

      <nav className="tabbar" aria-label="Navigation mobile">
        {nav.map(({ to, label, icone: I, end }) => (
          <NavLink key={to} to={to} end={end}><I size={19} strokeWidth={2.2} /><span>{label}</span></NavLink>
        ))}
      </nav>
    </div>
  );
}
