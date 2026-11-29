// Écrans de l'application mobile (Tableau 22), même système visuel que le web.
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, BellOff, BellRing, ChevronRight, Droplets, Factory, HeartPulse, Info, Settings, Sparkles, Star, Thermometer, TriangleAlert, Users, Waves, Wind } from "lucide-react-native";
import { useState } from "react";
import { ImageBackground, Pressable, Switch, Text, useWindowDimensions, View } from "react-native";
import { WebView } from "react-native-webview";
import { API_URL, fmt, fmtDate, fmtHeure } from "./dev_j_api";
import { Badge, Carte, Ecran, Graphique, ICONES_CAT, JaugeAqi, Puces, Sparkline, TitreSection, s, useDonnees } from "./dev_j_composants";
import { usePrefs } from "./dev_j_contexte";
import { C, CATEGORIES, F, PHOTO_HERO, POLLUANTS, couleurIndice, risque } from "./dev_j_theme";

const court = (n) => n?.replace(" zone industrielle", " ZI");

function useStations() {
  const { prefs } = usePrefs();
  const stations = useDonnees("/stations?tendance_h=24", 10000);
  const liste = stations.donnees || [];
  const fav = liste.find((x) => x.id === prefs.favori) || liste[0];
  return { stations, liste, fav };
}

// ------------------------------------------------------------ Accueil
export function EcranAccueil({ navigation }) {
  const { stations, liste, fav } = useStations();
  const { prefs } = usePrefs();
  const { width } = useWindowDimensions();
  const m = fav?.derniere_mesure;
  const c = m?.categorie;
  const hero = (
    <ImageBackground source={{ uri: PHOTO_HERO }} style={{ minHeight: 500, justifyContent: "flex-end", backgroundColor: C.nuit }} resizeMode="cover">
      <LinearGradient colors={["rgba(6,18,31,0.35)", "rgba(6,18,31,0.25)", "rgba(6,18,31,0.85)", C.nuit]} locations={[0, 0.3, 0.7, 1]} style={{ position: "absolute", inset: 0 }} />
      <View style={{ position: "absolute", top: 44, left: 20, right: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: C.vif, alignItems: "center", justifyContent: "center" }}><Waves size={19} color={C.nuit} strokeWidth={2.6} /></View>
          <Text style={{ fontFamily: F.titre, fontSize: 19, color: "#fff", letterSpacing: -0.5 }}>AirScan</Text>
        </View>
        <Pressable onPress={() => navigation.navigate("Réglages")} accessibilityLabel="Réglages" hitSlop={10}
          style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
          <Settings size={19} color="#fff" />
        </Pressable>
      </View>
      <View style={{ padding: 22, paddingBottom: 30, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#34d399" }} />
          <Text style={{ color: "#fff", fontFamily: F.corpsGras, fontSize: 12.5 }}>Mis à jour à {fmtHeure(m?.horodatage)}</Text>
        </View>
        <Text style={{ fontFamily: F.titreFort, fontSize: 46, lineHeight: 44, letterSpacing: -2.2, color: "#fff" }}>
          Respirez.{"\n"}Vérifiez.{"\n"}<Text style={{ color: C.vif }}>Anticipez.</Text>
        </Text>
        <Text style={{ color: C.surNuitDoux, fontFamily: F.corps, fontSize: 15.5, lineHeight: 22 }}>La qualité de l'air de votre quartier, maintenant et dans les prochaines heures.</Text>
      </View>
    </ImageBackground>
  );
  return (
    <Ecran etat={stations} onRefresh={stations.recharger} hero={hero}>
      {fav && (
        <>
          <Carte style={{ marginTop: -36, gap: 14 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[s.surtitre, { marginBottom: 0 }]}>{prefs.favori ? "Ma station" : "Station"}</Text>
              {prefs.favori ? <Star size={18} color="#f59e0b" fill="#f59e0b" /> : null}
            </View>
            <Text style={[s.h1, { fontSize: 26, lineHeight: 30 }]}>{fav.nom}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <JaugeAqi indice={m?.indice} taille={Math.min(width * 0.42, 170)} legende={(CATEGORIES[c?.code]?.libelle ?? "indice").toUpperCase()} />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ fontFamily: F.titre, fontSize: 19, color: CATEGORIES[c?.code]?.texte, letterSpacing: -0.5 }}>{CATEGORIES[c?.code]?.phrase}</Text>
                <Text style={s.doux}>{c?.recommandations?.general}</Text>
              </View>
            </View>
          </Carte>

          <View style={{ flexDirection: "row", gap: 10 }}>
            {[["Particules", m?.pm25, "µg/m³", Droplets], ["Poussières", m?.pm10, "µg/m³", Sparkles], ["Gaz moteurs", m?.no2, "µg/m³", Factory]].map(([k, v, u, I]) => (
              <Carte key={k} style={{ flex: 1, padding: 12, gap: 6 }}>
                <View style={s.tuileIcone}><I size={16} color={C.ciel600} /></View>
                <Text style={s.petit}>{k}</Text>
                <Text style={{ fontFamily: F.titreMi, fontSize: 20, color: C.encre }}>{fmt(v)}</Text>
                <Text style={[s.petit, { fontSize: 10.5 }]}>{u}</Text>
              </Carte>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[["Température", `${fmt(m?.temperature_c, 0)} °C`, Thermometer], ["Vent", `${fmt(m?.vent_kmh, 0)} km/h`, Wind]].map(([k, v, I]) => (
              <Carte key={k} style={{ flex: 1, padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={s.tuileIcone}><I size={16} color={C.ciel600} /></View>
                <View><Text style={s.petit}>{k}</Text><Text style={s.gras}>{v}</Text></View>
              </Carte>
            ))}
          </View>

          {c && (
            <Carte>
              <Text style={s.h2}>Recommandations</Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={s.tuileIcone}><Users size={16} color={C.ciel600} /></View>
                <Text style={[s.doux, { flex: 1 }]}><Text style={{ fontFamily: F.corpsGras, color: C.encre }}>Pour tout le monde · </Text>{c.recommandations.general}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={[s.tuileIcone, { backgroundColor: "#fee2e2" }]}><HeartPulse size={16} color="#dc2626" /></View>
                <Text style={[s.doux, { flex: 1 }]}><Text style={{ fontFamily: F.corpsGras, color: C.encre }}>Enfants, asthmatiques, aînés · </Text>{c.recommandations.sensibles}</Text>
              </View>
            </Carte>
          )}

          {!prefs.favori && (
            <Pressable style={s.bouton} onPress={() => navigation.navigate("Réglages")}>
              <Text style={s.boutonTexte}>Choisir ma station favorite</Text>
              <View style={s.boutonRond}><ArrowRight size={18} color={C.vif} /></View>
            </Pressable>
          )}

          <TitreSection droite="Courbe : 24 h">Tous les quartiers</TitreSection>
          <Carte style={{ padding: 6, gap: 0 }}>
            {liste.map((x, i) => {
              const mx = x.derniere_mesure;
              const code = mx?.categorie?.code;
              const I = ICONES_CAT[code];
              return (
                <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.bord }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: CATEGORIES[code]?.fond, alignItems: "center", justifyContent: "center" }}>
                    {I ? <I size={19} color={CATEGORIES[code].couleur} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.titreMi, fontSize: 15.5, color: C.encre, letterSpacing: -0.3 }}>{x.nom}</Text>
                    <Text style={s.petit}>{CATEGORIES[code]?.phrase}</Text>
                  </View>
                  <Sparkline donnees={x.tendance} couleur={couleurIndice(mx?.indice)} largeur={56} hauteur={28} />
                  <Text style={{ fontFamily: F.titre, fontSize: 24, color: C.encre, letterSpacing: -1, minWidth: 40, textAlign: "right" }}>{mx?.indice}</Text>
                </View>
              );
            })}
          </Carte>
        </>
      )}
    </Ecran>
  );
}

// ------------------------------------------------------------ Carte (Leaflet dans une WebView)
export function EcranCarte() {
  const { stations, liste } = useStations();
  const points = liste.filter((x) => x.latitude).map((x) => ({
    nom: court(x.nom), lat: x.latitude, lon: x.longitude, indice: x.derniere_mesure?.indice, couleur: couleurIndice(x.derniere_mesure?.indice),
    cat: x.derniere_mesure?.categorie?.libelle ?? "", pm25: x.derniere_mesure?.pm25,
  }));
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0;font-family:-apple-system,Roboto,sans-serif;background:#e0f2fe}
.leaflet-tile-pane{filter:grayscale(1) sepia(.35) hue-rotate(165deg) saturate(1.9) brightness(1.06) contrast(.88)}
.v{background:transparent;border:0;box-shadow:none;color:#fff;font-weight:800;font-size:14px;padding:0}.v:before{display:none}
.n{background:#fff;border:0;border-radius:999px;box-shadow:0 4px 12px rgba(12,74,110,.18);color:#0b2540;font-weight:600;font-size:11px;padding:4px 9px}.n:before{display:none}
.leaflet-popup-content-wrapper{border-radius:14px}</style></head><body><div id="m"></div><script>
var p=${JSON.stringify(points)};var m=L.map('m',{zoomControl:false,attributionControl:false});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(m);
p.forEach(function(s){var c=L.circleMarker([s.lat,s.lon],{radius:21,color:'#fff',weight:4,fillColor:s.couleur,fillOpacity:.96}).addTo(m);
c.bindTooltip(String(s.indice),{permanent:true,direction:'center',className:'v'});
L.tooltip({permanent:true,direction:'bottom',offset:[0,22],className:'n'}).setLatLng([s.lat,s.lon]).setContent(s.nom).addTo(m);
c.bindPopup('<b>'+s.nom+'</b><br>'+s.cat+' · indice '+s.indice+'<br>PM2,5 : '+s.pm25+' µg/m³');});
if(p.length)m.fitBounds(p.map(function(s){return[s.lat,s.lon]}),{padding:[60,60]});</script></body></html>`;
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      {points.length ? <WebView originWhitelist={["*"]} source={{ html }} style={{ flex: 1 }} /> : <Ecran etat={stations} />}
      <View style={{ position: "absolute", left: 14, right: 14, bottom: 100, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: 18, padding: 12,
        flexDirection: "row", flexWrap: "wrap", gap: 10, borderWidth: 1, borderColor: C.bord }}>
        {Object.entries(CATEGORIES).map(([k, c]) => (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.couleur }} />
            <Text style={{ fontSize: 11.5, color: C.texte, fontFamily: F.corpsMi }}>{c.libelle}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------ Historique
const PERIODES = [["0", "24 h", 1, "heure"], ["1", "7 jours", 7, "heure"], ["2", "30 jours", 30, "jour"]];
export function EcranHistorique() {
  const { liste, fav } = useStations();
  const [sid, setSid] = useState(null);
  const [per, setPer] = useState("0");
  const { width } = useWindowDimensions();
  const st = liste.find((x) => x.id === sid) || fav;
  const fin = st?.derniere_mesure?.horodatage;
  const [, , jours, pas] = PERIODES[+per];
  const debut = fin ? new Date(new Date(fin + "Z").getTime() - jours * 864e5).toISOString().slice(0, 16) : null;
  const h = useDonnees(st && fin ? `/stations/${st.id}/mesures?pas=${pas}&debut=${debut}&fin=${fin}` : null);
  return (
    <Ecran etat={h} onRefresh={h.recharger} surtitre="Historique" titre="Évolution de l'air">
      <Puces options={liste.map((x) => [x.id, court(x.nom)])} valeur={st?.id} onChange={setSid} />
      <Puces options={PERIODES.map(([k, l]) => [k, l])} valeur={per} onChange={setPer} />
      <Carte>
        <Text style={s.h2}>{st?.nom}</Text>
        <Text style={s.petit}>En µg/m³ · pointillé vert : repère de l'OMS pour les particules fines</Text>
        <Graphique donnees={h.donnees?.series} largeur={width - 70} hauteur={240} reference={15} couleurReference="#10b981"
          formatX={jours === 1 ? fmtHeure : (t) => fmtDate(t).split(" ").slice(0, 2).join(" ")}
          series={[{ cle: "pm10", nom: POLLUANTS.pm10.nom, couleur: POLLUANTS.pm10.couleur, epaisseur: 1.5 },
            { cle: "no2", nom: POLLUANTS.no2.nom, couleur: POLLUANTS.no2.couleur, epaisseur: 1.5 },
            { cle: "pm25", nom: POLLUANTS.pm25.nom, couleur: POLLUANTS.pm25.couleur, epaisseur: 2.4, aire: true }]} />
      </Carte>
    </Ecran>
  );
}

// ------------------------------------------------------------ Prévisions
function Anneau({ valeur }) {
  const coul = valeur >= 0.7 ? C.violet : valeur >= 0.3 ? "#f97316" : C.ciel500;
  return (
    <View style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 5, borderColor: coul, alignItems: "center", justifyContent: "center", backgroundColor: coul + "12" }}>
      <Text style={{ fontFamily: F.titre, fontSize: 13, color: C.encre }}>{Math.round(valeur * 100)}%</Text>
    </View>
  );
}

export function EcranPrevisions() {
  const { liste, fav } = useStations();
  const [sid, setSid] = useState(null);
  const { width } = useWindowDimensions();
  const st = liste.find((x) => x.id === sid) || fav;
  const p = useDonnees(st ? `/previsions?station_id=${st.id}&retro_h=24` : null, 10000);
  const d = p.donnees;
  const pts = {};
  if (d) {
    d.historique.filter((x) => x.t <= d.base).forEach((x) => { pts[x.t] = { t: x.t, reel: x.reel }; });
    pts[d.base] = { t: d.base, reel: d.pm25_actuel, prevision: d.pm25_actuel };
    d.previsions.forEach((x) => { pts[x.horodatage_cible] = { ...(pts[x.horodatage_cible] || { t: x.horodatage_cible }), prevision: x.pm25_prevu }; });
  }
  const courbe = Object.values(pts).sort((a, b) => a.t.localeCompare(b.t));
  return (
    <Ecran etat={p} onRefresh={p.recharger} surtitre="Dans les prochaines heures" titre="Prévisions">
      <Puces options={liste.map((x) => [x.id, court(x.nom)])} valeur={st?.id} onChange={setSid} />
      {d?.previsions.map((x) => (
        <Carte key={x.horizon_h} accent={x.pic_probable ? C.violet : CATEGORIES[x.categorie?.code]?.couleur}
          style={x.pic_probable ? { borderColor: C.violet, borderWidth: 2 } : null}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ backgroundColor: C.ciel50, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: C.ciel100 }}>
              <Text style={{ fontFamily: F.titre, color: C.ciel700, fontSize: 13 }}>+{x.horizon_h} h</Text>
            </View>
            <Text style={s.petit}>{fmtDate(x.horodatage_cible)}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: F.titre, fontSize: 36, color: C.encre, letterSpacing: -1 }}>{fmt(x.pm25_prevu)}<Text style={s.petit}>  µg/m³</Text></Text>
            <Badge code={x.categorie?.code} />
          </View>
          {x.probabilite_pic !== null && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderTopColor: C.bord, paddingTop: 12 }}>
              <Anneau valeur={x.probabilite_pic} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.doux}>Risque de pic dans les {x.horizon_h} h : <Text style={{ fontFamily: F.corpsGras, color: risque(x.probabilite_pic)?.couleur }}>{risque(x.probabilite_pic)?.mot}</Text></Text>
                {x.pic_probable && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <TriangleAlert size={13} color="#6d28d9" /><Text style={{ color: "#6d28d9", fontFamily: F.corpsGras, fontSize: 12.5 }}>Pic probable</Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </Carte>
      ))}
      {d && (
        <Carte>
          <Text style={s.h2}>Mesuré et prévu</Text>
          <Text style={s.petit}>24 dernières heures et projection · pointillé violet : seuil de pic ({d.seuil_pic_pm25} µg/m³)</Text>
          <Graphique donnees={courbe} largeur={width - 70} hauteur={210} reference={d.seuil_pic_pm25} formatX={fmtHeure}
            series={[{ cle: "reel", nom: "Mesuré", couleur: C.ciel700, aire: true }, { cle: "prevision", nom: "Projection", couleur: C.violet, pointille: true, points: true }]} />
        </Carte>
      )}
    </Ecran>
  );
}

// ------------------------------------------------------------ Alertes
export function EcranAlertes() {
  const { prefs } = usePrefs();
  const a = useDonnees(prefs.favori ? `/alertes?station_id=${prefs.favori}&limite=50` : "/alertes?limite=50", 10000);
  const actives = (a.donnees || []).filter((x) => x.active);
  return (
    <Ecran etat={a} onRefresh={a.recharger} surtitre={prefs.favori ? "Ma station favorite" : "Toutes les stations"} titre="Alertes">
      <Carte style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[s.tuileIcone, { backgroundColor: prefs.notifications ? C.ciel50 : "#f1f5f9" }]}>
          {prefs.notifications ? <BellRing size={17} color={C.ciel600} /> : <BellOff size={17} color={C.pale} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.gras}>{actives.length} alerte{actives.length > 1 ? "s" : ""} en cours</Text>
          <Text style={s.petit}>Notifications {prefs.notifications ? "activées" : "désactivées"}</Text>
        </View>
      </Carte>
      {a.donnees?.length === 0 && <Text style={s.doux}>Aucune alerte pour le moment.</Text>}
      {a.donnees?.map((x) => {
        const pic = x.type === "pic_prevu";
        const cat = CATEGORIES[x.niveau];
        return (
          <Carte key={x.id} accent={pic ? C.violet : cat?.couleur} style={!x.active && { opacity: 0.55 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              {pic ? (
                <View style={[{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#ede9fe", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }]}>
                  <TriangleAlert size={13} color="#6d28d9" /><Text style={{ color: "#6d28d9", fontFamily: F.corpsGras, fontSize: 12.5 }}>Pic prévu</Text>
                </View>
              ) : <Badge code={x.niveau} />}
              <Text style={[s.petit, { fontFamily: F.corpsGras, color: x.active ? C.danger : C.pale }]}>{x.active ? "EN COURS" : "Terminée"}</Text>
            </View>
            <Text style={s.doux}>{x.message}</Text>
            <Text style={s.petit}>{fmtDate(x.horodatage_mesure)} · {x.station}</Text>
          </Carte>
        );
      })}
    </Ecran>
  );
}

// ------------------------------------------------------------ Réglages
export function EcranParametres() {
  const { prefs, maj } = usePrefs();
  const { liste } = useStations();
  return (
    <Ecran surtitre="Préférences" titre="Réglages">
      <Carte>
        <Text style={s.h2}>Station favorite</Text>
        <Text style={s.doux}>Affichée en premier et utilisée pour vos notifications.</Text>
        {liste.map((st) => {
          const actif = prefs.favori === st.id;
          return (
            <Pressable key={st.id} onPress={() => maj({ favori: st.id })}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.bord, minHeight: 48 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: couleurIndice(st.derniere_mesure?.indice) }} />
              <Text style={[s.gras, { flex: 1, fontFamily: actif ? F.corpsGras : F.corpsMi }]}>{st.nom}</Text>
              {actif ? <Star size={18} color="#f59e0b" fill="#f59e0b" /> : <ChevronRight size={18} color={C.pale} />}
            </Pressable>
          );
        })}
      </Carte>
      <Carte>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={s.h2}>Notifications</Text>
          <Switch value={prefs.notifications} onValueChange={(v) => maj({ notifications: v })} trackColor={{ true: C.ciel400, false: "#cbd5e1" }} thumbColor="#fff" />
        </View>
        <Text style={s.doux}>Me prévenir quand l'air devient au moins :</Text>
        <Puces options={["degrade", "mauvais", "tres_mauvais"].map((k) => [k, CATEGORIES[k].libelle])} valeur={prefs.seuil} onChange={(k) => maj({ seuil: k })} />
        <Text style={s.petit}>Les alertes de pic prévu par le modèle sont toujours notifiées.</Text>
      </Carte>
      <Carte>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><Info size={16} color={C.ciel600} /><Text style={s.h2}>À propos</Text></View>
        <Text style={s.doux}>AirScan CI · Projet APP, Licence 3 IGL, UIYA (thème 39). Informations indicatives, sans valeur médicale.</Text>
        <Text style={s.petit}>Serveur : {API_URL}</Text>
      </Carte>
    </Ecran>
  );
}
