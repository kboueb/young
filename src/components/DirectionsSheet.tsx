import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Destination } from "../lib/directions";
import { colors, text } from "../theme";
import { Icon, IconButton, PressableScale, type IconName } from "./ui";
import Sheet from "./Sheet";

export type DirectionsChoice = "map" | "yango" | "google" | "share" | "share-yango";

interface Props {
  to: Destination;
  /** Le trajet est déjà tracé sur la carte : inutile de le reproposer. */
  shown?: boolean;
  onChoose: (choice: DirectionsChoice) => void;
  onClose: () => void;
}

const CHOICES: { key: DirectionsChoice; icon: IconName; label: string; detail: string; outside: boolean }[] = [
  { key: "map", icon: "map-marker-path", label: "Voir le trajet sur la carte", detail: "En voiture, sans quitter YouTag", outside: false },
  { key: "yango", icon: "taxi", label: "Commander un Yango", detail: "La destination est déjà remplie", outside: true },
  { key: "google", icon: "google-maps", label: "Ouvrir dans Google Maps", detail: "Guidage pas à pas, à pied ou en voiture", outside: true },
  { key: "share", icon: "share-variant", label: "Partager l'adresse", detail: "Le nom, l'adresse et un lien vers le lieu", outside: false },
  { key: "share-yango", icon: "send", label: "Partager la course Yango", detail: "La personne ouvre le lien, la destination est déjà remplie", outside: false },
];

/** Comment se rendre dans un lieu : le trajet sur la carte, un Yango, Google Maps, ou l'adresse et la course Yango à envoyer. */
export default function DirectionsSheet({ to, shown, onChoose, onClose }: Props) {
  const choices = shown ? CHOICES.filter(c => c.key !== "map") : CHOICES;
  return (
    <Sheet
      onClose={onClose}
      closeLabel="Fermer le choix d'itinéraire"
      header={(close) => (
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} accessibilityRole="header">{shown ? "Autres façons d'y aller" : "Y aller"}</Text>
            <Text style={text.small} numberOfLines={2}>{[to.name, to.address].filter(Boolean).join(" · ")}</Text>
          </View>
          <IconButton name="close" label="Fermer" onPress={close} />
        </View>
      )}
    >
      {choices.map((c, i) => (
        <PressableScale
          key={c.key}
          onPress={() => onChoose(c.key)}
          accessibilityRole="button"
          accessibilityLabel={`${c.label}. ${c.detail}`}
          style={[styles.row, i > 0 && styles.rowRule]}
        >
          <View style={[styles.icon, c.key === "map" && styles.iconFirst]}>
            <Icon name={c.icon} size={20} color={c.key === "map" ? colors.white : colors.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={text.bodyStrong}>{c.label}</Text>
            <Text style={text.small}>{c.detail}</Text>
          </View>
          <Icon name={c.outside ? "open-in-new" : "chevron-right"} size={c.outside ? 18 : 22} color={colors.inkMuted} />
        </PressableScale>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 6 },
  title: { ...text.title, fontSize: 30, lineHeight: 31, marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 10 },
  rowRule: { borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.sunk, alignItems: "center", justifyContent: "center" },
  iconFirst: { backgroundColor: colors.leaf },
});
