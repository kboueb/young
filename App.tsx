import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { SofiaSans_400Regular } from "@expo-google-fonts/sofia-sans/400Regular";
import { SofiaSans_600SemiBold } from "@expo-google-fonts/sofia-sans/600SemiBold";
import { SofiaSans_700Bold } from "@expo-google-fonts/sofia-sans/700Bold";
import { SofiaSansCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-condensed/800ExtraBold";
import { SofiaSansCondensed_900Black } from "@expo-google-fonts/sofia-sans-condensed/900Black";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "./src/stores/useAuthStore";
import { colors } from "./src/theme";
import AuthScreen from "./src/screens/AuthScreen";
import HomeScreen from "./src/screens/HomeScreen";
import Wordmark from "./src/components/Wordmark";
import InstallGuide from "./src/components/InstallGuide";

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, alignItems: "center", justifyContent: "center", gap: 44 }}>
      <Wordmark size={64} />
      <ActivityIndicator color={colors.leaf} />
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
          <Splash />
        ) : !user ? (
          <AuthScreen />
        ) : (
          <HomeScreen />
        )}
        {fontsReady && !loading ? <InstallGuide /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
