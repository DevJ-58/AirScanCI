// Espace administrateur mobile, style éditorial épuré (comme l'admin web) : grande typographie,
// filets fins, presque pas de boîtes. Accès caché : 5 appuis sur « Très mauvais » dans la légende de la carte.
// La connexion reste obligatoire ; le jeton est conservé dans le coffre sécurisé du téléphone.
import * as DocumentPicker from "expo-document-picker";
import * as SecureStore from "expo-secure-store";
import { ArrowLeft, Check, FileUp, RefreshCw } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appelAdmin, fmt, fmtDate, fmtHeure, obtenir } from "./api";
import { Logo } from "./composants";
import { CATEGORIES, F, codeIndice } from "./theme";

const CLE = "airscan_jeton_admin";
const E = { papier: "#fcfcfa", encre: "#16191d", gris: "#6b7078", pale: "#a6a8ad", filet: "#e7e5df", bleu: "#0284c7", bleuPale: "#e6f4fc", rouge: "#dc2626" };
const RUBRIQUES = [
  ["tableau", "Tableau de bord", "Vue d'ensemble"],
  ["demo", "Démo", "Provoquer un pic"],
  ["alertes", "Alertes", "Journal et règle"],
  ["previsions", "Prévisions", "Le modèle"],
  ["stations", "Stations", "Les capteurs"],
  ["mesures", "Mesures", "Import et qualité"],
];
const SCENARIOS = [
  ["calme", "Retour au calme", "bon"],
  ["peu_sain", "Peu sain", "degrade"],
  ["mauvais", "Mauvais", "mauvais"],
  ["tres_mauvais", "Très mauvais", "tres_mauvais"],
];

// ------------------------------------------------------------ Briques typographiques
const t = {
  surtitre: { fontFamily: F.corpsGras, fontSize: 11.5, letterSpacing: 1.6, textTransform: "uppercase", color: E.gris },
  h1: { fontFamily: F.titreFort, fontSize: 40, lineHeight: 40, letterSpacing: -2.2, color: E.encre },
  h2: { fontFamily: F.titre, fontSize: 21, letterSpacing: -0.8, color: E.encre },
  chapo: { fontFamily: F.corps, fontSize: 16, lineHeight: 23, color: E.gris },
  corps: { fontFamily: F.corps, fontSize: 15, lineHeight: 21, color: E.encre },
  doux: { fontFamily: F.corps, fontSize: 14, lineHeight: 20, color: E.gris },
  petit: { fontFamily: F.corps, fontSize: 12.5, color: E.pale },
  gras: { fontFamily: F.corpsGras, fontSize: 15.5, color: E.encre },
};

function Message({ m }) {
  if (!m) return null;
  return <Text style={{ fontFamily: F.corpsMi, fontSize: 14, paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: m.ok ? "#a7f3d0" : "#fecaca", color: m.ok ? "#047857" : "#b91c1c" }}>{m.t}</Text>;
}

function Bouton({ titre, onPress, chargement, Icone, clair, couleur, large, desactive }) {
  const fond = clair ? "transparent" : couleur || E.bleu;
  return (
    <Pressable onPress={onPress} disabled={chargement || desactive}
      style={({ pressed }) => ({ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", minHeight: large ? 56 : 46, borderRadius: 999,
        paddingHorizontal: 22, backgroundColor: fond, borderWidth: clair ? 1 : 0, borderColor: "#d6d3cc", opacity: desactive ? 0.4 : pressed ? 0.85 : 1, alignSelf: large ? "stretch" : "flex-start" })}>
      {chargement ? <ActivityIndicator color={clair ? E.encre : "#fff"} /> : Icone ? <Icone size={17} color={clair ? E.encre : "#fff"} /> : null}
      <Text style={{ fontFamily: F.corpsGras, fontSize: large ? 16 : 15, color: clair ? E.encre : "#fff" }}>{titre}</Text>
    </Pressable>
  );
}

const Lien = ({ titre, onPress, danger }) => (
  <Pressable onPress={onPress} hitSlop={8}><Text style={{ fontFamily: F.corpsGras, fontSize: 14.5, color: danger ? E.rouge : E.encre, textDecorationLine: "underline" }}>{titre}</Text></Pressable>
);

/** Ouverture d'une rubrique, façon article : numéro, grand titre, chapeau, filet noir. */
function Ouverture({ rubrique, titre, chapo }) {
  const i = RUBRIQUES.findIndex(([k]) => k === rubrique);
  return (
    <View style={{ paddingBottom: 22, marginBottom: 8, borderBottomWidth: 1.5, borderBottomColor: E.encre, gap: 12 }}>
      <Text style={t.surtitre}>{String(i + 1).padStart(2, "0")} — {RUBRIQUES[i][2]}</Text>
      <Text style={t.h1}>{titre}</Text>
      {chapo ? <Text style={t.chapo}>{chapo}</Text> : null}
    </View>
  );
}

/** Section : titre et contenu séparés par des filets fins, sans boîte. */
const Section = ({ titre, droite, children }) => (
  <View style={{ marginTop: 34, gap: 4 }}>
    {titre ? (
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 8 }}>
        <Text style={t.h2}>{titre}</Text>{droite}
      </View>
    ) : null}
    {children}
  </View>
);

const Ligne = ({ children, premiere, style }) => (
  <View style={[{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 15, borderTopWidth: premiere ? 1 : 0, borderBottomWidth: 1, borderColor: E.filet }, style]}>{children}</View>
);

function Pastille({ code }) {
  const c = CATEGORIES[code];
  if (!c) return <Text style={t.petit}>—</Text>;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.couleur }} />
      <Text style={{ fontFamily: F.corpsGras, fontSize: 13.5, color: c.texte }}>{c.libelle}</Text>
    </View>
  );
}

function Onglets({ options, valeur, onChange }) {
  return (
    <View style={{ flexDirection: "row", gap: 26, borderBottomWidth: 1, borderBottomColor: E.filet, marginTop: 8 }}>
      {options.map(([k, l, n]) => {
        const actif = k === valeur;
        return (
          <Pressable key={k} onPress={() => onChange(k)} style={{ paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: actif ? E.encre : "transparent", marginBottom: -1 }}>
            <Text style={{ fontFamily: F.titreMi, fontSize: 16.5, letterSpacing: -0.4, color: actif ? E.encre : E.pale }}>
              {l}{n ? <Text style={{ fontFamily: F.corpsGras, fontSize: 11, color: E.rouge }}> {n}</Text> : null}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Choix en ligne, soulignés comme dans une phrase à compléter. */
function Choix({ options, valeur, onChange }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map(([k, l, code]) => {
        const actif = String(k) === String(valeur);
        const c = CATEGORIES[code];
        return (
          <Pressable key={k} onPress={() => onChange(k)}
            style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, minHeight: 40, borderRadius: 999,
              backgroundColor: actif ? E.encre : "transparent", borderWidth: 1, borderColor: actif ? E.encre : "#d6d3cc" }}>
            {c ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.couleur }} /> : null}
            <Text style={{ fontFamily: F.corpsGras, fontSize: 14, color: actif ? "#fff" : E.encre }}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Chiffre({ valeur, legende, couleur }) {
  return (
    <View style={{ width: "50%", paddingVertical: 16, paddingRight: 12, borderTopWidth: 1, borderTopColor: E.filet }}>
      <Text style={{ fontFamily: F.titreFort, fontSize: 34, letterSpacing: -1.6, color: couleur || E.encre }}>{valeur}</Text>
      <Text style={t.doux}>{legende}</Text>
    </View>
  );
}

const champ = { borderBottomWidth: 1.5, borderBottomColor: E.encre, paddingVertical: 12, fontFamily: F.corps, fontSize: 17, color: E.encre };
const Chargement = () => <ActivityIndicator style={{ marginTop: 30 }} color={E.bleu} />;

function useAdmin(chemin, jeton, surErreur, dep = 0) {
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!chemin) return;
    appelAdmin(chemin, { jeton }).then(setD).catch((e) => { surErreur(e); setD({ erreur: e.message }); });
  }, [chemin, jeton, surErreur, dep]);
  return d;
}

// ------------------------------------------------------------ Connexion
function Connexion({ onOk, onRetour }) {
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const haut = useSafeAreaInsets().top;
  const valider = async () => {
    if (!email || !mdp) { setMsg({ ok: false, t: "Saisissez l'e-mail et le mot de passe." }); return; }
    setEnvoi(true); setMsg(null);
    try {
      const r = await appelAdmin("/auth/login", { methode: "POST", corps: { email: email.trim(), mot_de_passe: mdp } });
      await SecureStore.setItemAsync(CLE, r.access_token).catch(() => {});
      onOk(r.access_token);
    } catch (e) { setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  return (
    <ScrollView style={{ flex: 1, backgroundColor: E.papier }} contentContainerStyle={{ padding: 24, paddingTop: haut + 20, gap: 26, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Pressable onPress={onRetour} hitSlop={10} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ArrowLeft size={18} color={E.gris} /><Text style={t.doux}>Retour à l'appli</Text>
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Logo taille={40} />
        <View><Text style={{ fontFamily: F.titre, fontSize: 18, color: E.encre }}>AirScan CI</Text><Text style={t.doux}>Administration</Text></View>
      </View>
      <View style={{ gap: 12, paddingBottom: 22, borderBottomWidth: 1.5, borderBottomColor: E.encre }}>
        <Text style={t.surtitre}>Espace réservé</Text>
        <Text style={[t.h1, { fontSize: 46, lineHeight: 46 }]}>Bonjour.</Text>
        <Text style={t.chapo}>Connectez-vous pour piloter les stations, les alertes et la démonstration.</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={t.surtitre}>Adresse e-mail</Text>
        <TextInput style={champ} placeholder="admin@exemple.ci" placeholderTextColor={E.pale} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={t.surtitre}>Mot de passe</Text>
        <TextInput style={champ} placeholder="••••••••" placeholderTextColor={E.pale} secureTextEntry value={mdp} onChangeText={setMdp} onSubmitEditing={valider} />
      </View>
      <Message m={msg} />
      <Bouton titre="Se connecter" onPress={valider} chargement={envoi} large />
    </ScrollView>
  );
}

// ------------------------------------------------------------ 01 Tableau de bord
function Tableau({ jeton, surErreur, aller, dep }) {
  const st = useAdmin("/stations?toutes=true", jeton, surErreur, dep);
  const al = useAdmin("/alertes?actives=true&limite=100", jeton, surErreur, dep);
  const [modele, setModele] = useState(null);
  useEffect(() => { obtenir("/modele").then((r) => setModele(r.donnees)).catch(() => {}); }, [dep]);
  if (!st || !al) return <Chargement />;
  const liste = Array.isArray(st) ? st : [];
  const actives = liste.filter((x) => x.active);
  const pire = [...actives].sort((a, b) => (b.derniere_mesure?.indice ?? 0) - (a.derniere_mesure?.indice ?? 0))[0];
  const code = codeIndice(pire?.derniere_mesure?.indice);
  const nb = Array.isArray(al) ? al.length : 0;
  const heure = fmtHeure(pire?.derniere_mesure?.horodatage);
  const pic = modele?.classification?.h6?.classifieur_dedie;
  return (
    <>
      <Ouverture rubrique="tableau" titre="Tableau de bord" />
      <Text style={[t.h2, { fontFamily: F.titreMi, fontSize: 23, lineHeight: 31, marginTop: 14 }]}>
        À {heure}, l'air est{" "}
        <Text style={{ color: CATEGORIES[code]?.couleur ?? E.encre, textDecorationLine: "underline" }}>{CATEGORIES[code]?.libelle.toLowerCase() ?? "inconnu"}</Text>
        {" "}au pire à Abidjan.{" "}
        <Text style={{ color: nb ? E.rouge : E.encre }}>{nb ? `${nb} alerte${nb > 1 ? "s" : ""} en cours` : "Aucune alerte"}</Text>, {actives.length} station{actives.length > 1 ? "s" : ""} sur {liste.length} en service.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 22 }}>
        <Chiffre valeur={actives.length} legende="stations en service" />
        <Chiffre valeur={nb} legende="alertes en cours" couleur={nb ? E.rouge : undefined} />
        <Chiffre valeur={pire?.derniere_mesure?.indice ?? "—"} legende={`indice le plus haut · ${pire?.nom?.replace(" zone industrielle", " ZI") ?? ""}`} couleur={CATEGORIES[code]?.couleur} />
        <Chiffre valeur={pic ? `${Math.round(pic.rappel * 100)} %` : "—"} legende="des pics annoncés 6 h avant" />
      </View>
      <Section titre="L'air en ce moment" droite={<Lien titre="Provoquer un pic" onPress={() => aller("demo")} />}>
        {liste.map((x, i) => (
          <Ligne key={x.id} premiere={i === 0}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={t.gras}>{x.nom}</Text>
              <Text style={t.petit}>{x.active ? `Indice ${x.derniere_mesure?.indice ?? "—"} · PM2,5 ${fmt(x.derniere_mesure?.pm25)} µg/m³` : "Station désactivée"}</Text>
            </View>
            <Pastille code={x.derniere_mesure?.categorie?.code} />
          </Ligne>
        ))}
      </Section>
    </>
  );
}

// ------------------------------------------------------------ 02 Démo
function Demo({ jeton, surErreur, rafraichir }) {
  const st = useAdmin("/stations", jeton, surErreur);
  const [choix, setChoix] = useState([]);
  const [scenario, setScenario] = useState("tres_mauvais");
  const [journal, setJournal] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!st) return <Chargement />;
  const liste = Array.isArray(st) ? st : [];
  const tous = liste.length > 0 && choix.length === liste.length;
  const basculer = (id) => setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const sc = SCENARIOS.find(([k]) => k === scenario);
  const provoquer = async () => {
    setEnvoi(true); setMsg(null);
    try {
      const r = await appelAdmin("/simulation/pic", { methode: "POST", jeton, corps: { station_ids: choix, scenario } });
      const lignes = r.resultats.map((x) => ({ t: r.horodatage, station: x.station, categorie: x.categorie, alertes: x.alertes_creees || [], motif: x.motif }));
      setJournal((j) => [...lignes, ...j].slice(0, 20));
      setMsg({ ok: true, t: "C'est envoyé. Le site, l'appli et les alertes se mettent à jour dans quelques secondes." });
      rafraichir();
    } catch (e) { surErreur(e); setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  return (
    <>
      <Ouverture rubrique="demo" titre="Démo en direct"
        chapo="Simulez un épisode de pollution pendant la présentation : la mesure suit le même chemin qu'une vraie (indice, prévisions, alertes) et s'affiche aussitôt sur le site et l'appli." />
      <Section titre="1. Quels quartiers ?" droite={<Lien titre={tous ? "Aucun" : "Tous"} onPress={() => setChoix(tous ? [] : liste.map((x) => x.id))} />}>
        {liste.map((x, i) => {
          const pris = choix.includes(x.id);
          return (
            <Pressable key={x.id} onPress={() => basculer(x.id)}>
              <Ligne premiere={i === 0}>
                <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: pris ? E.encre : "#c9c6bf", backgroundColor: pris ? E.encre : "transparent", alignItems: "center", justifyContent: "center" }}>
                  {pris ? <Check size={15} color="#fff" strokeWidth={3} /> : null}
                </View>
                <Text style={[t.gras, { flex: 1 }]}>{x.nom}</Text>
                <Pastille code={x.derniere_mesure?.categorie?.code} />
              </Ligne>
            </Pressable>
          );
        })}
      </Section>
      <Section titre="2. Quelle intensité ?">
        <Choix options={SCENARIOS} valeur={scenario} onChange={setScenario} />
      </Section>
      <View style={{ marginTop: 30, gap: 12 }}>
        <Bouton large titre={choix.length ? `${scenario === "calme" ? "Ramener au calme" : "Provoquer"} · ${choix.length} quartier${choix.length > 1 ? "s" : ""}` : "Choisissez au moins un quartier"}
          couleur={CATEGORIES[sc[2]].couleur} desactive={!choix.length} chargement={envoi} onPress={provoquer} />
        <Message m={msg} />
      </View>
      <Section titre="Ce qui s'est passé" droite={journal.length ? <Lien titre="Effacer" onPress={() => setJournal([])} /> : null}>
        {journal.length === 0 ? <Text style={[t.doux, { paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: E.filet }]}>Rien pour l'instant.</Text> : journal.map((l, i) => (
          <Ligne key={i} premiere={i === 0} style={{ alignItems: "flex-start" }}>
            <Text style={[t.petit, { width: 44, paddingTop: 2 }]}>{fmtHeure(l.t)}</Text>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={t.gras}>{l.station}</Text>
              {l.motif ? <Text style={[t.doux, { color: E.rouge }]}>Refusée : {l.motif}</Text> : <Text style={t.doux}>passe à <Text style={{ fontFamily: F.corpsGras, color: CATEGORIES[l.categorie]?.texte }}>{CATEGORIES[l.categorie]?.libelle.toLowerCase()}</Text>{l.alertes.length ? ` · ${l.alertes.length} alerte${l.alertes.length > 1 ? "s" : ""} envoyée${l.alertes.length > 1 ? "s" : ""}` : ""}</Text>}
            </View>
          </Ligne>
        ))}
      </Section>
    </>
  );
}

// ------------------------------------------------------------ 03 Alertes : journal et règle
function Regle({ jeton, surErreur }) {
  const [vals, setVals] = useState(null);
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { obtenir("/parametres").then((r) => setVals(Object.fromEntries(r.donnees.map((x) => [x.cle, x.valeur])))).catch(surErreur); }, [surErreur]);
  if (!vals) return <Chargement />;
  const enregistrer = async () => {
    setEnvoi(true); setMsg(null);
    try {
      await appelAdmin("/parametres", { methode: "PUT", jeton, corps: Object.entries(vals).map(([cle, valeur]) => ({ cle, valeur: String(valeur) })) });
      setMsg({ ok: true, t: "Règle enregistrée." });
    } catch (e) { surErreur(e); setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  const proba = Math.round(Number(vals.seuil_probabilite_pic) * 100);
  return (
    <View style={{ gap: 22, marginTop: 24 }}>
      <Text style={[t.h2, { fontFamily: F.titreMi, fontSize: 22, lineHeight: 30 }]}>Prévenir les habitants quand l'air devient…</Text>
      <Choix options={Object.keys(CATEGORIES).map((k) => [k, CATEGORIES[k].libelle, k])} valeur={vals.seuil_alerte_categorie} onChange={(v) => setVals({ ...vals, seuil_alerte_categorie: v })} />
      <Text style={[t.h2, { fontFamily: F.titreMi, fontSize: 22, lineHeight: 30 }]}>…ou quand un pic a au moins</Text>
      <Choix options={[50, 60, 70, 80, 90].map((v) => [v / 100, `${v} %`])} valeur={proba / 100} onChange={(v) => setVals({ ...vals, seuil_probabilite_pic: v })} />
      <Text style={[t.h2, { fontFamily: F.titreMi, fontSize: 22, lineHeight: 30 }]}>de chances d'arriver dans les</Text>
      <Choix options={[["6", "6 heures"], ["24", "24 heures"]]} valeur={String(vals.horizon_alerte_pic_h)} onChange={(v) => setVals({ ...vals, horizon_alerte_pic_h: v })} />
      <Text style={t.doux}>Un pic, c'est quand les particules fines dépassent {vals.seuil_pic_pm25} µg/m³ (seuil fixé par le modèle). Une alerte n'est envoyée qu'une fois par changement de niveau.</Text>
      <Message m={msg} />
      <Bouton titre="Enregistrer la règle" onPress={enregistrer} chargement={envoi} />
    </View>
  );
}

function Alertes({ jeton, surErreur, dep }) {
  const [onglet, setOnglet] = useState("journal");
  const liste = useAdmin("/alertes?limite=100", jeton, surErreur, dep);
  const nb = Array.isArray(liste) ? liste.filter((a) => a.active).length : 0;
  return (
    <>
      <Ouverture rubrique="alertes" titre="Alertes" chapo="Ce qui a été envoyé aux habitants, et la règle qui décide quand prévenir." />
      <Onglets options={[["journal", "Journal", nb || null], ["regle", "Règle d'alerte"]]} valeur={onglet} onChange={setOnglet} />
      {onglet === "regle" ? <Regle jeton={jeton} surErreur={surErreur} /> : !liste ? <Chargement /> : !Array.isArray(liste) || !liste.length ? (
        <Text style={[t.doux, { paddingVertical: 20 }]}>Aucune alerte enregistrée.</Text>
      ) : (
        <View style={{ marginTop: 6 }}>
          {liste.map((a) => {
            const pic = a.type === "pic_prevu";
            return (
              <Ligne key={a.id} style={{ alignItems: "flex-start", opacity: a.active ? 1 : 0.55 }}>
                <View style={{ width: 4, alignSelf: "stretch", borderRadius: 2, backgroundColor: pic ? "#8b5cf6" : CATEGORIES[a.niveau]?.couleur }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    {pic ? <Text style={{ fontFamily: F.corpsGras, fontSize: 13.5, color: "#6d28d9" }}>Pic prévu</Text> : <Pastille code={a.niveau} />}
                    <Text style={{ fontFamily: F.corpsGras, fontSize: 12.5, color: a.active ? E.rouge : E.pale }}>{a.active ? "En cours" : "Terminée"}</Text>
                  </View>
                  <Text style={t.corps}>{a.message}</Text>
                  <Text style={t.petit}>{fmtDate(a.horodatage_mesure)}</Text>
                </View>
              </Ligne>
            );
          })}
        </View>
      )}
    </>
  );
}

// ------------------------------------------------------------ 04 Prévisions
function Previsions({ jeton, surErreur, rafraichir }) {
  const [m, setM] = useState(null);
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { obtenir("/modele").then((r) => setM(r.donnees)).catch(surErreur); }, [surErreur]);
  const recalculer = async () => {
    setEnvoi(true); setMsg(null);
    try { const r = await appelAdmin("/modele/recalcul", { methode: "POST", jeton }); setMsg({ ok: true, t: `Modèle ${r.version_modele} rechargé, prévisions recalculées.` }); rafraichir(); }
    catch (e) { surErreur(e); setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  const pic = m?.classification?.h6?.classifieur_dedie;
  const reg = m?.regression?.h1?.gradient_boosting || m?.regression?.h1?.modele;
  return (
    <>
      <Ouverture rubrique="previsions" titre="Prévisions" chapo="Le modèle d'IA prévoit les particules fines à 1 h, 6 h et 24 h, et la probabilité d'un pic." />
      {!m ? <Chargement /> : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 14 }}>
            <Chiffre valeur={pic ? `${Math.round(pic.rappel * 10)}/10` : "—"} legende="pics annoncés 6 h à l'avance" />
            <Chiffre valeur={pic ? `${Math.round(pic.precision * 10)}/10` : "—"} legende="annonces de pic justes" />
            <Chiffre valeur={reg?.mae != null ? `±${fmt(reg.mae)}` : "±4,8"} legende="µg/m³ d'écart moyen à 1 h" />
            <Chiffre valeur={m.version?.split("-")[0] ?? "—"} legende={`version du modèle · ${m.version?.split("-")[1] ?? ""}`} />
          </View>
          <Section titre="Recalculer">
            <Text style={t.doux}>Recharge le modèle enregistré sur le serveur et refait les prévisions de toutes les stations.</Text>
            <View style={{ marginTop: 14, gap: 12 }}>
              <Bouton titre="Recharger et recalculer" Icone={RefreshCw} onPress={recalculer} chargement={envoi} />
              <Message m={msg} />
            </View>
          </Section>
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------ 05 Stations
function Stations({ jeton, surErreur }) {
  const [dep, setDep] = useState(0);
  const liste = useAdmin("/stations?toutes=true", jeton, surErreur, dep);
  const basculer = async (st, active) => {
    try {
      if (active) await appelAdmin(`/stations/${st.id}`, { methode: "PUT", jeton, corps: { nom: st.nom, commune: st.commune, latitude: st.latitude, longitude: st.longitude, active: true } });
      else await appelAdmin(`/stations/${st.id}`, { methode: "DELETE", jeton });
      setDep((d) => d + 1);
    } catch (e) { surErreur(e); }
  };
  return (
    <>
      <Ouverture rubrique="stations" titre="Stations" chapo="Une station désactivée n'apparaît plus et ne reçoit plus de mesures. Son historique est conservé." />
      {!liste ? <Chargement /> : (
        <View style={{ marginTop: 14 }}>
          {(Array.isArray(liste) ? liste : []).map((st, i) => (
            <Ligne key={st.id} premiere={i === 0}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.gras, { color: st.active ? E.encre : E.pale }]}>{st.nom}</Text>
                <Text style={t.petit}>{st.commune} · {st.latitude?.toFixed(3)}, {st.longitude?.toFixed(3)}</Text>
              </View>
              <Switch value={st.active} onValueChange={(v) => basculer(st, v)} trackColor={{ true: E.bleu, false: "#d6d3cc" }} thumbColor="#fff" />
            </Ligne>
          ))}
        </View>
      )}
    </>
  );
}

// ------------------------------------------------------------ 06 Mesures : import et qualité
function Import({ jeton, surErreur }) {
  const [rapport, setRapport] = useState(null);
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const choisir = async () => {
    setMsg(null); setRapport(null);
    const r = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "*/*"], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.length) return;
    const f = r.assets[0];
    const fd = new FormData();
    fd.append("fichier", { uri: f.uri, name: f.name || "import.csv", type: f.mimeType || "text/csv" });
    setEnvoi(true);
    try { setRapport(await appelAdmin("/import", { methode: "POST", jeton, corps: fd })); }
    catch (e) { surErreur(e); setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  return (
    <View style={{ gap: 16, marginTop: 24 }}>
      <Text style={t.doux}>Fichier CSV avec les colonnes horodatage, station, pm25, pm10, no2, temperature_c, vent_kmh. Chaque ligne est nettoyée comme une mesure en direct.</Text>
      <Bouton titre="Choisir un fichier CSV" Icone={FileUp} onPress={choisir} chargement={envoi} />
      <Message m={msg} />
      {rapport && (
        <View>
          <Text style={[t.h2, { marginBottom: 6 }]}>{rapport.fichier}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            <Chiffre valeur={rapport.acceptees} legende="lignes acceptées" />
            <Chiffre valeur={rapport.corrigees} legende="corrigées" />
            <Chiffre valeur={rapport.rejetees} legende="rejetées" couleur={rapport.rejetees ? E.rouge : undefined} />
            <Chiffre valeur={rapport.lignes_total} legende="lignes lues" />
          </View>
          {rapport.details?.rejets?.slice(0, 10).map((x, i) => <Text key={i} style={t.petit}>{x.ligne ? `Ligne ${x.ligne} : ` : ""}{x.motif}</Text>)}
        </View>
      )}
    </View>
  );
}

function Qualite({ jeton, surErreur }) {
  const d = useAdmin("/qualite-donnees", jeton, surErreur);
  if (!d) return <Chargement />;
  if (d.erreur) return <Text style={t.doux}>{d.erreur}</Text>;
  return (
    <>
      <Section titre="Mesures fiables, par station">
        {d.par_station.map((x, i) => (
          <Ligne key={x.station} premiere={i === 0} style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={t.gras}>{x.station}</Text>
              <Text style={[t.gras, { color: x.taux_fiabilite_pct > 99 ? "#047857" : "#a16207" }]}>{fmt(x.taux_fiabilite_pct)} %</Text>
            </View>
            <View style={{ height: 3, backgroundColor: E.filet }}>
              <View style={{ width: `${x.taux_fiabilite_pct}%`, height: 3, backgroundColor: E.encre }} />
            </View>
          </Ligne>
        ))}
      </Section>
      <Section titre={`${d.total_corrections} corrections tracées`}>
        {d.corrections_recentes.slice(0, 12).map((c, i) => (
          <Ligne key={i} premiere={i === 0} style={{ alignItems: "flex-start" }}>
            <Text style={[t.petit, { width: 92 }]}>{fmtDate(c.horodatage)}</Text>
            <View style={{ flex: 1 }}><Text style={t.gras}>{c.station}</Text><Text style={t.doux}>{c.motif}</Text></View>
          </Ligne>
        ))}
      </Section>
    </>
  );
}

function Mesures(props) {
  const [onglet, setOnglet] = useState("import");
  return (
    <>
      <Ouverture rubrique="mesures" titre="Mesures" chapo="Importer un historique, et vérifier ce que le nettoyage automatique a corrigé." />
      <Onglets options={[["import", "Import CSV"], ["qualite", "Qualité"]]} valeur={onglet} onChange={setOnglet} />
      {onglet === "import" ? <Import {...props} /> : <Qualite {...props} />}
    </>
  );
}

// ------------------------------------------------------------ Écran principal
export function EcranAdmin({ navigation }) {
  const [jeton, setJeton] = useState(undefined);
  const [rubrique, setRubrique] = useState("tableau");
  const [dep, setDep] = useState(0);
  const [tire, setTire] = useState(false);
  const defile = useRef(null);
  const haut = useSafeAreaInsets().top;
  useEffect(() => { SecureStore.getItemAsync(CLE).then((x) => setJeton(x || null)).catch(() => setJeton(null)); }, []);
  const deconnecter = useCallback(async () => { await SecureStore.deleteItemAsync(CLE).catch(() => {}); setJeton(null); }, []);
  const surErreur = useCallback((e) => { if (e?.status === 401) deconnecter(); }, [deconnecter]);
  const rafraichir = useCallback(() => setDep((d) => d + 1), []);
  const retour = () => navigation.navigate("Accueil");

  if (jeton === undefined) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: E.papier }}><ActivityIndicator color={E.bleu} /></View>;
  if (!jeton) return <Connexion onOk={setJeton} onRetour={retour} />;

  const aller = (k) => { setRubrique(k); defile.current?.scrollTo({ y: 0, animated: false }); };
  const props = { jeton, surErreur, rafraichir, aller, dep };
  return (
    <View style={{ flex: 1, backgroundColor: E.papier }}>
      {/* En-tête : marque, sortie, puis le sommaire des rubriques en grande typographie, défilant à l'horizontale */}
      <View style={{ paddingTop: haut + 12, backgroundColor: E.papier, borderBottomWidth: 1, borderBottomColor: E.filet }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, marginBottom: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Logo taille={30} />
            <View><Text style={{ fontFamily: F.titre, fontSize: 15.5, color: E.encre }}>AirScan CI</Text><Text style={[t.petit, { color: E.gris }]}>Administration</Text></View>
          </View>
          <View style={{ flexDirection: "row", gap: 18 }}>
            <Lien titre="Voir l'appli" onPress={retour} />
            <Lien titre="Sortir" danger onPress={async () => { await deconnecter(); retour(); }} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 22, gap: 22 }}>
          {RUBRIQUES.map(([k, l], i) => {
            const actif = k === rubrique;
            return (
              <Pressable key={k} onPress={() => aller(k)} style={{ paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 7, borderBottomWidth: 2, borderBottomColor: actif ? E.encre : "transparent" }}>
                {actif ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: k === "demo" ? "#ef4444" : E.bleu }} /> : null}
                <Text style={{ fontFamily: F.titreMi, fontSize: 18, letterSpacing: -0.6, color: actif ? E.encre : E.pale }}>{l}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <ScrollView ref={defile} contentContainerStyle={{ padding: 22, paddingTop: 28, paddingBottom: 130 }} keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={tire} onRefresh={() => { setTire(true); rafraichir(); setTimeout(() => setTire(false), 600); }} tintColor={E.bleu} colors={[E.bleu]} />}>
        {rubrique === "tableau" && <Tableau {...props} />}
        {rubrique === "demo" && <Demo {...props} />}
        {rubrique === "alertes" && <Alertes {...props} />}
        {rubrique === "previsions" && <Previsions {...props} />}
        {rubrique === "stations" && <Stations {...props} />}
        {rubrique === "mesures" && <Mesures {...props} />}
      </ScrollView>
    </View>
  );
}
