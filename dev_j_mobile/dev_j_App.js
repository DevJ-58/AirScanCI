import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from "@expo-google-fonts/inter";
import { Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from "@expo-google-fonts/sora";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { Activity, Bell, History, House, Map, Settings, Waves } from "lucide-react-native";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FournisseurPrefs } from "./src/dev_j_contexte";
import { EcranAccueil, EcranAlertes, EcranCarte, EcranHistorique, EcranParametres, EcranPrevisions } from "./src/dev_j_ecrans";
import { C, F, ombre } from "./src/dev_j_theme";

const Onglets = createBottomTabNavigator();
const ICONES = { Accueil: House, Carte: Map, Historique: History, Prévisions: Activity, Alertes: Bell, Réglages: Settings };
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.fond, primary: C.ciel600 } };

function Marque({ clair }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.vif, alignItems: "center", justifyContent: "center" }}>
        <Waves size={18} color={C.nuit} strokeWidth={2.6} />
      </View>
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
              tabBarItemStyle: { borderRadius: 25, marginHorizontal: 2, height: 50 },
              tabBarActiveBackgroundColor: C.vif,
              tabBarIcon: ({ color, focused }) => { const I = ICONES[route.name]; return <I size={21} color={color} strokeWidth={focused ? 2.5 : 2} />; },
            };
          }}>
            <Onglets.Screen name="Accueil" component={EcranAccueil} />
            <Onglets.Screen name="Carte" component={EcranCarte} />
            <Onglets.Screen name="Historique" component={EcranHistorique} />
            <Onglets.Screen name="Prévisions" component={EcranPrevisions} />
            <Onglets.Screen name="Alertes" component={EcranAlertes} />
            <Onglets.Screen name="Réglages" component={EcranParametres} options={{ tabBarItemStyle: { display: "none" }, tabBarButton: () => null }} />
          </Onglets.Navigator>
        </NavigationContainer>
      </FournisseurPrefs>
    </SafeAreaProvider>
  );
}
