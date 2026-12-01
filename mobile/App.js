import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from "@expo-google-fonts/inter";
import { Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from "@expo-google-fonts/sora";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { Activity, Bell, House, Lightbulb, Map, Settings, ShieldCheck } from "lucide-react-native";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Logo } from "./src/composants";
import { FournisseurPrefs } from "./src/contexte";
import { EcranAdmin } from "./src/admin";
import { EcranAccueil, EcranAlertes, EcranBonASavoir, EcranCarte, EcranParametres, EcranPrevisions } from "./src/ecrans";
import { C, F, ombre } from "./src/theme";

const Onglets = createBottomTabNavigator();
const ICONES = { Accueil: House, Carte: Map, "Bon à savoir": Lightbulb, Prévisions: Activity, Alertes: Bell, Réglages: Settings, Admin: ShieldCheck };
const CACHE = { tabBarItemStyle: { display: "none" }, tabBarButton: () => null };
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.fond, primary: C.ciel600 } };

function Marque({ clair }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Logo taille={32} />
      <Text style={{ fontFamily: F.titre, fontSize: 18, color: clair ? "#fff" : C.encre, letterSpacing: -0.5 }}>AirScan</Text>
    </View>
  );
}

export default function App() {
  const [polices] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold });
  if (!polices) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.nuit }}><ActivityIndicator color={C.vif} /></View>;
  }
  return (
    <SafeAreaProvider>
      <FournisseurPrefs>
        <NavigationContainer theme={theme}>
          <StatusBar style="dark" />
          <Onglets.Navigator screenOptions={({ route, navigation }) => {
            const surPhoto = route.name === "Accueil";
            return {
              headerTitle: () => <Marque clair={surPhoto} />, headerTitleAlign: "left",
              headerShown: !surPhoto,
              headerRight: () => (
                <Pressable onPress={() => navigation.navigate("Réglages")} accessibilityLabel="Réglages" hitSlop={10}
                  style={{ marginRight: 16, width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center",
                    backgroundColor: surPhoto ? "rgba(255,255,255,0.14)" : C.surface }}>
                  <Settings size={19} color={surPhoto ? "#fff" : route.name === "Réglages" ? C.vifFonce : C.doux} />
                </Pressable>
              ),
              headerStyle: { backgroundColor: surPhoto ? "transparent" : C.fond }, headerShadowVisible: false,
              tabBarShowLabel: false,
              tabBarActiveTintColor: C.nuit, tabBarInactiveTintColor: C.surNuitDoux,
              tabBarStyle: { position: "absolute", bottom: Platform.OS === "ios" ? 26 : 16, marginHorizontal: 18, height: 64,
                borderRadius: 32, backgroundColor: C.nuit, borderTopWidth: 0, paddingTop: 7, paddingBottom: 7, paddingHorizontal: 6, ...ombre, shadowOpacity: 0.3, elevation: 12 },
              tabBarItemStyle: { height: 50, justifyContent: "center", alignItems: "center" },
              // Onglet actif : une pastille arrondie bleu vif autour de l'icône (et non un bloc carré).
              tabBarIcon: ({ color, focused }) => {
                const I = ICONES[route.name];
                return (
                  <View style={{ width: 56, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: focused ? C.vif : "transparent" }}>
                    <I size={21} color={focused ? C.nuit : color} strokeWidth={focused ? 2.5 : 2} />
                  </View>
                );
              },
            };
          }}>
            <Onglets.Screen name="Accueil" component={EcranAccueil} />
            <Onglets.Screen name="Carte" component={EcranCarte} />
            <Onglets.Screen name="Prévisions" component={EcranPrevisions} />
            <Onglets.Screen name="Bon à savoir" component={EcranBonASavoir} />
            <Onglets.Screen name="Alertes" component={EcranAlertes} />
            <Onglets.Screen name="Réglages" component={EcranParametres} options={CACHE} />
            <Onglets.Screen name="Admin" component={EcranAdmin} options={{ ...CACHE, headerShown: false, tabBarStyle: { display: "none" } }} />
          </Onglets.Navigator>
        </NavigationContainer>
      </FournisseurPrefs>
    </SafeAreaProvider>
  );
}
