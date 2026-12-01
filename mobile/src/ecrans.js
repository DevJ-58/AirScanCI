// Écrans de l'application mobile, en langage courant : l'essentiel d'abord, sans jargon.
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, BellOff, BellRing, ChevronRight, HeartPulse, Info, Settings, Star, TriangleAlert } from "lucide-react-native";
import { useRef, useState } from "react";
import { ImageBackground, Pressable, Switch, Text, useWindowDimensions, View } from "react-native";
import { WebView } from "react-native-webview";
import { fmtDate, fmtHeure } from "./api";
import { Badge, Carte, Conseils, Ecran, ICONES_CAT, Logo, Niveau, Orbe, Puces, TitreSection, s, useDonnees } from "./composants";
import { usePrefs } from "./contexte";
import ZONES from "./zones.json";
import { C, CATEGORIES, F, MOIS, PHOTO_HERO, codePm25, couleurIndice, evolution, phrasePic } from "./theme";

const court = (n) => n?.replace(" zone industrielle", " ZI");
const QUAND = { 1: "Dans une heure", 6: "Dans 6 heures", 24: "Demain" };

function useStations() {
  const { prefs } = usePrefs();
  const stations = useDonnees("/stations", 10000);
  const liste = stations.donnees || [];
  const fav = liste.find((x) => x.id === prefs.favori) || [...liste].sort((a, b) => (b.derniere_mesure?.indice ?? 0) - (a.derniere_mesure?.indice ?? 0))[0];
  return { stations, liste, fav };
}

function Cellule({ code }) {
  const c = CATEGORIES[code];
  return (
    <View style={{ flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: c?.fond ?? C.grille, borderBottomWidth: 3, borderBottomColor: c?.couleur ?? "transparent", alignItems: "center" }}>
      <Text style={{ fontFamily: F.corpsGras, fontSize: 11.5, color: c?.texte ?? C.doux }} numberOfLines={1}>{c?.libelle ?? "—"}</Text>
    </View>
  );
}

// ------------------------------------------------------------ Accueil
export function EcranAccueil({ navigation }) {
  const { stations, liste, fav } = useStations();
  const { prefs } = usePrefs();
  const m = fav?.derniere_mesure;
  const code = m?.categorie?.code;
  const cat = CATEGORIES[code];
  const prev = useDonnees(fav ? `/previsions?station_id=${fav.id}` : null, 15000);
  const p6 = prev.donnees?.previsions?.find((p) => p.horizon_h === 6);
  const pic = p6 && phrasePic(p6.probabilite_pic, 6);

  const hero = (
    <ImageBackground source={PHOTO_HERO} style={{ minHeight: 500, justifyContent: "flex-end", backgroundColor: C.nuit, overflow: "hidden" }} resizeMode="cover">
      <LinearGradient colors={["rgba(6,18,31,0.45)", "rgba(6,18,31,0.05)", "rgba(6,18,31,0.7)", C.nuit]} locations={[0, 0.28, 0.66, 1]} style={{ position: "absolute", inset: 0 }} />
      <View style={{ position: "absolute", top: 44, left: 20, right: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Logo taille={36} />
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
        <Text style={{ color: C.surNuitDoux, fontFamily: F.corps, fontSize: 15.5, lineHeight: 22 }}>Savoir si l'air de votre quartier est bon, et quoi faire aujourd'hui.</Text>
      </View>
    </ImageBackground>
  );

  return (
    <Ecran etat={stations} onRefresh={stations.recharger} hero={hero}>
      {fav && (
        <>
          <Carte style={{ marginTop: stations.horsLigne ? 0 : -36, gap: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[s.surtitre, { marginBottom: 0 }]}>{prefs.favori ? "Ma station" : "Le quartier le plus touché"}</Text>
              {prefs.favori ? <Star size={18} color="#f59e0b" fill="#f59e0b" /> : null}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontFamily: F.titre, fontSize: 18, color: C.doux }}>{fav.nom}</Text>
                <Text style={{ fontFamily: F.titreFort, fontSize: 30, lineHeight: 33, letterSpacing: -1, color: C.encre }}>{cat?.phrase}</Text>
              </View>
              <Orbe code={code} taille={112} />
            </View>
            <Niveau code={code} />
            <Text style={s.doux}>{cat?.resume}</Text>
          </Carte>

          <TitreSection>Que faire aujourd'hui ?</TitreSection>
          <Carte><Conseils code={code} />
            {m?.categorie?.recommandations?.sensibles ? (
              <View style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, backgroundColor: "#fff1f2" }}>
                <HeartPulse size={18} color="#be123c" />
                <Text style={{ flex: 1, color: "#881337", fontFamily: F.corps, fontSize: 13.5, lineHeight: 19 }}>
                  <Text style={{ fontFamily: F.corpsGras }}>Personnes fragiles : </Text>{m.categorie.recommandations.sensibles}
                </Text>
              </View>
            ) : null}
          </Carte>

          {prev.donnees?.previsions?.length > 0 && (
            <>
              <TitreSection>Et ensuite ?</TitreSection>
              <Carte style={{ gap: 0, padding: 8 }}>
                {prev.donnees.previsions.map((p, i) => {
                  const c = p.categorie?.code;
                  return (
                    <View key={p.horizon_h} style={{ flexDirection: "row", alignItems: "center", padding: 12, gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.bord }}>
                      <View style={{ width: 4, height: 36, borderRadius: 2, backgroundColor: CATEGORIES[c]?.couleur }} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.petit}>{QUAND[p.horizon_h]}</Text>
                        <Text style={{ fontFamily: F.titre, fontSize: 18, color: C.encre }}>{CATEGORIES[c]?.libelle}</Text>
                      </View>
                      <Text style={s.petit}>{evolution(code, c)}</Text>
                    </View>
                  );
                })}
                {pic ? <Text style={{ padding: 12, paddingTop: 4, fontFamily: F.corpsGras, fontSize: 13.5, color: p6.pic_probable ? "#6d28d9" : "#047857" }}>{pic}.</Text> : null}
              </Carte>
            </>
          )}

          {!prefs.favori && (
            <Pressable style={s.bouton} onPress={() => navigation.navigate("Réglages")}>
              <Text style={s.boutonTexte}>Choisir mon quartier</Text>
              <View style={s.boutonRond}><ArrowRight size={18} color={C.vif} /></View>
            </Pressable>
          )}

          <TitreSection>Tous les quartiers</TitreSection>
          <Carte style={{ padding: 6, gap: 0 }}>
            {liste.map((x, i) => {
              const c = x.derniere_mesure?.categorie?.code;
              const I = ICONES_CAT[c];
              return (
                <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.bord }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: CATEGORIES[c]?.fond, alignItems: "center", justifyContent: "center" }}>
                    {I ? <I size={19} color={CATEGORIES[c].couleur} /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: F.titreMi, fontSize: 15.5, color: C.encre, letterSpacing: -0.3 }}>{x.nom}</Text>
                    <Text style={s.petit} numberOfLines={1}>{CATEGORIES[c]?.resume}</Text>
                  </View>
                  <Badge code={c} />
                </View>
              );
            })}
          </Carte>
        </>
      )}
    </Ecran>
  );
}

// ------------------------------------------------------------ Carte (+ accès admin : 5 appuis sur « Très mauvais »)
export function EcranCarte({ navigation }) {
  const { stations, liste } = useStations();
  const appuis = useRef([]);
  const toucherTresMauvais = () => {
    const t = Date.now();
    appuis.current = [...appuis.current.filter((x) => t - x < 3000), t];
    if (appuis.current.length >= 5) { appuis.current = []; navigation.navigate("Admin"); }
  };
  const points = liste.filter((x) => x.latitude).map((x) => ({
    nom: court(x.nom), lat: x.latitude, lon: x.longitude, couleur: couleurIndice(x.derniere_mesure?.indice),
    cat: CATEGORIES[x.derniere_mesure?.categorie?.code]?.phrase ?? "", libelle: CATEGORIES[x.derniere_mesure?.categorie?.code]?.libelle ?? "",
    zone: ZONES[x.commune] || null,
  }));
  // Chaque quartier est colorié tout entier (contours réels des communes), comme une carte d'intensité de séisme.
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0;font-family:-apple-system,Roboto,sans-serif;background:#f0f0ee}
.leaflet-tile-pane{filter:grayscale(1) contrast(.9) brightness(1.06)}
.z{animation:r 4s ease-in-out infinite}@keyframes r{50%{fill-opacity:.3}}
.e{background:none;border:0}.e span{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap;padding:6px 11px;border-radius:13px;background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.85);box-shadow:0 6px 18px -8px rgba(0,0,0,.35)}
.e b{font-size:12.5px;color:#0a0a0a}.e i{font-style:normal;font-size:11px;font-weight:700;color:#fff;padding:1px 8px;border-radius:99px}
.leaflet-popup-content-wrapper{border-radius:14px}</style></head><body><div id="m"></div><script>
var p=${JSON.stringify(points)};var m=L.map('m',{zoomControl:false,attributionControl:false});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(m);
var b=[];
p.forEach(function(s){
  var c;
  if(s.zone){c=L.geoJSON(s.zone,{style:{color:s.couleur,weight:2.5,fillColor:s.couleur,fillOpacity:.42,className:'z'}}).addTo(m);b.push(c.getBounds());}
  else{c=L.circleMarker([s.lat,s.lon],{radius:16,color:'#fff',weight:4,fillColor:s.couleur,fillOpacity:1}).addTo(m);b.push(L.latLngBounds([[s.lat,s.lon]]));}
  L.marker([s.lat,s.lon],{interactive:false,icon:L.divIcon({className:'e',iconSize:[0,0],html:'<span><b>'+s.nom+'</b><i style="background:'+s.couleur+'">'+s.libelle+'</i></span>'})}).addTo(m);
  c.bindPopup('<b>'+s.nom+'</b><br>'+s.cat);});
if(b.length){var t=b[0];b.forEach(function(x){t.extend(x)});m.fitBounds(t,{padding:[16,16]});}</script></body></html>`;
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      {points.length ? <WebView originWhitelist={["*"]} source={{ html }} style={{ flex: 1 }} /> : <Ecran etat={stations} />}
      <View style={{ position: "absolute", left: 14, right: 14, bottom: 100, backgroundColor: "rgba(255,255,255,0.96)", borderRadius: 18, padding: 12,
        flexDirection: "row", flexWrap: "wrap", gap: 12, borderWidth: 1, borderColor: C.bord }}>
        {Object.entries(CATEGORIES).map(([k, c]) => {
          const contenu = (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.couleur }} />
              <Text style={{ fontSize: 12.5, color: C.texte, fontFamily: F.corpsMi }}>{c.libelle}</Text>
            </View>
          );
          return k === "tres_mauvais"
            ? <Pressable key={k} onPress={toucherTresMauvais} hitSlop={8}>{contenu}</Pressable>
            : <View key={k}>{contenu}</View>;
        })}
      </View>
    </View>
  );
}

// ------------------------------------------------------------ Bon à savoir
export function EcranBonASavoir() {
  const st = useDonnees("/stats/resume");
  const { width } = useWindowDimensions();
  const d = st.donnees;
  let heures = [], mois = [], plages = [], surDix = 0;
  if (d && !d.vide) {
    heures = d.profil_horaire.map((h) => {
      const v = Object.entries(h).filter(([k]) => k !== "heure").map(([, x]) => x);
      return { h: h.heure, code: codePm25(v.reduce((a, b) => a + b, 0) / v.length) };
    });
    const parMois = {};
    d.evolution_mensuelle.forEach((x) => { const mo = +x.mois.slice(5, 7); (parMois[mo] ||= []).push(x.pm25); });
    mois = MOIS.map((nom, i) => ({ nom, code: parMois[i + 1] ? codePm25(parMois[i + 1].reduce((a, b) => a + b, 0) / parMois[i + 1].length) : null }));
    heures.filter((x) => CATEGORIES[x.code]?.niveau >= 3).forEach(({ h }) => { const p = plages[plages.length - 1]; if (p && p[1] === h - 1) p[1] = h; else plages.push([h, h]); });
    plages = plages.filter(([a, b]) => b > a);
    surDix = Math.round(d.depassements_oms_global.pm25 / 10);
  }
  const largeurRuban = width - 76;
  return (
    <Ecran etat={st} onRefresh={st.recharger} surtitre="Bon à savoir" titre="Quand et où faire attention">
      {d && !d.vide && (
        <>
          <Carte>
            <Text style={s.h2}>Les quartiers les plus touchés</Text>
            {d.classement.map((c) => {
              const code = codePm25(c.pm25);
              return (
                <View key={c.station} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={{ width: 22, fontFamily: F.titre, color: C.doux }}>{c.rang}</Text>
                  <Text style={[s.gras, { flex: 1 }]}>{c.station}</Text>
                  <Badge code={code} />
                </View>
              );
            })}
          </Carte>
          <Carte>
            <Text style={s.h2}>À quelle fréquence ?</Text>
            <Text style={[s.doux, { fontSize: 16 }]}><Text style={{ fontFamily: F.titre, color: C.encre }}>{surDix} jours sur 10</Text>, l'air dépasse la limite conseillée pour la santé.</Text>
            <View style={{ flexDirection: "row", gap: 5 }}>
              {Array.from({ length: 10 }, (_, i) => <View key={i} style={{ flex: 1, aspectRatio: 1, borderRadius: 6, backgroundColor: i < surDix ? "#f97316" : C.grille }} />)}
            </View>
          </Carte>
          <Carte>
            <Text style={s.h2}>Les heures à éviter</Text>
            <Text style={s.doux}>{plages.length ? `La pollution grimpe ${plages.map(([a, b]) => `de ${a} h à ${b + 1} h`).join(" et ")}, aux heures de pointe.` : "Pas d'heure particulièrement à risque."}</Text>
            <View style={{ flexDirection: "row", gap: 1 }}>
              {heures.map((x) => <View key={x.h} style={{ width: largeurRuban / 24 - 1, height: 34, borderRadius: 3, backgroundColor: CATEGORIES[x.code].couleur }} />)}
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>{["0h", "6h", "12h", "18h", "23h"].map((t) => <Text key={t} style={s.petit}>{t}</Text>)}</View>
          </Carte>
          <Carte>
            <Text style={s.h2}>Les mois à éviter</Text>
            <Text style={s.doux}>De décembre à février, l'harmattan apporte des poussières du Sahara : l'air est nettement moins bon.</Text>
            <View style={{ flexDirection: "row", gap: 3 }}>
              {mois.map((x) => (
                <View key={x.nom} style={{ flex: 1, alignItems: "center", gap: 4 }}>
                  <View style={{ width: "100%", height: 40, borderRadius: 6, backgroundColor: CATEGORIES[x.code]?.couleur ?? C.grille }} />
                  <Text style={{ fontSize: 9, color: C.doux, fontFamily: F.corps }}>{x.nom.slice(0, 3)}</Text>
                </View>
              ))}
            </View>
          </Carte>
        </>
      )}
    </Ecran>
  );
}

// ------------------------------------------------------------ Prévisions
function LigneQuartier({ station }) {
  const prev = useDonnees(`/previsions?station_id=${station.id}`, 15000);
  const parH = Object.fromEntries((prev.donnees?.previsions || []).map((p) => [p.horizon_h, p]));
  const p6 = parH[6];
  const pic = p6 && phrasePic(p6.probabilite_pic, 6);
  return (
    <Carte style={{ gap: 10 }}>
      <Text style={s.gras}>{station.nom}</Text>
      <View style={{ flexDirection: "row", gap: 5 }}>
        <Cellule code={station.derniere_mesure?.categorie?.code} />
        <Cellule code={parH[1]?.categorie?.code} />
        <Cellule code={parH[6]?.categorie?.code} />
        <Cellule code={parH[24]?.categorie?.code} />
      </View>
      {pic ? (
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          {p6.pic_probable ? <TriangleAlert size={14} color="#6d28d9" /> : null}
          <Text style={{ fontFamily: F.corpsMi, fontSize: 13, color: p6.pic_probable ? "#6d28d9" : C.doux }}>{pic}</Text>
        </View>
      ) : null}
    </Carte>
  );
}

export function EcranPrevisions() {
  const { stations, liste } = useStations();
  return (
    <Ecran etat={stations} onRefresh={stations.recharger} surtitre="Prévisions" titre="Et dans les prochaines heures ?">
      <View style={{ flexDirection: "row", gap: 5, paddingHorizontal: 20 }}>
        {["Maintenant", "Dans 1 h", "Dans 6 h", "Demain"].map((t) => <Text key={t} style={[s.petit, { flex: 1, textAlign: "center", fontFamily: F.corpsGras }]}>{t}</Text>)}
      </View>
      {liste.map((x) => <LigneQuartier key={x.id} station={x} />)}
      <Text style={s.petit}>Prévisions faites par un modèle qui a appris de près de deux ans de mesures.</Text>
    </Ecran>
  );
}

// ------------------------------------------------------------ Alertes
export function EcranAlertes() {
  const { prefs } = usePrefs();
  // Tous les quartiers, toujours : un pic provoqué sur un autre quartier que le favori doit apparaître.
  const a = useDonnees("/alertes?limite=50", 8000);
  const actives = (a.donnees || []).filter((x) => x.active);
  return (
    <Ecran etat={a} onRefresh={a.recharger} surtitre="Tous les quartiers" titre="Alertes">
      <Carte style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={[s.tuileIcone, { backgroundColor: prefs.notifications ? C.ciel50 : "#f1f5f9" }]}>
          {prefs.notifications ? <BellRing size={17} color={C.ciel600} /> : <BellOff size={17} color={C.pale} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.gras}>{actives.length ? `${actives.length} alerte${actives.length > 1 ? "s" : ""} en cours` : "Aucune alerte en cours"}</Text>
          <Text style={s.petit}>Notifications {prefs.notifications ? "activées" : "désactivées"}</Text>
        </View>
      </Carte>
      {a.donnees?.map((x) => {
        const pic = x.type === "pic_prevu";
        return (
          <Carte key={x.id} accent={pic ? C.violet : CATEGORIES[x.niveau]?.couleur} style={!x.active && { opacity: 0.55 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              {pic ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#ede9fe", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <TriangleAlert size={13} color="#6d28d9" /><Text style={{ color: "#6d28d9", fontFamily: F.corpsGras, fontSize: 12.5 }}>Pic prévu</Text>
                </View>
              ) : <Badge code={x.niveau} />}
              <Text style={[s.petit, { fontFamily: F.corpsGras, color: x.active ? C.danger : C.pale }]}>{x.active ? "En cours" : "Terminée"}</Text>
            </View>
            <Text style={s.doux}>{x.message}</Text>
            <Text style={s.petit}>{fmtDate(x.horodatage_mesure)}</Text>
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
        <Text style={s.h2}>Mon quartier</Text>
        <Text style={s.doux}>Affiché en premier, et utilisé pour vous prévenir.</Text>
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
          <Text style={s.h2}>Me prévenir</Text>
          <Switch value={prefs.notifications} onValueChange={(v) => maj({ notifications: v })} trackColor={{ true: C.ciel400, false: "#cbd5e1" }} thumbColor="#fff" />
        </View>
        <Text style={s.doux}>Recevoir une notification quand l'air devient :</Text>
        <Puces options={["degrade", "mauvais", "tres_mauvais"].map((k) => [k, CATEGORIES[k].libelle])} valeur={prefs.seuil} onChange={(k) => maj({ seuil: k })} />
        <Text style={s.petit}>Vous êtes aussi prévenu quand un pic de pollution est attendu.</Text>
      </Carte>
      <Carte>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><Info size={16} color={C.ciel600} /><Text style={s.h2}>À propos</Text></View>
        <Text style={s.doux}>AirScan CI · La qualité de l'air d'Abidjan, heure par heure. Informations indicatives, sans valeur médicale.</Text>
      </Carte>
    </Ecran>
  );
}
