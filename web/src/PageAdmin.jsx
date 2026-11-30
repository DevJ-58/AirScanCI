// Espace d'administration, style éditorial épuré : grande typographie, filets fins, peu de boîtes.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, fmt, fmtDate, fmtHeure, jeton, useApi } from "./api";
import { remonter } from "./ambiance";
import { CarteZones } from "./carteZones";
import { Details, Etat } from "./composants";
import { Logo } from "./logo";
import { Confirmation, Modale } from "./modale";
import { CATEGORIES, codeIndice } from "./theme";

const RUBRIQUES = [
  ["tableau", "Tableau de bord", "Vue d'ensemble"],
  ["demo", "Démo", "Provoquer un pic"],
  ["alertes", "Alertes", "Journal et règles"],
  ["previsions", "Prévisions", "Le modèle"],
  ["stations", "Stations", "Les capteurs"],
  ["mesures", "Mesures", "Import et qualité"],
];
const NUMERO = Object.fromEntries(RUBRIQUES.map(([k], i) => [k, String(i + 1).padStart(2, "0")]));

function useAdmin(chemin, dep = 0, actif = true) {
  const [d, setD] = useState(null);
  const [e, setE] = useState(null);
  useEffect(() => {
    if (!actif || !chemin) return;
    api(chemin, { admin: true }).then((x) => { setD(x); setE(null); }).catch((x) => setE(x.message));
  }, [chemin, dep, actif]);
  return { donnees: d, erreur: e, chargement: !d && !e };
}

const Message = ({ m }) => (m ? <p className={`ed-message ${m.ok ? "ok" : "ko"}`} role="status">{m.t}</p> : null);

/** Ouverture de chaque rubrique, façon article. */
function Ouverture({ rubrique, titre, chapo, children }) {
  return (
    <header className="ed-ouverture">
      <p className="ed-surtitre">{NUMERO[rubrique]} — {RUBRIQUES.find(([k]) => k === rubrique)?.[2]}</p>
      <div className="ed-ouverture-ligne">
        <h1>{titre}</h1>
        {children && <div className="ed-ouverture-actions">{children}</div>}
      </div>
      {chapo && <p className="ed-chapo">{chapo}</p>}
    </header>
  );
}

function Onglets({ options, valeur, onChange }) {
  return (
    <div className="ed-onglets" role="tablist">
      {options.map(([k, l, n]) => (
        <button key={k} role="tab" aria-selected={k === valeur} className={k === valeur ? "actif" : ""} onClick={() => onChange(k)}>{l}{n ? <sup>{n}</sup> : null}</button>
      ))}
    </div>
  );
}

export default function PageAdmin({ onQuitter }) {
  const [connecte, setConnecte] = useState(!!jeton.lire());
  const [email, setEmail] = useState(null);
  const [rubrique, setRubrique] = useState("tableau");
  const [action, setAction] = useState(null);
  const actives = useApi(connecte ? "/alertes?actives=true" : null, { actif: connecte, intervalle: 10000 });
  useEffect(() => {
    if (connecte) api("/auth/moi", { admin: true }).then((r) => setEmail(r.email)).catch(() => setConnecte(false));
  }, [connecte]);
  if (!connecte) return <Connexion onOk={() => setConnecte(true)} />;
  const quitter = () => { jeton.ecrire(null); setConnecte(false); onQuitter?.(); };
  const aller = (k, a = null) => { setRubrique(k); setAction(a); remonter(); };
  const nbAlertes = actives.donnees?.length || 0;

  return (
    <div className="ed">
      <aside className="ed-colonne">
        <Link to="/" className="ed-marque"><Logo taille={34} /><span>AirScan CI<small>Administration</small></span></Link>
        <nav className="ed-menu" aria-label="Rubriques">
          {RUBRIQUES.map(([k, l]) => (
            <button key={k} className={k === rubrique ? "actif" : ""} onClick={() => aller(k)} aria-current={k === rubrique ? "page" : undefined}>
              <span>{l}</span>
              {k === "alertes" && nbAlertes > 0 && <em>{nbAlertes}</em>}
              {k === "demo" && <i className="ed-pastille-direct" aria-label="en direct" />}
            </button>
          ))}
        </nav>
        <div className="ed-compte">
          <p>{email || "…"}</p>
          <span><Link to="/">Voir le site</Link> · <button onClick={quitter}>Se déconnecter</button></span>
        </div>
      </aside>

      <main className="ed-page" key={rubrique}>
        {rubrique === "tableau" && <Tableau aller={aller} alertes={actives.donnees} />}
        {rubrique === "demo" && <Demo onAlertes={actives.recharger} />}
        {rubrique === "alertes" && <Alertes nbActives={nbAlertes} />}
        {rubrique === "previsions" && <Previsions />}
        {rubrique === "stations" && <Stations ouvrirAjout={action === "ajout"} />}
        {rubrique === "mesures" && <Mesures />}
      </main>
    </div>
  );
}

// ------------------------------------------------------------ Connexion
function Connexion({ onOk }) {
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [err, setErr] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const soumettre = async (e) => {
    e.preventDefault();
    setEnvoi(true); setErr(null);
    try {
      const r = await api("/auth/login", { methode: "POST", corps: { email, mot_de_passe: mdp } });
      jeton.ecrire(r.access_token);
      onOk();
    } catch (x) { setErr(x.message); } finally { setEnvoi(false); }
  };
  return (
    <div className="ed-connexion">
      <div className="ed-connexion-texte">
        <Logo taille={48} />
        <h1>Administration</h1>
        <p>Le poste de pilotage du réseau de surveillance de l'air d'Abidjan.</p>
      </div>
      <form className="ed-connexion-form" onSubmit={soumettre}>
        <label className="ed-champ"><span>Adresse e-mail</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
        <label className="ed-champ"><span>Mot de passe</span><input type="password" required value={mdp} onChange={(e) => setMdp(e.target.value)} autoComplete="current-password" /></label>
        {err && <p className="ed-message ko" role="alert">{err}</p>}
        <button className="ed-bouton ed-bouton-large" disabled={envoi}>{envoi ? "Connexion…" : "Se connecter"}</button>
        <Link to="/" className="ed-lien">← Retour au site</Link>
      </form>
    </div>
  );
}

// ------------------------------------------------------------ Tableau de bord
function Tableau({ aller, alertes }) {
  const st = useAdmin("/stations?toutes=true");
  const publiques = useApi("/stations", { intervalle: 10000 });
  const q = useAdmin("/qualite-donnees");
  const m = useAdmin("/modele");
  const actives = st.donnees?.filter((s) => s.active).length;
  const fiab = q.donnees?.par_station?.length ? q.donnees.par_station.reduce((a, s) => a + s.taux_fiabilite_pct, 0) / q.donnees.par_station.length : null;
  const h1 = m.donnees?.regression?.h1?.gradient_boosting;
  const nb = alertes?.length ?? 0;
  const liste = publiques.donnees || [];
  const indices = liste.map((s) => s.derniere_mesure?.indice).filter((x) => x != null);
  const air = CATEGORIES[codeIndice(indices.length ? indices.reduce((a, b) => a + b, 0) / indices.length : null)];
  const maj = liste[0]?.derniere_mesure?.horodatage;

  return (
    <>
      <Ouverture rubrique="tableau" titre="Tableau de bord">
        <button className="ed-bouton ed-bouton-clair" onClick={() => aller("stations", "ajout")}>Ajouter une station</button>
        <button className="ed-bouton" onClick={() => aller("demo")}>Lancer une démo</button>
      </Ouverture>

      <p className="ed-resume">
        À {fmtHeure(maj)}, l'air est <b style={{ "--cat": air?.couleur }}>{air?.libelle?.toLowerCase() ?? "…"}</b> à Abidjan.{" "}
        {nb ? <><button className="ed-inline" onClick={() => aller("alertes")}>{nb} alerte{nb > 1 ? "s" : ""}</button> en cours</> : "Aucune alerte en cours"},{" "}
        {actives ?? "…"} stations sur {st.donnees?.length ?? "…"} en service.
      </p>

      <section className="ed-chiffres">
        <div><strong>{actives ?? "—"}<small>/{st.donnees?.length ?? "—"}</small></strong><span>stations en service</span></div>
        <div className={nb ? "rouge" : ""}><strong>{alertes ? nb : "—"}</strong><span>alertes en cours</span></div>
        <div><strong>{fiab == null ? "—" : fmt(fiab, 1)}<small>%</small></strong><span>de mesures fiables</span></div>
        <div><strong>{h1 ? `±${h1.mae}` : "—"}</strong><span>µg/m³ d'écart à 1 h</span></div>
      </section>

      <section className="ed-section">
        <h2>L'air en ce moment</h2>
        <div className="ed-deux-colonnes">
          <div className="ed-carte">{liste.length > 0 && <CarteZones stations={liste} />}</div>
          <ol className="ed-quartiers">
            {[...liste].sort((a, b) => (b.derniere_mesure?.indice ?? 0) - (a.derniere_mesure?.indice ?? 0)).map((s) => {
              const c = CATEGORIES[s.derniere_mesure?.categorie?.code];
              return (
                <li key={s.id} style={{ "--cat": c?.couleur }}>
                  <span className="ed-quartier-nom">{s.nom}</span>
                  <span className="ed-quartier-niveau"><i />{c?.libelle ?? "—"}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="ed-section">
        <div className="ed-section-tete"><h2>Alertes en cours</h2>{nb > 0 && <button className="ed-lien" onClick={() => aller("alertes")}>Tout le journal →</button>}</div>
        {!nb ? <p className="ed-vide">Rien à signaler. Tout est calme sur le réseau.</p> : (
          <ul className="ed-lignes">
            {alertes.slice(0, 5).map((a) => (
              <li key={a.id} className="ed-ligne-alerte" style={{ "--cat": a.type === "pic_prevu" ? "#8b5cf6" : CATEGORIES[a.niveau]?.couleur }}>
                <time>{fmtHeure(a.horodatage_mesure)}</time><b>{a.station}</b><span>{a.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// ------------------------------------------------------------ Démo : provoquer un pic
const SCENARIOS = [
  ["calme", "Retour au calme", "bon"],
  ["peu_sain", "Peu sain", "degrade"],
  ["mauvais", "Mauvais", "mauvais"],
  ["tres_mauvais", "Très mauvais", "tres_mauvais"],
];

function Demo({ onAlertes }) {
  const stations = useApi("/stations", { intervalle: 8000 });
  const [choix, setChoix] = useState([]);
  const [scenario, setScenario] = useState("tres_mauvais");
  const [envoi, setEnvoi] = useState(false);
  const [journal, setJournal] = useState([]);
  const [err, setErr] = useState(null);
  const liste = stations.donnees || [];
  const basculer = (id) => setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const tous = choix.length === liste.length && liste.length > 0;
  const provoquer = async () => {
    setEnvoi(true); setErr(null);
    try {
      const r = await api("/simulation/pic", { methode: "POST", admin: true, corps: { station_ids: choix, scenario } });
      const lignes = r.resultats.map((x) => ({ t: r.horodatage, station: x.station, categorie: x.categorie, alertes: x.alertes_creees || [], motif: x.motif }));
      setJournal((j) => [...lignes.reverse(), ...j].slice(0, 30));
      await stations.recharger();
      onAlertes?.();
    } catch (x) { setErr(x.message); } finally { setEnvoi(false); }
  };
  const sc = SCENARIOS.find(([k]) => k === scenario);

  return (
    <>
      <Ouverture rubrique="demo" titre="Démo en direct"
        chapo="Simulez un épisode de pollution pendant la présentation : la mesure suit le même chemin qu'une vraie (indice, prévisions, alertes) et s'affiche aussitôt sur le site et l'application." />

      <section className="ed-demo">
        <div className="ed-demo-reglages">
          <div className="ed-etape">
            <p className="ed-etape-titre"><span>1</span> Quels quartiers ?</p>
            <ul className="ed-choix-quartiers">
              {liste.map((s) => {
                const c = CATEGORIES[s.derniere_mesure?.categorie?.code];
                const pris = choix.includes(s.id);
                return (
                  <li key={s.id}>
                    <button type="button" className={pris ? "pris" : ""} onClick={() => basculer(s.id)} aria-pressed={pris} style={{ "--cat": c?.couleur }}>
                      <span className="ed-coche" aria-hidden="true" />
                      <span className="ed-quartier-nom">{s.nom}</span>
                      <span className="ed-quartier-niveau"><i />{c?.libelle ?? "—"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="ed-lien" onClick={() => setChoix(tous ? [] : liste.map((s) => s.id))}>{tous ? "Tout désélectionner" : "Toute la ville"}</button>
          </div>

          <div className="ed-etape">
            <p className="ed-etape-titre"><span>2</span> Quelle intensité ?</p>
            <div className="ed-intensites">
              {SCENARIOS.map(([k, l, code]) => (
                <button type="button" key={k} className={k === scenario ? "pris" : ""} style={{ "--cat": CATEGORIES[code].couleur }} onClick={() => setScenario(k)}>{l}</button>
              ))}
            </div>
          </div>

          <div className="ed-etape">
            <p className="ed-etape-titre"><span>3</span> Lancer</p>
            <button className="ed-bouton ed-bouton-large ed-bouton-demo" style={{ "--cat": CATEGORIES[sc[2]].couleur }} disabled={!choix.length || envoi} onClick={provoquer}>
              {envoi ? "Envoi de la mesure…" : !choix.length ? "Choisissez au moins un quartier" : scenario === "calme" ? `Ramener le calme (${choix.length})` : `Provoquer un pic « ${sc[1].toLowerCase()} » (${choix.length})`}
            </button>
            {err && <p className="ed-message ko">{err}</p>}
          </div>
        </div>

        <div className="ed-demo-direct">
          <div className="ed-carte ed-carte-haute">{liste.length > 0 && <CarteZones stations={liste} />}</div>
          <div className="ed-section-tete"><h2>Ce qui s'est passé</h2>{journal.length > 0 && <button className="ed-lien" onClick={() => setJournal([])}>Effacer</button>}</div>
          {!journal.length ? <p className="ed-vide">Les épisodes que vous provoquez s'afficheront ici, avec les alertes envoyées.</p> : (
            <ul className="ed-lignes">
              {journal.map((l, i) => {
                const c = CATEGORIES[l.categorie];
                return (
                  <li key={i} className="ed-ligne-alerte" style={{ "--cat": c?.couleur || "#94a3b8" }}>
                    <time>{fmtHeure(l.t)}</time>
                    <b>{l.station}</b>
                    <span>{l.motif ? `Refusée : ${l.motif}` : <>passe à <strong>{c?.libelle?.toLowerCase()}</strong>{l.alertes.length ? ` · ${l.alertes.length} alerte${l.alertes.length > 1 ? "s" : ""} envoyée${l.alertes.length > 1 ? "s" : ""}` : ""}</>}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}

// ------------------------------------------------------------ Alertes
function Alertes({ nbActives }) {
  const [sous, setSous] = useState("journal");
  return (
    <>
      <Ouverture rubrique="alertes" titre="Alertes" chapo="Ce qui a été envoyé aux habitants, et la règle qui décide quand les prévenir." />
      <Onglets options={[["journal", "Journal", nbActives], ["regles", "Règle d'alerte"]]} valeur={sous} onChange={setSous} />
      {sous === "journal" ? <Journal /> : <Regles />}
    </>
  );
}

function Journal() {
  const a = useAdmin("/alertes?limite=200");
  const [filtre, setFiltre] = useState("toutes");
  const garde = (x, k) => k === "toutes" || (k === "actives" ? x.active : k === "pic_prevu" ? x.type === "pic_prevu" : x.type !== "pic_prevu");
  const liste = (a.donnees || []).filter((x) => garde(x, filtre));
  return (
    <Etat {...a}>
      <div className="ed-filtres">
        {[["toutes", "Toutes"], ["actives", "En cours"], ["pic_prevu", "Pics prévus"], ["mesure", "Air mesuré"]].map(([k, l]) => (
          <button key={k} className={k === filtre ? "actif" : ""} onClick={() => setFiltre(k)}>{l} <span>{(a.donnees || []).filter((x) => garde(x, k)).length}</span></button>
        ))}
      </div>
      {!liste.length ? <p className="ed-vide">Aucune alerte dans cette catégorie.</p> : (
        <ul className="ed-lignes">
          {liste.map((x) => {
            const pic = x.type === "pic_prevu";
            return (
              <li key={x.id} className="ed-ligne-journal" style={{ "--cat": pic ? "#8b5cf6" : CATEGORIES[x.niveau]?.couleur }}>
                <time>{fmtDate(x.horodatage_mesure)}</time>
                <div><b>{x.station}</b><span>{x.message}</span></div>
                <span className="ed-quartier-niveau"><i />{pic ? `Pic prévu · ${fmt(x.valeur * 100, 0)} %` : CATEGORIES[x.niveau]?.libelle}</span>
                <span className={`ed-etat ${x.active ? "on" : ""}`}>{x.active ? "En cours" : "Terminée"}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Etat>
  );
}

function Regles() {
  const [v, setV] = useState(0);
  const p = useAdmin("/parametres", v);
  const [vals, setVals] = useState({});
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (p.donnees) setVals(Object.fromEntries(p.donnees.map((x) => [x.cle, x.valeur]))); }, [p.donnees]);
  const maj = (k, val) => { setVals({ ...vals, [k]: val }); setMsg(null); };
  const enregistrer = async (e) => {
    e.preventDefault();
    try { await api("/parametres", { methode: "PUT", admin: true, corps: Object.entries(vals).map(([cle, valeur]) => ({ cle, valeur: String(valeur) })) }); setMsg({ ok: true, t: "Règle enregistrée. Elle s'applique dès la prochaine mesure." }); setV(v + 1); }
    catch (x) { setMsg({ ok: false, t: x.message }); }
  };
  const proba = Math.round(Number(vals.seuil_probabilite_pic || 0.5) * 100);
  const cat = CATEGORIES[vals.seuil_alerte_categorie];
  return (
    <Etat {...p}>
      <form onSubmit={enregistrer} className="ed-regle">
        <p className="ed-phrase">
          Prévenir les habitants quand l'air devient{" "}
          <select className="ed-trou" style={{ "--cat": cat?.couleur }} value={vals.seuil_alerte_categorie || ""} onChange={(e) => maj("seuil_alerte_categorie", e.target.value)} aria-label="Niveau d'air déclencheur">
            {Object.entries(CATEGORIES).map(([k, c]) => <option key={k} value={k}>{c.libelle.toLowerCase()}</option>)}
          </select>{" "}
          ou pire, ou quand un pic de pollution a au moins{" "}
          <span className="ed-trou ed-trou-nombre"><input type="number" min="5" max="95" step="5" value={proba} onChange={(e) => maj("seuil_probabilite_pic", (Math.min(95, Math.max(5, +e.target.value || 5)) / 100).toFixed(2))} aria-label="Chances minimales en pourcentage" />%</span>{" "}
          de chances d'arriver dans les{" "}
          <select className="ed-trou" value={vals.horizon_alerte_pic_h || "6"} onChange={(e) => maj("horizon_alerte_pic_h", e.target.value)} aria-label="Fenêtre de prévision">
            <option value="6">6 heures</option><option value="24">24 heures</option>
          </select>.
        </p>
        <p className="ed-phrase ed-phrase-petite">
          Un pic, c'est quand les particules fines dépassent{" "}
          <span className="ed-trou ed-trou-nombre"><input type="number" min="1" value={vals.seuil_pic_pm25 || ""} onChange={(e) => maj("seuil_pic_pm25", e.target.value)} aria-label="Seuil de pic en microgrammes" /></span> µg/m³.
        </p>
        <p className="ed-note">Les parties soulignées se modifient directement. Le modèle a été entraîné avec un pic à 75 µg/m³ : changer ce seuil modifie les statistiques, et il faut ré-entraîner le modèle pour l'appliquer aux prévisions.</p>
        <div className="ed-actions"><button className="ed-bouton">Enregistrer la règle</button><Message m={msg} /></div>
      </form>
    </Etat>
  );
}

// ------------------------------------------------------------ Prévisions
function Previsions() {
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [confirmer, setConfirmer] = useState(null);
  const m = useAdmin("/modele");
  const recalcul = async () => {
    setEnvoi(true);
    try { const r = await api("/modele/recalcul", { methode: "POST", admin: true }); setMsg({ ok: true, t: `Modèle ${r.version_modele} rechargé, prévisions recalculées.` }); }
    catch (x) { setMsg({ ok: false, t: x.message }); } finally { setEnvoi(false); }
  };
  const noms = { persistance: "Rien ne change (référence)", moyenne_saisonniere: "Moyenne saisonnière (référence)", ridge: "Régression Ridge", foret_aleatoire: "Forêt aléatoire", gradient_boosting: "Gradient boosting — en service" };
  const horizons = m.donnees ? Object.entries(m.donnees.regression) : [];
  return (
    <>
      <Ouverture rubrique="previsions" titre="Prévisions" chapo={m.donnees ? `Modèle ${m.donnees.version}, entraîné le ${m.donnees.date?.slice(0, 10).split("-").reverse().join("/")} sur les mesures de 2025, testé sur celles de 2026.` : undefined}>
        <button className="ed-bouton" disabled={envoi} onClick={() => setConfirmer({ titre: "Recalculer les prévisions ?", texte: "Le modèle est rechargé et toutes les prévisions sont recalculées. Cela prend quelques secondes.", ok: "Recalculer", onOk: recalcul })}>
          {envoi ? "Recalcul…" : "Recalculer"}
        </button>
      </Ouverture>
      <Message m={msg} />
      <Etat {...m}>
        <section className="ed-chiffres ed-chiffres-3">
          {horizons.map(([h, res]) => {
            const gb = res.gradient_boosting, ref = res.persistance;
            const gain = gb && ref ? Math.round((1 - gb.mae / ref.mae) * 100) : null;
            return (
              <div key={h}>
                <strong>±{gb?.mae}</strong>
                <span>µg/m³ d'écart moyen à {h.replace("h", "")} h</span>
                {gain != null && <em className={gain >= 0 ? "vert" : "orange"}>{gain >= 0 ? `${gain} % plus précis que « rien ne change »` : `${-gain} % moins précis`}</em>}
              </div>
            );
          })}
        </section>
        <section className="ed-section">
          <Details titre="Comparer tous les modèles testés">
            <div className="table-cadre">
              <table className="tableau">
                <thead><tr><th>Échéance</th><th>Modèle</th><th className="droite">Écart moyen</th><th className="droite">RMSE</th><th className="droite">R²</th></tr></thead>
                <tbody>{horizons.flatMap(([h, res]) => Object.entries(res).map(([nom, v]) => (
                  <tr key={h + nom} className={nom === "gradient_boosting" ? "ed-ligne-forte" : undefined}>
                    <td>+{h.replace("h", "")} h</td><td>{noms[nom] || nom}</td>
                    <td className="droite">{v.mae}</td><td className="droite">{v.rmse}</td><td className="droite">{v.r2}</td></tr>)))}</tbody>
              </table>
            </div>
          </Details>
        </section>
      </Etat>
      <Confirmation demande={confirmer} onAnnuler={() => setConfirmer(null)} />
    </>
  );
}

// ------------------------------------------------------------ Stations
function Stations({ ouvrirAjout }) {
  const [v, setV] = useState(0);
  const st = useAdmin("/stations?toutes=true", v);
  const publiques = useApi("/stations");
  const vide = { nom: "", commune: "", latitude: "", longitude: "", active: true };
  const [edit, setEdit] = useState(ouvrirAjout ? vide : null);
  const [confirmer, setConfirmer] = useState(null);
  const [msg, setMsg] = useState(null);
  const airDe = (id) => publiques.donnees?.find((x) => x.id === id)?.derniere_mesure?.categorie?.code;
  const corpsDe = (s, active) => ({ nom: s.nom, commune: s.commune || null, latitude: s.latitude === "" || s.latitude == null ? null : +s.latitude,
    longitude: s.longitude === "" || s.longitude == null ? null : +s.longitude, active });
  const fermer = useCallback(() => setEdit(null), []);
  const enregistrer = async (e) => {
    e?.preventDefault();
    try {
      await api(edit.id ? `/stations/${edit.id}` : "/stations", { methode: edit.id ? "PUT" : "POST", corps: corpsDe(edit, !!edit.active), admin: true });
      setMsg({ ok: true, t: `Station « ${edit.nom} » enregistrée.` }); setEdit(null); setV(v + 1);
    } catch (x) { setMsg({ ok: false, t: x.message }); }
  };
  const appliquer = async (s, active) => {
    try {
      if (!active) await api(`/stations/${s.id}`, { methode: "DELETE", admin: true });
      else await api(`/stations/${s.id}`, { methode: "PUT", corps: corpsDe(s, true), admin: true });
      setMsg({ ok: true, t: `Station « ${s.nom} » ${active ? "remise en service" : "mise hors service"}.` }); setV(v + 1);
    } catch (x) { setMsg({ ok: false, t: x.message }); }
  };
  const horsService = (s) => setConfirmer({ titre: "Mettre la station hors service ?", texte: `« ${s.nom} » ne remontera plus de mesures. Ses mesures passées sont conservées et vous pourrez la remettre en service à tout moment.`,
    ok: "Mettre hors service", danger: true, onOk: () => appliquer(s, false) });

  return (
    <>
      <Ouverture rubrique="stations" titre="Stations" chapo="Les capteurs installés dans les quartiers d'Abidjan.">
        <button className="ed-bouton" onClick={() => setEdit(vide)}>Ajouter une station</button>
      </Ouverture>
      <Message m={msg} />
      <Etat {...st}>
        <ul className="ed-lignes ed-stations">
          {st.donnees?.map((s) => {
            const c = CATEGORIES[airDe(s.id)];
            return (
              <li key={s.id} className={s.active ? "" : "eteinte"} style={{ "--cat": s.active ? c?.couleur : "#cbd5e1" }}>
                <div className="ed-station-nom"><b>{s.nom}</b><span>{s.commune || "Commune non renseignée"} · {fmt(s.latitude, 4)}, {fmt(s.longitude, 4)}</span></div>
                <span className="ed-quartier-niveau"><i />{s.active ? c?.libelle ?? "Pas de mesure" : "Hors service"}</span>
                <div className="ed-station-actions">
                  <button className="ed-lien" onClick={() => setEdit({ ...s })}>Modifier</button>
                  {s.active
                    ? <button className="ed-lien ed-lien-danger" onClick={() => horsService(s)}>Mettre hors service</button>
                    : <button className="ed-lien" onClick={() => appliquer(s, true)}>Remettre en service</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Etat>

      <Modale ouverte={!!edit} onFermer={fermer} titre={edit?.id ? "Modifier la station" : "Nouvelle station"}
        sousTitre={edit?.id ? edit.nom : "Le nom, la commune et la position GPS du capteur."}
        pied={<>
          <button type="button" className="ed-bouton ed-bouton-clair" onClick={fermer}>Annuler</button>
          <button type="submit" form="form-station" className="ed-bouton">Enregistrer</button>
        </>}>
        {edit && (
          <form id="form-station" className="ed-formulaire" onSubmit={enregistrer}>
            <label className="ed-champ"><span>Nom de la station</span><input required autoFocus value={edit.nom} onChange={(e) => setEdit({ ...edit, nom: e.target.value })} placeholder="Ex. Treichville marché" /></label>
            <label className="ed-champ"><span>Commune</span><input value={edit.commune || ""} onChange={(e) => setEdit({ ...edit, commune: e.target.value })} placeholder="Ex. Treichville" /></label>
            <div className="ed-deux">
              <label className="ed-champ"><span>Latitude</span><input type="number" step="any" value={edit.latitude ?? ""} onChange={(e) => setEdit({ ...edit, latitude: e.target.value })} placeholder="5.30" /></label>
              <label className="ed-champ"><span>Longitude</span><input type="number" step="any" value={edit.longitude ?? ""} onChange={(e) => setEdit({ ...edit, longitude: e.target.value })} placeholder="-4.00" /></label>
            </div>
            <label className="ed-case"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Station en service</label>
          </form>
        )}
      </Modale>
      <Confirmation demande={confirmer} onAnnuler={() => setConfirmer(null)} />
    </>
  );
}

// ------------------------------------------------------------ Mesures
function Mesures() {
  const [sous, setSous] = useState("import");
  return (
    <>
      <Ouverture rubrique="mesures" titre="Mesures" chapo="Ajoutez des mesures depuis un fichier, et vérifiez leur fiabilité." />
      <Onglets options={[["import", "Importer un fichier"], ["qualite", "Qualité des données"]]} valeur={sous} onChange={setSous} />
      {sous === "import" ? <Import /> : <Qualite />}
    </>
  );
}

function Import() {
  const [fichier, setFichier] = useState(null);
  const [rapport, setRapport] = useState(null);
  const [err, setErr] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [v, setV] = useState(0);
  const champ = useRef(null);
  const hist = useAdmin("/imports", v);
  const choisir = (f) => { if (f) { setFichier(f); setRapport(null); setErr(null); } };
  const fermer = useCallback(() => { setRapport(null); setFichier(null); }, []);
  const envoyer = async () => {
    const fd = new FormData(); fd.append("fichier", fichier);
    setEnvoi(true); setErr(null);
    try { setRapport(await api("/import", { methode: "POST", corps: fd, admin: true })); setV(v + 1); } catch (x) { setErr(x.message); } finally { setEnvoi(false); }
  };
  const total = rapport ? Math.max(rapport.lignes_total, 1) : 1;
  return (
    <>
      <div className={`ed-depot ${survol ? "survol" : ""} ${fichier ? "plein" : ""}`} role="button" tabIndex={0}
        onDragOver={(e) => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)}
        onDrop={(e) => { e.preventDefault(); setSurvol(false); choisir(e.dataTransfer.files?.[0]); }}
        onClick={() => champ.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && champ.current?.click()}>
        <strong>{fichier ? fichier.name : "Déposez un fichier CSV ici"}</strong>
        <span>{fichier ? `${(fichier.size / 1024).toFixed(0)} Ko — cliquez pour en choisir un autre` : "ou cliquez pour le choisir (20 Mo maximum)"}</span>
        <input ref={champ} type="file" accept=".csv,text/csv" hidden onChange={(e) => choisir(e.target.files[0])} />
      </div>
      <div className="ed-actions">
        <button className="ed-bouton" disabled={!fichier || envoi} onClick={envoyer}>{envoi ? "Vérification…" : "Vérifier et importer"}</button>
        <p className="ed-note">Colonnes : horodatage, station, pm25, pm10, no2, temperature_c, vent_kmh.</p>
      </div>
      {err && <p className="ed-message ko">{err}</p>}

      <section className="ed-section">
        <h2>Imports précédents</h2>
        {!hist.donnees?.length ? <p className="ed-vide">Aucun import pour le moment.</p> : (
          <ul className="ed-lignes">
            {hist.donnees.map((i) => (
              <li key={i.id} className="ed-ligne-import">
                <time>{fmtDate(i.cree_le)}</time>
                <div><b>{i.fichier}</b><span>par {i.auteur}</span></div>
                <span className="ed-trio"><em className="vert">{i.acceptees.toLocaleString("fr-FR")}</em> acceptées · <em className="orange">{i.corrigees}</em> corrigées · <em className="rouge">{i.rejetees}</em> rejetées</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modale ouverte={!!rapport} onFermer={fermer} titre="Import terminé" sousTitre={rapport?.fichier} largeur={580}
        pied={<button className="ed-bouton" onClick={fermer}>Terminé</button>}>
        {rapport && (
          <>
            <div className="ed-rapport">
              <div><strong>{rapport.lignes_total.toLocaleString("fr-FR")}</strong><span>lues</span></div>
              <div style={{ "--c": "#10b981" }}><strong>{rapport.acceptees.toLocaleString("fr-FR")}</strong><span>acceptées</span></div>
              <div style={{ "--c": "#eab308" }}><strong>{rapport.corrigees.toLocaleString("fr-FR")}</strong><span>corrigées</span></div>
              <div style={{ "--c": "#ef4444" }}><strong>{rapport.rejetees.toLocaleString("fr-FR")}</strong><span>rejetées</span></div>
            </div>
            <div className="ed-barre" aria-hidden="true">
              <i style={{ flex: rapport.acceptees / total, background: "#10b981" }} /><i style={{ flex: rapport.corrigees / total, background: "#eab308" }} /><i style={{ flex: rapport.rejetees / total, background: "#ef4444" }} />
            </div>
            {rapport.details.rejets.length > 0 && <Details titre={`Lignes rejetées (${rapport.details.rejets.length})`}><ul className="liste">{rapport.details.rejets.map((r, i) => <li key={i}>{r.ligne ? `Ligne ${r.ligne} : ` : ""}{r.motif}</li>)}</ul></Details>}
            {rapport.details.corrections.length > 0 && <Details titre={`Corrections (${rapport.details.corrections.length})`}><ul className="liste">{rapport.details.corrections.map((c, i) => <li key={i}>{c.station} · {c.horodatage} · {c.champ} {c.ancienne} → {c.nouvelle} ({c.motif})</li>)}</ul></Details>}
          </>
        )}
      </Modale>
    </>
  );
}

function Qualite() {
  const q = useAdmin("/qualite-donnees");
  return (
    <Etat {...q}>
      {q.donnees && (
        <>
          <ul className="ed-lignes">
            {q.donnees.par_station.map((s) => (
              <li key={s.station} className="ed-ligne-fiab">
                <div><b>{s.station}</b><span>{s.total.toLocaleString("fr-FR")} mesures · {s.corrige} corrigées · {s.suspect} suspectes</span></div>
                <div className="ed-jauge"><i style={{ width: `${s.taux_fiabilite_pct}%`, background: s.taux_fiabilite_pct > 99 ? "#10b981" : "#eab308" }} /></div>
                <strong>{fmt(s.taux_fiabilite_pct, 1)} %</strong>
              </li>
            ))}
          </ul>
          <p className="ed-note">{q.donnees.total_corrections} corrections automatiques au total.</p>
          {q.donnees.corrections_recentes?.length > 0 && (
            <Details titre="Voir les dernières corrections">
              <div className="table-cadre"><table className="tableau"><thead><tr><th>Mesure</th><th>Station</th><th>Valeur</th><th className="droite">Avant</th><th className="droite">Après</th><th>Raison</th></tr></thead>
                <tbody>{q.donnees.corrections_recentes.map((c, i) => (
                  <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(c.horodatage)}</td><td>{c.station}</td><td><code>{c.champ}</code></td>
                    <td className="droite" style={{ color: "#b91c1c" }}>{fmt(c.ancienne_valeur)}</td><td className="droite" style={{ color: "#047857", fontWeight: 600 }}>{fmt(c.nouvelle_valeur)}</td>
                    <td>{c.motif}</td></tr>
                ))}</tbody></table></div>
            </Details>
          )}
        </>
      )}
    </Etat>
  );
}
