import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts, formatScore, scoreTone, shadow } from "../theme";
import { Icon, type IconName } from "./ui";

const RATIO = 0.7; // height / width of the oval
const EDGE = 0.06; // die-cut white edge, as a share of the width

interface OvalProps {
  width: number;
  fill: string;
  ring: string;
  edge?: string;
  tilt?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel?: string;
}

/**
 * A die-cut oval label. React Native rounds corners into a pill, so the
 * ellipse is drawn as circles stretched on X; the content sits on top, unstretched.
 */
export function Oval({ width, fill, ring, edge = colors.white, tilt = 0, style, children, accessibilityLabel }: OvalProps) {
  const height = Math.round(width * RATIO);
  const e = Math.max(2, Math.round(width * EDGE));
  const inner = height - e * 2;
  const ringSize = inner - e * 2;
  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={[{ width, height, alignItems: "center", justifyContent: "center", transform: [{ rotate: `${tilt}deg` }] }, style]}
    >
      <View style={[styles.disc, shadow, { width: height, height, borderRadius: height / 2, backgroundColor: edge, transform: [{ scaleX: width / height }] }]} />
      <View style={[styles.disc, { width: inner, height: inner, borderRadius: inner / 2, backgroundColor: fill, transform: [{ scaleX: (width - e * 2) / inner }] }]} />
      <View style={[styles.disc, { width: ringSize, height: ringSize, borderRadius: ringSize / 2, borderWidth: 1, borderColor: ring, opacity: 0.35, transform: [{ scaleX: (width - e * 4) / ringSize }] }]} />
      {children}
    </View>
  );
}

interface ScoreStickerProps {
  score: number;
  width?: number;
  tilt?: number;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function ScoreSticker({ score, width = 64, tilt = -5, selected, style }: ScoreStickerProps) {
  const tone = scoreTone(score);
  const size = width * 0.4;
  return (
    <Oval
      width={width}
      fill={tone.fill}
      ring={tone.text}
      edge={selected ? colors.cobalt : colors.white}
      tilt={tilt}
      style={style}
      accessibilityLabel={`Note ${formatScore(score)} sur 10`}
    >
      <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.08, color: tone.text, fontVariant: ["tabular-nums"] }}>
        {formatScore(score)}
      </Text>
    </Oval>
  );
}

export function Wordmark({ width = 132, tilt = -4, style }: { width?: number; tilt?: number; style?: StyleProp<ViewStyle> }) {
  const size = width * 0.215;
  return (
    <Oval width={width} fill={colors.cobalt} ring={colors.banana} tilt={tilt} style={style} accessibilityLabel="ForkMap">
      <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.1, color: colors.banana, letterSpacing: 0.5 }}>
        FORKMAP
      </Text>
    </Oval>
  );
}

interface RoundStickerProps {
  icon: IconName;
  fill: string;
  ink: string;
  size?: number;
  tilt?: number;
}

export function RoundSticker({ icon, fill, ink, size = 60, tilt = 0 }: RoundStickerProps) {
  const e = Math.max(2, Math.round(size * 0.07));
  return (
    <View style={[styles.round, shadow, { width: size, height: size, borderRadius: size / 2, padding: e, transform: [{ rotate: `${tilt}deg` }] }]}>
      <View style={{ flex: 1, alignSelf: "stretch", borderRadius: size / 2, backgroundColor: fill, alignItems: "center", justifyContent: "center" }}>
        <Icon name={icon} size={size * 0.46} color={ink} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { position: "absolute" },
  round: { backgroundColor: colors.white },
});
