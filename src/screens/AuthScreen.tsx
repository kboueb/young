import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "../stores/useAuthStore";
import { colors, text } from "../theme";
import { Button, Field, Segmented, StickIn } from "../components/ui";
import { ScoreSticker } from "../components/Sticker";

const MODES = [
  { key: "login", label: "Connexion" },
  { key: "register", label: "Inscription" },
] as const;

type Mode = (typeof MODES)[number]["key"];

export default function AuthScreen() {
  const { login, register } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const isLogin = mode === "login";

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
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stickers} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <StickIn delay={80} style={styles.stickerA}><ScoreSticker score={9.5} width={148} tilt={-7} /></StickIn>
          <StickIn delay={200} style={styles.stickerB}><ScoreSticker score={7} width={104} tilt={6} /></StickIn>
          <StickIn delay={320} style={styles.stickerC}><ScoreSticker score={4.5} width={76} tilt={-3} /></StickIn>
        </View>

        <Text style={styles.wordmark} accessibilityRole="header">ForkMap</Text>
        <Text style={styles.tagline}>La carte des gourmands. Chaque plat a sa note, collée là où on le mange.</Text>

        <View style={styles.form}>
          <Segmented options={MODES} value={mode} onChange={setMode} />
          {!isLogin && (
            <Field
              label="Pseudo"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="username"
            />
          )}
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
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  stickers: { height: 168, marginBottom: 20 },
  stickerA: { position: "absolute", left: 0, top: 8 },
  stickerB: { position: "absolute", left: 132, top: 78 },
  stickerC: { position: "absolute", left: 206, top: 18 },
  wordmark: { ...text.title, fontSize: 68, lineHeight: 66, letterSpacing: -1 },
  tagline: { ...text.body, color: colors.inkSoft, marginTop: 8, maxWidth: 320 },
  form: { gap: 16, marginTop: 36 },
});
