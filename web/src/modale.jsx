// Fenêtre modale propre : rendue au-dessus de toute la page (portail), centrée, fermée par Échap ou clic à côté,
// défilement de la page bloqué pendant l'ouverture.
import { X } from "lucide-react";
import { useEffect, useId } from "react";
import { createPortal } from "react-dom";

export function Modale({ ouverte, titre, sousTitre, onFermer, children, pied, largeur = 520, ton = "normal" }) {
  const id = useId();
  useEffect(() => {
    if (!ouverte) return undefined;
    const echap = (e) => e.key === "Escape" && onFermer?.();
    window.addEventListener("keydown", echap);
    window.__lenis?.stop();
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", echap);
      window.__lenis?.start();
      document.body.style.overflow = avant;
    };
  }, [ouverte, onFermer]);
  if (!ouverte) return null;
  return createPortal(
    <div className="mo-fond" onMouseDown={(e) => e.target === e.currentTarget && onFermer?.()}>
      <div className={`mo mo-${ton}`} role="dialog" aria-modal="true" aria-labelledby={id} style={{ "--l": `${largeur}px` }}>
        <header className="mo-tete">
          <div>
            <h2 id={id}>{titre}</h2>
            {sousTitre && <p>{sousTitre}</p>}
          </div>
          <button type="button" className="mo-fermer" onClick={onFermer} aria-label="Fermer"><X size={18} /></button>
        </header>
        <div className="mo-corps" data-lenis-prevent>{children}</div>
        {pied && <footer className="mo-pied">{pied}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** Demande de confirmation dans une modale (remplace la boîte grise du navigateur). */
export function Confirmation({ demande, onAnnuler }) {
  return (
    <Modale ouverte={!!demande} titre={demande?.titre} onFermer={onAnnuler} largeur={440} ton={demande?.danger ? "danger" : "normal"}
      pied={<>
        <button type="button" className="ed-bouton ed-bouton-clair" onClick={onAnnuler}>Annuler</button>
        <button type="button" className={`ed-bouton ${demande?.danger ? "ed-bouton-danger" : ""}`} onClick={() => { demande?.onOk(); onAnnuler(); }}>{demande?.ok || "Confirmer"}</button>
      </>}>
      <p className="mo-texte">{demande?.texte}</p>
    </Modale>
  );
}
