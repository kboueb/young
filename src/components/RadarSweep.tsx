import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation, Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { colors, EASE_OUT } from "../theme";

const TURN_MS = 1800;

/**
 * Le radar posé sur la carte pendant la recherche autour de soi : un faisceau qui tourne et une onde qui part du centre.
 * Purement décoratif, il ne capte aucun toucher. Mouvement réduit : les cercles restent, rien ne tourne.
 */
export default function RadarSweep({ size }: { size: number }) {
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);
  const wave = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    turn.set(withRepeat(withTiming(1, { duration: TURN_MS, easing: Easing.linear }), -1));
    wave.set(withRepeat(withTiming(1, { duration: TURN_MS, easing: EASE_OUT }), -1));
    return () => { cancelAnimation(turn); cancelAnimation(wave); };
  }, [reduced]);

  const beam = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));
  const ripple = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - wave.get()),
    transform: [{ scale: 0.12 + 0.88 * wave.get() }],
  }));
  const round = { width: size, height: size, borderRadius: size / 2 };

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(260)}
      style={[round, styles.center]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[round, styles.disc]} />
      <View style={[styles.ring, { width: size * 0.66, height: size * 0.66, borderRadius: size * 0.33 }]} />
      <View style={[styles.ring, { width: size * 0.33, height: size * 0.33, borderRadius: size * 0.165 }]} />
      {reduced ? null : (
        <>
          <Animated.View style={[round, styles.ripple, ripple]} />
          <Animated.View style={[round, styles.layer, beam]}>
            <Svg width={size} height={size} viewBox="0 0 100 100">
              <Path d="M50 50L50 0A50 50 0 0 1 85.36 14.64Z" fill={colors.leaf} opacity={0.14} />
              <Path d="M50 50L67.1 3.02A50 50 0 0 1 85.36 14.64Z" fill={colors.leaf} opacity={0.2} />
              <Path d="M50 50L85.36 14.64" stroke={colors.leaf} strokeWidth={1.2} strokeLinecap="round" />
            </Svg>
          </Animated.View>
        </>
      )}
      <View style={styles.dot} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  layer: { position: "absolute" },
  disc: { position: "absolute", backgroundColor: "rgba(18,130,71,0.08)", borderWidth: 2, borderColor: colors.leaf },
  ring: { position: "absolute", borderWidth: 1.5, borderColor: "rgba(18,130,71,0.35)" },
  ripple: { position: "absolute", borderWidth: 3, borderColor: colors.leaf },
  dot: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.leaf, borderWidth: 3, borderColor: colors.white },
});
