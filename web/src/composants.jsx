import { AppWindow, ArrowRight, Baby, Bike, Check, ChevronDown, CloudFog, CloudSun, Leaf, OctagonAlert, Shield, TriangleAlert, X } from "lucide-react";
import { Link } from "react-router-dom";
import { fmt } from "./api";
import { CATEGORIES, CONSEILS, couleurIndice } from "./theme";

/** Échelle simple à 5 crans : on voit tout de suite où l'on se situe. */
export function Niveau({ code, sombre = false }) {
  const n = CATEGORIES[code]?.niveau ?? 0;
  return (
    <div className={`niveau ${sombre ? "niveau-sombre" : ""}`} aria-label={`Niveau ${n} sur 5`}>
      <div className="niveau-crans">
        {Object.entries(CATEGORIES).map(([k, c]) => <i key={k} style={{ background: c.niveau <= n ? c.couleur : undefined }} className={c.niveau === n ? "actif" : ""} />)}
      </div>
      <span>{n} sur 5</span>
    </div>
  );
}

const ICONES_CONSEIL = { sport: Bike, enfants: Baby, fenetres: AppWindow, masque: Shield };
const ETATS = { oui: { icone: Check, cls: "oui" }, prudence: { icone: TriangleAlert, cls: "prudence" }, non: { icone: X, cls: "non" } };

/** Quatre conseils du quotidien : sport, enfants, fenêtres, masque. */
export function Conseils({ code, sombre = false }) {
  const c = CONSEILS[code];
  if (!c) return null;
  return (
    <ul className={`conseils-grille ${sombre ? "conseils-sombre" : ""}`}>
      {Object.entries(c).map(([k, [etat, texte]]) => {
        const I = ICONES_CONSEIL[k], E = ETATS[etat];
        const [titre, detail] = texte.split(" : ");
        return (
          <li key={k} className={`conseil-${E.cls}`}>
            <span className="conseil-icone"><I size={20} /></span>
            <span className="conseil-texte"><b>{titre}</b>{detail}</span>
            <span className="conseil-etat" aria-hidden="true"><E.icone size={15} strokeWidth={3} /></span>
          </li>
        );
      })}
    </ul>
  );
}

/** Volet repliable pour les détails techniques (chiffres, graphiques). */
export function Details({ titre = "Voir les chiffres", children, ouvert = false }) {
  return (
    <details className="details" open={ouvert}>
      <summary><span>{titre}</span><ChevronDown size={18} /></summary>
      <div className="details-corps">{children}</div>
    </details>
  );
}

const ICONES = { bon: Leaf, moyen: CloudSun, degrade: CloudFog, mauvais: TriangleAlert, tres_mauvais: OctagonAlert };

export function IconeCategorie({ code, size = 16 }) {
  const I = ICONES[code] || CloudSun;
  return <I size={size} strokeWidth={2.2} aria-hidden="true" />;
}

/** Catégorie : couleur + icône + mot (jamais la couleur seule). */
export function BadgeCategorie({ code, taille = "md" }) {
  const c = CATEGORIES[code];
  if (!c) return <span className="badge badge-vide">—</span>;
  return (
    <span className={`badge badge-${taille}`} style={{ "--cat": c.couleur, "--cat-texte": c.texte }}>
      <IconeCategorie code={code} size={taille === "lg" ? 17 : 13} />
      {c.libelle}
    </span>
  );
}

/** Pastille ronde colorée avec l'icône de la catégorie. */
export function Pastille({ code, taille = 44 }) {
  const c = CATEGORIES[code];
  return (
    <span className="pastille" style={{ "--cat": c?.couleur || "#94a3b8", width: taille, height: taille }}>
      <IconeCategorie code={code} size={Math.round(taille * 0.45)} />
    </span>
  );
}

/** Bouton pilule façon « Continuer → ». */
export function BoutonFleche({ to, href, onClick, children, variante = "vif" }) {
  const contenu = <>{children}<span className="fleche"><ArrowRight size={18} strokeWidth={2.4} /></span></>;
  const cls = `bouton-fleche bouton-${variante}`;
  if (to) return <Link to={to} className={cls}>{contenu}</Link>;
  if (href) return <a href={href} className={cls}>{contenu}</a>;
  return <button className={cls} onClick={onClick}>{contenu}</button>;
}

/** Jauge 270° segmentée (0-300). */
export function JaugeAqi({ indice, taille = 220, legende = "indice", sombre = false }) {
  const ep = 14, r = (taille - ep) / 2 - 4, cx = taille / 2, cy = taille / 2, debut = 135, total = 270, max = 300;
  const pt = (a) => { const rad = (a * Math.PI) / 180; return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]; };
  const arc = (a0, a1) => { const [x0, y0] = pt(a0); const [x1, y1] = pt(a1); return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
  const bornes = [0, 50, 100, 150, 200, 300];
  const v = Math.max(0, Math.min(indice ?? 0, max));
  const [nx, ny] = pt(debut + (v / max) * total);
  return (
    <svg className={`jauge-aqi ${sombre ? "jauge-sombre" : ""}`} viewBox={`0 0 ${taille} ${taille}`} width="100%" style={{ maxWidth: taille }} role="img" aria-label={`Indice ${indice ?? "indisponible"}`}>
      {Object.keys(CATEGORIES).map((c, i) => (
        <path key={c} d={arc(debut + (bornes[i] / max) * total + 1.4, debut + (bornes[i + 1] / max) * total - 1.4)}
          stroke={CATEGORIES[c].couleur} strokeOpacity={v >= bornes[i] ? 1 : 0.2} strokeWidth={ep} fill="none" strokeLinecap="round" />
      ))}
      {indice != null && <circle cx={nx} cy={ny} r={ep / 2 + 5} fill={sombre ? "#06121f" : "#fff"} stroke={couleurIndice(indice)} strokeWidth={4} />}
      <text x={cx} y={cy + 8} textAnchor="middle" className="jauge-valeur">{indice ?? "—"}</text>
      <text x={cx} y={cy + 34} textAnchor="middle" className="jauge-legende">{legende}</text>
    </svg>
  );
}

export function Sparkline({ donnees, couleur = "var(--vif-fonce)", hauteur = 40, largeur = 140 }) {
  const vals = (donnees || []).map((d) => d.pm25).filter((x) => x != null);
  if (vals.length < 2) return <div style={{ height: hauteur, width: largeur }} />;
  const min = Math.min(...vals), max = Math.max(...vals), e = max - min || 1;
  const X = (i) => (i / (vals.length - 1)) * largeur;
  const Y = (v) => hauteur - 4 - ((v - min) / e) * (hauteur - 8);
  const ligne = vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${largeur} ${hauteur}`} width={largeur} height={hauteur} aria-hidden="true" className="sparkline">
      <path d={ligne} stroke={couleur} strokeWidth="2.2" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={X(vals.length - 1)} cy={Y(vals[vals.length - 1])} r="3.5" fill={couleur} />
    </svg>
  );
}

export function Chiffre({ titre, valeur, unite, sous, ton }) {
  return (
    <div className="chiffre" style={ton ? { "--ton": ton } : undefined}>
      <span className="chiffre-titre">{titre}</span>
      <span className="chiffre-valeur">{valeur}{unite && <small>{unite}</small>}</span>
      {sous && <span className="chiffre-sous">{sous}</span>}
    </div>
  );
}

export function Etat({ chargement, erreur, children }) {
  if (erreur) return <div className="etat etat-erreur">Le service est momentanément indisponible. Réessayez dans un instant.</div>;
  if (chargement) return <div className="etat"><span className="spinner" /> Chargement…</div>;
  return children;
}

export function TooltipGraph({ active, payload, label, formatLabel, unite = "µg/m³" }) {
  if (!active || !payload?.length) return null;
  const lignes = payload.filter((p) => p.value !== null && p.value !== undefined);
  if (!lignes.length) return null;
  return (
    <div className="tooltip">
      <div className="tooltip-titre">{formatLabel ? formatLabel(label) : label}</div>
      {lignes.map((p) => (
        <div key={p.dataKey} className="tooltip-ligne">
          <span><i style={{ background: p.color || p.stroke }} />{p.name}</span><b>{fmt(p.value)} <small>{unite}</small></b>
        </div>
      ))}
    </div>
  );
}

/** Bandeau de titre sombre des pages intérieures. */
export function Bandeau({ surtitre, titre, accent, description, children }) {
  return (
    <header className="bandeau">
      <div className="bandeau-texte">
        {surtitre && <p className="surtitre">{surtitre}</p>}
        <h1>{titre}{accent && <><br /><em>{accent}</em></>}</h1>
        {description && <p className="bandeau-description">{description}</p>}
      </div>
      {children && <div className="bandeau-actions">{children}</div>}
    </header>
  );
}

export function Segments({ options, valeur, onChange, label, sombre = false }) {
  return (
    <div className={`segments ${sombre ? "segments-sombre" : ""}`} role="tablist" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={k === valeur} className={k === valeur ? "actif" : ""} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

export function EchelleCategories() {
  return (
    <div className="echelle" aria-label="Échelle de l'indice">
      {Object.entries(CATEGORIES).map(([k, c]) => (
        <div key={k} className="echelle-cran" style={{ "--cat": c.couleur, "--cat-texte": c.texte }}>
          <i />
          <span className="echelle-libelle">{c.libelle}</span>
          <span className="echelle-plage">{c.plage}</span>
        </div>
      ))}
    </div>
  );
}
