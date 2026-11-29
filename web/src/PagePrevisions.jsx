import { TriangleAlert } from "lucide-react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useSearchParams } from "react-router-dom";
import { fmtDate, fmtHeure, useApi } from "./api";
import { Bandeau, Details, Etat, Segments, TooltipGraph } from "./composants";
import { AXE, CATEGORIES, court, phrasePic } from "./theme";

const QUAND = [["now", "Maintenant"], [1, "Dans 1 heure"], [6, "Dans 6 heures"], [24, "Demain"]];

function Cellule({ code }) {
  const c = CATEGORIES[code];
  return <div className="cellule" style={{ "--cat": c?.couleur, "--fond": c?.fond, "--txt": c?.texte }}>{c?.libelle ?? "—"}</div>;
}

function LigneQuartier({ station }) {
  const prev = useApi(`/previsions?station_id=${station.id}`, { intervalle: 10000 });
  const p = prev.donnees?.previsions || [];
  const parH = Object.fromEntries(p.map((x) => [x.horizon_h, x]));
  const p6 = parH[6];
  const pic = p6 && phrasePic(p6.probabilite_pic, 6);
  return (
    <div className="ligne-prev">
      <div className="lp-nom"><b>{station.nom}</b>{pic && <span className={p6.pic_probable ? "lp-pic" : ""}>{p6.pic_probable && <TriangleAlert size={13} />} {pic}</span>}</div>
      {QUAND.map(([h]) => <Cellule key={h} code={h === "now" ? station.derniere_mesure?.categorie?.code : parH[h]?.categorie?.code} />)}
    </div>
  );
}

export default function PagePrevisions() {
  const [params, setParams] = useSearchParams();
  const stations = useApi("/stations", { intervalle: 10000 });
  const liste = stations.donnees || [];
  const sid = params.get("station") || String(liste[0]?.id ?? "");
  const prev = useApi(sid ? `/previsions?station_id=${sid}` : null, { actif: !!sid, intervalle: 10000 });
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

  return (
    <>
      <Bandeau surtitre="Prévisions" titre="Et dans les" accent="prochaines heures ?"
        description="Pour chaque quartier : l'air maintenant, dans une heure, dans six heures et demain. Utile pour choisir le bon moment pour sortir." />

      <Etat chargement={stations.chargement && !stations.donnees} erreur={!stations.donnees && stations.erreur}>
        <section className="bloc">
          <div className="tableau-prev">
            <div className="ligne-prev entete-prev"><div />{QUAND.map(([h, l]) => <div key={h}>{l}</div>)}</div>
            {liste.map((s) => <LigneQuartier key={s.id} station={s} />)}
          </div>
          <p className="note">Les prévisions sont calculées par un modèle qui a appris de près de deux ans de mesures. Elles se mettent à jour à chaque nouvelle mesure.</p>
        </section>

        <Details titre="Voir la courbe détaillée d'un quartier">
          <Segments label="Quartier" valeur={sid} onChange={(v) => setParams({ station: v })} options={liste.map((s) => [String(s.id), court(s.nom)])} />
          {d && (
            <div className="bloc">
              <div className="bloc-tete">
                <div><h3>Particules fines à {d.station}</h3><p>Mesuré sur 48 h (bleu), puis prévu jusqu'à demain (violet). En µg/m³.</p></div>
              </div>
              <ResponsiveContainer width="100%" height={340}>
                <ComposedChart data={courbe} margin={{ top: 10, right: 4, left: -16, bottom: 0 }}>
                  <defs><linearGradient id="g-reel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0369a1" stopOpacity=".24" /><stop offset="1" stopColor="#0369a1" stopOpacity="0" /></linearGradient></defs>
                  <CartesianGrid vertical={false} />
                  {d.base && fin && <ReferenceArea x1={d.base.slice(0, 16)} x2={fin} fill="#8b5cf6" fillOpacity={0.06} />}
                  <XAxis dataKey="t" tickFormatter={fmtHeure} minTickGap={56} {...AXE} />
                  <YAxis {...AXE} width={44} />
                  <Tooltip content={<TooltipGraph formatLabel={(t) => fmtDate(t)} />} />
                  <ReferenceLine y={d.seuil_pic_pm25} stroke="#8b5cf6" strokeDasharray="6 5" label={{ value: "Seuil de pic", fill: "#7c3aed", fontSize: 12, position: "insideTopLeft" }} />
                  <Area dataKey="reel" name="Mesuré" stroke="#0369a1" strokeWidth={2.6} fill="url(#g-reel)" connectNulls dot={false} isAnimationActive={false} />
                  <Line dataKey="prevu_h1" name="Prévu 1 h avant" stroke="#b6c3d0" strokeWidth={1.6} connectNulls dot={false} isAnimationActive={false} />
                  <Line dataKey="prevision" name="Prévision" stroke="#8b5cf6" strokeWidth={2.6} strokeDasharray="6 5" connectNulls dot={{ r: 5, fill: "#8b5cf6", stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
              <p className="note">Courbe grise : ce que le modèle avait prévu une heure avant. Plus elle suit la courbe bleue, plus il est fiable.</p>
            </div>
          )}
        </Details>
      </Etat>
    </>
  );
}
