import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { PlaceKind } from "../types";
import type { IconName } from "./ui";
import { KINDS } from "../lib/kinds";
import { formatDistance, OSM_ATTRIBUTION } from "../lib/osm";
import { colors, fonts, text, tiltFor } from "../theme";
import { Icon, IconButton, PressableScale } from "./ui";
import { ScoreSticker } from "./Sticker";
import Sheet from "./Sheet";

/** Un lieu trouvé par le radar, noté ou non. */
export interface NearbyItem {
  key: string;
  name: string;
  icon: IconName;
  /** « Fast-food · Rue de Rivoli » : ce qu'on sait du lieu, vide sinon. */
  detail: string;
  distance: number;
  /** Null tant que personne ne l'a noté. */
  score: number | null;
  /** Nombre de notes. */
  count: number;
}

interface Props {
  kind: PlaceKind;
  items: NearbyItem[];
  /** Rayon réellement balayé, en mètres. */
  radius: number;
  /** OpenStreetMap n'a pas répondu : la liste ne contient que les lieux déjà connus de l'app. */
  partial: boolean;
  onSelect: (item: NearbyItem) => void;
  /** Referme la liste en gardant les lieux sur la carte. */
  onClose: () => void;
  /** Quitte le radar : la carte revient à son affichage habituel. */
  onDone: () => void;
}

/** Les lieux autour de soi, du plus proche au plus loin : les notés avec leur note, les autres prêts à recevoir la première. */
export default function NearbySheet({ kind, items, radius, partial, onSelect, onClose, onDone }: Props) {
  const rated = items.filter((i) => i.score !== null).length;
  const summary = items.length === 0
    ? `Rien trouvé dans ${formatDistance(radius)}`
    : `${items.length} ${items.length > 1 ? "lieux" : "lieu"} dans ${formatDistance(radius)} · ${rated > 0 ? `${rated} ${rated > 1 ? "notés" : "noté"}` : "aucun noté"}`;

  return (
    <Sheet
      onClose={onClose}
      closeLabel="Fermer la liste"
      header={(close) => (
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} accessibilityRole="header">Autour de moi</Text>
            <Text style={text.small}>{summary}</Text>
            {/* Dans l'en-tête, qui ne défile pas : on quitte le radar sans parcourir toute la liste. */}
            <PressableScale onPress={onDone} accessibilityRole="button" accessibilityLabel="Quitter le radar" style={styles.quit} hitSlop={6}>
              <Icon name="radar" size={18} color={colors.ink} />
              <Text style={styles.quitLabel}>Quitter le radar</Text>
            </PressableScale>
          </View>
          <IconButton name="close" label="Fermer la liste" onPress={close} />
        </View>
      )}
    >
      {partial ? (
        <Text style={[text.small, styles.note]}>
          La recherche élargie n'a pas répondu : seuls les lieux déjà connus de YouTag sont listés. Réessaie dans un instant.
        </Text>
      ) : null}
      {items.length === 0 && !partial ? (
        <Text style={[text.body, styles.note]}>
          Aucun lieu de ce type n'est répertorié par ici. Tu peux ajouter le tien avec « {KINDS[kind].cta} ».
        </Text>
      ) : null}

      <View accessibilityRole="list">
        {items.map((item, i) => (
          <PressableScale
            key={item.key}
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityLabel={[item.name, item.score !== null ? `noté ${String(item.score).replace(".", ",")} sur 10` : "pas encore noté", item.detail, formatDistance(item.distance)].filter(Boolean).join(", ")}
            style={[styles.row, i > 0 && styles.rowRule]}
          >
            <View style={[styles.icon, item.score !== null && styles.iconRated]}>
              <Icon name={item.icon} size={20} color={item.score !== null ? colors.white : colors.inkSoft} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={text.bodyStrong} numberOfLines={1}>{item.name}</Text>
              <Text style={text.small} numberOfLines={1}>
                {[formatDistance(item.distance), item.score === null ? "Pas encore noté" : KINDS[kind].count(item.count), item.detail].filter(Boolean).join(" · ")}
              </Text>
            </View>
            {item.score !== null
              ? <ScoreSticker score={item.score} width={54} tilt={tiltFor(item.key)} />
              : <Icon name="chevron-right" size={22} color={colors.inkMuted} />}
          </PressableScale>
        ))}
      </View>

      <Text style={styles.attribution}>{OSM_ATTRIBUTION}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 6 },
  title: { ...text.title, fontSize: 30, lineHeight: 31, marginBottom: 4 },
  note: { color: colors.inkSoft, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 10 },
  rowRule: { borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.sunk, alignItems: "center", justifyContent: "center" },
  iconRated: { backgroundColor: colors.ink },
  quit: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 40, paddingHorizontal: 14, marginTop: 12, borderRadius: 20, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.surface },
  quitLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  attribution: { ...text.small, fontSize: 13, color: colors.inkMuted, marginTop: 16 },
});
