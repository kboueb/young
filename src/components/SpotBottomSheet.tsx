import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image, Dimensions } from "react-native";
import { COLORS, cuisineEmoji, cuisineLabels } from "../types";
import { getLevelTitle } from "../lib/xp";
import type { Spot } from "../types";

const { height: SCREEN_H } = Dimensions.get("window");

interface Props {
  spot: Spot;
  onClose: () => void;
}

const Star = ({ filled, half }: { filled: boolean; half?: boolean }) => (
  <Text style={{ fontSize: 14, opacity: half ? 0.5 : filled ? 1 : 0.2 }}>★</Text>
);

export default function SpotBottomSheet({ spot, onClose }: Props) {
  const profile = spot.profiles;
  const likeCount = spot.likes?.[0]?.count || 0;
  const scoreColor = spot.score >= 8 ? COLORS.success : spot.score >= 6 ? COLORS.primary : COLORS.danger;

  const renderStars = (score: number) => {
    const stars = [];
    for (let i = 0; i < 5; i++) {
      const val = score / 2;
      stars.push(<Star key={i} filled={i < Math.floor(val)} half={i === Math.floor(val) && val % 1 >= 0.5} />);
    }
    return <View style={{ flexDirection: "row", gap: 2 }}>{stars}</View>;
  };

  return (
    <View style={styles.overlay}>
      <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1} />
      <View style={styles.sheet}>
        {/* Handle */}
        <View style={styles.handle} />

        {/* Photo or placeholder */}
        {spot.photo_url ? (
          <Image source={{ uri: spot.photo_url }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.photoPlaceholder]}>
            <Text style={{ fontSize: 48 }}>{cuisineEmoji[spot.cuisine_type]}</Text>
          </View>
        )}

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          {/* Title */}
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.restaurantName} numberOfLines={1}>{spot.restaurant_name}</Text>
              <Text style={styles.dishName}>{cuisineEmoji[spot.cuisine_type]} {spot.dish_name} · <Text style={styles.cuisineLabel}>{cuisineLabels[spot.cuisine_type]}</Text></Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Score */}
          <View style={styles.scoreRow}>
            <View style={[styles.scoreBadge, { borderColor: scoreColor }]}>
              <Text style={[styles.scoreNum, { color: scoreColor }]}>{spot.score.toFixed(1)}</Text>
              <Text style={styles.scoreDenom}>/10</Text>
            </View>
            <View style={{ gap: 4 }}>
              {renderStars(spot.score)}
              {spot.description ? (
                <Text style={styles.desc} numberOfLines={3}>{spot.description}</Text>
              ) : null}
            </View>
          </View>

          {/* Author + Like */}
          <View style={styles.footerRow}>
            <View style={styles.authorRow}>
              <View style={styles.authorAvatar}>
                <Text style={styles.authorAvatarText}>{profile?.username?.[0]?.toUpperCase() || "?"}</Text>
              </View>
              <View>
                <Text style={styles.authorName}>{profile?.username || "Anonyme"}</Text>
                <Text style={styles.authorLevel}>{profile ? getLevelTitle(profile.level) : ""}</Text>
              </View>
            </View>
            <View style={styles.likeBtn}>
              <Text style={{ fontSize: 18 }}>❤️</Text>
              <Text style={styles.likeCount}>{likeCount}</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 100 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: COLORS.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: SCREEN_H * 0.75, overflow: "hidden" },
  handle: { width: 36, height: 4, backgroundColor: COLORS.border, borderRadius: 2, alignSelf: "center", marginTop: 12, marginBottom: 4 },
  photo: { height: 180, width: "100%" },
  photoPlaceholder: { backgroundColor: COLORS.cardLight, alignItems: "center", justifyContent: "center" },
  body: { padding: 20 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 16 },
  restaurantName: { fontSize: 20, fontWeight: "800", color: COLORS.textPrimary, letterSpacing: -0.5 },
  dishName: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  cuisineLabel: { color: `${COLORS.primary}cc` },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.cardLight, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  closeBtnText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "700" },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 20 },
  scoreBadge: { width: 64, height: 64, borderRadius: 16, backgroundColor: `${COLORS.primary}15`, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  scoreNum: { fontSize: 22, fontWeight: "800" },
  scoreDenom: { fontSize: 11, color: COLORS.textMuted, fontWeight: "600" },
  desc: { fontSize: 13, color: COLORS.textSecondary, flex: 1 },
  footerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 16, borderTopWidth: 1, borderTopColor: COLORS.border },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  authorAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.cardLight, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  authorAvatarText: { fontSize: 14, fontWeight: "800", color: COLORS.primary },
  authorName: { fontSize: 13, fontWeight: "700", color: COLORS.textPrimary },
  authorLevel: { fontSize: 9, color: COLORS.primary, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  likeBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: COLORS.cardLight, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
  likeCount: { fontSize: 14, fontWeight: "700", color: COLORS.textSecondary },
});
