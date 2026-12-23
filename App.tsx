import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { SofiaSans_400Regular } from "@expo-google-fonts/sofia-sans/400Regular";
import { SofiaSans_600SemiBold } from "@expo-google-fonts/sofia-sans/600SemiBold";
import { SofiaSans_700Bold } from "@expo-google-fonts/sofia-sans/700Bold";
import { SofiaSansCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-condensed/800ExtraBold";
import { SofiaSansCondensed_900Black } from "@expo-google-fonts/sofia-sans-condensed/900Black";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "./src/stores/useAuthStore";
import { colors, fonts } from "./src/theme";
import { Icon, type IconName } from "./src/components/ui";
import { Wordmark } from "./src/components/Sticker";
import AuthScreen from "./src/screens/AuthScreen";
import MapScreen from "./src/screens/MapScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import LeaderboardScreen from "./src/screens/LeaderboardScreen";

const Tab = createBottomTabNavigator();

const TAB_ICON: Record<string, [IconName, IconName]> = {
  Carte: ["map", "map-outline"],
  Classement: ["trophy", "trophy-outline"],
  Profil: ["account", "account-outline"],
};

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.cobalt,
    background: colors.ground,
    card: colors.surface,
    text: colors.ink,
    border: colors.line,
  },
};

function Splash({ ready }: { ready: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, alignItems: "center", justifyContent: "center", gap: 28 }}>
      {ready ? <Wordmark width={200} /> : null}
      <ActivityIndicator color={colors.cobalt} />
    </View>
  );
}

export default function App() {
  const { user, loading, init } = useAuthStore();
  const [fontsLoaded, fontError] = useFonts({
    SofiaSans_400Regular,
    SofiaSans_600SemiBold,
    SofiaSans_700Bold,
    SofiaSansCondensed_800ExtraBold,
    SofiaSansCondensed_900Black,
  });
  const fontsReady = fontsLoaded || !!fontError;

  useEffect(() => { init(); }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {!fontsReady || loading ? (
          <Splash ready={fontsReady} />
        ) : !user ? (
          <AuthScreen />
        ) : (
          <NavigationContainer theme={navTheme}>
            <Tab.Navigator
              screenOptions={({ route }) => ({
                headerShown: false,
                animation: "none",
                tabBarIcon: ({ focused, color }) => (
                  <Icon name={TAB_ICON[route.name][focused ? 0 : 1]} size={26} color={color} />
                ),
                tabBarActiveTintColor: colors.cobalt,
                tabBarInactiveTintColor: colors.inkMuted,
                tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
                tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 12 },
              })}
            >
              <Tab.Screen name="Carte" component={MapScreen} />
              <Tab.Screen name="Classement" component={LeaderboardScreen} />
              <Tab.Screen name="Profil" component={ProfileScreen} />
            </Tab.Navigator>
          </NavigationContainer>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
