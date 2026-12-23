import React, { useEffect, useState } from "react";
import { Alert, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RESTO_STYLES, styleIcon, styleLabels, type Restaurant, type RestoStyle } from "../types";
import { useSpotsStore } from "../stores/useSpotsStore";
import { colors, fonts, text } from "../theme";
import { Button, Icon, IconButton, PressableScale } from "./ui";

interface Props {
  /** Le resto dont on modifie les formules, ou null quand l'écran est fermé. */
  restaurant: Restaurant | null;
  onClose: () => void;
}

/** Modifier les formules (seafood, brunch…) d'un resto déjà enregistré. Ouvert à tous : la carte est collaborative. */
export default function RestaurantStylesModal({ restaurant, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const updateRestaurantStyles = useSpotsStore((s) => s.updateRestaurantStyles);
  const [selected, setSelected] = useState<RestoStyle[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (restaurant) setSelected(restaurant.styles ?? []);
  }, [restaurant?.id]);

  const initial = restaurant?.styles ?? [];
  const changed = selected.length !== initial.length || selected.some((st) => !initial.includes(st));

  const toggle = (style: RestoStyle) => {
    Haptics.selectionAsync();
    setSelected((list) => list.includes(style) ? list.filter((x) => x !== style) : [...list, style]);
  };

  const save = async () => {
    if (!restaurant) return;
    setSaving(true);
    try {
      // Dans l'ordre de la liste, pour que deux personnes qui cochent les mêmes formules enregistrent la même valeur.
      await updateRestaurantStyles(restaurant.id, RESTO_STYLES.filter((st) => selected.includes(st)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch {
      Alert.alert("Modification impossible", "Les formules n'ont pas été enregistrées. Vérifie ta connexion et réessaie.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={!!restaurant} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={text.small} numberOfLines={1}>{restaurant?.name}</Text>
            <Text style={text.title} accessibilityRole="header">Formules</Text>
          </View>
          <IconButton name="close" label="Fermer sans enregistrer" onPress={onClose} />
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Text style={[text.body, { color: colors.inkSoft }]}>
            Coche tout ce que ce resto propose. Ces formules servent aux filtres de la carte, pour tout le monde.
          </Text>
          <View>
            {RESTO_STYLES.map((st, i) => {
              const active = selected.includes(st);
              return (
                <PressableScale
                  key={st}
                  onPress={() => toggle(st)}
                  accessibilityLabel={`${styleLabels[st]}, ${active ? "coché" : "non coché"}`}
                  selected={active}
                  style={[styles.row, i > 0 && styles.rowRule]}
                >
                  <View style={[styles.rowIcon, active && styles.rowIconActive]}>
                    <Icon name={styleIcon[st]} size={20} color={active ? colors.white : colors.ink} />
                  </View>
                  <Text style={[text.bodyStrong, { flex: 1 }]}>{styleLabels[st]}</Text>
                  <Icon
                    name={active ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
                    size={26}
                    color={active ? colors.leaf : colors.line}
                  />
                </PressableScale>
              );
            })}
          </View>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button label="Enregistrer" onPress={save} loading={saving} disabled={!changed} style={{ flex: 1 }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 24 },
  body: { padding: 20, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 10 },
  rowRule: { borderTopWidth: 1, borderTopColor: colors.line },
  rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.sunk, alignItems: "center", justifyContent: "center" },
  rowIconActive: { backgroundColor: colors.ink },
  footer: { flexDirection: "row", paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.ground },
});
