import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, PROVIDER_DEFAULT, type Region } from "../components/Map";
import Animated, { FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { groupByRestaurant, restaurantKeyOf, trendingKeys, useSpotsStore, type RestaurantGroup } from "../stores/useSpotsStore";
import { useAuthStore } from "../stores/useAuthStore";
import { RESTO_STYLES, styleIcon, styleLabels, type PlaceKind, type Restaurant, type RestoStyle, type Spot } from "../types";
import type { IconName } from "../components/ui";
import { cuisineOf, iconOfPlace, KINDS, kindOf, placeIcon } from "../lib/kinds";
import { colors, fonts, formatScore, shadow, text, tiltFor } from "../theme";
import { Avatar, Button, Icon, PressableScale, Segmented, StickIn, useWide } from "../components/ui";
import { RoundSticker, ScoreSticker } from "../components/Sticker";
import SpotBottomSheet from "../components/SpotBottomSheet";
import RestaurantSheet from "../components/RestaurantSheet";
import PlaceSheet from "../components/PlaceSheet";
import Wordmark from "../components/Wordmark";
import AddSpotModal from "../components/AddSpotModal";
import RestaurantStylesModal from "../components/RestaurantStylesModal";

const DAKAR = { latitude: 14.7167, longitude: -17.4677, latitudeDelta: 0.08, longitudeDelta: 0.08 };

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "top", label: "8 et plus" },
  { key: "recent", label: "Récents" },
  { key: "trend", label: "Tendance" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

// Filtre par formule, propre aux restos. « Fast-food » vient de la cuisine du resto, les autres de ses formules.
type StyleFilter = "fast-food" | RestoStyle;
const STYLE_FILTERS: { key: StyleFilter; label: string; icon: IconName }[] = [
  { key: "fast-food", label: "Fast-food", icon: "hamburger" },
  ...RESTO_STYLES.map((key) => ({ key, label: styleLabels[key], icon: styleIcon[key] })),
];

function matchesStyle(spot: Spot, style: StyleFilter): boolean {
  if (style === "fast-food") return cuisineOf(spot) === "fast-food";
  return !!spot.restaurants?.styles?.includes(style);
}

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

// Un lieu sur la carte : l'icône de son univers, et sa note en badge (meilleur plat d'un resto, moyenne des avis sinon).
function RestaurantPin({ group, selected, trending, onPress }: { group: RestaurantGroup; selected: boolean; trending: boolean; onPress: () => void }) {
  const { best, restaurant } = group;
  const count = group.spots.length;
  const kind = kindOf(best);
  const score = group.score;

  // Android snapshots a custom marker into a bitmap: track the view only while it changes.
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, [selected, score, count, trending]);

  return (
    <Marker
      coordinate={{ latitude: restaurant.lat, longitude: restaurant.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 999 : Math.round(score * 10) + (trending ? 100 : 0)}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={(trending ? "Tendance. " : "") + (kind !== "resto"
        ? `${restaurant.name}, ${formatScore(score)} sur 10, ${KINDS[kind].count(count)}`
        : count > 1
          ? `${restaurant.name}, ${count} plats notés, meilleur : ${best.dish_name} ${formatScore(score)} sur 10`
          : `${restaurant.name}, ${best.dish_name} ${formatScore(score)} sur 10`)}
    >
      <View style={styles.pin}>
        <RoundSticker
          // Un resto porte l'icône de sa cuisine ; un club ou une activité, celle de son type.
          icon={placeIcon(best)}
          fill={selected ? colors.leaf : colors.ink}
          ink={colors.white}
          size={selected ? 52 : 46}
          // Le lieu sélectionné se détache par un bord sombre, sa note pouvant être du même vert que lui.
          edge={selected ? colors.ink : colors.white}
        />
        <ScoreSticker score={score} width={44} tilt={tiltFor(group.key)} style={styles.pinScore} />
        {trending ? (
          <View style={[styles.pinTrend, shadow]}>
            <Icon name="fire" size={14} color={colors.banana} />
          </View>
        ) : null}
        {count > 1 ? (
          <View style={[styles.pinCount, shadow]}>
            <Text allowFontScaling={false} style={styles.pinCountText}>{count > 99 ? "99+" : count}</Text>
          </View>
        ) : null}
      </View>
    </Marker>
  );
}

// Un lieu que personne n'a encore noté : un petit disque clair, sans badge, qui laisse la vedette aux lieux notés.
function PlacePin({ place, selected, onPress }: { place: Restaurant; selected: boolean; onPress: () => void }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, [selected]);

  return (
    <Marker
      coordinate={{ latitude: place.lat, longitude: place.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 999 : 1}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={`${place.name}, pas encore noté`}
    >
      <View style={styles.placePad}>
        <RoundSticker
          icon={iconOfPlace(place)}
          fill={selected ? colors.leaf : colors.white}
          ink={selected ? colors.white : colors.ink}
          size={selected ? 44 : 34}
          edge={selected ? colors.ink : colors.inkMuted}
        />
      </View>
    </Marker>
  );
}

// ---------- Regroupement des lieux trop proches à l'écran ----------

/** Ce que la carte pose : un lieu noté (avec ses notes) ou un lieu qui attend sa première note. */
interface MapItem {
  key: string;
  lat: number;
  lng: number;
  /** -1 tant que le lieu n'a pas de note : les lieux notés servent d'ancre en premier. */
  score: number;
  group?: RestaurantGroup;
  place?: Restaurant;
}

interface Cluster {
  key: string;
  lat: number;
  lng: number;
  items: MapItem[];
}

/** Distance à l'écran, en points, sous laquelle deux lieux se fondent en un seul marqueur. */
const CLUSTER_RADIUS = 68;
/** Les lieux pas encore notés n'apparaissent qu'à l'échelle d'un quartier : de plus loin, la carte reste celle des bons plans. */
const UNRATED_MAX_DELTA = 0.012;
/** En dessous de cette largeur de carte (en degrés), on ne regroupe plus : chaque lieu reste touchable. */
const CLUSTER_MIN_DELTA = 0.006;

/**
 * Fond les lieux qui se chevaucheraient au zoom courant. Les mieux notés servent d'ancre,
 * et le lieu ouvert (`keepKey`) reste toujours seul pour ne pas disparaître sous sa fiche.
 */
function clusterItems(all: MapItem[], region: Region, size: { width: number; height: number }, keepKey: string | null): Cluster[] {
  // Hors de l'écran (avec une marge), rien n'est posé : la carte reste fluide avec un millier de lieux.
  const padLat = region.latitudeDelta * 0.75;
  const padLng = region.longitudeDelta * 0.75;
  const items = all.filter(i => i.key === keepKey
    || (Math.abs(i.lat - region.latitude) < padLat && Math.abs(i.lng - region.longitude) < padLng));

  const single = (i: MapItem): Cluster => ({ key: i.key, lat: i.lat, lng: i.lng, items: [i] });
  if (!size.width || !size.height || region.longitudeDelta < CLUSTER_MIN_DELTA) return items.map(single);

  const perLng = size.width / region.longitudeDelta;
  const perLat = size.height / region.latitudeDelta;
  const anchors: { x: number; y: number; locked: boolean; items: MapItem[] }[] = [];
  for (const i of [...items].sort((a, b) => b.score - a.score)) {
    const x = i.lng * perLng;
    const y = i.lat * perLat;
    const locked = i.key === keepKey;
    const near = locked ? undefined : anchors.find(a => !a.locked && Math.hypot(a.x - x, a.y - y) < CLUSTER_RADIUS);
    if (near) near.items.push(i); else anchors.push({ x, y, locked, items: [i] });
  }
  return anchors.map(a => a.items.length === 1 ? single(a.items[0]) : {
    key: `cluster:${a.items[0].key}:${a.items.length}`,
    lat: a.items.reduce((sum, i) => sum + i.lat, 0) / a.items.length,
    lng: a.items.reduce((sum, i) => sum + i.lng, 0) / a.items.length,
    items: a.items,
  });
}

// Plusieurs lieux trop proches pour être distingués : un seul marqueur clair avec leur nombre. Le toucher zoome dessus.
function ClusterPin({ cluster, kind, onPress }: { cluster: Cluster; kind: PlaceKind; onPress: () => void }) {
  const count = cluster.items.length;
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setTracks(false), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <Marker
      coordinate={{ latitude: cluster.lat, longitude: cluster.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={500}
      tracksViewChanges={tracks}
      onPress={onPress}
      accessibilityLabel={`${count} lieux proches. Toucher pour zoomer.`}
    >
      <View style={styles.clusterPad}>
        <View style={[styles.cluster, shadow]}>
          <Icon name={KINDS[kind].icon} size={18} color={colors.ink} />
          <Text allowFontScaling={false} style={styles.clusterText}>{count > 99 ? "99+" : count}</Text>
        </View>
      </View>
    </Marker>
  );
}

interface Props {
  /** L'univers affiché : la carte reste en place, seuls les autocollants changent. */
  kind: PlaceKind;
  onOpenProfile: () => void;
}

export default function MapScreen({ kind, onOpenProfile }: Props) {
  const { spots, places, loading, fetchSpots } = useSpotsStore();
  const { profile } = useAuthStore();
  const info = KINDS[kind];
  const [pickedSpot, setSelectedSpot] = useState<Spot | null>(null);
  // Relu dans le store : la fiche ouverte suit les modifications du lieu (formules).
  const selectedSpot = pickedSpot ? spots.find(s => s.id === pickedSpot.id) ?? pickedSpot : null;
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? spots.find(s => s.restaurants?.id === editingId)?.restaurants ?? places.find(p => p.id === editingId) ?? null : null;
  const editStyles = (restaurant: Restaurant) => setEditingId(restaurant.id);
  const [selectedRestaurantKey, setSelectedRestaurantKey] = useState<string | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  // Le lieu que l'on s'apprête à noter depuis sa fiche.
  const [ratePlace, setRatePlace] = useState<Restaurant | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [styleFilter, setStyleFilter] = useState<StyleFilter | null>(null);
  const activeStyle = kind === "resto" ? styleFilter : null;
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const [addOpen, setAddOpen] = useState(false);
  const [pendingLatLng, setPendingLatLng] = useState<{ latitude: number; longitude: number } | null>(null);
  const [toast, setToast] = useState<{ key: number; amount: number; leveledUp: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(DAKAR);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });

  useEffect(() => { fetchSpots(); }, []);
  // Changer d'univers referme la fiche ouverte : elle appartenait à l'autre.
  useEffect(() => { setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(null); }, [kind]);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const showXPToast = (amount: number, leveledUp: boolean) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ key: Date.now(), amount, leveledUp });
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  const inKind = spots.filter(s => kindOf(s) === kind);
  const trending = useMemo(() => trendingKeys(inKind), [spots, kind]);
  const filtered = inKind.filter(s => {
    if (activeStyle && !matchesStyle(s, activeStyle)) return false;
    if (filter === "top") return s.score >= 8;
    if (filter === "trend") return trending.has(restaurantKeyOf(s));
    if (filter === "recent") return Date.now() - new Date(s.created_at).getTime() < 7 * 86400000;
    return true;
  });
  const groups = groupByRestaurant(filtered);
  const openGroup = selectedRestaurantKey ? groups.find(g => g.key === selectedRestaurantKey) : undefined;
  // Les lieux sans note ne passent ni « 8 et plus » ni « Cette semaine » : ils n'apparaissent que sous « Tous », et de près.
  const showUnrated = filter === "all" && region.longitudeDelta < UNRATED_MAX_DELTA;
  const unrated = useMemo(() => {
    if (!showUnrated) return [];
    const rated = new Set(spots.map(s => s.restaurant_id).filter(Boolean));
    return places.filter(p => (p.kind ?? "resto") === kind && !rated.has(p.id) && (!activeStyle
      || (activeStyle === "fast-food" ? p.cuisine_type === "fast-food" : !!p.styles?.includes(activeStyle))));
  }, [spots, places, kind, showUnrated, activeStyle]);
  const selectedPlace = selectedPlaceId ? unrated.find(p => p.id === selectedPlaceId) ?? null : null;
  const activeKey = selectedSpot ? restaurantKeyOf(selectedSpot) : selectedRestaurantKey ?? selectedPlace?.id ?? null;
  const sheetOpen = !!selectedSpot || !!openGroup || !!selectedPlace;
  const clusters = useMemo(() => clusterItems([
    ...groups.map((g): MapItem => ({ key: g.key, lat: g.restaurant.lat, lng: g.restaurant.lng, score: g.score, group: g })),
    ...unrated.map((p): MapItem => ({ key: p.id, lat: p.lat, lng: p.lng, score: -1, place: p })),
  ], region, mapSize, activeKey), [spots, unrated, kind, filter, activeStyle, region, mapSize, activeKey]);

  // Zoome pour séparer les lieux d'un regroupement, avec de la marge autour.
  const openCluster = (cluster: Cluster) => {
    const lats = cluster.items.map(i => i.lat);
    const lngs = cluster.items.map(i => i.lng);
    const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
    const delta = Math.max(span * 2.4, CLUSTER_MIN_DELTA * 0.8);
    mapRef.current?.animateToRegion({
      latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
      longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2,
      latitudeDelta: delta,
      longitudeDelta: delta,
    }, 350);
  };

  const closeAll = () => { setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(null); };

  const openRestaurant = (group: RestaurantGroup) => {
    setSelectedPlaceId(null);
    if (group.spots.length === 1) {
      setSelectedRestaurantKey(null);
      setSelectedSpot(group.best);
    } else {
      setSelectedSpot(null);
      setSelectedRestaurantKey(group.key);
    }
  };

  const hasPlaces = places.some(p => (p.kind ?? "resto") === kind);
  const notice = loading && inKind.length === 0
    ? info.map.loading
    : filtered.length === 0 && !showUnrated
      // Rien de noté, mais des lieux attendent leur première note : on dit comment les faire apparaître.
      ? (filter === "all" && !activeStyle ? (hasPlaces ? "Zoome sur un quartier pour voir les lieux à noter." : info.map.empty) : info.map.emptyFilter)
      : null;

  return (
    <View style={styles.container} onLayout={(e) => setMapSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <MapView
        ref={mapRef}
        onRegionChangeComplete={setRegion}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={DAKAR}
        userInterfaceStyle="light"
        mapType={Platform.OS === "ios" ? "mutedStandard" : "standard"}
        customMapStyle={MAP_STYLE}
        showsPointsOfInterests={false}
        showsCompass={false}
        toolbarEnabled={false}
        showsUserLocation
        onPress={(e) => {
          if (e.nativeEvent.action === "marker-press") return;
          if (sheetOpen) closeAll();
        }}
        onLongPress={(e) => {
          setPendingLatLng(e.nativeEvent.coordinate);
          setAddOpen(true);
        }}
      >
        {clusters.map(cluster => {
          if (cluster.items.length > 1) {
            return <ClusterPin key={cluster.key} cluster={cluster} kind={kind} onPress={() => openCluster(cluster)} />;
          }
          const { group, place } = cluster.items[0];
          if (!group) {
            if (!place) return null;
            return (
              <PlacePin
                key={place.id}
                place={place}
                selected={activeKey === place.id}
                onPress={() => { setSelectedSpot(null); setSelectedRestaurantKey(null); setSelectedPlaceId(place.id); }}
              />
            );
          }
          return (
            <RestaurantPin
              key={group.key}
              group={group}
              selected={activeKey === group.key}
              trending={trending.has(group.key)}
              onPress={() => openRestaurant(group)}
            />
          );
        })}
      </MapView>

      <View style={[styles.top, wide && styles.topWide, { paddingTop: insets.top + (wide ? 16 : 8) }]} pointerEvents="box-none">
        <View style={styles.topRow} pointerEvents="box-none">
          <Wordmark size={34} />
          {profile ? (
            <PressableScale
              onPress={onOpenProfile}
              accessibilityLabel={`Mon profil et le classement, ${profile.xp} points d'expérience`}
              style={styles.me}
            >
              <View style={[styles.xpChip, shadow]}>
                <Icon name="lightning-bolt" size={16} color={colors.bananaInk} />
                <Text style={styles.xpChipText}>{profile.xp} XP</Text>
              </View>
              <View style={[styles.meAvatar, shadow]}>
                <Avatar name={profile.username} size={40} />
              </View>
            </PressableScale>
          ) : null}
        </View>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} floating />
        {kind === "resto" ? (
          <ScrollView
            // À la souris, une rangée qui défile ne se devine pas : sur grand écran, les filtres passent à la ligne.
            horizontal={!wide}
            scrollEnabled={!wide}
            showsHorizontalScrollIndicator={false}
            style={styles.styleScroll}
            contentContainerStyle={[styles.styleRow, wide && styles.styleRowWide]}
            accessibilityLabel="Filtrer par formule"
          >
            {STYLE_FILTERS.map((f) => {
              const active = activeStyle === f.key;
              return (
                <PressableScale
                  key={f.key}
                  onPress={() => setStyleFilter(active ? null : f.key)}
                  accessibilityLabel={active ? `${f.label}, filtre actif. Toucher pour l'enlever.` : `Filtrer : ${f.label}`}
                  selected={active}
                  style={[styles.styleChip, shadow, active && styles.styleChipActive]}
                >
                  <Icon name={f.icon} size={18} color={active ? colors.white : colors.ink} />
                  <Text style={[styles.styleLabel, active && { color: colors.white }]}>{f.label}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        ) : null}
        {notice ? (
          <View style={[styles.notice, shadow]}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
      </View>

      {!sheetOpen && (
        <View style={styles.cta} pointerEvents="box-none">
          <Button
            label={info.cta}
            icon="plus"
            onPress={() => { setPendingLatLng(null); setAddOpen(true); }}
            style={shadow}
          />
        </View>
      )}

      {selectedSpot ? (
        <SpotBottomSheet
          key={selectedSpot.id}
          spot={selectedSpot}
          onClose={closeAll}
          onBack={openGroup ? () => setSelectedSpot(null) : undefined}
          onEditStyles={editStyles}
          trending={trending.has(restaurantKeyOf(selectedSpot))}
        />
      ) : openGroup ? (
        <RestaurantSheet group={openGroup} onSelectSpot={setSelectedSpot} onEditStyles={editStyles} trending={trending.has(openGroup.key)} onClose={closeAll} />
      ) : selectedPlace ? (
        <PlaceSheet
          key={selectedPlace.id}
          place={selectedPlace}
          onRate={(place) => { setSelectedPlaceId(null); setRatePlace(place); setPendingLatLng(null); setAddOpen(true); }}
          onClose={closeAll}
        />
      ) : null}

      <AddSpotModal
        kind={kind}
        visible={addOpen}
        onClose={() => { setAddOpen(false); setRatePlace(null); }}
        initialCoord={pendingLatLng}
        initialPlace={ratePlace}
        onXPGain={showXPToast}
      />

      <RestaurantStylesModal restaurant={editing} onClose={() => setEditingId(null)} />

      {toast && (
        <Animated.View
          key={toast.key}
          exiting={FadeOut.duration(180)}
          style={[styles.toastWrap, { top: insets.top + (kind === "resto" ? 184 : 124) }]}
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
  // De la place autour pour que le badge, son inclinaison et les ombres ne soient pas coupés par le bitmap du marqueur.
  pin: { paddingTop: 6, paddingLeft: 6, paddingRight: 26, paddingBottom: 18 },
  // Le badge de note mord sur le bas droit de l'icône, comme une étiquette collée dessus.
  pinScore: { position: "absolute", right: 2, bottom: 2 },
  pinTrend: { position: "absolute", top: 0, left: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.ink, borderWidth: 2, borderColor: colors.white, alignItems: "center", justifyContent: "center" },
  // Le compteur de notes, en haut à droite de l'icône : blanc pour se détacher de la pastille sombre.
  pinCount: { position: "absolute", top: 0, left: 38, minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  pinCountText: { fontFamily: fonts.displayBold, fontSize: 14, lineHeight: 16, color: colors.ink, fontVariant: ["tabular-nums"] },
  // La rangée déborde jusqu'aux bords de l'écran pour défiler sous le pouce ; le padding vertical laisse vivre les ombres.
  styleScroll: { marginHorizontal: -16, marginVertical: -6, flexGrow: 0 },
  styleRow: { paddingHorizontal: 16, paddingVertical: 6, gap: 8 },
  styleRowWide: { flexDirection: "row", flexWrap: "wrap" },
  styleChip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface },
  styleChipActive: { backgroundColor: colors.ink },
  styleLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  clusterPad: { padding: 8 },
  placePad: { padding: 6 },
  cluster: { flexDirection: "row", alignItems: "center", gap: 5, height: 44, minWidth: 64, paddingHorizontal: 12, borderRadius: 22, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.ink, justifyContent: "center" },
  clusterText: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: colors.ink, fontVariant: ["tabular-nums"] },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 16, gap: 12 },
  // Écran large : les commandes tiennent dans une colonne à gauche au lieu de s'étirer sur toute la carte.
  topWide: { right: undefined, width: 452 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  me: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  meAvatar: { borderRadius: 22, borderWidth: 2, borderColor: colors.white },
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
