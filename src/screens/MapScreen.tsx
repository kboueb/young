import React, { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, PROVIDER_DEFAULT } from "react-native-maps";
import Animated, { FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSpotsStore } from "../stores/useSpotsStore";
import { useAuthStore } from "../stores/useAuthStore";
import type { Spot } from "../types";
import { colors, fonts, pinWidth, shadow, text, tiltFor } from "../theme";
import { Button, Icon, Segmented, StickIn } from "../components/ui";
import { ScoreSticker, Wordmark } from "../components/Sticker";
import SpotBottomSheet from "../components/SpotBottomSheet";
import AddSpotModal from "../components/AddSpotModal";

const DAKAR = { latitude: 14.7167, longitude: -17.4677, latitudeDelta: 0.08, longitudeDelta: 0.08 };

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "top", label: "8 et plus" },
  { key: "recent", label: "Cette semaine" },
] as const;

// Google Maps (Android): a quiet, pale-green base so the stickers carry the colour.
const MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#E9EFE4" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#56685D" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#F6F9F3" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#F7F2D6" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#BCD0F4" }] },
];

function SpotPin({ spot, selected, onPress }: { spot: Spot; selected: boolean; onPress: () => void }) {
  // Android snapshots a custom marker into a bitmap: track the view only while it changes.
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, [selected, spot.score]);

  return (
    <Marker
      coordinate={{ latitude: spot.lat, longitude: spot.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 999 : Math.round(spot.score * 10)}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={`${spot.dish_name}, ${spot.restaurant_name}`}
    >
      <View style={styles.pin}>
        <ScoreSticker
          score={spot.score}
          width={pinWidth(spot.score) + (selected ? 8 : 0)}
          tilt={selected ? 0 : tiltFor(spot.id)}
          selected={selected}
        />
      </View>
    </Marker>
  );
}

export default function MapScreen() {
  const { spots, loading, fetchSpots, selectedSpot, setSelectedSpot, filter, setFilter } = useSpotsStore();
  const { profile } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [addOpen, setAddOpen] = useState(false);
  const [pendingLatLng, setPendingLatLng] = useState<{ latitude: number; longitude: number } | null>(null);
  const [toast, setToast] = useState<{ key: number; amount: number; leveledUp: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { fetchSpots(); }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const showXPToast = (amount: number, leveledUp: boolean) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ key: Date.now(), amount, leveledUp });
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  const filtered = spots.filter(s => {
    if (filter === "top") return s.score >= 8;
    if (filter === "recent") return Date.now() - new Date(s.created_at).getTime() < 7 * 86400000;
    return true;
  });

  const notice = loading && spots.length === 0
    ? "Chargement des plats…"
    : filtered.length === 0
      ? (filter === "all" ? "Aucun plat noté ici. Sois le premier." : "Aucun plat pour ce filtre.")
      : null;

  return (
    <View style={styles.container}>
      <MapView
        style={StyleSheet.absoluteFillObject}
        provider={PROVIDER_DEFAULT}
        initialRegion={DAKAR}
        userInterfaceStyle="light"
        mapType={Platform.OS === "ios" ? "mutedStandard" : "standard"}
        customMapStyle={MAP_STYLE}
        showsPointsOfInterest={false}
        showsCompass={false}
        toolbarEnabled={false}
        showsUserLocation
        onPress={(e) => {
          if (e.nativeEvent.action === "marker-press") return;
          if (selectedSpot) setSelectedSpot(null);
        }}
        onLongPress={(e) => {
          setPendingLatLng(e.nativeEvent.coordinate);
          setAddOpen(true);
        }}
      >
        {filtered.map(spot => (
          <SpotPin
            key={spot.id}
            spot={spot}
            selected={selectedSpot?.id === spot.id}
            onPress={() => setSelectedSpot(spot)}
          />
        ))}
      </MapView>

      <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.topRow} pointerEvents="box-none">
          <Wordmark width={112} />
          {profile ? (
            <View style={[styles.xpChip, shadow]} accessible accessibilityLabel={`${profile.xp} points d'expérience`}>
              <Icon name="lightning-bolt" size={16} color={colors.bananaInk} />
              <Text style={styles.xpChipText}>{profile.xp} XP</Text>
            </View>
          ) : null}
        </View>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} floating />
        {notice ? (
          <View style={[styles.notice, shadow]}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
      </View>

      {!selectedSpot && (
        <View style={styles.cta} pointerEvents="box-none">
          <Button
            label="Noter un plat"
            icon="plus"
            onPress={() => { setPendingLatLng(null); setAddOpen(true); }}
            style={shadow}
          />
        </View>
      )}

      {selectedSpot && (
        <SpotBottomSheet spot={selectedSpot} onClose={() => setSelectedSpot(null)} />
      )}

      <AddSpotModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        initialCoord={pendingLatLng}
        onXPGain={showXPToast}
      />

      {toast && (
        <Animated.View
          key={toast.key}
          exiting={FadeOut.duration(180)}
          style={[styles.toastWrap, { top: insets.top + 124 }]}
          pointerEvents="none"
          accessibilityLiveRegion="polite"
        >
          <StickIn>
            <View style={[styles.toast, shadow]}>
              <View style={styles.toastInner}>
                <Text style={styles.toastAmount}>+{toast.amount} XP</Text>
                {toast.leveledUp ? <Text style={styles.toastLevel}>Niveau supérieur</Text> : null}
              </View>
            </View>
          </StickIn>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  // Room around the sticker so its tilt and shadow are not clipped by the marker bitmap.
  pin: { padding: 8 },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 16, gap: 12 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  xpChip: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.banana, borderRadius: 18, paddingHorizontal: 12, minHeight: 36, borderWidth: 2, borderColor: colors.white },
  xpChipText: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.bananaInk, fontVariant: ["tabular-nums"] },
  notice: { alignSelf: "center", backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  noticeText: { ...text.small, color: colors.ink },
  cta: { position: "absolute", left: 0, right: 0, bottom: 20, alignItems: "center" },
  toastWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  toast: { backgroundColor: colors.white, borderRadius: 40, padding: 4, transform: [{ rotate: "-3deg" }] },
  toastInner: { backgroundColor: colors.banana, borderRadius: 36, paddingHorizontal: 28, paddingVertical: 10, alignItems: "center" },
  toastAmount: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: colors.bananaInk },
  toastLevel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.bananaInk },
});
