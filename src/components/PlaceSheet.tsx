import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Restaurant } from "../types";
import type { Destination } from "../lib/directions";
import { iconOfPlace, KINDS, typeLabelOfPlace } from "../lib/kinds";
import { OSM_ATTRIBUTION } from "../lib/osm";
import { colors, fonts, text } from "../theme";
import { Button, Icon, IconButton } from "./ui";
import DirectionsLink from "./DirectionsLink";
import Sheet from "./Sheet";

interface Props {
  place: Restaurant;
  /** Ouvre l'ajout d'une note sur ce lieu. */
  onRate: (place: Restaurant) => void;
  /** Ouvre le choix d'itinéraire vers le lieu. */
  onDirections: (to: Destination) => void;
  onClose: () => void;
}

/** La fiche d'un lieu qui n'a encore aucune note : ce qu'on sait de lui, et l'invitation à être le premier. */
export default function PlaceSheet({ place, onRate, onDirections, onClose }: Props) {
  const info = KINDS[place.kind ?? "resto"];
  const details = [typeLabelOfPlace(place), place.address].filter(Boolean).join(" · ");

  return (
    <Sheet
      onClose={onClose}
      header={(close) => (
        <View style={styles.header}>
          <View style={styles.icon}>
            <Icon name={iconOfPlace(place)} size={26} color={colors.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} accessibilityRole="header">{place.name}</Text>
            {details ? <Text style={text.small}>{details}</Text> : null}
          </View>
          <IconButton name="close" label="Fermer" onPress={close} />
        </View>
      )}
    >
      <Text style={[text.body, { color: colors.inkSoft }]}>
        Personne ne l'a encore noté. La première note rapporte 150 XP.
      </Text>
      <DirectionsLink name={place.name} onPress={() => onDirections({ name: place.name, address: place.address, lat: place.lat, lng: place.lng })} style={styles.route} />
      <Button label={info.cta} icon="plus" onPress={() => onRate(place)} style={styles.cta} />
      {place.osm_id != null ? <Text style={styles.attribution}>{OSM_ATTRIBUTION}</Text> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 6 },
  icon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.sunk, alignItems: "center", justifyContent: "center" },
  name: { ...text.title, fontSize: 30, lineHeight: 31, marginBottom: 4 },
  route: { marginTop: 6 },
  cta: { marginTop: 8 },
  attribution: { fontFamily: fonts.body, fontSize: 13, color: colors.inkMuted, marginTop: 16 },
});
