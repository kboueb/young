import React from "react";
import { StyleSheet, Text } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { colors, fonts } from "../theme";
import { Icon, PressableScale } from "./ui";

interface Props {
  /** Le nom du lieu, lu par les lecteurs d'écran. */
  name: string;
  /** Ouvre le choix : trajet sur la carte, Yango, Google Maps ou partage. */
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Le lien « Itinéraire » des fiches de lieu. */
export default function DirectionsLink({ name, onPress, style }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Itinéraire vers ${name}`}
      style={[styles.link, style]}
      hitSlop={8}
    >
      <Icon name="directions" size={18} color={colors.leaf} />
      <Text style={styles.label}>Itinéraire</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, alignSelf: "flex-start" },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.leaf },
});
