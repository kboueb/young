import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from "react-native";
import { useAuthStore } from "../stores/useAuthStore";
import { COLORS } from "../types";

export default function AuthScreen() {
  const { login, register } = useAuthStore();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) { Alert.alert("Erreur", "Remplis tous les champs"); return; }
    setLoading(true);
    const err = isLogin
      ? await login(email, password)
      : await register(email, password, username);
    setLoading(false);
    if (err) Alert.alert("Erreur", err);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.container}>
      <View style={styles.inner}>
        {/* Logo */}
        <View style={styles.logoBox}>
          <Text style={styles.logoIcon}>🍴</Text>
        </View>
        <Text style={styles.title}>ForkMap</Text>
        <Text style={styles.subtitle}>La carte des gourmands</Text>

        <View style={styles.form}>
          {!isLogin && (
            <TextInput
              style={styles.input}
              placeholder="Pseudo"
              placeholderTextColor={COLORS.textMuted}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={COLORS.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Mot de passe"
            placeholderTextColor={COLORS.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity style={styles.btn} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>{isLogin ? "Connexion" : "Créer mon compte"}</Text>
            }
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={{ marginTop: 24 }}>
          <Text style={styles.toggle}>
            {isLogin ? "Pas de compte ? S'inscrire" : "Déjà inscrit ? Connexion"}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  inner: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  logoBox: { width: 72, height: 72, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 16, shadowColor: COLORS.primary, shadowOpacity: 0.4, shadowRadius: 20, elevation: 10 },
  logoIcon: { fontSize: 32 },
  title: { fontSize: 32, fontWeight: "800", color: COLORS.textPrimary, letterSpacing: -1 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 40, marginTop: 4 },
  form: { width: "100%", gap: 12 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: COLORS.textPrimary },
  btn: { backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 16, alignItems: "center", shadowColor: COLORS.primary, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8, marginTop: 4 },
  btnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  toggle: { color: COLORS.textSecondary, fontSize: 13, textDecorationLine: "underline" },
});
