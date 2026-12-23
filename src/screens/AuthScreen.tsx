import React, { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "../stores/useAuthStore";
import { colors, EASE_SHEET, fonts, text } from "../theme";
import { Button, Field, PressableScale, Segmented, StickIn, useWide } from "../components/ui";
import MapIllustration from "../components/MapIllustration";
import Wordmark from "../components/Wordmark";
import { ScoreSticker } from "../components/Sticker";

// Le « G » de Google, dans ses couleurs officielles : sa charte l'impose sur un bouton de connexion.
function GoogleMark({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18">
      <Path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" />
      <Path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
      <Path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" />
      <Path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </Svg>
  );
}

const MODES = [
  { key: "login", label: "Connexion" },
  { key: "register", label: "Inscription" },
] as const;

type Mode = (typeof MODES)[number]["key"];

export default function AuthScreen() {
  const { login, register, loginWithGoogle } = useAuthStore();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const isLogin = mode === "login";
  const reduced = useReducedMotion();
  const glide = reduced ? undefined : LinearTransition.duration(340).easing(EASE_SHEET);

  const handleGoogle = async () => {
    setGoogleLoading(true);
    const err = await loginWithGoogle();
    setGoogleLoading(false);
    if (err) Alert.alert("Connexion Google impossible", err);
  };

  const handleSubmit = async () => {
    if (!email || !password || (!isLogin && !username)) {
      Alert.alert("Il manque quelque chose", "Remplis tous les champs pour continuer.");
      return;
    }
    setLoading(true);
    const err = isLogin
      ? await login(email, password)
      : await register(email, password, username);
    setLoading(false);
    if (err) Alert.alert(isLogin ? "Connexion impossible" : "Inscription impossible", err);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.container, wide && styles.split]}>
      {wide ? <MapIllustration /> : null}
      <ScrollView
        style={wide ? styles.side : undefined}
        contentContainerStyle={[styles.content, wide && styles.contentWide, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Sur grand écran, la carte dessinée à gauche porte déjà les autocollants. */}
        {wide ? null : <View style={styles.stickers} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <StickIn delay={80} style={styles.stickerA}><ScoreSticker score={9.5} width={148} tilt={-7} /></StickIn>
          <StickIn delay={200} style={styles.stickerB}><ScoreSticker score={7} width={104} tilt={6} /></StickIn>
          <StickIn delay={320} style={styles.stickerC}><ScoreSticker score={4.5} width={76} tilt={-3} /></StickIn>
        </View>}

        <Wordmark size={68} />
        <Text style={styles.tagline}>Où manger, où sortir, quoi faire : les adresses notées par ceux qui y sont allés.</Text>

        <View style={styles.form}>
          <Segmented options={MODES} value={mode} onChange={setMode} />
          {!isLogin && (
            <Animated.View
              entering={reduced ? undefined : FadeIn.duration(240).delay(120)}
              exiting={reduced ? undefined : FadeOut.duration(120)}
            >
              <Field
                label="Pseudo"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
              />
            </Animated.View>
          )}
          {/* Le reste du formulaire glisse pour faire place au pseudo, au lieu de sauter. */}
          <Animated.View layout={glide} style={styles.rest}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
          />
          <Field
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={isLogin ? "password" : "newPassword"}
            onSubmitEditing={handleSubmit}
            returnKeyType="go"
          />
          <Button
            label={isLogin ? "Se connecter" : "Créer mon compte"}
            onPress={handleSubmit}
            loading={loading}
            style={{ marginTop: 8 }}
          />
          <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.orRule} />
            <Text style={text.small}>ou</Text>
            <View style={styles.orRule} />
          </View>
          <PressableScale
            onPress={handleGoogle}
            disabled={googleLoading || loading}
            accessibilityLabel="Continuer avec Google"
            style={[styles.google, (googleLoading || loading) && { opacity: 0.6 }]}
          >
            {googleLoading ? <ActivityIndicator color={colors.ink} /> : <GoogleMark />}
            <Text style={styles.googleLabel}>Continuer avec Google</Text>
          </PressableScale>
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  // Sur un écran large, le formulaire reste une colonne de la largeur d'un téléphone, au centre.
  content: { flexGrow: 1, paddingHorizontal: 24, width: "100%", maxWidth: 460, alignSelf: "center" },
  // Grand écran : la carte dessinée à gauche, la connexion dans une colonne à droite.
  split: { flexDirection: "row" },
  side: { flexGrow: 0, width: 520, backgroundColor: colors.ground, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line },
  contentWide: { justifyContent: "center", paddingHorizontal: 48 },
  stickers: { height: 168, marginBottom: 20 },
  stickerA: { position: "absolute", left: 0, top: 8 },
  stickerB: { position: "absolute", left: 132, top: 78 },
  stickerC: { position: "absolute", left: 206, top: 18 },
  tagline: { ...text.body, color: colors.inkSoft, marginTop: 14, maxWidth: 320 },
  form: { gap: 16, marginTop: 36 },
  rest: { gap: 16 },
  or: { flexDirection: "row", alignItems: "center", gap: 12 },
  orRule: { flex: 1, height: 1, backgroundColor: colors.line },
  google: { minHeight: 52, borderRadius: 26, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink },
  googleLabel: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
});
