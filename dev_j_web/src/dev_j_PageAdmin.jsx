import { BellRing, BrainCircuit, Database, FileUp, LogOut, MapPin, Plus, RefreshCw, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api, fmt, fmtDate, jeton } from "./dev_j_api";
import { Bandeau, BadgeCategorie, Chiffre, Etat } from "./dev_j_composants";
import { LIBELLES } from "./dev_j_theme";

const ONGLETS = [
  ["stations", "Stations", MapPin], ["import", "Import CSV", FileUp], ["seuils", "Seuils d'alerte", SlidersHorizontal],
  ["alertes", "Journal des alertes", BellRing], ["qualite", "Qualité des données", Database], ["modele", "Modèle IA", BrainCircuit],
];

export default function PageAdmin({ onQuitter }) {
  const [connecte, setConnecte] = useState(!!jeton.lire());
  const [email, setEmail] = useState(null);
  const [onglet, setOnglet] = useState("stations");
  useEffect(() => {
    if (connecte) api("/auth/moi", { admin: true }).then((r) => setEmail(r.email)).catch(() => setConnecte(false));
  }, [connecte]);
  if (!connecte) return <Connexion onOk={() => setConnecte(true)} />;
  return (
    <>
      <Bandeau surtitre="Espace réservé" titre="Administration" description={email ? `Connecté en tant que ${email}` : undefined}>
        <button className="bouton-secondaire" onClick={() => { jeton.ecrire(null); setConnecte(false); onQuitter?.(); }} style={{ background: "rgba(255,255,255,.1)", color: "#fff" }}><LogOut size={15} /> Se déconnecter</button>
      </Bandeau>
      <nav className="onglets" role="tablist">
        {ONGLETS.map(([k, l, I]) => (
          <button key={k} role="tab" aria-selected={k === onglet} className={k === onglet ? "actif" : ""} onClick={() => setOnglet(k)}><I size={16} /> {l}</button>
        ))}
      </nav>
      <div key={onglet}>
        {onglet === "stations" && <Stations />}
        {onglet === "import" && <Import />}
        {onglet === "seuils" && <Seuils />}
        {onglet === "alertes" && <Journal />}
        {onglet === "qualite" && <Qualite />}
        {onglet === "modele" && <Modele />}
      </div>
    </>
  );
}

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
    <div className="connexion-page">
      <form className="connexion" onSubmit={soumettre}>
        <span className="logo-carre" style={{ width: 52, height: 52, borderRadius: 16 }}><ShieldCheck size={26} /></span>
        <div>
          <h1>Espace administrateur</h1>
          <p className="petit" style={{ marginTop: 6 }}>Gestion des stations, imports, seuils d'alerte et modèle.</p>
        </div>
        <label className="champ">Adresse e-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
        <label className="champ">Mot de passe<input type="password" required value={mdp} onChange={(e) => setMdp(e.target.value)} autoComplete="current-password" /></label>
        {err && <p className="erreur" role="alert">{err}</p>}
        <button className="bouton" disabled={envoi} style={{ justifyContent: "center" }}>{envoi ? "Connexion…" : "Se connecter"}</button>
      </form>
    </div>
  );
}

function useAdmin(chemin, dep = 0) {
  const [d, setD] = useState(null);
  const [e, setE] = useState(null);
  useEffect(() => { api(chemin, { admin: true }).then(setD).catch((x) => setE(x.message)); }, [chemin, dep]);
  return { donnees: d, erreur: e, chargement: !d && !e };
}

function Stations() {
  const [v, setV] = useState(0);
  const st = useAdmin("/stations?toutes=true", v);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState(null);
  const enregistrer = async (e) => {
    e.preventDefault();
    const corps = { nom: edit.nom, commune: edit.commune || null, latitude: edit.latitude === "" ? null : +edit.latitude,
      longitude: edit.longitude === "" ? null : +edit.longitude, active: !!edit.active };
    try {
      await api(edit.id ? `/stations/${edit.id}` : "/stations", { methode: edit.id ? "PUT" : "POST", corps, admin: true });
      setMsg({ ok: true, t: "Station enregistrée." }); setEdit(null); setV(v + 1);
    } catch (x) { setMsg({ ok: false, t: x.message }); }
  };
  const desactiver = async (s) => {
    if (!confirm(`Désactiver la station « ${s.nom} » ? Ses mesures sont conservées.`)) return;
    await api(`/stations/${s.id}`, { methode: "DELETE", admin: true }); setV(v + 1);
  };
  return (
    <Etat {...st}>
      <section className="bloc" style={{ marginTop: 20 }}>
        <div className="bloc-tete"><div><h2>Stations de mesure</h2><p className="petit">Ajout, modification, coordonnées géographiques et désactivation</p></div>
          <button className="bouton" onClick={() => setEdit({ nom: "", commune: "", latitude: "", longitude: "", active: true })}><Plus size={16} /> Ajouter une station</button></div>
        {msg && <p className={msg.ok ? "succes" : "erreur"} style={{ marginBottom: 12 }}>{msg.t}</p>}
        <div className="table-cadre">
          <table className="tableau">
            <thead><tr><th>Nom</th><th>Commune</th><th className="droite">Latitude</th><th className="droite">Longitude</th><th>État</th><th /></tr></thead>
            <tbody>{st.donnees?.map((s) => (
              <tr key={s.id}><td><b style={{ color: "var(--encre)", fontWeight: 600 }}>{s.nom}</b></td><td>{s.commune}</td><td className="droite">{fmt(s.latitude, 4)}</td>
                <td className="droite">{fmt(s.longitude, 4)}</td><td><span className={`statut ${s.active ? "statut-ok" : "statut-off"}`}>{s.active ? "Active" : "Désactivée"}</span></td>
                <td className="droite"><div className="actions" style={{ justifyContent: "flex-end" }}>
                  <button className="bouton-fantome" onClick={() => setEdit({ ...s })}>Modifier</button>
                  {s.active && <button className="bouton-fantome bouton-danger" onClick={() => desactiver(s)}>Désactiver</button>}</div></td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      {edit && (
        <div className="modale-fond" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
          <form className="modale formulaire" onSubmit={enregistrer}>
            <div className="bloc-tete" style={{ margin: 0 }}><h2>{edit.id ? "Modifier la station" : "Nouvelle station"}</h2>
              <button type="button" className="bouton-fantome" onClick={() => setEdit(null)} aria-label="Fermer"><X size={18} /></button></div>
            <label className="champ">Nom<input required value={edit.nom} onChange={(e) => setEdit({ ...edit, nom: e.target.value })} /></label>
            <label className="champ">Commune<input value={edit.commune || ""} onChange={(e) => setEdit({ ...edit, commune: e.target.value })} /></label>
            <div className="formulaire-2">
              <label className="champ">Latitude<input type="number" step="any" value={edit.latitude ?? ""} onChange={(e) => setEdit({ ...edit, latitude: e.target.value })} /></label>
              <label className="champ">Longitude<input type="number" step="any" value={edit.longitude ?? ""} onChange={(e) => setEdit({ ...edit, longitude: e.target.value })} /></label>
            </div>
            <label className="case"><input type="checkbox" checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Station active</label>
            <div className="actions"><button className="bouton">Enregistrer</button><button type="button" className="bouton-secondaire" onClick={() => setEdit(null)}>Annuler</button></div>
          </form>
        </div>
      )}
    </Etat>
  );
}

function Import() {
  const [fichier, setFichier] = useState(null);
  const [rapport, setRapport] = useState(null);
  const [err, setErr] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [v, setV] = useState(0);
  const hist = useAdmin("/imports", v);
  const envoyer = async (e) => {
    e.preventDefault();
    const fd = new FormData(); fd.append("fichier", fichier);
    setEnvoi(true); setErr(null); setRapport(null);
    try { setRapport(await api("/import", { methode: "POST", corps: fd, admin: true })); setV(v + 1); } catch (x) { setErr(x.message); } finally { setEnvoi(false); }
  };
  return (
    <div style={{ display: "grid", gap: 20, marginTop: 20 }}>
      <form className="bloc" onSubmit={envoyer}>
        <div className="bloc-tete"><div><h2>Importer des mesures</h2><p className="petit">Chaque ligne est contrôlée, corrigée si possible, puis enregistrée avec son indice</p></div></div>
        <div className="depot">
          <FileUp size={30} />
          <b style={{ color: "var(--encre)" }}>{fichier ? fichier.name : "Choisissez un fichier CSV"}</b>
          <span className="petit">Colonnes : horodatage, station, pm25, pm10, no2, temperature_c, vent_kmh · UTF-8 · 20 Mo max.</span>
          <input type="file" accept=".csv,text/csv" required onChange={(e) => setFichier(e.target.files[0])} />
          <button className="bouton" disabled={envoi || !fichier}>{envoi ? "Import en cours…" : "Importer et valider"}</button>
        </div>
        {err && <p className="erreur" style={{ marginTop: 12 }}>{err}</p>}
      </form>
      {rapport && (
        <section className="bloc">
          <div className="bloc-tete"><h2>Rapport de validation · {rapport.fichier}</h2></div>
          <div className="chiffres">
            <Chiffre titre="Lignes lues" valeur={rapport.lignes_total} ton="#0284c7" />
            <Chiffre titre="Acceptées" valeur={rapport.acceptees} ton="#10b981" />
            <Chiffre titre="Corrigées" valeur={rapport.corrigees} ton="#eab308" />
            <Chiffre titre="Rejetées" valeur={rapport.rejetees} ton="#ef4444" />
          </div>
          {rapport.details.rejets.length > 0 && <><h3 style={{ marginTop: 20 }}>Rejets</h3><ul className="liste">{rapport.details.rejets.map((r, i) => <li key={i}>{r.ligne ? `Ligne ${r.ligne} : ` : ""}{r.motif}</li>)}</ul></>}
          {rapport.details.corrections.length > 0 && <><h3 style={{ marginTop: 20 }}>Corrections</h3><ul className="liste">{rapport.details.corrections.map((c, i) => <li key={i}>{c.station} · {c.horodatage} · {c.champ} {c.ancienne} → {c.nouvelle} ({c.motif})</li>)}</ul></>}
        </section>
      )}
      <section className="bloc">
        <div className="bloc-tete"><h2>Historique des imports</h2></div>
        {hist.donnees?.length === 0 ? <p className="petit">Aucun import pour le moment.</p> : (
          <div className="table-cadre"><table className="tableau"><thead><tr><th>Date</th><th>Fichier</th><th className="droite">Lues</th><th className="droite">Acceptées</th><th className="droite">Corrigées</th><th className="droite">Rejetées</th><th>Auteur</th></tr></thead>
            <tbody>{hist.donnees?.map((i) => <tr key={i.id}><td>{fmtDate(i.cree_le)}</td><td>{i.fichier}</td><td className="droite">{i.lignes_total}</td><td className="droite">{i.acceptees}</td><td className="droite">{i.corrigees}</td><td className="droite">{i.rejetees}</td><td>{i.auteur}</td></tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}

function Seuils() {
  const [v, setV] = useState(0);
  const p = useAdmin("/parametres", v);
  const [vals, setVals] = useState({});
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (p.donnees) setVals(Object.fromEntries(p.donnees.map((x) => [x.cle, x.valeur]))); }, [p.donnees]);
  const enregistrer = async (e) => {
    e.preventDefault();
    try { await api("/parametres", { methode: "PUT", admin: true, corps: Object.entries(vals).map(([cle, valeur]) => ({ cle, valeur: String(valeur) })) }); setMsg({ ok: true, t: "Paramètres enregistrés." }); setV(v + 1); }
    catch (x) { setMsg({ ok: false, t: x.message }); }
  };
  return (
    <Etat {...p}>
      <form className="bloc formulaire" onSubmit={enregistrer} style={{ marginTop: 20, maxWidth: 760 }}>
        <div className="bloc-tete" style={{ margin: 0 }}><div><h2>Seuils d'alerte</h2><p className="petit">Une alerte n'est pas répétée tant que la situation ne change pas</p></div></div>
        <div className="formulaire-2">
          <label className="champ">Alerte mesurée à partir de la catégorie
            <select value={vals.seuil_alerte_categorie || ""} onChange={(e) => setVals({ ...vals, seuil_alerte_categorie: e.target.value })}>
              {Object.entries(LIBELLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="champ">Probabilité de pic déclenchant une alerte
            <input type="number" step="0.05" min="0.05" max="0.99" value={vals.seuil_probabilite_pic || ""} onChange={(e) => setVals({ ...vals, seuil_probabilite_pic: e.target.value })} /></label>
          <label className="champ">Fenêtre de prévision du pic
            <select value={vals.horizon_alerte_pic_h || "6"} onChange={(e) => setVals({ ...vals, horizon_alerte_pic_h: e.target.value })}>
              <option value="6">6 heures</option><option value="24">24 heures</option></select></label>
          <label className="champ">Définition d'un pic (PM2,5, µg/m³)
            <input type="number" min="1" value={vals.seuil_pic_pm25 || ""} onChange={(e) => setVals({ ...vals, seuil_pic_pm25: e.target.value })} /></label>
        </div>
        <p className="note" style={{ margin: 0 }}>Le classifieur a été entraîné avec un pic défini à 75 µg/m³. Changer cette définition modifie les statistiques affichées ;
          pour l'appliquer au modèle, il faut le ré-entraîner.</p>
        {msg && <p className={msg.ok ? "succes" : "erreur"}>{msg.t}</p>}
        <div><button className="bouton">Enregistrer les seuils</button></div>
      </form>
    </Etat>
  );
}

function Journal() {
  const a = useAdmin("/alertes?limite=200");
  return (
    <Etat {...a}>
      <section className="bloc" style={{ marginTop: 20 }}>
        <div className="bloc-tete"><div><h2>Journal des alertes</h2><p className="petit">{a.donnees?.length ?? 0} alertes · les plus récentes en premier</p></div></div>
        {a.donnees?.length === 0 ? <p className="petit">Aucune alerte enregistrée.</p> : (
          <div className="table-cadre"><table className="tableau"><thead><tr><th>Mesure</th><th>Station</th><th>Type</th><th>Niveau</th><th>Message</th><th>État</th></tr></thead>
            <tbody>{a.donnees?.map((x) => (
              <tr key={x.id}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(x.horodatage_mesure)}</td><td>{x.station}</td>
                <td><span className={`etiquette ${x.type === "pic_prevu" ? "etiquette-pic" : ""}`}>{x.type === "pic_prevu" ? "Pic prévu" : "Mesuré"}</span></td>
                <td>{x.type === "pic_prevu" ? <b>{fmt(x.valeur * 100, 0)} %</b> : <BadgeCategorie code={x.niveau} taille="sm" />}</td>
                <td style={{ minWidth: 280 }}>{x.message}</td>
                <td><span className={`statut ${x.active ? "statut-actif" : "statut-off"}`}>{x.active ? "Active" : "Close"}</span></td></tr>
            ))}</tbody></table></div>
        )}
      </section>
    </Etat>
  );
}

function Qualite() {
  const q = useAdmin("/qualite-donnees");
  return (
    <Etat {...q}>
      {q.donnees && (
        <div style={{ display: "grid", gap: 20, marginTop: 20 }}>
          <section className="chiffres">{q.donnees.par_station.map((s) => (
            <Chiffre key={s.station} titre={s.station} valeur={fmt(s.taux_fiabilite_pct, 2)} unite="% valides" ton={s.taux_fiabilite_pct > 99 ? "#10b981" : "#eab308"}
              sous={`${s.corrige} corrigées · ${s.suspect} suspectes · ${s.total.toLocaleString("fr-FR")} mesures`} />
          ))}</section>
          <section className="bloc">
            <div className="bloc-tete"><div><h2>Journal des corrections</h2><p className="petit">{q.donnees.total_corrections} corrections tracées · 100 plus récentes</p></div></div>
            <div className="table-cadre"><table className="tableau"><thead><tr><th>Mesure</th><th>Station</th><th>Champ</th><th className="droite">Avant</th><th className="droite">Après</th><th>Motif</th><th>Source</th></tr></thead>
              <tbody>{q.donnees.corrections_recentes.map((c, i) => (
                <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(c.horodatage)}</td><td>{c.station}</td><td><code>{c.champ}</code></td>
                  <td className="droite" style={{ color: "#b91c1c" }}>{fmt(c.ancienne_valeur)}</td><td className="droite" style={{ color: "#047857", fontWeight: 600 }}>{fmt(c.nouvelle_valeur)}</td>
                  <td>{c.motif}</td><td className="petit">{c.source}</td></tr>
              ))}</tbody></table></div>
          </section>
        </div>
      )}
    </Etat>
  );
}

function Modele() {
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const m = useAdmin("/modele");
  const recalcul = async () => {
    setEnvoi(true);
    try { const r = await api("/modele/recalcul", { methode: "POST", admin: true }); setMsg({ ok: true, t: `Modèle ${r.version_modele} rechargé, prévisions recalculées.` }); }
    catch (x) { setMsg({ ok: false, t: x.message }); } finally { setEnvoi(false); }
  };
  const noms = { persistance: "Persistance (réf. 1)", moyenne_saisonniere: "Moyenne saisonnière (réf. 2)", ridge: "Régression Ridge", foret_aleatoire: "Forêt aléatoire", gradient_boosting: "Gradient boosting (déployé)" };
  return (
    <section className="bloc" style={{ marginTop: 20 }}>
      <div className="bloc-tete">
        <div><h2>Modèle d'IA</h2><p className="petit">Version {m.donnees?.version} · entraîné le {m.donnees?.date?.replace("T", " à ")}</p></div>
        <button className="bouton" onClick={recalcul} disabled={envoi}><RefreshCw size={15} /> {envoi ? "Recalcul…" : "Recharger et recalculer"}</button>
      </div>
      {msg && <p className={msg.ok ? "succes" : "erreur"} style={{ marginBottom: 12 }}>{msg.t}</p>}
      {m.donnees && (
        <div className="table-cadre">
          <table className="tableau">
            <thead><tr><th>Horizon</th><th>Modèle</th><th className="droite">MAE</th><th className="droite">RMSE</th><th className="droite">R²</th></tr></thead>
            <tbody>{Object.entries(m.donnees.regression).flatMap(([h, res]) => Object.entries(res).map(([nom, v]) => (
              <tr key={h + nom} style={nom === "gradient_boosting" ? { background: "var(--surface-2)" } : undefined}>
                <td>+{h.replace("h", "")} h</td><td style={nom === "gradient_boosting" ? { fontWeight: 600, color: "var(--encre)" } : undefined}>{noms[nom] || nom}</td>
                <td className="droite">{v.mae}</td><td className="droite">{v.rmse}</td><td className="droite">{v.r2}</td></tr>)))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
