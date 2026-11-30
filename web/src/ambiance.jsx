// Mouvement : défilement fluide (Lenis), compteurs, apparitions au défilement, bandeau défilant et pastille d'air en aplat.
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "./theme";

const calme = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Défilement fluide avec Lenis ; remonte en haut à chaque changement de page. */
export function useLenis(cle) {
  const lenis = useRef(null);
  useEffect(() => {
    if (calme()) return undefined;
    const l = new Lenis({ autoRaf: true, lerp: 0.085, smoothWheel: true, wheelMultiplier: 1, anchors: { offset: -90 } });
    lenis.current = l;
    window.__lenis = l;
    return () => { l.destroy(); lenis.current = null; window.__lenis = null; };
  }, []);
  useEffect(() => {
    if (lenis.current) lenis.current.scrollTo(0, { immediate: true });
    else window.scrollTo({ top: 0 });
  }, [cle]);
}

/** Remonte en haut de page en douceur (Lenis si actif). */
export const remonter = () => (window.__lenis ? window.__lenis.scrollTo(0, { duration: 0.9 }) : window.scrollTo({ top: 0, behavior: "smooth" }));

/** Texte noir ou blanc selon la couleur de fond (lisibilité sur les aplats). */
export const encreSur = (code) => ((CATEGORIES[code]?.niveau ?? 0) >= 4 ? "#ffffff" : "#0a0a0a");

/** Nombre qui monte jusqu'à sa valeur. */
export function useCompte(cible, duree = 1400) {
  const [v, setV] = useState(0);
  const depart = useRef(0);
  useEffect(() => {
    if (cible == null) return undefined;
    const de = depart.current, t0 = performance.now();
    let raf = 0;
    const pas = (t) => {
      const p = calme() ? 1 : Math.min((t - t0) / duree, 1), e = 1 - Math.pow(1 - p, 4);
      const x = de + (cible - de) * e;
      setV(x); depart.current = x;
      if (p < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [cible, duree]);
  return v;
}

export function Compteur({ valeur, decimales = 0, duree }) {
  const v = useCompte(valeur, duree);
  if (valeur == null) return "—";
  return Number(v).toLocaleString("fr-FR", { maximumFractionDigits: decimales, minimumFractionDigits: decimales });
}

/** Fait apparaître en douceur tout élément marqué data-revele quand il entre à l'écran. */
export function useRevele(cle) {
  useEffect(() => {
    const racine = document.documentElement;
    if (calme() || !("IntersectionObserver" in window)) return undefined;
    racine.classList.add("revele-pret");
    const io = new IntersectionObserver((entrees) => {
      entrees.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("vu"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    const suivre = () => document.querySelectorAll("[data-revele]:not(.vu)").forEach((el) => io.observe(el));
    suivre();
    const mo = new MutationObserver(suivre);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [cle]);
}

/** Grand disque plein, couleur du niveau de l'air, avec les 5 crans en pilules. */
export function Orbe({ code, titre = "Abidjan, maintenant" }) {
  const c = CATEGORIES[code];
  const n = useCompte(c?.niveau ?? 0, 1200);
  if (!c) return null;
  return (
    <div className="orbe" style={{ "--cat": c.couleur, "--encre-cat": encreSur(code) }} role="img" aria-label={`${titre} : ${c.phrase}, niveau ${c.niveau} sur 5`}>
      <i className="orbe-onde" />
      <div className="orbe-disque">
        <span className="orbe-titre">{titre}</span>
        <strong className="orbe-mot">{c.libelle}</strong>
        <span className="orbe-crans" aria-hidden="true">
          {Object.values(CATEGORIES).map((k) => <i key={k.niveau} className={k.niveau <= c.niveau ? "plein" : ""} />)}
        </span>
        <span className="orbe-niveau"><b>{Math.round(n)}</b> sur 5</span>
      </div>
    </div>
  );
}

/** Bandeau défilant en continu. */
export function Defilant({ children }) {
  return (
    <div className="defilant" aria-hidden="true">
      <div className="defilant-piste">{children}{children}</div>
    </div>
  );
}
