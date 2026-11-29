import { TriangleAlert } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSearchParams } from "react-router-dom";
import { fmt, fmtDate, fmtHeure, useApi } from "./dev_j_api";
import { Bandeau, BadgeCategorie, Etat, Segments, TooltipGraph } from "./dev_j_composants";
import { AXE, risque } from "./dev_j_theme";

const court = (n) => n?.replace(" zone industrielle", " ZI");

export default function PagePrevisions() {
  const [params, setParams] = useSearchParams();
  const stations = useApi("/stations");
  const sid = params.get("station") || String(stations.donnees?.[0]?.id ?? "");
  const prev = useApi(sid ? `/previsions?station_id=${sid}` : null, { actif: !!sid, intervalle: 5000 });
  const d = prev.donnees;

  const points = {};
  const point = (t) => (points[t.slice(0, 16)] ||= { t: t.slice(0, 16) });
  if (d) {
    d.historique.filter((h) => h.t <= d.base).forEach((h) => Object.assign(point(h.t), { reel: h.reel, prevu_h1: h.prevu }));
    if (d.base) Object.assign(point(d.base), { reel: d.pm25_actuel, prevision: d.pm25_actuel });
    d.previsions.forEach((p) => { point(p.horodatage_cible).prevision = p.pm25_prevu; });
  }
  const courbe = Object.values(points).sort((a, b) => a.t.localeCompare(b.t));
  const fin = courbe[courbe.length - 1]?.t;
  const picProche = d?.previsions.some((p) => p.pic_probable);

  return (
    <>
      <Bandeau surtitre="Prévisions" titre="Et dans les" accent="prochaines heures ?"
        description="Notre modèle apprend des mesures passées pour estimer les particules fines à venir et le risque d'un pic de pollution.">
        <Segments sombre label="Station" valeur={sid} onChange={(v) => setParams({ station: v })}
          options={(stations.donnees || []).map((s) => [String(s.id), court(s.nom)])} />
      </Bandeau>

      <Etat chargement={prev.chargement && !d} erreur={!d && prev.erreur}>
        {d && (
          <>
            {picProche && (
              <section className="alerte-ligne" role="alert">
                <span className="alerte-icone" style={{ background: "#8b5cf6" }}><TriangleAlert size={18} /></span>
                <p><b>Pic de pollution probable</b> à {d.station}. Personnes sensibles : prévoyez de limiter les sorties.</p>
              </section>
            )}

            <section className="trio">
              {d.previsions.map((p) => {
                const r = risque(p.probabilite_pic);
                return (
                  <article key={p.horizon_h} className={`horizon ${p.pic_probable ? "horizon-pic" : ""}`}>
                    <div className="horizon-tete"><b>Dans {p.horizon_h} h</b><span>{fmtDate(p.horodatage_cible)}</span></div>
                    <div className="horizon-valeur">{fmt(p.pm25_prevu, 0)}<small>µg/m³</small></div>
                    <BadgeCategorie code={p.categorie?.code} />
                    {r ? (
                      <div className="risque" style={{ "--r": r.couleur }}>
                        <span>Risque de pic</span><b><i />{r.mot} · {fmt(p.probabilite_pic * 100, 0)} %</b>
                      </div>
                    ) : <div className="risque"><span>Estimation à très court terme</span></div>}
                  </article>
                );
              })}
            </section>

            <section className="bloc">
              <div className="bloc-tete">
                <div>
                  <h3>Mesuré et prévu à {d.station}</h3>
                  <p>Les 48 dernières heures, puis la prévision jusqu'à demain. Particules fines, en µg/m³.</p>
                </div>
                <div className="legende-graph">
                  <span><i style={{ background: "#0369a1" }} />Mesuré</span>
                  <span><i style={{ background: "#b6c3d0" }} />Ce que le modèle avait prévu</span>
                  <span><i className="pointille" />Prévision</span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={380}>
                <ComposedChart data={courbe} margin={{ top: 10, right: 4, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="g-reel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0369a1" stopOpacity=".24" /><stop offset="1" stopColor="#0369a1" stopOpacity="0" /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  {d.base && fin && <ReferenceArea x1={d.base.slice(0, 16)} x2={fin} fill="#8b5cf6" fillOpacity={0.06} />}
                  <XAxis dataKey="t" tickFormatter={fmtHeure} minTickGap={56} {...AXE} />
                  <YAxis {...AXE} width={44} />
                  <Tooltip content={<TooltipGraph formatLabel={(t) => fmtDate(t)} />} cursor={{ stroke: "var(--pale)", strokeDasharray: "4 4" }} />
                  <ReferenceLine y={d.seuil_pic_pm25} stroke="#8b5cf6" strokeDasharray="6 5"
                    label={{ value: "Seuil de pic", fill: "#7c3aed", fontSize: 12, position: "insideTopLeft" }} />
                  <Area dataKey="reel" name="Mesuré" stroke="#0369a1" strokeWidth={2.6} fill="url(#g-reel)" connectNulls dot={false} isAnimationActive={false} />
                  <Line dataKey="prevu_h1" name="Prévu" stroke="#b6c3d0" strokeWidth={1.6} connectNulls dot={false} isAnimationActive={false} />
                  <Line dataKey="prevision" name="Prévision" stroke="#8b5cf6" strokeWidth={2.6} strokeDasharray="6 5" connectNulls
                    dot={{ r: 5, fill: "#8b5cf6", stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
              <p className="note">La courbe grise montre ce que le modèle avait prévu une heure avant : plus elle colle à la courbe bleue, plus il est fiable.</p>
            </section>
          </>
        )}
      </Etat>
    </>
  );
}
