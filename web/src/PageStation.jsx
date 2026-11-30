import { ArrowLeft, Download, Droplets, Factory, HeartPulse, Sparkles, Thermometer, Wind } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link, useParams } from "react-router-dom";
import { fmt, fmtDate, fmtHeure, fmtJour, urlExport, useApi } from "./api";
import { Conseils, Details, Etat, Niveau, Segments, TooltipGraph } from "./composants";
import { encreSur } from "./ambiance";
import { AXE, CATEGORIES, POLLUANTS, couleurPm25, evolution, phrasePic } from "./theme";

const PERIODES = { "24h": [1, "heure", "24 heures"], "7j": [7, "heure", "7 jours"], "30j": [30, "jour", "30 jours"], "1an": [365, "mois", "1 an"] };
const QUAND = { 1: "Dans une heure", 6: "Dans 6 heures", 24: "Demain à la même heure" };

export default function PageStation() {
  const { id } = useParams();
  const [periode, setPeriode] = useState("7j");
  const station = useApi(`/stations/${id}`, { intervalle: 5000 });
  const prev = useApi(`/previsions?station_id=${id}`, { intervalle: 10000 });
  const fin = station.donnees?.derniere_mesure?.horodatage;
  const [jours, pas] = PERIODES[periode];
  const chemin = useMemo(() => {
    if (!fin) return null;
    const debut = new Date(new Date(fin + "Z").getTime() - jours * 864e5).toISOString().slice(0, 16);
    return `/stations/${id}/mesures?pas=${pas}&debut=${debut}&fin=${fin}`;
  }, [id, jours, pas, fin]);
  const hist = useApi(chemin, { actif: !!chemin });
  const s = station.donnees;
  const m = s?.derniere_mesure;
  const code = m?.categorie?.code;
  const cat = CATEGORIES[code];
  const fmtX = pas === "heure" ? (jours === 1 ? fmtHeure : fmtJour) : pas === "jour" ? fmtJour : (t) => fmtDate(t, { month: "short", year: "2-digit", timeZone: "UTC" });

  const mesures = m ? [
    { nom: "Particules fines", v: m.pm25, u: "µg/m³", guide: 15, max: 100, icone: Droplets, coul: couleurPm25(m.pm25) },
    { nom: "Poussières", v: m.pm10, u: "µg/m³", guide: 45, max: 180, icone: Sparkles, coul: m.pm10 > 45 ? "#f97316" : "#10b981" },
    { nom: "Gaz des moteurs", v: m.no2, u: "µg/m³", guide: 25, max: 80, icone: Factory, coul: m.no2 > 25 ? "#f97316" : "#10b981" },
    { nom: "Température", v: m.temperature_c, u: "°C", icone: Thermometer },
    { nom: "Vent", v: m.vent_kmh, u: "km/h", icone: Wind },
  ] : [];

  return (
    <Etat chargement={station.chargement && !s} erreur={!s && station.erreur}>
      {s && (
        <>
          <Link to="/" className="fil"><ArrowLeft size={16} /> Accueil</Link>

          <header className="bandeau quartier-tete" style={{ "--cat": cat?.couleur, "--encre-cat": encreSur(code) }}>
            <div className="quartier-texte">
              <p className="surtitre">{s.nom} · {fmtDate(m?.horodatage, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}</p>
              <h1>{cat?.phrase}</h1>
              <Niveau code={code} sombre />
              <p className="bandeau-description">{cat?.resume}</p>
            </div>
          </header>

          <section className="bloc">
            <div className="bloc-tete"><div><h3>Que faire aujourd'hui ?</h3><p>Des conseils simples selon la qualité de l'air.</p></div></div>
            <Conseils code={code} />
            {cat && (
              <div className="fragiles">
                <HeartPulse size={20} />
                <p><b>Enfants, asthmatiques, personnes âgées, femmes enceintes :</b> {m?.categorie?.recommandations?.sensibles}</p>
              </div>
            )}
          </section>

          {prev.donnees?.previsions?.length > 0 && (
            <section className="bloc">
              <div className="bloc-tete"><div><h3>Et ensuite ?</h3><p>Ce que notre modèle prévoit pour ce quartier.</p></div></div>
              <div className="suite">
                {prev.donnees.previsions.map((p) => {
                  const c = p.categorie?.code;
                  return (
                    <div key={p.horizon_h} className="suite-cran" style={{ "--cat": CATEGORIES[c]?.couleur }}>
                      <span>{QUAND[p.horizon_h]}</span>
                      <b>{CATEGORIES[c]?.libelle}</b>
                      <em>{evolution(code, c)}</em>
                    </div>
                  );
                })}
              </div>
              {(() => {
                const p6 = prev.donnees.previsions.find((p) => p.horizon_h === 6);
                const phrase = p6 && phrasePic(p6.probabilite_pic, 6);
                return phrase && <p className={`pic-phrase ${p6.pic_probable ? "pic-alerte" : ""}`}>{phrase}.</p>;
              })()}
            </section>
          )}

          <Details titre="Voir les chiffres et l'évolution">
            <section className="mesures">
              {mesures.map(({ nom, v, u, guide, max, icone: I, coul }) => (
                <div key={nom} className="mesure">
                  <span className="mesure-nom"><I size={16} /> {nom}</span>
                  <span className="mesure-valeur">{fmt(v)}<small>{u}</small></span>
                  {guide ? (
                    <>
                      <div className="mesure-barre"><i style={{ width: `${Math.min((v / max) * 100, 100)}%`, background: coul }} /></div>
                      <span className="mesure-aide">{v > guide ? "Au-dessus" : "En dessous"} de la limite santé ({guide})</span>
                    </>
                  ) : <span className="mesure-aide">Météo</span>}
                </div>
              ))}
            </section>
            <div className="bloc">
              <div className="bloc-tete">
                <div><h3>Évolution</h3><p>En microgrammes par m³ d'air. Ligne verte : limite conseillée pour la santé.</p></div>
                <div className="actions">
                  <Segments label="Période" options={Object.entries(PERIODES).map(([k, p]) => [k, p[2]])} valeur={periode} onChange={setPeriode} />
                  <a className="bouton-secondaire" href={urlExport({ station_id: id })}><Download size={15} /> Télécharger</a>
                </div>
              </div>
              <Etat chargement={hist.chargement && !hist.donnees} erreur={hist.erreur}>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={hist.donnees?.series || []} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                    <defs>
                      {Object.entries(POLLUANTS).map(([k, p]) => (
                        <linearGradient key={k} id={`g-${k}`} x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0" stopColor={p.couleur} stopOpacity={k === "pm25" ? 0.28 : 0.1} /><stop offset="1" stopColor={p.couleur} stopOpacity="0" />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="t" tickFormatter={fmtX} minTickGap={56} {...AXE} />
                    <YAxis {...AXE} width={44} />
                    <Tooltip content={<TooltipGraph formatLabel={(t) => fmtDate(t)} />} />
                    <ReferenceLine y={15} stroke="#10b981" strokeDasharray="5 5" />
                    {["pm10", "no2", "pm25"].map((k) => (
                      <Area key={k} type="monotone" dataKey={k} name={POLLUANTS[k].nom} stroke={POLLUANTS[k].couleur} fill={`url(#g-${k})`}
                        strokeWidth={k === "pm25" ? 2.6 : 1.6} dot={false} isAnimationActive={false} />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </Etat>
            </div>
          </Details>
        </>
      )}
    </Etat>
  );
}
