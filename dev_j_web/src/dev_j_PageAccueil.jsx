import { BellRing, ChevronRight } from "lucide-react";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import { Link } from "react-router-dom";
import { fmt, fmtDate, fmtHeure, useApi } from "./dev_j_api";
import { BadgeCategorie, BoutonFleche, EchelleCategories, Etat, JaugeAqi, Pastille, Sparkline } from "./dev_j_composants";
import { CATEGORIES, PHOTO_HERO, codeIndice, couleurIndice, risque } from "./dev_j_theme";

const court = (n) => n?.replace(" zone industrielle", " ZI");

export default function PageAccueil() {
  const stations = useApi("/stations?tendance_h=24", { intervalle: 5000 });
  const alertes = useApi("/alertes?actives=true", { intervalle: 5000 });
  const liste = [...(stations.donnees || [])].sort((a, b) => (b.derniere_mesure?.indice ?? 0) - (a.derniere_mesure?.indice ?? 0));
  const mesures = liste.map((s) => s.derniere_mesure).filter(Boolean);
  const moyenne = mesures.length ? Math.round(mesures.reduce((a, m) => a + m.indice, 0) / mesures.length) : null;
  const codeVille = codeIndice(moyenne);
  const pire = liste[0];
  const prev = useApi(pire ? `/previsions?station_id=${pire.id}` : null, { actif: !!pire, intervalle: 10000 });
  const maj = mesures[0]?.horodatage;

  return (
    <>
      <section className="hero" style={{ "--photo": `url("${PHOTO_HERO}")` }}>
        <div className="hero-voile" />
        <div className="hero-contenu">
          <div className="hero-texte">
            <span className="puce-live"><i /> Mis à jour à {fmtHeure(maj)}</span>
            <h1>Respirez.<br />Vérifiez.<br /><em>Anticipez.</em></h1>
            <p>La qualité de l'air de votre quartier à Abidjan, maintenant et dans les prochaines heures.</p>
            <div className="hero-actions">
              <BoutonFleche href="#quartiers">Voir mon quartier</BoutonFleche>
              <Link to="/previsions" className="lien-clair">Les prochaines heures</Link>
            </div>
          </div>

          {moyenne != null && (
            <aside className="carte-ville">
              <span className="carte-ville-titre">Aujourd'hui à Abidjan</span>
              <div className="carte-ville-corps">
                <JaugeAqi indice={moyenne} taille={170} legende="indice moyen" />
                <div>
                  <strong style={{ color: CATEGORIES[codeVille]?.texte }}>{CATEGORIES[codeVille]?.phrase}</strong>
                  <p>{codeVille === "bon" || codeVille === "moyen" ? "Vous pouvez sortir normalement. Les personnes sensibles restent attentives." : "Limitez les efforts prolongés dehors, surtout près des grands axes."}</p>
                </div>
              </div>
              <div className="carte-ville-stations">
                {liste.map((s) => (
                  <Link key={s.id} to={`/station/${s.id}`} style={{ "--cat": couleurIndice(s.derniere_mesure?.indice) }}>
                    <i />{court(s.nom)}<b>{s.derniere_mesure?.indice}</b>
                  </Link>
                ))}
              </div>
            </aside>
          )}
        </div>
      </section>

      {alertes.donnees?.length > 0 && (
        <section className="alerte-ligne" role="alert">
          <span className="alerte-icone"><BellRing size={18} /></span>
          <p><b>{alertes.donnees.length === 1 ? "Une alerte en cours" : `${alertes.donnees.length} alertes en cours`}</b> · {alertes.donnees[0].message}</p>
        </section>
      )}

      <Etat chargement={stations.chargement && !stations.donnees} erreur={!stations.donnees && stations.erreur}>
        <section className="section" id="quartiers">
          <div className="section-tete">
            <div>
              <p className="surtitre">Vos quartiers</p>
              <h2>L'air, station par station</h2>
            </div>
            <span className="note">Courbe : particules fines sur 24 h</span>
          </div>
          <div className="liste-stations">
            {liste.map((s) => {
              const m = s.derniere_mesure;
              const code = m?.categorie?.code;
              return (
                <Link key={s.id} to={`/station/${s.id}`} className="ligne-station">
                  <Pastille code={code} />
                  <div className="ls-nom">
                    <b>{s.nom}</b>
                    <span>{CATEGORIES[code]?.phrase}{s.alertes_actives > 0 && <em> · alerte en cours</em>}</span>
                  </div>
                  <Sparkline donnees={s.tendance} couleur={couleurIndice(m?.indice)} />
                  <div className="ls-indice"><strong>{m?.indice ?? "—"}</strong><span>indice</span></div>
                  <ChevronRight className="ls-chevron" size={20} />
                </Link>
              );
            })}
          </div>
        </section>

        {pire && prev.donnees?.previsions?.length > 0 && (
          <section className="section section-sombre">
            <div className="section-tete">
              <div>
                <p className="surtitre">Dans les prochaines heures</p>
                <h2>{pire.nom}</h2>
              </div>
              <BoutonFleche to={`/previsions?station=${pire.id}`} variante="clair">Toutes les prévisions</BoutonFleche>
            </div>
            <div className="frise">
              {prev.donnees.previsions.map((p) => {
                const r = risque(p.probabilite_pic);
                return (
                  <div key={p.horizon_h} className="frise-cran">
                    <span className="frise-h">Dans {p.horizon_h} h</span>
                    <strong>{fmt(p.pm25_prevu, 0)}<small> µg/m³</small></strong>
                    <BadgeCategorie code={p.categorie?.code} taille="sm" />
                    {r && <span className="frise-risque" style={{ "--r": r.couleur }}><i />Risque de pic : {r.mot}</span>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="section grille-carte">
          <div className="carte-texte">
            <p className="surtitre">Carte</p>
            <h2>Où l'air est-il le plus pollué ?</h2>
            <p className="texte-doux">Chaque cercle est une station de mesure. Le chiffre est l'indice actuel : plus il est haut, plus l'air est pollué.</p>
            <EchelleCategories />
            <p className="note">Dernière mesure : {fmtDate(maj)}</p>
          </div>
          <div className="carte-cadre">
            <MapContainer bounds={liste.filter((s) => s.latitude).map((s) => [s.latitude, s.longitude])} boundsOptions={{ padding: [60, 60] }}
              scrollWheelZoom={false} className="carte">
              <TileLayer attribution="&copy; OpenStreetMap" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {liste.filter((s) => s.latitude).map((s) => {
                const m = s.derniere_mesure;
                return (
                  <CircleMarker key={s.id} center={[s.latitude, s.longitude]} radius={22}
                    pathOptions={{ color: "#ffffff", weight: 4, fillColor: couleurIndice(m?.indice), fillOpacity: 1 }}>
                    <Tooltip permanent direction="center" className="marqueur-valeur">{m?.indice ?? "—"}</Tooltip>
                    <Popup>
                      <div className="popup">
                        <b>{s.nom}</b>
                        <BadgeCategorie code={m?.categorie?.code} taille="sm" />
                        <Link to={`/station/${s.id}`}>Voir le détail →</Link>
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
