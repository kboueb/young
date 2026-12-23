import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PlaceKind } from "../types";
import { KIND_ORDER, KINDS } from "../lib/kinds";
import { colors, fonts, shadow } from "../theme";
import { Icon, useLiquidSlide, useWide } from "../components/ui";
import ProfileModal from "../components/ProfileModal";
import MapScreen from "./MapScreen";

const DISC = 40;

/** L'accueil : une seule carte, et trois onglets qui changent l'univers affiché dessus. */
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<PlaceKind>("resto");
  const [profileOpen, setProfileOpen] = useState(false);
  const [barWidth, setBarWidth] = useState(0);
  // Écran large : les onglets passent en colonne à gauche, la carte prend tout le reste.
  const wide = useWide();

  // L'autocollant vert de l'onglet actif coule d'un onglet à l'autre, comme la pastille des sélecteurs.
  const tabWidth = barWidth / KIND_ORDER.length;
  const discStyle = useLiquidSlide(
    barWidth ? KIND_ORDER.indexOf(kind) * tabWidth + (tabWidth - DISC) / 2 : null,
    DISC,
  );

  return (
    <View style={[styles.container, wide && styles.containerWide]}>
      <View style={styles.map}>
        <MapScreen kind={kind} onOpenProfile={() => setProfileOpen(true)} />
      </View>

      <View
        style={wide ? styles.rail : [styles.bar, { paddingBottom: insets.bottom }]}
        accessibilityRole="tablist"
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      >
        {barWidth && !wide ? <Animated.View style={[styles.blob, shadow, discStyle]} /> : null}
        {KIND_ORDER.map((k) => {
          const active = k === kind;
          return (
            <Pressable
              key={k}
              onPress={() => {
                if (active) return;
                Haptics.selectionAsync();
                setKind(k);
              }}
              accessibilityRole="tab"
              accessibilityLabel={KINDS[k].tab}
              accessibilityState={{ selected: active }}
              style={wide ? styles.railTab : styles.tab}
            >
              <View style={[styles.disc, wide && active && styles.discActive]}>
                <Icon name={KINDS[k].icon} size={active ? 22 : 24} color={active ? colors.white : colors.inkMuted} />
              </View>
              <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>{KINDS[k].tab}</Text>
            </Pressable>
          );
        })}
      </View>

      <ProfileModal visible={profileOpen} onClose={() => setProfileOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  // La fiche déborde sous son bord bas pour masquer le vide quand on la tire : on la coupe au ras des onglets.
  map: { flex: 1, overflow: "hidden" },
  // La colonne passe avant la carte à l'écran, tout en restant après elle dans le code.
  containerWide: { flexDirection: "row-reverse" },
  rail: { width: 92, paddingTop: 20, gap: 6, backgroundColor: colors.surface, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.line },
  railTab: { minHeight: 72, alignItems: "center", justifyContent: "center", gap: 4 },
  discActive: { borderRadius: DISC / 2, backgroundColor: colors.leaf },
  bar: { flexDirection: "row", backgroundColor: colors.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  tab: { flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", gap: 3, paddingTop: 8, paddingBottom: 2 },
  // Même gabarit actif ou non, pour que les libellés ne bougent pas quand on change d'onglet.
  disc: { width: DISC, height: DISC, alignItems: "center", justifyContent: "center" },
  // Aligné sur la case d'icône des onglets (même marge haute que `tab`).
  blob: { position: "absolute", top: 8, height: DISC, borderRadius: DISC / 2, backgroundColor: colors.leaf },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 16, color: colors.inkMuted },
  labelActive: { fontFamily: fonts.bodyBold, color: colors.ink },
});
