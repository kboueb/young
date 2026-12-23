import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { categoryLabels, cuisineIcon, cuisineLabels, styleLabels } from "../types";
import type { Restaurant, Spot } from "../types";
import type { Destination } from "../lib/directions";
import { cuisineOf, KINDS, kindOf, placeIcon as iconOf, spotTitle } from "../lib/kinds";
import { getLevelTitle } from "../lib/xp";
import { formatPrice } from "../lib/price";
import { colors, fonts, scoreTone, scoreWord, text, tiltFor } from "../theme";
import { Avatar, Icon, IconButton, PressableScale } from "./ui";
import { ScoreSticker, TrendTag } from "./Sticker";
import DirectionsLink from "./DirectionsLink";
import Sheet from "./Sheet";

interface Props {
  spot: Spot;
  onClose: () => void;
  /** Présent quand la fiche a été ouverte depuis la liste des notes d'un lieu. */
  onBack?: () => void;
  /** Ouvre l'écran des formules du resto. */
  onEditStyles: (restaurant: Restaurant) => void;
  /** Ouvre le choix d'itinéraire vers le lieu. */
  onDirections: (to: Destination) => void;
  /** Le lieu est « Tendance » en ce moment. */
  trending?: boolean;
}

const PHOTO_H = 176;
const STICKER_W = 104;

export default function SpotBottomSheet({ spot, onClose, onBack, onEditStyles, onDirections, trending }: Props) {
  const place = spot.restaurants;
  const profile = spot.profiles;
  const likeCount = spot.likes?.[0]?.count || 0;
  const tone = scoreTone(spot.score);
  const restaurantName = spot.restaurants?.name ?? spot.restaurant_name;
  const address = spot.restaurants?.address;
  const kind = kindOf(spot);
  const cuisine = cuisineOf(spot);
  const isResto = kind === "resto";
  const title = spotTitle(spot);
  const placeIcon = iconOf(spot);
  const category = isResto ? null : spot.restaurants?.category ?? null;

  return (
    <Sheet
      onClose={onClose}
      header={(close) => (
        <>
          {spot.photo_url ? (
            <Image source={{ uri: spot.photo_url }} style={styles.photo} resizeMode="cover" accessibilityLabel={`Photo : ${title}`} />
          ) : (
            <View style={[styles.photo, styles.photoEmpty, { backgroundColor: tone.tint }]}>
              <Icon name={placeIcon} size={84} color={colors.ink} />
            </View>
          )}
          {onBack ? (
            <IconButton name="arrow-left" label={isResto ? `Retour aux plats de ${restaurantName}` : `Retour aux avis sur ${restaurantName}`} onPress={onBack} style={styles.back} />
          ) : null}
          <IconButton name="close" label="Fermer" onPress={close} style={styles.close} />
          <ScoreSticker score={spot.score} width={STICKER_W} tilt={tiltFor(spot.id)} style={styles.sticker} />
        </>
      )}
    >
      {trending ? <TrendTag style={{ marginBottom: 8 }} /> : null}
      <Text style={styles.dish}>{title}</Text>
      <Text style={styles.verdict}>{scoreWord(spot.score)}</Text>

      {isResto || address ? (
        <View style={styles.metaRow}>
          <Icon name="map-marker-outline" size={18} color={colors.inkSoft} />
          <Text style={styles.meta} numberOfLines={2}>
            {isResto ? <Text style={styles.metaStrong}>{restaurantName}</Text> : null}
            {isResto ? (address ? ` · ${address}` : "") : address}
          </Text>
        </View>
      ) : null}
      {spot.price != null && spot.currency ? (
        <View style={styles.metaRow} accessible accessibilityLabel={`${KINDS[kind].priceLabel} : ${formatPrice(spot.price, spot.currency)}`}>
          <Icon name="cash" size={18} color={colors.inkSoft} />
          <Text style={[styles.meta, styles.price]}>{isResto ? "" : `${KINDS[kind].priceLabel} : `}{formatPrice(spot.price, spot.currency)}</Text>
        </View>
      ) : null}
      {isResto ? (
        <View style={styles.metaRow}>
          <Icon name={cuisineIcon[cuisine]} size={18} color={colors.inkSoft} />
          <Text style={styles.meta}>{[cuisineLabels[cuisine], ...(spot.restaurants?.styles ?? []).map(st => styleLabels[st])].join(" · ")}</Text>
        </View>
      ) : null}
      {category ? (
        <View style={styles.metaRow}>
          <Icon name={placeIcon} size={18} color={colors.inkSoft} />
          <Text style={styles.meta}>{categoryLabels[category]}</Text>
        </View>
      ) : null}
      <View style={styles.links}>
        <DirectionsLink name={restaurantName} onPress={() => onDirections({ name: restaurantName, address, lat: place?.lat ?? spot.lat, lng: place?.lng ?? spot.lng })} />
        {isResto && place ? (
          <PressableScale onPress={() => onEditStyles(place)} accessibilityLabel="Modifier les formules du restaurant" style={styles.edit}>
            <Icon name="pencil-outline" size={18} color={colors.leaf} />
            <Text style={styles.editLabel}>{place.styles?.length ? "Modifier les formules" : "Ajouter des formules"}</Text>
          </PressableScale>
        ) : null}
      </View>

      {spot.description ? <Text style={styles.desc}>{spot.description}</Text> : null}

      <View style={styles.footer}>
        <Avatar name={profile?.username || "?"} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={text.bodyStrong} numberOfLines={1}>{profile?.username || "Anonyme"}</Text>
          {profile ? <Text style={text.small}>{getLevelTitle(profile.level)}</Text> : null}
        </View>
        <View style={styles.likes} accessible accessibilityLabel={`${likeCount} j'aime`}>
          <Icon name="heart" size={20} color={colors.tomato} />
          <Text style={styles.likeCount}>{likeCount}</Text>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  photo: { height: PHOTO_H, marginHorizontal: 12, borderRadius: 20 },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  back: { position: "absolute", top: 37, left: 24 },
  close: { position: "absolute", top: 37, right: 24 },
  sticker: { position: "absolute", right: 28, top: 25 + PHOTO_H - 44 },
  dish: { ...text.title, fontSize: 34, lineHeight: 35, paddingRight: STICKER_W + 16 },
  verdict: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.inkSoft, marginTop: 4, marginBottom: 14 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  meta: { ...text.body, flex: 1 },
  metaStrong: { fontFamily: fonts.bodyBold },
  price: { fontFamily: fonts.bodyBold, fontVariant: ["tabular-nums"] },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: 22 },
  edit: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, alignSelf: "flex-start" },
  editLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.leaf },
  desc: { ...text.body, color: colors.inkSoft, marginTop: 10 },
  footer: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  likes: { flexDirection: "row", alignItems: "center", gap: 6 },
  likeCount: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink, fontVariant: ["tabular-nums"] },
});
