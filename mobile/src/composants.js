import { LinearGradient } from "expo-linear-gradient";
import { AppWindow, Baby, Bike, Check, CloudFog, CloudSun, Leaf, OctagonAlert, Shield, TriangleAlert, WifiOff, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Stop, LinearGradient as SvgGradient, Text as SvgText } from "react-native-svg";
import { fmtDate, obtenir } from "./api";
import { C, CATEGORIES, CONSEILS, F, couleurIndice, ombre } from "./theme";

/** Logo AirScan : le Plateau d'Abidjan et sa lagune dans une bulle d'air. */
export function Logo({ taille = 34 }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 64 64">
      <Defs><ClipPath id="bulle"><Circle cx="32" cy="32" r="30" /></ClipPath></Defs>
      <Circle cx="32" cy="32" r="30" fill="#4cc9ff" />
      <G clipPath="url(#bulle)">
        <G fill="#06121f">
          <Rect x="15.5" y="27" width="7" height="21" rx="1" />
          <Rect x="24.5" y="14" width="8.5" height="34" rx="1" />
          <Rect x="28" y="8.5" width="1.6" height="6" />
          <Path d="M34.5 48 L41 26.5 L47.5 48 Z" />
          <Rect x="48.5" y="33" width="6" height="15" rx="1" />
        </G>
        <Path d="M0 46.5c5-3 9 3 14 0s9-3 14 0 9 3 14 0 9-3 14 0 6 2 8 1V64H0Z" fill="#0284c7" />
        <Path d="M8.5 21.5c3.8-3.4 8 1.6 12.3-0.9" stroke="#ffffff" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      </G>
    </Svg>
  );
}

/** Disque plein de la couleur de l'air, avec une onde en simple trait qui s'élargit. */
export function Orbe({ code, taille = 112 }) {
  const c = CATEGORIES[code];
  const onde = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const boucle = Animated.loop(Animated.timing(onde, { toValue: 1, duration: 2600, easing: Easing.out(Easing.cubic), useNativeDriver: true }));
    boucle.start();
    return () => boucle.stop();
  }, [onde]);
  if (!c) return null;
  const encre = c.niveau >= 4 ? "#ffffff" : "#0a0a0a";
  const d = taille * 0.82;
  return (
    <View style={{ width: taille, height: taille, alignItems: "center", justifyContent: "center" }} accessibilityLabel={`${c.phrase}, niveau ${c.niveau} sur 5`}>
      <Animated.View style={{ position: "absolute", width: d, height: d, borderRadius: d / 2, borderWidth: 2, borderColor: c.couleur,
        opacity: onde.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ scale: onde.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] }) }] }} />
      <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: c.couleur, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: F.titreFort, fontSize: d * 0.38, lineHeight: d * 0.42, color: encre, letterSpacing: -1.5 }}>{c.niveau}</Text>
        <Text style={{ fontFamily: F.corpsGras, fontSize: 11, color: encre }}>sur 5</Text>
      </View>
    </View>
  );
}

/** Échelle simple à 5 crans. */
export function Niveau({ code, sombre = false }) {
  const n = CATEGORIES[code]?.niveau ?? 0;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 4, flex: 1, maxWidth: 200, alignItems: "center" }}>
        {Object.values(CATEGORIES).map((c) => (
          <View key={c.niveau} style={{ flex: 1, height: c.niveau === n ? 12 : 8, borderRadius: 6,
            backgroundColor: c.niveau <= n ? c.couleur : sombre ? "rgba(255,255,255,0.15)" : C.grille }} />
        ))}
      </View>
      <Text style={{ fontFamily: F.corpsGras, fontSize: 13, color: sombre ? C.surNuitDoux : C.doux }}>{n} sur 5</Text>
    </View>
  );
}

const ICONES_CONSEIL = { sport: Bike, enfants: Baby, fenetres: AppWindow, masque: Shield };
const ETATS = { oui: { I: Check, c: "#10b981" }, prudence: { I: TriangleAlert, c: "#f59e0b" }, non: { I: X, c: "#ef4444" } };

/** Quatre conseils du quotidien. */
export function Conseils({ code }) {
  const liste = CONSEILS[code];
  if (!liste) return null;
  return (
    <View style={{ gap: 8 }}>
      {Object.entries(liste).map(([k, [etat, titre, detail]]) => {
        const I = ICONES_CONSEIL[k], E = ETATS[etat];
        return (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, backgroundColor: C.surface2 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}><I size={20} color={C.encre} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.corpsGras, fontSize: 15, color: C.encre }}>{titre}</Text>
              <Text style={{ fontFamily: F.corps, fontSize: 13.5, color: C.doux }}>{detail}</Text>
            </View>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: E.c, alignItems: "center", justifyContent: "center" }}><E.I size={15} color="#fff" strokeWidth={3} /></View>
          </View>
        );
      })}
    </View>
  );
}

export const ICONES_CAT = { bon: Leaf, moyen: CloudSun, degrade: CloudFog, mauvais: TriangleAlert, tres_mauvais: OctagonAlert };

export function useDonnees(chemin, intervalle = 0) {
  const [etat, setEtat] = useState({ donnees: null, erreur: null, chargement: true, horsLigne: false, recu: null });
  const charger = useCallback(async () => {
    if (!chemin) return;
    try {
      const r = await obtenir(chemin);
      setEtat({ donnees: r.donnees, erreur: null, chargement: false, horsLigne: r.horsLigne, recu: r.recu });
    } catch (e) {
      setEtat((s) => ({ ...s, erreur: e.message, chargement: false }));
    }
  }, [chemin]);
  useEffect(() => {
    charger();
    if (!intervalle) return undefined;
    const id = setInterval(charger, intervalle);
    return () => clearInterval(id);
  }, [charger, intervalle]);
  return { ...etat, recharger: charger };
}

/** Écran défilant avec fond dégradé ciel, tirer-pour-rafraîchir et bandeau hors ligne. */
export function Ecran({ children, etat, onRefresh, titre, surtitre, hero }) {
  const [rafraichit, setRafraichit] = useState(false);
  const tirer = async () => { setRafraichit(true); await onRefresh?.(); setRafraichit(false); };
  return (
    <LinearGradient colors={[C.fond, C.fond]} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 120 }}
        refreshControl={onRefresh ? <RefreshControl refreshing={rafraichit} onRefresh={tirer} tintColor={C.ciel600} colors={[C.ciel600]} /> : undefined}>
        {hero ? <View style={{ marginHorizontal: -18, marginTop: -18, marginBottom: 4 }}>{hero}</View> : null}
        {titre && (
          <View style={{ marginBottom: 4 }}>
            {surtitre && <Text style={s.surtitre}>{surtitre}</Text>}
            <Text style={s.h1}>{titre}</Text>
          </View>
        )}
        {etat?.horsLigne && (
          <View style={s.horsLigne}>
            <WifiOff size={16} color="#92400e" />
            <Text style={{ color: "#92400e", fontFamily: F.corpsMi, fontSize: 13, flex: 1 }}>Hors connexion · données du {fmtDate(etat.recu?.slice(0, 16))}</Text>
          </View>
        )}
        {etat?.chargement && !etat?.donnees ? <ActivityIndicator style={{ marginTop: 40 }} color={C.ciel600} /> : null}
        {etat?.erreur && !etat?.donnees ? <Text style={s.erreur}>{etat.erreur}</Text> : null}
        {(!etat || etat.donnees) && children}
      </ScrollView>
    </LinearGradient>
  );
}

export function Carte({ children, style, accent, onPress }) {
  const contenu = (
    <View style={[s.carte, style]}>
      {accent ? <View style={[s.accent, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}>{contenu}</Pressable> : contenu;
}

export function Badge({ code, taille = "md", centre = false }) {
  const c = CATEGORIES[code];
  if (!c) return <Text style={s.doux}>Indisponible</Text>;
  const I = ICONES_CAT[code];
  const grand = taille === "lg";
  return (
    <View style={[s.badge, { backgroundColor: c.fond, borderColor: c.couleur + "55" }, grand && { paddingVertical: 7, paddingHorizontal: 14 }, centre && { alignSelf: "center" }]}>
      <I size={grand ? 16 : 13} color={c.couleur} strokeWidth={2.4} />
      <Text style={{ fontFamily: F.corpsGras, color: c.texte, fontSize: grand ? 15 : 12.5 }}>{c.libelle}</Text>
    </View>
  );
}

/** Jauge AQI 270° (identique au web). */
export function JaugeAqi({ indice, taille = 220, legende = "INDICE" }) {
  const ep = 15, r = (taille - ep) / 2 - 4, cx = taille / 2, cy = taille / 2, debut = 135, total = 270, max = 300;
  const pt = (a) => { const rad = (a * Math.PI) / 180; return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]; };
  const arc = (a0, a1) => { const [x0, y0] = pt(a0); const [x1, y1] = pt(a1); return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
  const bornes = [0, 50, 100, 150, 200, 300];
  const v = Math.max(0, Math.min(indice ?? 0, max));
  const [nx, ny] = pt(debut + (v / max) * total);
  return (
    <Svg width={taille} height={taille * 0.9} viewBox={`0 0 ${taille} ${taille * 0.9}`}>
      {Object.keys(CATEGORIES).map((c, i) => (
        <Path key={c} d={arc(debut + (bornes[i] / max) * total + 1.2, debut + (bornes[i + 1] / max) * total - 1.2)}
          stroke={CATEGORIES[c].couleur} strokeOpacity={v >= bornes[i] ? 1 : 0.22} strokeWidth={ep} fill="none" />
      ))}
      {indice != null && <Circle cx={nx} cy={ny} r={ep / 2 + 5} fill="#fff" stroke={couleurIndice(indice)} strokeWidth={4} />}
      <SvgText x={cx} y={cy + 10} textAnchor="middle" fontSize={56} fontFamily={F.titre} fill={C.encre}>{indice ?? "—"}</SvgText>
      <SvgText x={cx} y={cy + 36} textAnchor="middle" fontSize={11} fontFamily={F.corpsGras} fill={C.pale} letterSpacing={1.5}>{legende}</SvgText>
    </Svg>
  );
}

export function Sparkline({ donnees, couleur = C.ciel600, largeur = 300, hauteur = 46 }) {
  const vals = (donnees || []).map((d) => d.pm25).filter((x) => x != null);
  if (vals.length < 2) return <View style={{ height: hauteur }} />;
  const min = Math.min(...vals), max = Math.max(...vals), e = max - min || 1;
  const X = (i) => (i / (vals.length - 1)) * (largeur - 4) + 2;
  const Y = (v) => hauteur - 5 - ((v - min) / e) * (hauteur - 10);
  const ligne = vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  const id = `sp${Math.random().toString(36).slice(2, 7)}`;
  return (
    <Svg width={largeur} height={hauteur}>
      <Defs><SvgGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={couleur} stopOpacity="0.28" /><Stop offset="1" stopColor={couleur} stopOpacity="0" /></SvgGradient></Defs>
      <Path d={`${ligne}L${X(vals.length - 1)} ${hauteur}L${X(0)} ${hauteur}Z`} fill={`url(#${id})`} />
      <Path d={ligne} stroke={couleur} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Circle cx={X(vals.length - 1)} cy={Y(vals[vals.length - 1])} r={3.5} fill={couleur} />
    </Svg>
  );
}

/** Graphique linéaire multi-séries (react-native-svg). */
export function Graphique({ donnees, series, hauteur = 210, largeur = 320, reference, couleurReference = C.violet, formatX }) {
  if (!donnees?.length) return <Text style={s.doux}>Aucune donnée.</Text>;
  const pad = { g: 32, d: 6, h: 10, b: 22 };
  const vals = donnees.flatMap((d) => series.map((x) => d[x.cle])).filter((v) => v != null);
  const max = Math.max(...vals, reference || 0) * 1.1 || 1;
  const X = (i) => pad.g + (i / Math.max(donnees.length - 1, 1)) * (largeur - pad.g - pad.d);
  const Y = (v) => pad.h + (1 - v / max) * (hauteur - pad.h - pad.b);
  const ticks = [0, max / 2, max].map((v) => Math.round(v));
  return (
    <View>
      <Svg width={largeur} height={hauteur}>
        <Defs>{series.filter((x) => x.aire).map((x) => (
          <SvgGradient key={x.cle} id={`a-${x.cle}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={x.couleur} stopOpacity="0.22" /><Stop offset="1" stopColor={x.couleur} stopOpacity="0" /></SvgGradient>))}
        </Defs>
        {ticks.map((t) => <Line key={t} x1={pad.g} x2={largeur - pad.d} y1={Y(t)} y2={Y(t)} stroke={C.grille} strokeWidth={1} />)}
        {ticks.map((t) => <SvgText key={"l" + t} x={0} y={Y(t) + 4} fontSize={10} fill={C.pale} fontFamily={F.corps}>{t}</SvgText>)}
        {reference ? <Line x1={pad.g} x2={largeur - pad.d} y1={Y(reference)} y2={Y(reference)} stroke={couleurReference} strokeDasharray="5,4" strokeWidth={1.2} /> : null}
        {series.map((x) => {
          const pts = donnees.map((p, i) => (p[x.cle] == null ? null : [X(i), Y(p[x.cle])])).filter(Boolean);
          if (!pts.length) return null;
          const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join("");
          return [
            x.aire ? <Path key={x.cle + "a"} d={`${d}L${pts[pts.length - 1][0]},${hauteur - pad.b}L${pts[0][0]},${hauteur - pad.b}Z`} fill={`url(#a-${x.cle})`} /> : null,
            <Path key={x.cle} d={d} stroke={x.couleur} strokeWidth={x.epaisseur || 2} fill="none" strokeDasharray={x.pointille ? "6,4" : undefined} strokeLinejoin="round" />,
            ...(x.points ? pts.map(([px, py], i) => <Circle key={x.cle + i} cx={px} cy={py} r={4} fill={x.couleur} stroke="#fff" strokeWidth={2} />) : []),
          ];
        })}
        {formatX && [0, Math.floor(donnees.length / 2), donnees.length - 1].map((i, k) => (
          <SvgText key={"x" + i} x={X(i)} y={hauteur - 5} fontSize={10} fill={C.pale} fontFamily={F.corps}
            textAnchor={k === 0 ? "start" : k === 2 ? "end" : "middle"}>{formatX(donnees[i].t)}</SvgText>
        ))}
      </Svg>
      <View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap", marginTop: 6 }}>
        {series.map((x) => (
          <View key={x.cle} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 14, height: 3, borderRadius: 3, backgroundColor: x.couleur }} />
            <Text style={s.petit}>{x.nom}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Puces({ options, valeur, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.puces}>
      {options.map(([k, l]) => {
        const actif = k === valeur;
        return (
          <Pressable key={k} onPress={() => onChange(k)} style={[s.puce, actif && s.puceActive]} accessibilityRole="tab" accessibilityState={{ selected: actif }}>
            <Text style={{ fontFamily: actif ? F.corpsGras : F.corpsMi, color: actif ? "#fff" : C.doux, fontSize: 14 }}>{l}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function TitreSection({ children, droite }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
      <Text style={s.h2}>{children}</Text>
      {droite ? <Text style={s.petit}>{droite}</Text> : null}
    </View>
  );
}

export const s = StyleSheet.create({
  surtitre: { fontFamily: F.corpsGras, fontSize: 11.5, letterSpacing: 1.6, color: C.vifFonce, textTransform: "uppercase", marginBottom: 8 },
  h1: { fontFamily: F.titreFort, fontSize: 32, color: C.encre, letterSpacing: -1.4, lineHeight: 34 },
  h2: { fontFamily: F.titreMi, fontSize: 17, color: C.encre, letterSpacing: -0.3 },
  carte: { backgroundColor: C.surface, borderRadius: 28, padding: 20, gap: 12, overflow: "hidden", borderWidth: 1.5, borderColor: C.bord },
  accent: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },
  badge: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, paddingVertical: 4, paddingHorizontal: 10 },
  doux: { color: C.doux, fontSize: 14, fontFamily: F.corps, lineHeight: 20 },
  petit: { color: C.pale, fontSize: 12, fontFamily: F.corps },
  gras: { fontFamily: F.corpsGras, color: C.encre, fontSize: 15 },
  erreur: { color: C.danger, textAlign: "center", marginTop: 30, fontFamily: F.corpsMi },
  horsLigne: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fef3c7", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#fde68a" },
  bouton: { backgroundColor: C.vif, borderRadius: 999, paddingVertical: 8, paddingLeft: 22, paddingRight: 8, minHeight: 56,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  boutonTexte: { color: C.nuit, fontFamily: F.corpsGras, fontSize: 15.5 },
  boutonRond: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.nuit, alignItems: "center", justifyContent: "center" },
  puces: { gap: 4, padding: 4, borderRadius: 999, backgroundColor: C.grille },
  puce: { paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999, minHeight: 40, justifyContent: "center" },
  puceActive: { backgroundColor: C.nuit },
  tuileIcone: { width: 34, height: 34, borderRadius: 11, backgroundColor: C.ciel50, alignItems: "center", justifyContent: "center" },
});
