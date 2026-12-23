import React, { useCallback, useEffect } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { cuisineIcon, cuisineLabels } from "../types";
import type { Spot } from "../types";
import { getLevelTitle } from "../lib/xp";
import { colors, EASE_OUT, EASE_SHEET, fonts, scoreTone, scoreWord, text, tiltFor } from "../theme";
import { Avatar, Icon, IconButton } from "./ui";
import { ScoreSticker } from "./Sticker";

interface Props {
  spot: Spot;
  onClose: () => void;
}

const PHOTO_H = 176;
const STICKER_W = 104;

export default function SpotBottomSheet({ spot, onClose }: Props) {
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const y = useSharedValue(reduced ? 0 : height);
  const profile = spot.profiles;
  const likeCount = spot.likes?.[0]?.count || 0;
  const tone = scoreTone(spot.score);

  useEffect(() => {
    y.set(withTiming(0, { duration: 320, easing: EASE_SHEET }));
  }, []);

  const close = useCallback(() => {
    if (reduced) { onClose(); return; }
    y.set(withTiming(height, { duration: 220, easing: EASE_OUT }, (finished) => {
      if (finished) scheduleOnRN(onClose);
    }));
  }, [height, onClose, reduced]);

  // Dragging lives on the handle and photo, so the text below stays scrollable.
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      y.set(e.translationY < 0 ? e.translationY * 0.15 : e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) {
        y.set(withTiming(height, { duration: 200, easing: EASE_OUT }, (finished) => {
          if (finished) scheduleOnRN(onClose);
        }));
      } else {
        y.set(withSpring(0, { duration: 400, dampingRatio: 0.8, velocity: e.velocityY }));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [0, height * 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Fermer la fiche" accessibilityRole="button" />
      </Animated.View>

      <Animated.View style={[styles.sheet, { maxHeight: height * 0.75 }, sheetStyle]} accessibilityViewIsModal>
        <GestureDetector gesture={pan}>
          <View>
            <View style={styles.handle} />
            {spot.photo_url ? (
              <Image source={{ uri: spot.photo_url }} style={styles.photo} resizeMode="cover" accessibilityLabel={`Photo : ${spot.dish_name}`} />
            ) : (
              <View style={[styles.photo, styles.photoEmpty, { backgroundColor: tone.tint }]}>
                <Icon name={cuisineIcon[spot.cuisine_type]} size={84} color={colors.ink} />
              </View>
            )}
            <IconButton name="close" label="Fermer" onPress={close} style={styles.close} />
            <ScoreSticker score={spot.score} width={STICKER_W} tilt={tiltFor(spot.id)} style={styles.sticker} />
          </View>
        </GestureDetector>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
          <Text style={styles.dish}>{spot.dish_name}</Text>
          <Text style={styles.verdict}>{scoreWord(spot.score)}</Text>

          <View style={styles.metaRow}>
            <Icon name="map-marker-outline" size={18} color={colors.inkSoft} />
            <Text style={styles.meta} numberOfLines={2}>{spot.restaurant_name}</Text>
          </View>
          <View style={styles.metaRow}>
            <Icon name={cuisineIcon[spot.cuisine_type]} size={18} color={colors.inkSoft} />
            <Text style={styles.meta}>{cuisineLabels[spot.cuisine_type]}</Text>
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
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 100, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.scrim },
  // The extra 48 below the fold hides the gap when the sheet is pulled upward.
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 48, marginBottom: -48 },
  handle: { width: 40, height: 5, backgroundColor: colors.line, borderRadius: 3, alignSelf: "center", marginTop: 10, marginBottom: 10 },
  photo: { height: PHOTO_H, marginHorizontal: 12, borderRadius: 20 },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  close: { position: "absolute", top: 37, right: 24 },
  sticker: { position: "absolute", right: 28, top: 25 + PHOTO_H - 44 },
  body: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 },
  dish: { ...text.title, fontSize: 34, lineHeight: 35, paddingRight: STICKER_W + 16 },
  verdict: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.inkSoft, marginTop: 4, marginBottom: 14 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  meta: { ...text.body, flex: 1 },
  desc: { ...text.body, color: colors.inkSoft, marginTop: 10 },
  footer: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  likes: { flexDirection: "row", alignItems: "center", gap: 6 },
  likeCount: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink, fontVariant: ["tabular-nums"] },
});
