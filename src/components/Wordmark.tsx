import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { ClipPath, Defs, Ellipse, G, Path } from "react-native-svg";
import { colors, fonts } from "../theme";

// Même tracé que l'autocollant du logo : ovale vert à bord blanc, coin replié en bas à droite.
const KEEP = "M464.2-51.6L4.5 334L-252.5 27.5L207.2-358.1Z";
const FOLD = "M234.36 141.2A108 76 0 0 1 164.94 199.42Z";
const FOLD_MATRIX = "matrix(.1741 -.9847 -.9847 -.1741 332.6 396.55)";

/**
 * Le nom de l'app : « You » à l'encre, « Tag » sur un autocollant vert au coin replié,
 * avec son liseré de petits points blancs. `size` est la taille des lettres.
 */
export default function Wordmark({ size = 68 }: { size?: number }) {
  const width = size * 2.4;
  const height = width * (200 / 248);
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="YouTag">
      <Text allowFontScaling={false} style={[styles.letters, { fontSize: size, lineHeight: size }]}>You</Text>
      <View style={{ width, height, marginLeft: -size * 0.1, marginVertical: -size * 0.36 }}>
        <Svg width={width} height={height} viewBox="6 32 248 200">
          <Defs>
            <ClipPath id="wordmark-keep"><Path d={KEEP} /></ClipPath>
          </Defs>
          <G transform="rotate(-8 128 128)">
            <G clipPath="url(#wordmark-keep)" transform="translate(5 9)">
              <Ellipse cx="128" cy="128" rx="108" ry="76" fill={colors.ink} opacity={0.2} />
            </G>
            <G clipPath="url(#wordmark-keep)">
              <Ellipse cx="128" cy="128" rx="108" ry="76" fill={colors.white} />
              <Ellipse cx="128" cy="128" rx="98" ry="66" fill={colors.leaf} />
              {/* Le liseré en pointillés : des tirets de longueur nulle à bouts ronds donnent des points. */}
              <Ellipse cx="128" cy="128" rx="88" ry="56" fill="none" stroke={colors.white} strokeWidth={3.2} strokeLinecap="round" strokeDasharray="0.1 8.4" opacity={0.85} />
            </G>
            <G transform="translate(2 3)">
              <Path transform={FOLD_MATRIX} d={FOLD} fill={colors.ink} opacity={0.25} />
            </G>
            <Path transform={FOLD_MATRIX} d={FOLD} fill="#F7FAF3" />
          </G>
        </Svg>
        <View style={styles.tag} pointerEvents="none">
          <Text allowFontScaling={false} style={[styles.letters, styles.tagText, { fontSize: size * 0.74, lineHeight: size * 0.78 }]}>Tag</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  letters: { fontFamily: fonts.display, color: colors.ink, letterSpacing: -1 },
  // « Tag » suit l'inclinaison de l'autocollant.
  tag: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingRight: "5%", transform: [{ rotate: "-8deg" }] },
  tagText: { color: colors.white },
});
