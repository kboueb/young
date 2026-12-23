import React, { useCallback, useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { colors, EASE_OUT, EASE_SHEET, shadow } from "../theme";
import { useWide } from "./ui";

interface Props {
  onClose: () => void;
  /** Partie haute, saisissable pour glisser la fiche vers le bas. Reçoit `close` pour un bouton Fermer. */
  header: (close: () => void) => React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
}

/** Fiche qui monte du bas : entrée sur la courbe de feuille iOS, glisser pour fermer, retour en ressort. */
export default function Sheet({ onClose, header, children, closeLabel = "Fermer la fiche" }: Props) {
  const { height } = useWindowDimensions();
  const wide = useWide();
  const reduced = useReducedMotion();
  // Sur grand écran la fiche est un panneau posé à droite de la carte : elle n'a pas à monter du bas.
  const y = useSharedValue(reduced || wide ? 0 : height);

  useEffect(() => {
    y.set(withTiming(0, { duration: 320, easing: EASE_SHEET }));
  }, []);

  const close = useCallback(() => {
    if (reduced || wide) { onClose(); return; }
    y.set(withTiming(height, { duration: 220, easing: EASE_OUT }, (finished) => {
      if (finished) scheduleOnRN(onClose);
    }));
  }, [height, onClose, reduced, wide]);

  // Le glisser vit sur la partie haute, pour que le texte en dessous reste défilable.
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      y.set(e.translationY < 0 ? e.translationY * 0.15 : e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) {
        y.set(withTiming(height, { duration: 200, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(onClose);
        }));
      } else {
        y.set(withSpring(0, { duration: 400, dampingRatio: 0.8, velocity: e.velocityY }));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [0, height * 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  if (wide) {
    return (
      <View style={styles.dock} pointerEvents="box-none">
        <Animated.View entering={FadeIn.duration(180)} style={[styles.panel, shadow, { maxHeight: height - 32 }]}>
          <View style={styles.panelHeader}>{header(onClose)}</View>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={closeLabel} accessibilityRole="button" />
      </Animated.View>

      <Animated.View style={[styles.sheet, { maxHeight: height * 0.75 }, sheetStyle]} accessibilityViewIsModal>
        <GestureDetector gesture={pan}>
          <View>
            <View style={styles.handle} />
            {header(close)}
          </View>
        </GestureDetector>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 100, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  // Les 48 sous le bord cachent le vide quand on tire la fiche vers le haut.
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 48, marginBottom: -48 },
  handle: { width: 40, height: 5, backgroundColor: colors.line, borderRadius: 3, alignSelf: "center", marginTop: 10, marginBottom: 10 },
  // Grand écran : la carte reste visible et manipulable à côté du panneau.
  dock: { ...StyleSheet.absoluteFill, zIndex: 100, alignItems: "flex-end", padding: 16 },
  panel: { width: 420, backgroundColor: colors.surface, borderRadius: 28, overflow: "hidden" },
  panelHeader: { paddingTop: 14 },
  body: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 },
});
