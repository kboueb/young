import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { styleLabels } from "../types";
import type { Restaurant, Spot } from "../types";
import type { Destination } from "../lib/directions";
import { KINDS, kindOf, placeIcon } from "../lib/kinds";
import type { RestaurantGroup } from "../stores/useSpotsStore";
import { formatPrice } from "../lib/price";
import { OSM_ATTRIBUTION } from "../lib/osm";
import { colors, fonts, formatScore, scoreTone, text, tiltFor } from "../theme";
import { Icon, IconButton, PressableScale } from "./ui";
import { ScoreSticker, TrendTag } from "./Sticker";
import DirectionsLink from "./DirectionsLink";
import Sheet from "./Sheet";

interface Props {
  group: RestaurantGroup;
  onSelectSpot: (spot: Spot) => void;
  /** Ouvre l'écran des formules du resto. */
  onEditStyles: (restaurant: Restaurant) => void;
  /** Ouvre le choix d'itinéraire vers le lieu. */
  onDirections: (to: Destination) => void;
  /** Le lieu est « Tendance » en ce moment. */
  trending?: boolean;
  onClose: () => void;
}

export default function RestaurantSheet({ group, onSelectSpot, onEditStyles, onDirections, trending, onClose }: Props) {
  const { restaurant, spots } = group;
  const fromOsm = spots[0]?.restaurants?.osm_id != null;
  const count = spots.length;
  const info = KINDS[kindOf(group.best)];
  const isResto = kindOf(group.best) === "resto";
  const place = group.best.restaurants;
  const placeStyles = place?.styles ?? [];

  return (
    <Sheet
      onClose={onClose}
      header={(close) => (
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            {trending ? <TrendTag style={styles.trend} /> : null}
            <Text style={styles.name} accessibilityRole="header">{restaurant.name}</Text>
            <Text style={text.small}>
              {restaurant.address ? `${restaurant.address} · ` : ""}
              {info.count(count)}{isResto ? "" : ` · ${formatScore(group.score)} de moyenne`}
            </Text>
          </View>
          <IconButton name="close" label="Fermer" onPress={close} />
        </View>
      )}
    >
      <DirectionsLink name={restaurant.name} onPress={() => onDirections({ name: restaurant.name, address: restaurant.address, lat: restaurant.lat, lng: restaurant.lng })} />
      {isResto && place ? (
        <View style={styles.styles}>
          <Text style={[text.small, { flex: 1 }]}>
            {placeStyles.length ? placeStyles.map((st) => styleLabels[st]).join(" · ") : "Aucune formule renseignée"}
          </Text>
          <PressableScale onPress={() => onEditStyles(place)} accessibilityLabel="Modifier les formules du restaurant" style={styles.edit} hitSlop={8}>
            <Icon name="pencil-outline" size={18} color={colors.leaf} />
            <Text style={styles.editLabel}>Modifier</Text>
          </PressableScale>
        </View>
      ) : null}
      {isResto ? (
        <View style={styles.grid}>
          {spots.map((spot) => (
            <DishTile key={spot.id} spot={spot} onPress={() => onSelectSpot(spot)} />
          ))}
        </View>
      ) : (
        spots.map((spot, i) => (
          <DishRow key={spot.id} spot={spot} first={i === 0} onPress={() => onSelectSpot(spot)} />
        ))
      )}
      {fromOsm ? <Text style={styles.attribution}>{OSM_ATTRIBUTION}</Text> : null}
    </Sheet>
  );
}

/** Un plat dans la grille d'un resto : la photo d'abord, la note collée dans son coin. */
function DishTile({ spot, onPress }: { spot: Spot; onPress: () => void }) {
  const tone = scoreTone(spot.score);
  const price = spot.price != null && spot.currency ? formatPrice(spot.price, spot.currency) : null;
  const likes = spot.likes?.[0]?.count || 0;
  const title = spot.dish_name ?? "";

  return (
    <View style={styles.cell}>
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${formatScore(spot.score)} sur 10${price ? `, ${price}` : ""}, ${likes} j'aime`}
      >
        <View>
          {spot.photo_url ? (
            <Image source={{ uri: spot.photo_url }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.thumbEmpty, { backgroundColor: tone.tint }]}>
              <Icon name={placeIcon(spot)} size={44} color={colors.ink} />
            </View>
          )}
          <ScoreSticker score={spot.score} width={54} tilt={tiltFor(spot.id)} style={styles.corner} />
        </View>
        <Text style={[text.bodyStrong, styles.tileTitle]} numberOfLines={1}>{title}</Text>
        <View style={styles.tileMeta}>
          <Text style={[text.small, styles.tilePrice]} numberOfLines={1}>{price ?? ""}</Text>
          <Icon name="heart" size={16} color={colors.tomato} />
          <Text style={[text.small, styles.details]}>{likes}</Text>
        </View>
      </PressableScale>
    </View>
  );
}

function DishRow({ spot, first, onPress }: { spot: Spot; first: boolean; onPress: () => void }) {
  const tone = scoreTone(spot.score);
  const price = spot.price != null && spot.currency ? formatPrice(spot.price, spot.currency) : null;
  const author = spot.profiles?.username;
  const kind = kindOf(spot);
  // Un resto liste des plats ; un club ou une activité liste les avis, signés par leur auteur.
  const title = kind === "resto" ? spot.dish_name ?? "" : author ?? "Anonyme";
  const details = kind === "resto"
    ? [price, author ? `par ${author}` : null].filter(Boolean).join(" · ")
    : [price, spot.description].filter(Boolean).join(" · ");

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${formatScore(spot.score)} sur 10${price ? `, ${price}` : ""}`}
      style={[styles.row, !first && styles.rowDivider]}
    >
      {spot.photo_url ? (
        <Image source={{ uri: spot.photo_url }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: tone.tint }]}>
          <Icon name={placeIcon(spot)} size={28} color={colors.ink} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={text.bodyStrong} numberOfLines={2}>{title}</Text>
        {details ? <Text style={[text.small, styles.details]} numberOfLines={1}>{details}</Text> : null}
      </View>
      <ScoreSticker score={spot.score} width={56} tilt={tiltFor(spot.id)} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 6 },
  name: { ...text.title, fontSize: 32, lineHeight: 33, marginBottom: 4 },
  trend: { marginBottom: 8 },
  styles: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 8, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.line },
  edit: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  editLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.leaf },
  // Deux colonnes : chaque cellule porte sa demi-gouttière, la grille la reprend sur ses bords.
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6, marginTop: 6 },
  cell: { width: "50%", paddingHorizontal: 6, paddingBottom: 18 },
  photo: { width: "100%", aspectRatio: 1, borderRadius: 16 },
  corner: { position: "absolute", top: 8, right: 8 },
  tileTitle: { marginTop: 8 },
  tileMeta: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
  tilePrice: { flex: 1, fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, minHeight: 72 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, gap: 2 },
  details: { fontVariant: ["tabular-nums"] },
  attribution: { ...text.small, fontFamily: fonts.body, fontSize: 13, color: colors.inkMuted, marginTop: 16 },
});
