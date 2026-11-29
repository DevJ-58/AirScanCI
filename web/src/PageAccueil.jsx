import { BellRing, ChevronRight } from "lucide-react";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import { Link } from "react-router-dom";
import { fmtDate, fmtHeure, useApi } from "./api";
import { BadgeCategorie, BoutonFleche, Conseils, Etat, Niveau, Pastille } from "./composants";
import { CATEGORIES, PHOTO_HERO, codeIndice, couleurIndice, court, evolution, phrasePic } from "./theme";

export default function PageAccueil() {
  const stations = useApi("/stations", { intervalle: 5000 });
  const alertes = useApi("/alertes?actives=true", { intervalle: 5000 });
  const liste = [...(stations.donnees || [])].sort((a, b) => (b.derniere_mesure?.indice ?? 0) - (a.derniere_mesure?.indice ?? 0));
  const mesures = liste.map((s) => s.derniere_mesure).filter(Boolean);
  const moyenne = mesures.length ? Math.round(mesures.reduce((a, m) => a + m.indice, 0) / mesures.length) : null;
  const codeVille = codeIndice(moyenne);
  const pire = liste[0];
  const prev = useApi(pire ? `/previsions?station_id=${pire.id}` : null, { actif: !!pire, intervalle: 10000 });
  const maj = mesures[0]?.horodatage;
  const codePire = pire?.derniere_mesure?.categorie?.code;

  return (
    <>
      <section className="hero" style={{ "--photo": `url("${PHOTO_HERO}")` }}>
        <div className="hero-voile" />
        <div className="hero-contenu">
          <div className="hero-texte">
            <span className="puce-live"><i /> Mis à jour à {fmtHeure(maj)}</span>
            <h1>Respirez.<br />Vérifiez.<br /><em>Anticipez.</em></h1>
            <p>Savoir en un coup d'œil si l'air de votre quartier est bon, et ce qu'il faut faire aujourd'hui.</p>
            <div className="hero-actions">
              <BoutonFleche href="#quartiers">Voir mon quartier</BoutonFleche>
              <Link to="/previsions" className="lien-clair">Et cet après-midi ?</Link>
            </div>
          </div>

          {codeVille && (
            <aside className="carte-ville">
              <span className="carte-ville-titre">Aujourd'hui à Abidjan</span>
              <strong className="carte-ville-phrase" style={{ color: CATEGORIES[codeVille].texte }}>{CATEGORIES[codeVille].phrase}</strong>
              <Niveau code={codeVille} />
              <p>{CATEGORIES[codeVille].resume}</p>
              <div className="carte-ville-stations">
                {liste.map((s) => {
                  const c = s.derniere_mesure?.categorie?.code;
                  return (
                    <Link key={s.id} to={`/station/${s.id}`} style={{ "--cat": couleurIndice(s.derniere_mesure?.indice) }}>
                      <i />{court(s.nom)}<b>{CATEGORIES[c]?.libelle}</b>
                    </Link>
                  );
                })}
              </div>
            </aside>
          )}
        </div>
      </section>

      {alertes.donnees?.length > 0 && (
        <section className="alerte-ligne" role="alert">
          <span className="alerte-icone"><BellRing size={18} /></span>
          <p><b>Attention</b> · {alertes.donnees[0].station} : {CATEGORIES[alertes.donnees[0].niveau]?.phrase?.toLowerCase() ?? "pic de pollution prévu"}.
            {alertes.donnees.length > 1 && ` Et ${alertes.donnees.length - 1} autre${alertes.donnees.length > 2 ? "s" : ""} alerte${alertes.donnees.length > 2 ? "s" : ""}.`}</p>
        </section>
      )}

      <Etat chargement={stations.chargement && !stations.donnees} erreur={!stations.donnees && stations.erreur}>
        <section className="section" id="quartiers">
          <div className="section-tete">
            <div>
              <p className="surtitre">Votre quartier</p>
              <h2>L'air en ce moment, quartier par quartier</h2>
            </div>
            <span className="note">Touchez un quartier pour savoir quoi faire</span>
          </div>
          <div className="liste-stations">
            {liste.map((s) => {
              const code = s.derniere_mesure?.categorie?.code;
              return (
                <Link key={s.id} to={`/station/${s.id}`} className="ligne-station">
                  <Pastille code={code} />
                  <div className="ls-nom">
                    <b>{s.nom}</b>
                    <span>{CATEGORIES[code]?.resume}{s.alertes_actives > 0 && <em> · alerte en cours</em>}</span>
                  </div>
                  <BadgeCategorie code={code} />
                  <ChevronRight className="ls-chevron" size={20} />
                </Link>
              );
            })}
          </div>
        </section>

        {pire && codePire && (
          <section className="section section-sombre">
            <div className="section-tete">
              <div>
                <p className="surtitre">Le quartier le plus touché</p>
                <h2>{pire.nom} : que faire aujourd'hui ?</h2>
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
                    <div key={p.horizon_h} className="frise-cran">
                      <span className="frise-h">{p.horizon_h === 1 ? "Dans une heure" : p.horizon_h === 6 ? "Dans 6 heures" : "Demain à la même heure"}</span>
                      <strong style={{ color: CATEGORIES[c]?.couleur }}>{CATEGORIES[c]?.libelle}</strong>
                      <span className="frise-risque">{evolution(codePire, c)}</span>
                      {pic && <span className="frise-risque frise-pic">{pic}</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <section className="section grille-carte">
          <div className="carte-texte">
            <p className="surtitre">Carte</p>
            <h2>Où l'air est-il le plus pollué ?</h2>
            <p className="texte-doux">Chaque rond est un point de mesure. Sa couleur dit si l'air est bon ou non.</p>
            <ul className="legende-simple">
              {Object.entries(CATEGORIES).map(([k, c]) => <li key={k}><i style={{ background: c.couleur }} />{c.libelle}</li>)}
            </ul>
            <p className="note">Dernière mesure : {fmtDate(maj)}</p>
          </div>
          <div className="carte-cadre">
            <MapContainer bounds={liste.filter((s) => s.latitude).map((s) => [s.latitude, s.longitude])} boundsOptions={{ padding: [70, 70] }}
              scrollWheelZoom={false} className="carte">
              <TileLayer attribution="&copy; OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {liste.filter((s) => s.latitude).map((s) => {
                const c = s.derniere_mesure?.categorie?.code;
                return (
                  <CircleMarker key={s.id} center={[s.latitude, s.longitude]} radius={18}
                    pathOptions={{ color: "#ffffff", weight: 4, fillColor: couleurIndice(s.derniere_mesure?.indice), fillOpacity: 1 }}>
                    <Tooltip permanent direction="bottom" offset={[0, 20]} className="etiquette-carte">{court(s.nom)}</Tooltip>
                    <Popup>
                      <div className="popup">
                        <b>{s.nom}</b>
                        <BadgeCategorie code={c} taille="sm" />
                        <span>{CATEGORIES[c]?.resume}</span>
                        <Link to={`/station/${s.id}`}>Que faire ? →</Link>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </section>
      </Etat>
    </>
  );
}
