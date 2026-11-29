// Espace administrateur mobile. Accès caché : 5 appuis sur « Très mauvais » dans la légende de la carte.
// La connexion reste obligatoire ; le jeton est conservé dans le coffre sécurisé du téléphone.
import * as DocumentPicker from "expo-document-picker";
import * as SecureStore from "expo-secure-store";
import { FileUp, LogOut, RefreshCw, ShieldCheck } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Switch, Text, TextInput, View } from "react-native";
import { appelAdmin, fmtDate, obtenir } from "./api";
import { Badge, Carte, Ecran, Puces, s } from "./composants";
import { C, CATEGORIES, F } from "./theme";

const CLE = "airscan_jeton_admin";
const champ = { borderRadius: 12, backgroundColor: C.surface2, paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.corps, fontSize: 15, color: C.encre, borderWidth: 1, borderColor: C.bord };
const ONGLETS = [["seuils", "Seuils"], ["stations", "Stations"], ["alertes", "Alertes"], ["donnees", "Données"], ["import", "Import"], ["modele", "Modèle"]];

function Message({ m }) {
  if (!m) return null;
  return <Text style={{ fontFamily: F.corpsMi, fontSize: 13.5, padding: 10, borderRadius: 10, color: m.ok ? "#047857" : "#b91c1c", backgroundColor: m.ok ? "#d1fae5" : "#fee2e2" }}>{m.t}</Text>;
}

function Bouton({ titre, onPress, chargement, Icone, secondaire }) {
  return (
    <Pressable onPress={onPress} disabled={chargement}
      style={{ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: 999, paddingHorizontal: 18,
        backgroundColor: secondaire ? C.grille : C.nuit, opacity: chargement ? 0.6 : 1 }}>
      {chargement ? <ActivityIndicator color={secondaire ? C.encre : "#fff"} /> : Icone ? <Icone size={17} color={secondaire ? C.encre : "#fff"} /> : null}
      <Text style={{ fontFamily: F.corpsGras, fontSize: 15, color: secondaire ? C.encre : "#fff" }}>{titre}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------ Connexion
function Connexion({ onOk }) {
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const valider = async () => {
    if (!email || !mdp) { setMsg({ ok: false, t: "Saisissez l'e-mail et le mot de passe." }); return; }
    setEnvoi(true); setMsg(null);
    try {
      const r = await appelAdmin("/auth/login", { methode: "POST", corps: { email: email.trim(), mot_de_passe: mdp } });
      await SecureStore.setItemAsync(CLE, r.access_token);
      onOk(r.access_token);
    } catch (e) { setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  return (
    <Ecran surtitre="Espace réservé" titre="Administration">
      <Carte style={{ gap: 14 }}>
        <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: C.vif, alignItems: "center", justifyContent: "center" }}><ShieldCheck size={26} color={C.nuit} /></View>
        <Text style={s.doux}>Connectez-vous pour gérer les stations, les seuils d'alerte et les données.</Text>
        <TextInput style={champ} placeholder="Adresse e-mail" placeholderTextColor={C.pale} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={champ} placeholder="Mot de passe" placeholderTextColor={C.pale} secureTextEntry value={mdp} onChangeText={setMdp} onSubmitEditing={valider} />
        <Message m={msg} />
        <Bouton titre="Se connecter" onPress={valider} chargement={envoi} />
      </Carte>
    </Ecran>
  );
}

// ------------------------------------------------------------ Sections
function Seuils({ jeton, surErreur }) {
  const [vals, setVals] = useState(null);
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { obtenir("/parametres").then((r) => setVals(Object.fromEntries(r.donnees.map((x) => [x.cle, x.valeur])))).catch(surErreur); }, [surErreur]);
  const enregistrer = async () => {
    setEnvoi(true); setMsg(null);
    try {
      await appelAdmin("/parametres", { methode: "PUT", jeton, corps: Object.entries(vals).map(([cle, valeur]) => ({ cle, valeur: String(valeur) })) });
      setMsg({ ok: true, t: "Seuils enregistrés." });
    } catch (e) { surErreur(e); setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  if (!vals) return <ActivityIndicator color={C.ciel600} />;
  return (
    <Carte style={{ gap: 12 }}>
      <Text style={s.gras}>Alerter quand l'air devient</Text>
      <Puces options={Object.entries(CATEGORIES).map(([k, c]) => [k, c.libelle])} valeur={vals.seuil_alerte_categorie} onChange={(v) => setVals({ ...vals, seuil_alerte_categorie: v })} />
      <Text style={s.gras}>Alerte de pic : à partir de quelle probabilité ?</Text>
      <TextInput style={champ} keyboardType="decimal-pad" value={String(vals.seuil_probabilite_pic)} onChangeText={(v) => setVals({ ...vals, seuil_probabilite_pic: v.replace(",", ".") })} />
      <Text style={s.petit}>Entre 0 et 1 (0.7 = 70 %).</Text>
      <Text style={s.gras}>Prévoir les pics sur</Text>
      <Puces options={[["6", "6 heures"], ["24", "24 heures"]]} valeur={String(vals.horizon_alerte_pic_h)} onChange={(v) => setVals({ ...vals, horizon_alerte_pic_h: v })} />
      <Text style={s.gras}>Seuil de pic (particules fines)</Text>
      <TextInput style={champ} keyboardType="number-pad" value={String(vals.seuil_pic_pm25)} onChangeText={(v) => setVals({ ...vals, seuil_pic_pm25: v })} />
      <Message m={msg} />
      <Bouton titre="Enregistrer" onPress={enregistrer} chargement={envoi} />
    </Carte>
  );
}

function Stations({ jeton, surErreur }) {
  const [liste, setListe] = useState(null);
  const charger = useCallback(() => appelAdmin("/stations?toutes=true", { jeton }).then(setListe).catch(surErreur), [jeton, surErreur]);
  useEffect(() => { charger(); }, [charger]);
  const basculer = async (st, active) => {
    try {
      if (active) await appelAdmin(`/stations/${st.id}`, { methode: "PUT", jeton, corps: { nom: st.nom, commune: st.commune, latitude: st.latitude, longitude: st.longitude, active: true } });
      else await appelAdmin(`/stations/${st.id}`, { methode: "DELETE", jeton });
      charger();
    } catch (e) { surErreur(e); }
  };
  if (!liste) return <ActivityIndicator color={C.ciel600} />;
  return (
    <Carte style={{ gap: 0, padding: 8 }}>
      {liste.map((st, i) => (
        <View key={st.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.bord }}>
          <View style={{ flex: 1 }}>
            <Text style={s.gras}>{st.nom}</Text>
            <Text style={s.petit}>{st.active ? "Active" : "Désactivée"} · {st.latitude?.toFixed(3)}, {st.longitude?.toFixed(3)}</Text>
          </View>
          <Switch value={st.active} onValueChange={(v) => basculer(st, v)} trackColor={{ true: C.ciel400, false: "#cbd5e1" }} thumbColor="#fff" />
        </View>
      ))}
    </Carte>
  );
}

function Alertes({ jeton, surErreur }) {
  const [liste, setListe] = useState(null);
  useEffect(() => { appelAdmin("/alertes?limite=100", { jeton }).then(setListe).catch(surErreur); }, [jeton, surErreur]);
  if (!liste) return <ActivityIndicator color={C.ciel600} />;
  if (!liste.length) return <Text style={s.doux}>Aucune alerte enregistrée.</Text>;
  return liste.map((a) => (
    <Carte key={a.id} accent={a.type === "pic_prevu" ? C.violet : CATEGORIES[a.niveau]?.couleur} style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        {a.type === "pic_prevu" ? <Text style={{ fontFamily: F.corpsGras, color: "#6d28d9" }}>Pic prévu</Text> : <Badge code={a.niveau} />}
        <Text style={[s.petit, { fontFamily: F.corpsGras, color: a.active ? C.danger : C.pale }]}>{a.active ? "Active" : "Close"}</Text>
      </View>
      <Text style={s.doux}>{a.message}</Text>
      <Text style={s.petit}>{fmtDate(a.horodatage_mesure)}</Text>
    </Carte>
  ));
}

function Donnees({ jeton, surErreur }) {
  const [d, setD] = useState(null);
  useEffect(() => { appelAdmin("/qualite-donnees", { jeton }).then(setD).catch(surErreur); }, [jeton, surErreur]);
  if (!d) return <ActivityIndicator color={C.ciel600} />;
  return (
    <>
      <Carte style={{ gap: 10 }}>
        <Text style={s.gras}>Mesures valides sans correction</Text>
        {d.par_station.map((x) => (
          <View key={x.station} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={s.doux}>{x.station}</Text><Text style={s.gras}>{x.taux_fiabilite_pct?.toFixed(1).replace(".", ",")} %</Text>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.grille }}>
              <View style={{ width: `${x.taux_fiabilite_pct}%`, height: 8, borderRadius: 4, backgroundColor: x.taux_fiabilite_pct > 99 ? "#10b981" : "#eab308" }} />
            </View>
          </View>
        ))}
      </Carte>
      <Carte style={{ gap: 6 }}>
        <Text style={s.gras}>{d.total_corrections} corrections tracées</Text>
        {d.corrections_recentes.slice(0, 15).map((c, i) => (
          <Text key={i} style={s.petit}>{fmtDate(c.horodatage)} · {c.station} · {c.motif}</Text>
        ))}
      </Carte>
    </>
  );
}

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
    <Carte style={{ gap: 12 }}>
      <Text style={s.doux}>Fichier CSV avec les colonnes : horodatage, station, pm25, pm10, no2, temperature_c, vent_kmh.</Text>
      <Bouton titre="Choisir un fichier CSV" Icone={FileUp} onPress={choisir} chargement={envoi} />
      <Message m={msg} />
      {rapport && (
        <View style={{ gap: 6 }}>
          <Text style={s.gras}>{rapport.fichier}</Text>
          <Text style={s.doux}>{rapport.lignes_total} lignes lues · {rapport.acceptees} acceptées · {rapport.corrigees} corrigées · {rapport.rejetees} rejetées</Text>
          {rapport.details.rejets.slice(0, 10).map((x, i) => <Text key={i} style={s.petit}>{x.ligne ? `Ligne ${x.ligne} : ` : ""}{x.motif}</Text>)}
        </View>
      )}
    </Carte>
  );
}

function Modele({ jeton, surErreur }) {
  const [m, setM] = useState(null);
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { obtenir("/modele").then((r) => setM(r.donnees)).catch(surErreur); }, [surErreur]);
  const recalculer = async () => {
    setEnvoi(true); setMsg(null);
    try { const r = await appelAdmin("/modele/recalcul", { methode: "POST", jeton }); setMsg({ ok: true, t: `Modèle ${r.version_modele} rechargé, prévisions recalculées.` }); }
    catch (e) { surErreur(e); setMsg({ ok: false, t: e.message }); } finally { setEnvoi(false); }
  };
  const pic = m?.classification?.h6?.classifieur_dedie;
  return (
    <Carte style={{ gap: 10 }}>
      <Text style={s.gras}>Version {m?.version ?? "…"}</Text>
      {pic && <Text style={s.doux}>{Math.round(pic.rappel * 10)} pics sur 10 annoncés 6 h à l'avance, {Math.round(pic.precision * 10)} annonces sur 10 justes.</Text>}
      <Message m={msg} />
      <Bouton titre="Recharger et recalculer" Icone={RefreshCw} onPress={recalculer} chargement={envoi} />
    </Carte>
  );
}

// ------------------------------------------------------------ Écran principal
export function EcranAdmin({ navigation }) {
  const [jeton, setJeton] = useState(undefined);
  const [onglet, setOnglet] = useState("seuils");
  useEffect(() => { SecureStore.getItemAsync(CLE).then((t) => setJeton(t || null)).catch(() => setJeton(null)); }, []);
  const deconnecter = useCallback(async () => { await SecureStore.deleteItemAsync(CLE).catch(() => {}); setJeton(null); }, []);
  const surErreur = useCallback((e) => { if (e?.status === 401) deconnecter(); }, [deconnecter]);

  if (jeton === undefined) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.fond }}><ActivityIndicator color={C.ciel600} /></View>;
  if (!jeton) return <Connexion onOk={setJeton} />;

  const props = { jeton, surErreur };
  return (
    <Ecran surtitre="Espace réservé" titre="Administration">
      <Puces options={ONGLETS} valeur={onglet} onChange={setOnglet} />
      {onglet === "seuils" && <Seuils {...props} />}
      {onglet === "stations" && <Stations {...props} />}
      {onglet === "alertes" && <Alertes {...props} />}
      {onglet === "donnees" && <Donnees {...props} />}
      {onglet === "import" && <Import {...props} />}
      {onglet === "modele" && <Modele {...props} />}
      <Bouton titre="Se déconnecter" Icone={LogOut} secondaire onPress={async () => { await deconnecter(); navigation.navigate("Accueil"); }} />
    </Ecran>
  );
}
