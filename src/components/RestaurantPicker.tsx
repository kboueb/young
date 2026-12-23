import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { categoryLabels, cuisineLabels, type PlaceKind, type Restaurant } from "../types";
import { KINDS, typeLabelOfPlace } from "../lib/kinds";
import type { RestaurantChoice } from "../stores/useSpotsStore";
import { distanceMeters } from "../lib/geo";
import { formatDistance, OSM_ATTRIBUTION, searchByName, searchNearby, type OsmPlace } from "../lib/osm";
import { colors, fonts, text } from "../theme";
import { Field, Icon, PressableScale } from "./ui";

interface Props {
  /** L'univers dans lequel on cherche un lieu. */
  kind: PlaceKind;
  origin: { lat: number; lng: number };
  /** Libellé lisible de `origin` (« Rue Moussé Diop, Dakar »), vide pendant la recherche. */
  originLabel: string;
  locating: boolean;
  onLocate: () => void;
  /** Lieux de cet univers déjà présents dans l'app, avec leur nombre de notes. */
  known: { restaurant: Restaurant; count: number }[];
  value: RestaurantChoice | null;
  onChange: (choice: RestaurantChoice | null) => void;
}

type Row =
  | { kind: "existing"; key: string; restaurant: Restaurant; count: number; distance: number }
  | { kind: "osm"; key: string; place: OsmPlace };

function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function choiceKey(c: RestaurantChoice | null): string | null {
  if (!c) return null;
  if (c.kind === "existing") return `existing:${c.restaurant.id}`;
  if (c.kind === "osm") return `osm:${c.place.osm_type}:${c.place.osm_id}`;
  return "manual";
}

export default function RestaurantPicker({ kind, origin, originLabel, locating, onLocate, known, value, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [osmResults, setOsmResults] = useState<OsmPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [manualName, setManualName] = useState(value?.kind === "manual" ? value.name : "");
  const q = normalize(query);
  const info = KINDS[kind];
  const copy = info.picker;

  // OpenStreetMap : autour de la position sans recherche, par nom sinon (après une courte pause de frappe).
  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      setSearching(true);
      setFailed(false);
      try {
        const places = q.length >= 2
          ? await searchByName(kind, query.trim(), origin.lat, origin.lng, controller.signal)
          : await searchNearby(kind, origin.lat, origin.lng, info.radius, controller.signal);
        setOsmResults(places);
      } catch {
        if (!controller.signal.aborted) { setOsmResults([]); setFailed(true); }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    };
    const t = setTimeout(run, q.length >= 2 ? 350 : 0);
    return () => { clearTimeout(t); controller.abort(); };
  }, [kind, q, origin.lat, origin.lng]);

  // Les lieux déjà notés dans l'app passent en premier ; un lieu OSM déjà importé n'apparaît qu'une fois.
  const rows = useMemo<Row[]>(() => {
    const knownRows: Row[] = known
      .map(({ restaurant, count }) => ({
        kind: "existing" as const,
        key: `existing:${restaurant.id}`,
        restaurant,
        count,
        distance: distanceMeters(origin.lat, origin.lng, restaurant.lat, restaurant.lng),
      }))
      .filter((r) => (q.length >= 2 ? normalize(r.restaurant.name).includes(q) : r.distance <= info.radius))
      .sort((a, b) => a.distance - b.distance);
    const importedOsm = new Set(
      known.filter((k) => k.restaurant.osm_id != null).map((k) => `${k.restaurant.osm_type}:${k.restaurant.osm_id}`),
    );
    const osmRows: Row[] = osmResults
      .filter((p) => !importedOsm.has(`${p.osm_type}:${p.osm_id}`))
      .map((p) => ({ kind: "osm" as const, key: `osm:${p.osm_type}:${p.osm_id}`, place: p }));
    return [...knownRows, ...osmRows];
  }, [known, osmResults, q, origin.lat, origin.lng, info.radius]);

  const selectedKey = choiceKey(value);
  const manual = value?.kind === "manual";

  const selectRow = (row: Row) => {
    onChange(row.kind === "existing" ? { kind: "existing", restaurant: row.restaurant } : { kind: "osm", place: row.place });
  };

  const selectManual = (name: string) => {
    setManualName(name);
    onChange({ kind: "manual", name, lat: origin.lat, lng: origin.lng, address: originLabel || null });
  };

  return (
    <View style={styles.wrap}>
      <Field
        label={copy.field}
        value={query}
        onChangeText={setQuery}
        placeholder="Chercher par nom"
        autoCorrect={false}
        returnKeyType="search"
      />

      <PressableScale style={styles.origin} onPress={onLocate} accessibilityRole="button" accessibilityLabel="Chercher autour de ma position">
        <Icon name="crosshairs-gps" size={18} color={colors.leaf} />
        <Text style={styles.originText} numberOfLines={1}>
          {locating ? "Localisation…" : originLabel ? `Autour de ${originLabel}` : "Autour de ma position"}
        </Text>
      </PressableScale>

      <View accessibilityRole="radiogroup" accessibilityLabel={copy.listLabel}>
        {rows.map((row, i) => (
          <ResultRow key={row.key} kind={kind} row={row} first={i === 0} selected={selectedKey === row.key} onPress={() => selectRow(row)} />
        ))}
      </View>

      {searching ? (
        <View style={styles.status}>
          <ActivityIndicator color={colors.inkSoft} />
          <Text style={text.small}>{q.length >= 2 ? "Recherche…" : copy.searchingNearby}</Text>
        </View>
      ) : rows.length === 0 ? (
        <Text style={[text.small, styles.statusText]}>
          {failed
            ? q.length >= 2
              ? "La recherche n'a pas abouti. Vérifie ta connexion, ou ajoute le lieu ci-dessous."
              : copy.failedNearby
            : q.length >= 2
              ? copy.emptyQuery(query.trim())
              : copy.emptyNearby}
        </Text>
      ) : null}

      <PressableScale
        style={[styles.manual, manual && styles.rowSelected]}
        onPress={() => selectManual(manualName || query.trim())}
        accessibilityRole="radio"
        selected={manual}
        accessibilityLabel={`${copy.notListed} : l'ajouter`}
      >
        <Icon name="plus" size={20} color={manual ? colors.leaf : colors.ink} />
        <Text style={styles.manualText}>{copy.notListed}</Text>
      </PressableScale>

      {manual ? (
        <View style={styles.manualForm}>
          <Field label={copy.manualLabel} value={manualName} onChangeText={selectManual} placeholder={copy.manualPlaceholder} autoFocus />
          <Text style={text.small}>
            Le lieu sera placé à ta position{originLabel ? ` : ${originLabel}` : ""}. Fais un appui long sur la carte pour le placer ailleurs.
          </Text>
        </View>
      ) : null}

      <Text style={styles.attribution}>{OSM_ATTRIBUTION}</Text>
    </View>
  );
}

function ResultRow({ kind, row, first, selected, onPress }: { kind: PlaceKind; row: Row; first: boolean; selected: boolean; onPress: () => void }) {
  const name = row.kind === "existing" ? row.restaurant.name : row.place.name;
  const address = row.kind === "existing" ? row.restaurant.address : row.place.address;
  const distance = formatDistance(row.kind === "existing" ? row.distance : row.place.distance);
  // L'étoile signale un lieu qui a déjà au moins une note.
  const noted = row.kind === "existing" && row.count > 0;
  const type = row.kind === "existing"
    ? typeLabelOfPlace(row.restaurant)
    : row.place.cuisine ? cuisineLabels[row.place.cuisine] : row.place.category ? categoryLabels[row.place.category] : null;
  // Deux lieux du même nom se distinguent par leur type, leur rue et leur quartier ; la distance reste lisible à droite.
  const detail = [noted ? KINDS[kind].count(row.count) : null, type, address].filter(Boolean).join(" · ");

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="radio"
      selected={selected}
      accessibilityLabel={[name, detail, distance].filter(Boolean).join(", ")}
      style={[styles.row, !first && styles.rowDivider, selected && styles.rowSelected]}
    >
      <View style={[styles.rowIcon, noted && styles.rowIconKnown]}>
        <Icon name={noted ? "star-four-points" : KINDS[kind].icon} size={18} color={noted ? colors.bananaInk : colors.inkSoft} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={text.bodyStrong} numberOfLines={1}>{name}</Text>
        {detail ? <Text style={text.small} numberOfLines={2}>{detail}</Text> : null}
      </View>
      <Text style={[text.small, styles.distance]}>{distance}</Text>
      {selected ? <Icon name="check-circle" size={22} color={colors.leaf} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  origin: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, alignSelf: "flex-start", maxWidth: "100%", paddingRight: 8 },
  originText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.leaf, flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.line, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  rowSelected: { backgroundColor: colors.leafTint, borderTopColor: "transparent", borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  rowIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.sunk, alignItems: "center", justifyContent: "center" },
  distance: { fontVariant: ["tabular-nums"], color: colors.inkMuted },
  rowIconKnown: { backgroundColor: colors.banana },
  status: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  statusText: { paddingVertical: 4 },
  manual: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, borderStyle: "dashed" },
  manualText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  manualForm: { gap: 8 },
  attribution: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
});
