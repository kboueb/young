import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { COMMON_CUISINES, CUISINES, cuisineIcon, cuisineLabels, type CuisineType } from "../types";
import { colors, fonts } from "../theme";
import { Field, Icon, PressableScale } from "./ui";

interface Props {
  value: CuisineType | null;
  onChange: (cuisine: CuisineType) => void;
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Le choix d'une cuisine : les plus courantes d'abord, toutes les autres derrière « Plus de cuisines », avec une recherche. */
export default function CuisinePicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Fermé : les courantes, plus celle déjà choisie si elle n'en fait pas partie.
  const short = value && !COMMON_CUISINES.includes(value) ? [...COMMON_CUISINES, value] : COMMON_CUISINES;
  const q = plain(query.trim());
  const shown = open ? CUISINES.filter((c) => !q || plain(cuisineLabels[c]).includes(q)) : short;

  const choose = (c: CuisineType) => { onChange(c); setOpen(false); setQuery(""); };

  return (
    <View style={styles.wrap}>
      {open ? (
        <Field label="Chercher une cuisine" value={query} onChangeText={setQuery} placeholder="Libanais, japonais, grillades…" autoCorrect={false} />
      ) : null}
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Cuisine du restaurant">
        {shown.map((c) => {
          const active = value === c;
          return (
            <PressableScale
              key={c}
              onPress={() => choose(c)}
              accessibilityRole="radio"
              accessibilityLabel={cuisineLabels[c]}
              selected={active}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Icon name={cuisineIcon[c]} size={18} color={active ? colors.white : colors.ink} />
              <Text style={[styles.label, active && { color: colors.white }]}>{cuisineLabels[c]}</Text>
            </PressableScale>
          );
        })}
        <PressableScale
          onPress={() => { setOpen(!open); setQuery(""); }}
          accessibilityRole="button"
          accessibilityLabel={open ? "Montrer moins de cuisines" : "Montrer toutes les cuisines"}
          style={[styles.chip, styles.more]}
        >
          <Icon name={open ? "chevron-up" : "dots-horizontal"} size={18} color={colors.leaf} />
          <Text style={[styles.label, { color: colors.leaf }]}>{open ? "Moins" : "Plus de cuisines"}</Text>
        </PressableScale>
      </View>
      {open && shown.length === 0 ? (
        <Text style={styles.none}>Aucune cuisine à ce nom. Choisis la plus proche, ou « Autre ».</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  more: { backgroundColor: "transparent", borderStyle: "dashed" },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  none: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft },
});
