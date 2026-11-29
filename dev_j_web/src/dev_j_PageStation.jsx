import { ArrowLeft, Download, Droplets, Factory, HeartPulse, Sparkles, Thermometer, Users, Wind } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link, useParams } from "react-router-dom";
import { fmt, fmtDate, fmtHeure, fmtJour, urlExport, useApi } from "./dev_j_api";
import { BadgeCategorie, BoutonFleche, Etat, JaugeAqi, Segments, TooltipGraph } from "./dev_j_composants";
import { AXE, CATEGORIES, POLLUANTS, couleurPm25 } from "./dev_j_theme";

const PERIODES = { "24h": [1, "heure", "24 heures"], "7j": [7, "heure", "7 jours"], "30j": [30, "jour", "30 jours"], "1an": [365, "mois", "1 an"] };

export default function PageStation() {
  const { id } = useParams();
  const [periode, setPeriode] = useState("7j");
  const station = useApi(`/stations/${id}`, { intervalle: 5000 });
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
  const cat = m?.categorie;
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

          <header className="bandeau station-tete">
            <div>
              <p className="surtitre">{s.commune} · mis à jour le {fmtDate(m?.horodatage)}</p>
              <h1>{s.nom}</h1>
              <BadgeCategorie code={cat?.code} taille="lg" />
              {cat && (
                <div className="conseils">
                  <div className="conseil"><span className="pastille-icone"><Users size={18} /></span>
                    <div><b>Pour tout le monde</b>{cat.recommandations.general}</div></div>
                  <div className="conseil"><span className="pastille-icone"><HeartPulse size={18} /></span>
                    <div><b>Enfants, asthmatiques, personnes âgées</b>{cat.recommandations.sensibles}</div></div>
                </div>
              )}
            </div>
            <JaugeAqi indice={m?.indice} taille={240} sombre legende={CATEGORIES[cat?.code]?.libelle ?? "indice"} />
          </header>

          <section className="mesures">
            {mesures.map(({ nom, v, u, guide, max, icone: I, coul }) => (
              <div key={nom} className="mesure">
                <span className="mesure-nom"><I size={16} /> {nom}</span>
                <span className="mesure-valeur">{fmt(v)}<small>{u}</small></span>
                {guide ? (
                  <>
                    <div className="mesure-barre"><i style={{ width: `${Math.min((v / max) * 100, 100)}%`, background: coul }} /></div>
                    <span className="mesure-aide">{v > guide ? `Au-dessus du repère OMS (${guide})` : `Sous le repère OMS (${guide})`}</span>
                  </>
                ) : <span className="mesure-aide">Météo</span>}
              </div>
            ))}
          </section>

          <section className="bloc">
            <div className="bloc-tete">
              <div>
                <h3>Évolution</h3>
                <p>En microgrammes par m³ d'air. Ligne verte : repère de l'OMS pour les particules fines.</p>
              </div>
              <div className="actions">
                <Segments label="Période" options={Object.entries(PERIODES).map(([k, p]) => [k, p[2]])} valeur={periode} onChange={setPeriode} />
                <a className="bouton-secondaire" href={urlExport({ station_id: id })}><Download size={15} /> Télécharger</a>
              </div>
            </div>
            <div className="legende-graph" style={{ marginBottom: 16 }}>
              {Object.values(POLLUANTS).map((p) => <span key={p.nom}><i style={{ background: p.couleur }} />{p.nom}</span>)}
            </div>
            <Etat chargement={hist.chargement && !hist.donnees} erreur={hist.erreur}>
              <ResponsiveContainer width="100%" height={340}>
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
                  <Tooltip content={<TooltipGraph formatLabel={(t) => fmtDate(t)} />} cursor={{ stroke: "var(--pale)", strokeDasharray: "4 4" }} />
                  <ReferenceLine y={15} stroke="#10b981" strokeDasharray="5 5" />
                  {["pm10", "no2", "pm25"].map((k) => (
                    <Area key={k} type="monotone" dataKey={k} name={POLLUANTS[k].nom} stroke={POLLUANTS[k].couleur} fill={`url(#g-${k})`}
                      strokeWidth={k === "pm25" ? 2.6 : 1.6} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </Etat>
          </section>

          <div><BoutonFleche to={`/previsions?station=${id}`} variante="nuit">Que va-t-il se passer ensuite ?</BoutonFleche></div>
        </>
      )}
    </Etat>
  );
}
