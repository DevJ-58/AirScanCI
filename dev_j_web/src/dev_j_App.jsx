import { Activity, BarChart3, BellRing, House, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { api, fmtDate, jeton, useApi } from "./dev_j_api";
import PageAccueil from "./dev_j_PageAccueil";
import PageAdmin from "./dev_j_PageAdmin";
import PagePrevisions from "./dev_j_PagePrevisions";
import PageStation from "./dev_j_PageStation";
import PageTableauBord from "./dev_j_PageTableauBord";
import { CREDIT_PHOTO } from "./dev_j_theme";

const NAV = [
  { to: "/", label: "Accueil", icone: House, end: true },
  { to: "/previsions", label: "Prévisions", icone: Activity },
  { to: "/tableau-de-bord", label: "Tendances", icone: BarChart3 },
];
const NAV_ADMIN = { to: "/admin", label: "Admin", icone: ShieldCheck };

const acces = {
  lire: () => { try { return sessionStorage.getItem("airscan_acces") === "1" || !!jeton.lire(); } catch { return !!jeton.lire(); } },
  ecrire: (v) => { try { v ? sessionStorage.setItem("airscan_acces", "1") : sessionStorage.removeItem("airscan_acces"); } catch { /* indisponible */ } },
};

/** Combinaison secrète : maintenir Ctrl, taper les lettres, relâcher Ctrl. Vérifiée par l'API. */
function useCombinaisonAdmin(onOk) {
  useEffect(() => {
    let tampon = "";
    const bas = (e) => {
      if (e.key === "Control") { tampon = ""; return; }
      if (e.ctrlKey && /^[a-z]$/i.test(e.key)) {
        tampon = (tampon + e.key.toLowerCase()).slice(-40);
        if (tampon.length > 1) e.preventDefault();
      }
    };
    const haut = async (e) => {
      if (e.key !== "Control" || tampon.length < 3) return;
      const sequence = tampon;
      tampon = "";
      try {
        const r = await api("/acces-admin", { methode: "POST", corps: { sequence } });
        if (r.acces) onOk();
      } catch { /* silencieux */ }
    };
    window.addEventListener("keydown", bas, true);
    window.addEventListener("keyup", haut, true);
    return () => { window.removeEventListener("keydown", bas, true); window.removeEventListener("keyup", haut, true); };
  }, [onOk]);
}

export function Logo({ taille = 34 }) {
  return (
    <span className="logo-carre" style={{ width: taille, height: taille }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={taille * 0.62} height={taille * 0.62} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <path d="M3 9c2.5-3 5 2 8 0s5.5-3 8 0" /><path d="M3 15c2.5-3 5 2 8 0s5.5-3 8 0" opacity=".55" />
      </svg>
    </span>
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
        <div className="pied-marque"><Logo taille={28} /><b>AirScan CI</b></div>
        <p>La qualité de l'air d'Abidjan, heure par heure. Informations indicatives, sans valeur médicale. Repères : lignes directrices de l'OMS (2021).</p>
        <p className="pied-credit">Projet APP · Licence 3 IGL · UIYA · {CREDIT_PHOTO}</p>
      </footer>

      <nav className="tabbar" aria-label="Navigation mobile">
        {nav.map(({ to, label, icone: I, end }) => (
          <NavLink key={to} to={to} end={end}><I size={19} strokeWidth={2.2} /><span>{label}</span></NavLink>
        ))}
      </nav>
    </div>
  );
}
