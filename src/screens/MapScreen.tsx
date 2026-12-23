import React, { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated } from "react-native";
import MapView, { Marker, Callout, PROVIDER_DEFAULT } from "react-native-maps";
import { useSpotsStore } from "../stores/useSpotsStore";
import { useAuthStore } from "../stores/useAuthStore";
import { COLORS, cuisineEmoji } from "../types";
import SpotBottomSheet from "../components/SpotBottomSheet";
import AddSpotModal from "../components/AddSpotModal";

const DAKAR = { latitude: 14.7167, longitude: -17.4677, latitudeDelta: 0.08, longitudeDelta: 0.08 };

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "top", label: "🔥 Top" },
  { key: "recent", label: "🕐 Récents" },
] as const;

export default function MapScreen() {
  const { spots, fetchSpots, selectedSpot, setSelectedSpot, filter, setFilter } = useSpotsStore();
  const { profile } = useAuthStore();
  const [addOpen, setAddOpen] = useState(false);
  const [pendingLatLng, setPendingLatLng] = useState<{ latitude: number; longitude: number } | null>(null);
  const [xpToast, setXpToast] = useState<string | null>(null);
  const xpOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => { fetchSpots(); }, []);

  const showXPToast = (msg: string) => {
    setXpToast(msg);
    Animated.sequence([
      Animated.timing(xpOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(2000),
      Animated.timing(xpOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => setXpToast(null));
  };

  const filtered = spots.filter(s => {
    if (filter === "top") return s.score >= 8;
    if (filter === "recent") return Date.now() - new Date(s.created_at).getTime() < 7 * 86400000;
    return true;
  });

  const scoreColor = (score: number) => score >= 8 ? COLORS.success : score >= 6 ? COLORS.primary : COLORS.danger;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <MapView
        style={StyleSheet.absoluteFillObject}
        provider={PROVIDER_DEFAULT}
        initialRegion={DAKAR}
        userInterfaceStyle="dark"
        showsUserLocation
        onPress={(e) => {
          if (selectedSpot) { setSelectedSpot(null); return; }
        }}
        onLongPress={(e) => {
          setPendingLatLng(e.nativeEvent.coordinate);
          setAddOpen(true);
        }}
      >
        {filtered.map(spot => (
          <Marker
            key={spot.id}
            coordinate={{ latitude: spot.lat, longitude: spot.lng }}
            onPress={() => setSelectedSpot(spot)}
          >
            <View style={styles.pin}>
              <Text style={styles.pinEmoji}>{cuisineEmoji[spot.cuisine_type]}</Text>
              <Text style={[styles.pinScore, { color: scoreColor(spot.score) }]}>{spot.score.toFixed(1)}</Text>
            </View>
            <View style={[styles.pinDot, { backgroundColor: scoreColor(spot.score) }]} />
          </Marker>
        ))}
      </MapView>

      {/* Filter bar */}
      <View style={styles.filterBar}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.filterBtn, filter === f.key && styles.filterBtnActive]}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterLabel, filter === f.key && styles.filterLabelActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => { setPendingLatLng(null); setAddOpen(true); }} activeOpacity={0.85}>
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>

      {/* SpotCard bottom sheet */}
      {selectedSpot && (
        <SpotBottomSheet spot={selectedSpot} onClose={() => setSelectedSpot(null)} />
      )}

      {/* AddSpot Modal */}
      <AddSpotModal
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        initialCoord={pendingLatLng}
        onXPGain={(amount, leveledUp) => showXPToast(`⚡ +${amount} XP${leveledUp ? " · Level up! 🎉" : ""}`)}
      />

      {/* XP Toast */}
      {xpToast && (
        <Animated.View style={[styles.xpToast, { opacity: xpOpacity }]}>
          <Text style={styles.xpToastText}>{xpToast}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pin: { backgroundColor: COLORS.card, borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 4 },
  pinEmoji: { fontSize: 14 },
  pinScore: { fontSize: 12, fontWeight: "800" },
  pinDot: { width: 6, height: 6, borderRadius: 3, alignSelf: "center", marginTop: 2 },
  filterBar: { position: "absolute", top: 60, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 8, paddingHorizontal: 16 },
  filterBtn: { backgroundColor: "rgba(26,26,26,0.92)", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderColor: COLORS.border },
  filterBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  filterLabelActive: { color: "#fff" },
  fab: { position: "absolute", bottom: 32, alignSelf: "center", width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", shadowColor: COLORS.primary, shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 12 },
  fabIcon: { color: "#fff", fontSize: 32, fontWeight: "300", lineHeight: 36 },
  xpToast: { position: "absolute", top: 120, alignSelf: "center", backgroundColor: COLORS.success, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 20, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 8 },
  xpToastText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
