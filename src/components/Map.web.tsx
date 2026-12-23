// La carte du web : MapLibre et les tuiles d'OpenStreetMap, derrière la même interface que react-native-maps
// (seulement ce dont MapScreen se sert), pour que l'écran reste le même sur téléphone et dans le navigateur.
import React, { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { View, type StyleProp, type ViewStyle } from "react-native";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export interface Region {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface LatLng { latitude: number; longitude: number }
interface MapEvent { nativeEvent: { coordinate: LatLng; action?: string } }

export const PROVIDER_DEFAULT = undefined;

// Fond clair et discret, servi sans clé : les autocollants portent la couleur.
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const LONG_PRESS_MS = 550;

const MapContext = createContext<maplibregl.Map | null>(null);

const boundsOf = (r: Region): [[number, number], [number, number]] => [
  [r.longitude - r.longitudeDelta / 2, r.latitude - r.latitudeDelta / 2],
  [r.longitude + r.longitudeDelta / 2, r.latitude + r.latitudeDelta / 2],
];

interface MapViewProps {
  initialRegion: Region;
  style?: StyleProp<ViewStyle>;
  onRegionChangeComplete?: (region: Region) => void;
  onPress?: (e: MapEvent) => void;
  onLongPress?: (e: MapEvent) => void;
  children?: React.ReactNode;
  // Réglages propres aux cartes natives, sans effet ici.
  [nativeOnly: string]: any;
}

export interface MapViewHandle {
  animateToRegion: (region: Region, duration?: number) => void;
}

const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(
  { initialRegion, style, onRegionChangeComplete, onPress, onLongPress, children },
  ref,
) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  // Les rappels changent à chaque rendu : la carte, créée une fois, lit toujours les derniers.
  const handlers = useRef({ onRegionChangeComplete, onPress, onLongPress });
  handlers.current = { onRegionChangeComplete, onPress, onLongPress };

  useEffect(() => {
    if (!container.current) return;
    const m = new maplibregl.Map({
      container: container.current,
      style: STYLE_URL,
      bounds: boundsOf(initialRegion),
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    m.touchZoomRotate.disableRotation();

    // Le fond gris du style d'origine prend les teintes de l'app : terre vert pâle, eau bleu clair, comme sur téléphone.
    m.once("styledata", () => {
      for (const layer of m.getStyle().layers ?? []) {
        try {
          if (layer.type === "background") m.setPaintProperty(layer.id, "background-color", "#EDF2E8");
          else if (layer.type === "fill" && /water/.test(layer.id)) m.setPaintProperty(layer.id, "fill-color", "#BDE0F3");
          else if (layer.type === "fill" && /park|wood|green|grass/.test(layer.id)) m.setPaintProperty(layer.id, "fill-color", "#DDEAD3");
        } catch { /* une couche que le style ne laisse pas repeindre : on garde sa couleur */ }
      }
    });

    const report = () => {
      const b = m.getBounds();
      const c = m.getCenter();
      handlers.current.onRegionChangeComplete?.({
        latitude: c.lat,
        longitude: c.lng,
        latitudeDelta: b.getNorth() - b.getSouth(),
        longitudeDelta: b.getEast() - b.getWest(),
      });
    };
    m.on("moveend", report);
    m.on("load", report);
    // La mention des sources s'ouvre dépliée et recouvrirait le bouton du bas : on la replie, elle reste à un toucher.
    m.once("load", () => {
      const attribution = container.current?.querySelector(".maplibregl-ctrl-attrib");
      attribution?.classList.remove("maplibregl-compact-show");
      attribution?.removeAttribute("open");
    });

    const eventAt = (lngLat: maplibregl.LngLat): MapEvent => ({ nativeEvent: { coordinate: { latitude: lngLat.lat, longitude: lngLat.lng } } });
    m.on("click", (e) => handlers.current.onPress?.(eventAt(e.lngLat)));
    // Appui long : clic droit à la souris, doigt posé sans bouger au toucher.
    m.on("contextmenu", (e) => { e.preventDefault(); handlers.current.onLongPress?.(eventAt(e.lngLat)); });
    let timer: ReturnType<typeof setTimeout> | null = null;
    const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
    m.on("touchstart", (e) => {
      cancel();
      if (e.points.length !== 1) return;
      const at = e.lngLat;
      timer = setTimeout(() => { timer = null; handlers.current.onLongPress?.(eventAt(at)); }, LONG_PRESS_MS);
    });
    m.on("touchmove", cancel);
    m.on("touchend", cancel);
    m.on("touchcancel", cancel);

    setMap(m);
    return () => { cancel(); m.remove(); setMap(null); };
    // La carte n'est créée qu'une fois : la région de départ ne la recrée pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration = 350) => map?.fitBounds(boundsOf(region), { duration }),
  }), [map]);

  return (
    <View style={style}>
      <div ref={container} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      {map ? <MapContext.Provider value={map}>{children}</MapContext.Provider> : null}
    </View>
  );
});

export default MapView;

interface MarkerProps {
  coordinate: LatLng;
  zIndex?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  children?: React.ReactNode;
  [nativeOnly: string]: any;
}

/** Un marqueur dont le contenu est un composant de l'app, centré sur sa position. */
export function Marker({ coordinate, zIndex, onPress, accessibilityLabel, children }: MarkerProps) {
  const map = useContext(MapContext);
  const [element] = useState(() => {
    const el = document.createElement("div");
    el.style.cursor = "pointer";
    el.style.touchAction = "manipulation";
    return el;
  });
  const marker = useRef<maplibregl.Marker | null>(null);
  const press = useRef(onPress);
  press.current = onPress;

  useEffect(() => {
    if (!map) return;
    const m = new maplibregl.Marker({ element, anchor: "center" }).setLngLat([coordinate.longitude, coordinate.latitude]).addTo(map);
    marker.current = m;
    // Écoute directe : arrêter l'événement ici évite que la carte y voie aussi un toucher sur elle-même.
    const onClick = (e: MouseEvent) => { e.stopPropagation(); press.current?.(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press.current?.(); } };
    const swallow = (e: Event) => e.stopPropagation();
    element.addEventListener("click", onClick);
    element.addEventListener("keydown", onKey);
    element.addEventListener("contextmenu", swallow);
    element.addEventListener("touchstart", swallow, { passive: true });
    return () => {
      element.removeEventListener("click", onClick);
      element.removeEventListener("keydown", onKey);
      element.removeEventListener("contextmenu", swallow);
      element.removeEventListener("touchstart", swallow);
      m.remove();
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, element]);

  useEffect(() => {
    marker.current?.setLngLat([coordinate.longitude, coordinate.latitude]);
  }, [coordinate.latitude, coordinate.longitude]);

  useEffect(() => {
    element.style.zIndex = String(zIndex ?? 0);
    element.setAttribute("role", "button");
    element.tabIndex = 0;
    if (accessibilityLabel) element.setAttribute("aria-label", accessibilityLabel);
  }, [element, zIndex, accessibilityLabel]);

  return createPortal(children, element);
}

interface PolylineProps {
  coordinates: LatLng[];
  strokeColor?: string;
  strokeWidth?: number;
  [nativeOnly: string]: any;
}

let lineSeq = 0;

/** Un tracé sur la carte, bordé de blanc pour rester lisible au-dessus des rues. */
export function Polyline({ coordinates, strokeColor = "#128247", strokeWidth = 5 }: PolylineProps) {
  const map = useContext(MapContext);
  const [id] = useState(() => `line-${++lineSeq}`);

  useEffect(() => {
    if (!map) return;
    const edge = `${id}-edge`;
    const add = () => {
      if (map.getSource(id)) return;
      map.addSource(id, {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coordinates.map((c) => [c.longitude, c.latitude]) } },
      });
      const layout = { "line-cap": "round", "line-join": "round" } as const;
      map.addLayer({ id: edge, type: "line", source: id, layout, paint: { "line-color": "#FFFFFF", "line-width": strokeWidth + 4 } });
      map.addLayer({ id, type: "line", source: id, layout, paint: { "line-color": strokeColor, "line-width": strokeWidth } });
    };
    // Le style peut encore être en chargement : on attend alors que la carte soit au repos.
    if (map.isStyleLoaded()) add(); else map.once("idle", add);
    return () => {
      map.off("idle", add);
      try {
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getLayer(edge)) map.removeLayer(edge);
        if (map.getSource(id)) map.removeSource(id);
      } catch { /* la carte a déjà été retirée */ }
    };
  }, [map, id, coordinates, strokeColor, strokeWidth]);

  return null;
}
