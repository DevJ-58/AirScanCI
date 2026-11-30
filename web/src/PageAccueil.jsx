import L from "leaflet";
import { ArrowUpRight, BellRing } from "lucide-react";
import { useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, Tooltip } from "react-leaflet";
import { Link } from "react-router-dom";
import { fmtDate, fmtHeure, useApi } from "./api";
import { Compteur, Defilant, Orbe, encreSur } from "./ambiance";
import { BadgeCategorie, BoutonFleche, Conseils, Etat, IconeCategorie } from "./composants";
import { CATEGORIES, CONSEILS, PHOTO_HERO, PHOTO_SECOURS, codeIndice, couleurIndice, court, evolution, phrasePic } from "./theme";

/** Petite courbe des dernières 24 h, remplie d'un dégradé de la couleur du quartier. */
function Courbe({ serie, couleur, id }) {
  const vals = (serie || []).map((d) => d.pm25).filter((x) => x != null);
  if (vals.length < 2) return <div className="courbe courbe-vide" />;
  const min = Math.min(...vals), max = Math.max(...vals), e = max - min || 1;
  const X = (i) => (i / (vals.length - 1)) * 100;
  const Y = (v) => 36 - ((v - min) / e) * 30;
  const ligne = vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(2)} ${Y(v).toFixed(2)}`).join("");
  return (
    <svg className="courbe" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={couleur} stopOpacity=".12" /><stop offset="1" stopColor={couleur} stopOpacity="0" /></linearGradient></defs>
      <path d={`${ligne}L100 40L0 40Z`} fill={`url(#${id})`} />
      <path d={ligne} stroke={couleur} strokeWidth="1.6" fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function CarteQuartier({ s, grande = false, rang }) {
  const m = s.derniere_mesure;
  const code = m?.categorie?.code;
  const c = CATEGORIES[code];
  const chemin = useMemo(() => {
    if (!m?.horodatage) return null;
    const debut = new Date(new Date(m.horodatage + "Z").getTime() - 864e5).toISOString().slice(0, 16);
    return `/stations/${s.id}/mesures?pas=heure&debut=${debut}&fin=${m.horodatage}`;
  }, [s.id, m?.horodatage]);
  const hist = useApi(chemin, { actif: !!chemin, intervalle: 60000 });
  return (
    <Link to={`/station/${s.id}`} className={`quartier ${grande ? "quartier-grand" : ""}`} style={{ "--cat": c?.couleur || "#94a3b8", "--encre-cat": encreSur(code), "--i": rang }} data-revele>
      <span className="quartier-lueur" />
      <div className="quartier-haut">
        <span className="quartier-icone"><IconeCategorie code={code} size={grande ? 22 : 18} /></span>
        <span className="quartier-nom">{s.nom}</span>
        <ArrowUpRight className="quartier-fleche" size={20} />
      </div>
      <strong className="quartier-mot">{c?.libelle ?? "—"}</strong>
      <p className="quartier-resume">{c?.resume}</p>
      {s.alertes_actives > 0 && <span className="quartier-alerte"><BellRing size={13} /> Alerte en cours</span>}
      {grande && CONSEILS[code] && (
        <ul className="quartier-conseils">
          {Object.values(CONSEILS[code]).map(([etat, texte]) => {
            const [titre, detail] = texte.split(" : ");
            return <li key={titre} className={`qc-${etat}`}><i />{titre}<b>{detail}</b></li>;
          })}
        </ul>
      )}
      <div className="quartier-bas">
        <Courbe serie={hist.donnees?.series} couleur={grande ? encreSur(code) : "#0a0a0a"} id={`cq-${s.id}`} />
        <span className="quartier-legende">Dernières 24 h</span>
      </div>
    </Link>
  );
}

const icone = (couleur) => L.divIcon({
  className: "repere-air",
  html: `<span style="--c:${couleur}"><i></i><i></i><b></b></span>`,
  iconSize: [56, 56], iconAnchor: [28, 28],
});

export default function PageAccueil() {
  const stations = useApi("/stations", { intervalle: 5000 });
  const alertes = useApi("/alertes?actives=true", { intervalle: 5000 });
  const stats = useApi("/stats/resume");
  const liste = [...(stations.donnees || [])].sort((a, b) => (b.derniere_mesure?.indice ?? 0) - (a.derniere_mesure?.indice ?? 0));
  const mesures = liste.map((s) => s.derniere_mesure).filter(Boolean);
  const moyenne = mesures.length ? Math.round(mesures.reduce((a, m) => a + m.indice, 0) / mesures.length) : null;
  const codeVille = codeIndice(moyenne);
  const pire = liste[0];
  const prev = useApi(pire ? `/previsions?station_id=${pire.id}` : null, { actif: !!pire, intervalle: 10000 });
  const maj = mesures[0]?.horodatage;
  const codePire = pire?.derniere_mesure?.categorie?.code;
  const perf = stats.donnees?.performance_modele;
  const nbMesures = stats.donnees?.periode?.nb_mesures;

  return (
    <>
      <section className="hero" style={{ "--photo": `url("${PHOTO_HERO}"), url("${PHOTO_SECOURS}")` }}>
        <div className="hero-voile" />
        <div className="hero-contenu">
          <div className="hero-texte">
            <span className="puce-live"><i /> En direct · mis à jour à {fmtHeure(maj)}</span>
            <h1><span className="mot-entree">Respirez.</span><br /><span className="mot-entree">Vérifiez.</span><br /><em className="mot-entree">Anticipez.</em></h1>
            <p>L'air de votre quartier, en un coup d'œil. Et ce qu'il faut faire aujourd'hui.</p>
            <div className="hero-actions">
              <BoutonFleche href="#quartiers">Voir mon quartier</BoutonFleche>
              <Link to="/previsions" className="lien-clair">Et cet après-midi ?</Link>
            </div>
          </div>

          {codeVille && (
            <aside className="hero-air">
              <Orbe code={codeVille} />
              <p className="hero-air-phrase">{CATEGORIES[codeVille].resume}</p>
            </aside>
          )}
        </div>
      </section>

      {liste.length > 0 && (
        <Defilant>
          {liste.map((s) => {
            const c = CATEGORIES[s.derniere_mesure?.categorie?.code];
            return (
              <span key={s.id} className="defilant-item" style={{ "--cat": c?.couleur }}>
                <i />{s.nom}<b>{c?.libelle}</b><span className="defilant-sep">●</span>
              </span>
            );
          })}
        </Defilant>
      )}

      {alertes.donnees?.length > 0 && (
        <section className="alerte-ligne" role="alert" data-revele>
          <span className="alerte-icone"><BellRing size={18} /></span>
          <p><b>Attention</b> · {alertes.donnees[0].station} : {CATEGORIES[alertes.donnees[0].niveau]?.phrase?.toLowerCase() ?? "pic de pollution prévu"}.
            {alertes.donnees.length > 1 && ` Et ${alertes.donnees.length - 1} autre${alertes.donnees.length > 2 ? "s" : ""} alerte${alertes.donnees.length > 2 ? "s" : ""}.`}</p>
        </section>
      )}

      <Etat chargement={stations.chargement && !stations.donnees} erreur={!stations.donnees && stations.erreur}>
        <section className="section" id="quartiers">
          <div className="section-tete" data-revele>
            <div>
              <p className="surtitre">Votre quartier</p>
              <h2>L'air en ce moment,<br /><em>quartier par quartier.</em></h2>
            </div>
            <span className="note">Touchez un quartier pour savoir quoi faire</span>
          </div>
          <div className="mosaique">
            {liste.map((s, i) => <CarteQuartier key={s.id} s={s} grande={i === 0} rang={i} />)}
          </div>
        </section>

        {pire && codePire && (
          <section className="section section-sombre" style={{ "--cat": CATEGORIES[codePire]?.couleur }} data-revele>
            <div className="section-tete">
              <div>
                <p className="surtitre">Le quartier le plus touché</p>
                <h2>{pire.nom} :<br /><em>que faire aujourd'hui ?</em></h2>
              </div>
              <BoutonFleche to={`/station/${pire.id}`} variante="clair">Tout savoir</BoutonFleche>
            </div>
            <Conseils code={codePire} sombre />
            {prev.donnees?.previsions?.length > 0 && (
              <div className="frise">
                {prev.donnees.previsions.map((p) => {
                  const c = p.categorie?.code;
                  const pic = phrasePic(p.probabilite_pic, p.horizon_h);
                  return (
                    <div key={p.horizon_h} className="frise-cran" style={{ "--cat": CATEGORIES[c]?.couleur }}>
                      <span className="frise-h">{p.horizon_h === 1 ? "Dans une heure" : p.horizon_h === 6 ? "Dans 6 heures" : "Demain à la même heure"}</span>
                      <strong>{CATEGORIES[c]?.libelle}</strong>
                      <span className="frise-risque">{evolution(codePire, c)}</span>
                      {pic && <span className="frise-risque frise-pic">{pic}</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <section className="section chiffres-cles" data-revele>
          <div className="chiffre-cle">
            <strong><Compteur valeur={nbMesures} /></strong>
            <span>mesures prises, heure par heure</span>
          </div>
          <div className="chiffre-cle">
            <strong><Compteur valeur={liste.length || null} /></strong>
            <span>quartiers suivis en continu</span>
          </div>
          <div className="chiffre-cle">
            <strong>{perf ? <><Compteur valeur={Math.round(perf.rappel_pic_6h * 10)} /><small> sur 10</small></> : "—"}</strong>
            <span>pics de pollution annoncés 6 h à l'avance</span>
          </div>
        </section>

        <section className="section grille-carte">
          <div className="carte-texte" data-revele>
            <p className="surtitre">Carte</p>
            <h2>Où l'air est-il<br /><em>le plus pollué ?</em></h2>
            <p className="texte-doux">Chaque point lumineux est un capteur. Sa couleur dit si l'air est bon ou non.</p>
            <ul className="legende-simple">
              {Object.entries(CATEGORIES).map(([k, c]) => <li key={k} style={{ "--cat": c.couleur }}><i />{c.libelle}</li>)}
            </ul>
            <p className="note">Dernière mesure : {fmtDate(maj)}</p>
          </div>
          <div className="carte-cadre" data-revele>
            <MapContainer bounds={liste.filter((s) => s.latitude).map((s) => [s.latitude, s.longitude])} boundsOptions={{ padding: [80, 80] }}
              scrollWheelZoom={false} className="carte">
              <TileLayer attribution="&copy; OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {liste.filter((s) => s.latitude).map((s) => {
                const c = s.derniere_mesure?.categorie?.code;
                return (
                  <Marker key={s.id} position={[s.latitude, s.longitude]} icon={icone(couleurIndice(s.derniere_mesure?.indice))}>
                    <Tooltip permanent direction="bottom" offset={[0, 18]} className="etiquette-carte">{court(s.nom)}</Tooltip>
                    <Popup>
                      <div className="popup">
                        <b>{s.nom}</b>
                        <BadgeCategorie code={c} taille="sm" />
                        <span>{CATEGORIES[c]?.resume}</span>
                        <Link to={`/station/${s.id}`}>Que faire ? →</Link>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </section>
      </Etat>
    </>
  );
}
