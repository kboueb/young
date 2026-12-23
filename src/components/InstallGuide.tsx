import React, { useEffect, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { canPrompt, guideSeen, installContext, markGuideSeen, onInstallGuideRequest, promptInstall, type InstallContext } from "../lib/install";
import { colors, EASE_OUT, EASE_SHEET, fonts, shadow, text } from "../theme";
import { Button, Icon, IconButton, useWide, type IconName } from "./ui";

interface Step { icon: IconName; title: string; detail?: string }

const ADD: Step[] = [
  { icon: "plus-box-outline", title: "Choisis « Sur l'écran d'accueil »", detail: "Fais défiler la liste si tu ne le vois pas." },
  { icon: "check-circle-outline", title: "Touche « Ajouter »", detail: "YouTag apparaît avec tes autres apps." },
];

const STEPS: Record<Exclude<InstallContext, "prompt">, Step[]> = {
  "ios-safari": [
    { icon: "export-variant", title: "Touche le bouton Partager", detail: "Dans la barre de Safari. S'il est caché, passe par « ••• »." },
    ...ADD,
  ],
  "ios-browser": [
    { icon: "export-variant", title: "Touche le bouton Partager", detail: "En haut à droite, à côté de l'adresse." },
    ...ADD,
  ],
  "ios-inapp": [
    { icon: "dots-horizontal", title: "Ouvre le menu « ••• »", detail: "En haut ou en bas de cet écran." },
    { icon: "open-in-new", title: "Choisis « Ouvrir dans le navigateur »", detail: "Safari, Chrome ou celui que tu utilises d'habitude." },
    { icon: "export-variant", title: "Puis Partager, « Sur l'écran d'accueil »" },
  ],
  android: [
    { icon: "dots-vertical", title: "Ouvre le menu du navigateur", detail: "Les trois points ou les trois traits, en haut ou en bas." },
    { icon: "cellphone-arrow-down", title: "Choisis « Installer l'application »", detail: "Ou « Ajouter à l'écran d'accueil »." },
    { icon: "check-circle-outline", title: "Confirme avec « Installer »" },
  ],
};

/** À la première visite dans un navigateur : comment mettre YouTag sur son écran d'accueil. */
export default function InstallGuide() {
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const [context, setContext] = useState<InstallContext | null>(null);
  const [promptReady, setPromptReady] = useState(canPrompt());
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    let alive = true;
    guideSeen().then((seen) => { if (alive && !seen) setContext(installContext()); });
    // L'invitation du navigateur peut arriver après l'ouverture ; une installation réussie referme le tuto.
    const onReady = () => { setPromptReady(true); guideSeen().then((seen) => { if (alive && !seen) setContext((c) => c ?? installContext()); }); };
    const onInstalled = () => { markGuideSeen(); setContext(null); };
    const stopListening = onInstallGuideRequest(() => { setPromptReady(canPrompt()); setContext(installContext()); });
    window.addEventListener("youtag-installable", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      alive = false;
      stopListening();
      window.removeEventListener("youtag-installable", onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!context) return null;

  const close = () => { markGuideSeen(); setContext(null); };
  const install = async () => {
    setInstalling(true);
    const accepted = await promptInstall();
    setInstalling(false);
    if (accepted) close(); else setPromptReady(canPrompt());
  };
  // Quand le navigateur sait installer tout seul, un bouton suffit : pas d'étapes à suivre.
  const oneTap = promptReady && (context === "prompt" || context === "android");
  const steps = oneTap || context === "prompt" ? [] : STEPS[context];

  return (
    <View style={[styles.overlay, wide && styles.overlayWide]} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Fermer le tuto d'installation" />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.duration(340).easing(EASE_SHEET)}
        exiting={SlideOutDown.duration(200).easing(EASE_OUT)}
        style={[styles.card, wide ? styles.cardWide : { paddingBottom: Math.max(insets.bottom, 12) + 12 }, shadow]}
      >
        <View style={styles.head}>
          <Image source={{ uri: "/icons/icon-192.png" }} style={styles.appIcon} accessibilityIgnoresInvertColors />
          <View style={{ flex: 1 }}>
            <Text style={styles.title} accessibilityRole="header">Installe YouTag</Text>
            <Text style={text.small}>Sur ton écran d'accueil, en plein écran, sans passer par un store.</Text>
          </View>
          <IconButton name="close" label="Fermer" onPress={close} />
        </View>

        {steps.length ? (
          <View style={styles.steps} accessibilityRole="list">
            {steps.map((step, i) => (
              <View key={step.title} style={[styles.step, i > 0 && styles.stepRule]}>
                <Text style={styles.number}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={text.bodyStrong}>{step.title}</Text>
                  {step.detail ? <Text style={text.small}>{step.detail}</Text> : null}
                </View>
                <View style={styles.stepIcon}>
                  <Icon name={step.icon} size={22} color={colors.ink} />
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {oneTap ? (
          <Button label="Installer YouTag" icon="cellphone-arrow-down" onPress={install} loading={installing} style={styles.action} />
        ) : null}
        <Button label={oneTap ? "Plus tard" : "Continuer sur le site"} variant="secondary" onPress={close} style={oneTap ? styles.later : styles.action} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 200, justifyContent: "flex-end" },
  overlayWide: { justifyContent: "center", alignItems: "center" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  card: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 22 },
  cardWide: { width: 440, borderRadius: 28, paddingBottom: 22 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  appIcon: { width: 56, height: 56, borderRadius: 14 },
  title: { ...text.title, fontSize: 30, lineHeight: 31, marginBottom: 4 },
  steps: { marginTop: 14 },
  step: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 10 },
  stepRule: { borderTopWidth: 1, borderTopColor: colors.line },
  number: { width: 26, fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: colors.leaf, textAlign: "center", fontVariant: ["tabular-nums"] },
  stepIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.sunk, alignItems: "center", justifyContent: "center" },
  action: { marginTop: 16 },
  later: { marginTop: 10 },
});
