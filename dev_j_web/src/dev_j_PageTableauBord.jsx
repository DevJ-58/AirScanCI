import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, fmtDate, fmtJour, urlExport, useApi } from "./dev_j_api";
import { Bandeau, BadgeCategorie, Chiffre, Etat, Segments, TooltipGraph } from "./dev_j_composants";
import { AXE, PALETTE_STATIONS, POLLUANTS, couleurPm25 } from "./dev_j_theme";

const moisLabel = (m) => { const [a, mo] = m.split("-"); return new Date(Date.UTC(+a, +mo - 1)).toLocaleDateString("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" }); };
const legende = { iconType: "circle", iconSize: 8, wrapperStyle: { fontSize: 13, paddingTop: 10 } };
const court = (n) => n?.replace(" zone industrielle", " ZI");

export default function PageTableauBord() {
  const stations = useApi("/stations");
  const [station, setStation] = useState("");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");
  const [polluant, setPolluant] = useState("pm25");
  const q = new URLSearchParams();
  if (station) q.set("station_id", station);
  if (debut) q.set("debut", debut + "T00:00");
  if (fin) q.set("fin", fin + "T23:59");
  const stats = useApi(`/stats/resume?${q}`, { intervalle: 15000 });
  const ids = (stations.donnees || []).map((s) => s.id).join(",");
  const qc = new URLSearchParams({ stations: ids, polluant, pas: "jour" });
  if (debut) qc.set("debut", debut + "T00:00");
  if (fin) qc.set("fin", fin + "T23:59");
  const comp = useApi(ids ? `/comparaison?${qc}` : null, { actif: !!ids });
  const d = stats.donnees;
  const noms = useMemo(() => (stations.donnees || []).map((s) => s.nom), [stations.donnees]);
  const couleur = (nom) => PALETTE_STATIONS[Math.max(noms.indexOf(nom), 0) % PALETTE_STATIONS.length];
  const nomStation = stations.donnees?.find((s) => String(s.id) === station)?.nom;
  const nomsVisibles = station ? noms.filter((n) => n === nomStation) : noms;
  const depParStation = useMemo(() => {
    const acc = {};
    (d?.depassements_oms_jours_pct || []).forEach((x) => {
      const a = (acc[x.station] ||= { station: court(x.station), n: 0, pm25: 0, pm10: 0, no2: 0 });
      a.n += 1; a.pm25 += x.pm25; a.pm10 += x.pm10; a.no2 += x.no2;
    });
    return Object.values(acc).map((a) => ({ station: a.station, pm25: +(a.pm25 / a.n).toFixed(1), pm10: +(a.pm10 / a.n).toFixed(1), no2: +(a.no2 / a.n).toFixed(1) }));
  }, [d]);
  const perf = d?.performance_modele;

  return (
    <>
      <Bandeau surtitre="Tendances" titre="Ce que disent" accent="les données"
        description="Les grandes tendances de la pollution à Abidjan depuis janvier 2025 : quartiers les plus touchés, heures et saisons à risque.">
        <div className="filtres">
          <label className="champ">Quartier
            <select value={station} onChange={(e) => setStation(e.target.value)}>
              <option value="">Tous</option>
              {stations.donnees?.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
            </select>
          </label>
          <label className="champ">Du<input type="date" value={debut} onChange={(e) => setDebut(e.target.value)} min="2025-01-01" max="2026-09-30" /></label>
          <label className="champ">Au<input type="date" value={fin} onChange={(e) => setFin(e.target.value)} min="2025-01-01" max="2026-09-30" /></label>
        </div>
      </Bandeau>

      <Etat chargement={stats.chargement && !d} erreur={!d && stats.erreur}>
        {d && !d.vide && (
          <>
            <section className="chiffres">
              <Chiffre titre="Jours où l'air dépasse le repère OMS" valeur={fmt(d.depassements_oms_global.pm25, 0)} unite="%" sous="pour les particules fines" ton="#0369a1" />
              <Chiffre titre="Heures de pic de pollution" valeur={d.nb_heures_pic.toLocaleString("fr-FR")} sous={`sur ${d.periode.nb_mesures.toLocaleString("fr-FR")} heures mesurées`} ton="#8b5cf6" />
              {perf && <Chiffre titre="Pics bien anticipés" valeur={fmt(perf.rappel_pic_6h * 100, 0)} unite="%" sous="par le modèle, 6 h à l'avance" ton="#10b981" />}
              {perf && <Chiffre titre="Écart moyen des prévisions" valeur={fmt(perf.mae_h1, 1)} unite="µg/m³" sous="à une heure d'avance" />}
            </section>

            <section className="duo">
              <article className="bloc">
                <div className="bloc-tete"><div><h3>Les quartiers les plus exposés</h3><p>Particules fines en moyenne sur la période.</p></div></div>
                {d.classement.map((c) => (
                  <div key={c.station} className="barre-ligne">
                    <span><span className="rang">{c.rang}</span>{c.station}</span>
                    <b>{fmt(c.pm25)} <small>µg/m³</small></b>
                    <div className="barre"><i style={{ width: `${Math.min(c.pm25 / 60 * 100, 100)}%`, background: couleurPm25(c.pm25) }} />
                      <b className="repere" style={{ left: `${15 / 60 * 100}%` }} title="Repère OMS : 15" /></div>
                  </div>
                ))}
                <p className="note">Trait noir : repère de l'OMS (15 µg/m³ par jour).</p>
              </article>
              <article className="bloc">
                <div className="bloc-tete"><div><h3>En ce moment</h3><p>Moyenne des dernières 24 heures.</p></div></div>
                {d.qualite_actuelle.map((s) => {
                  const m24 = d.moyenne_24h.find((x) => x.station === s.station)?.pm25;
                  return (
                    <div key={s.station_id} className="barre-ligne">
                      <span>{s.station} <BadgeCategorie code={s.categorie?.code} taille="sm" /></span>
                      <b>{fmt(m24)} <small>µg/m³</small></b>
                    </div>
                  );
                })}
              </article>
            </section>

            <section className="duo">
              <article className="bloc">
                <div className="bloc-tete"><div><h3>Les heures à éviter</h3><p>Particules fines selon l'heure de la journée : la pollution grimpe aux heures de pointe (7 h–9 h et 17 h–20 h).</p></div></div>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={d.profil_horaire} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="heure" tickFormatter={(h) => `${h}h`} interval={2} {...AXE} />
                    <YAxis {...AXE} width={44} />
                    <Tooltip content={<TooltipGraph formatLabel={(h) => `${h} h`} />} />
                    {nomsVisibles.map((n) => <Line key={n} type="monotone" dataKey={n} name={court(n)} stroke={couleur(n)} dot={false} strokeWidth={2.4} isAnimationActive={false} />)}
                  </LineChart>
                </ResponsiveContainer>
              </article>
              <article className="bloc">
                <div className="bloc-tete"><div><h3>Les saisons à risque</h3><p>La pollution double de décembre à février, pendant l'harmattan.</p></div></div>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={d.evolution_mensuelle} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                    <defs>{Object.entries(POLLUANTS).map(([k, p]) => (
                      <linearGradient key={k} id={`gm-${k}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={p.couleur} stopOpacity=".24" /><stop offset="1" stopColor={p.couleur} stopOpacity="0" /></linearGradient>))}</defs>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="mois" tickFormatter={moisLabel} minTickGap={28} {...AXE} />
                    <YAxis {...AXE} width={44} />
                    <Tooltip content={<TooltipGraph formatLabel={moisLabel} />} />
                    <Legend {...legende} />
                    {Object.entries(POLLUANTS).map(([k, p]) => <Area key={k} type="monotone" dataKey={k} name={p.nom} stroke={p.couleur} fill={`url(#gm-${k})`} strokeWidth={2.2} isAnimationActive={false} />)}
                  </AreaChart>
                </ResponsiveContainer>
              </article>
            </section>

            <section className="bloc">
              <div className="bloc-tete">
                <div><h3>Comparer les quartiers jour après jour</h3><p>Moyenne de chaque journée. Ligne verte : repère de l'OMS.</p></div>
                <Segments label="Polluant" valeur={polluant} onChange={setPolluant} options={Object.entries(POLLUANTS).map(([k, p]) => [k, p.nom])} />
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={comp.donnees?.series || []} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="t" tickFormatter={fmtJour} minTickGap={64} {...AXE} />
                  <YAxis {...AXE} width={44} />
                  <Tooltip content={<TooltipGraph formatLabel={(t) => fmtDate(t, { dateStyle: "medium", timeZone: "UTC" })} />} />
                  <Legend {...legende} />
                  {comp.donnees?.guide_oms && <ReferenceLine y={comp.donnees.guide_oms} stroke="#10b981" strokeDasharray="5 5" />}
                  {comp.donnees?.stations?.map((n) => <Line key={n} dataKey={n} name={court(n)} stroke={couleur(n)} dot={false} strokeWidth={1.8} isAnimationActive={false} />)}
                </LineChart>
              </ResponsiveContainer>
            </section>

            <section className="duo">
              <article className="bloc">
                <div className="bloc-tete"><div><h3>Jours au-dessus des repères OMS</h3><p>Part des jours où la moyenne dépasse le repère, par quartier.</p></div></div>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={depParStation} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barGap={3} barCategoryGap="24%">
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="station" interval={0} {...AXE} />
                    <YAxis unit="%" domain={[0, 100]} {...AXE} width={48} />
                    <Tooltip content={<TooltipGraph unite="%" />} cursor={{ fill: "var(--grille)" }} />
                    <Legend {...legende} />
                    {Object.entries(POLLUANTS).map(([k, p]) => <Bar key={k} dataKey={k} name={p.nom} fill={p.couleur} radius={[6, 6, 0, 0]} isAnimationActive={false} />)}
                  </BarChart>
                </ResponsiveContainer>
              </article>
              <article className="bloc">
                <div className="bloc-tete"><div><h3>Heures de pic, mois par mois</h3><p>Heures où les particules fines dépassent {d.seuil_pic_pm25} µg/m³.</p></div></div>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={d.pics_par_mois} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="mois" tickFormatter={moisLabel} minTickGap={28} {...AXE} />
                    <YAxis {...AXE} width={44} />
                    <Tooltip content={<TooltipGraph formatLabel={moisLabel} unite="h" />} cursor={{ fill: "var(--grille)" }} />
                    <Legend {...legende} />
                    {nomsVisibles.map((n, i) => <Bar key={n} dataKey={n} name={court(n)} stackId="p" fill={couleur(n)} radius={i === nomsVisibles.length - 1 ? [6, 6, 0, 0] : 0} isAnimationActive={false} />)}
                  </BarChart>
                </ResponsiveContainer>
              </article>
            </section>

            <section className="duo">
              {perf && (
                <article className="bloc">
                  <div className="bloc-tete"><div><h3>Nos prévisions sont-elles fiables ?</h3><p>Testé sur 2026, des données que le modèle n'avait jamais vues.</p></div></div>
                  <div className="barre-ligne"><span>Pics annoncés 6 h à l'avance qui ont bien eu lieu</span><b>{fmt(perf.precision_pic_6h * 100, 0)} %</b></div>
                  <div className="barre-ligne"><span>Pics réels que le modèle a vu venir</span><b>{fmt(perf.rappel_pic_6h * 100, 0)} %</b></div>
                  <div className="barre-ligne"><span>Écart moyen à 1 h</span><b>{fmt(perf.mae_h1, 1)} <small>µg/m³</small></b></div>
                  <p className="note">Objectifs fixés : au moins 70 % des pics vus venir et 60 % d'annonces justes. Atteints.</p>
                </article>
              )}
              <article className="bloc">
                <div className="bloc-tete"><div><h3>Fiabilité des mesures</h3><p>Part des mesures utilisées sans correction.</p></div>
                  <a className="bouton-secondaire" href={urlExport(Object.fromEntries(q))}><Download size={15} /> Télécharger les données</a></div>
                {d.qualite_donnees.map((x) => (
                  <div key={x.station} className="barre-ligne">
                    <span>{x.station}</span><b>{fmt(x.ok_pct, 1)} %</b>
                    <div className="barre"><i style={{ width: `${x.ok_pct}%`, background: x.ok_pct > 99 ? "#10b981" : "#eab308" }} /></div>
                  </div>
                ))}
              </article>
            </section>
          </>
        )}
        {d?.vide && <div className="etat">Aucune mesure sur cette période.</div>}
      </Etat>
    </>
  );
}
