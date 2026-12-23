import React, { useState, useEffect, useMemo } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CATEGORIES, categoryIcon, categoryLabels, cuisineIcon, cuisineLabels, RESTO_STYLES, styleIcon, styleLabels, type CuisineType, type PlaceCategory, type PlaceKind, type Restaurant, type RestoStyle } from "../types";
import { KINDS, kindOf } from "../lib/kinds";
import { useAuthStore } from "../stores/useAuthStore";
import { useSpotsStore, type RestaurantChoice } from "../stores/useSpotsStore";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { reverseGeocode } from "../lib/geo";
import { getLevelFromXP } from "../lib/xp";
import { osmFromPlace } from "../lib/radar";
import { CURRENCIES, DEFAULT_CURRENCY, parsePrice, sanitizePriceInput, type CurrencyCode } from "../lib/price";
import { colors, fonts, scoreWord, text } from "../theme";
import { AppModal, Button, Field, Icon, IconButton, PressableScale } from "./ui";
import { ScoreSticker } from "./Sticker";
import RestaurantPicker from "./RestaurantPicker";

const CUISINES: CuisineType[] = ["senegalese", "french", "asian", "african", "fast-food", "other"];

function choiceName(c: RestaurantChoice | null): string {
  if (!c) return "";
  if (c.kind === "existing") return c.restaurant.name;
  if (c.kind === "osm") return c.place.name;
  return c.name.trim();
}
const QUICK_SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

interface Props {
  /** L'univers dans lequel on note : un plat pour un resto, le lieu lui-même sinon. */
  kind: PlaceKind;
  visible: boolean;
  onClose: () => void;
  initialCoord: { latitude: number; longitude: number } | null;
  /** Un lieu déjà choisi (depuis sa fiche sur la carte) : on passe directement à la deuxième étape. */
  initialPlace?: Restaurant | null;
  onXPGain: (amount: number, leveledUp: boolean) => void;
}

export default function AddSpotModal({ kind, visible, onClose, initialCoord, initialPlace, onXPGain }: Props) {
  const { user, profile, updateXP } = useAuthStore();
  const { spots, places, addSpot, ensureRestaurant } = useSpotsStore();
  const insets = useSafeAreaInsets();
  const info = KINDS[kind];
  const isResto = kind === "resto";
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  // Location
  const [lat, setLat] = useState(initialCoord?.latitude || 14.7167);
  const [lng, setLng] = useState(initialCoord?.longitude || -17.4677);
  const [address, setAddress] = useState("");

  // Info
  const [restaurantChoice, setRestaurantChoice] = useState<RestaurantChoice | null>(null);
  const restaurantName = choiceName(restaurantChoice);

  // Info
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [dishName, setDishName] = useState("");
  // La cuisine appartient au restaurant : reprise du lieu connu ou d'OpenStreetMap, sinon à choisir (aucune valeur par défaut).
  const [cuisine, setCuisine] = useState<CuisineType | null>(null);
  const knownCuisine = restaurantChoice?.kind === "existing" ? restaurantChoice.restaurant.cuisine_type ?? null : null;

  // Les formules (seafood, brunch…) se choisissent à la création du resto, comme sa cuisine.
  const [restoStyles, setRestoStyles] = useState<RestoStyle[]>([]);
  const isNewPlace = !!restaurantChoice && restaurantChoice.kind !== "existing";
  const toggleStyle = (style: RestoStyle) => {
    Haptics.selectionAsync();
    setRestoStyles((list) => list.includes(style) ? list.filter((x) => x !== style) : [...list, style]);
  };

  // Le type d'un club ou d'une activité : repris du lieu connu ou d'OpenStreetMap, sinon à choisir (optionnel).
  const [category, setCategory] = useState<PlaceCategory | null>(null);
  const knownCategory = restaurantChoice?.kind === "existing" ? restaurantChoice.restaurant.category ?? null : null;
  const categoryChoices: PlaceCategory[] = kind === "resto" ? [] : CATEGORIES[kind];

  const chooseRestaurant = (choice: RestaurantChoice | null) => {
    // Taper le nom d'un lieu ajouté à la main ne doit pas effacer la cuisine déjà choisie.
    const stillManual = choice?.kind === "manual" && restaurantChoice?.kind === "manual";
    if (!stillManual) {
      setCuisine(
        choice?.kind === "existing" ? choice.restaurant.cuisine_type ?? null
          : choice?.kind === "osm" ? choice.place.cuisine
            : null,
      );
      setRestoStyles(choice?.kind === "osm" ? choice.place.styles : []);
      setCategory(choice?.kind === "osm" ? choice.place.category : null);
    }
    setRestaurantChoice(choice);
  };
  const [description, setDescription] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);

  // Score
  const [score, setScore] = useState(7);

  // Point de départ de la recherche : l'endroit touché sur la carte, sinon la position du téléphone.
  useEffect(() => {
    if (!visible) return;
    if (initialPlace) {
      // Un lieu trouvé par le radar n'est pas encore enregistré : il suit le chemin d'un lieu OpenStreetMap.
      const fromOsm = osmFromPlace(initialPlace);
      chooseRestaurant(fromOsm ? { kind: "osm", place: fromOsm } : { kind: "existing", restaurant: initialPlace });
      setLat(initialPlace.lat);
      setLng(initialPlace.lng);
      setAddress(initialPlace.address ?? "");
      setStep(1);
      return;
    }
    if (initialCoord) {
      setLat(initialCoord.latitude);
      setLng(initialCoord.longitude);
      setAddress("");
      reverseGeocode(initialCoord.latitude, initialCoord.longitude).then(setAddress);
    } else {
      useGPS(true);
    }
  }, [visible, initialCoord, initialPlace]);

  const useGPS = async (silent = false) => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      if (!silent) Alert.alert("Localisation refusée", "Autorise la localisation dans les réglages pour trouver les lieux autour de toi.");
      return;
    }
    setLocating(true);
    try {
      const loc = await Location.getCurrentPositionAsync({});
      setLat(loc.coords.latitude);
      setLng(loc.coords.longitude);
      setAddress("");
      const addr = await reverseGeocode(loc.coords.latitude, loc.coords.longitude);
      setAddress(addr);
    } catch {
      if (!silent) Alert.alert("Position introuvable", "Réessaie dans un instant, ou cherche le lieu par son nom.");
    } finally {
      setLocating(false);
    }
  };

  // Lieux de cet univers déjà présents dans l'app, avec leur nombre de notes.
  const knownRestaurants = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of spots) {
      if (s.restaurant_id) counts.set(s.restaurant_id, (counts.get(s.restaurant_id) ?? 0) + 1);
    }
    return places
      .filter((r) => (r.kind ?? "resto") === kind)
      .map((restaurant) => ({ restaurant, count: counts.get(restaurant.id) ?? 0 }));
  }, [spots, places, kind]);

  const pickPhoto = async (source: "camera" | "library") => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, allowsEditing: true, aspect: [4, 3] };
    if (source === "camera") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") { Alert.alert("Appareil photo refusé", "Autorise l'appareil photo dans les réglages pour prendre ta photo."); return; }
      const result = await ImagePicker.launchCameraAsync(options);
      if (!result.canceled) setPhotoUri(result.assets[0].uri);
    } else {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") { Alert.alert("Photos refusées", "Autorise l'accès aux photos dans les réglages pour en choisir une."); return; }
      const result = await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) setPhotoUri(result.assets[0].uri);
    }
  };

  // Redimensionne et compresse, puis envoie les octets : sous React Native,
  // un upload via fetch().blob() produit souvent un fichier vide.
  const uploadPhoto = async (uri: string, userId: string): Promise<string> => {
    const rendered = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    const bytes = await (await fetch(saved.uri)).arrayBuffer();
    const filename = `spots/${userId}/${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("photos").upload(filename, bytes, { contentType: "image/jpeg" });
    if (error) throw error;
    return supabase.storage.from("photos").getPublicUrl(filename).data.publicUrl;
  };

  const changeScore = (next: number) => {
    const clamped = Math.min(10, Math.max(1, next));
    if (clamped === score) return;
    Haptics.selectionAsync();
    setScore(clamped);
  };

  const handleSubmit = async () => {
    if (!user || !restaurantChoice || !restaurantName || (isResto && (!dishName.trim() || !cuisine)) || priceError) return;
    setLoading(true);

    try {
      // Un lieu ajouté à la main se place à la position actuelle, même si elle a bougé depuis.
      const choice: RestaurantChoice = restaurantChoice.kind === "manual"
        ? { ...restaurantChoice, lat, lng, address: address || null }
        : restaurantChoice;
      const restaurant = await ensureRestaurant(choice, user.id, kind, {
        cuisine: isResto ? cuisine : null,
        styles: isResto ? restoStyles : [],
        category: isResto ? null : category,
      });

      const photoUrl = photoUri && isSupabaseConfigured ? await uploadPhoto(photoUri, user.id) : null;
      const price = parsePrice(priceInput);
      const priceFields = { price, currency: price === null ? null : currency };
      const spotFields = {
        user_id: user.id, restaurant_id: restaurant.id, restaurant_name: restaurant.name,
        kind, dish_name: isResto ? dishName.trim() : null, description: description || null, ...priceFields, score,
        lat: restaurant.lat, lng: restaurant.lng, cuisine_type: isResto ? (restaurant.cuisine_type ?? cuisine ?? "other") : ("other" as CuisineType),
      };

      if (isSupabaseConfigured) {
        const { data, error } = await supabase.from("spots").insert({ ...spotFields, photo_url: photoUrl })
          .select("*, profiles(id,username,avatar_url,level), restaurants(*)").single();
        if (error) throw error;
        if (data) addSpot({ ...(data as any), likes: [{ count: 0 }] });
      } else {
        addSpot({ id: `local-${Date.now()}`, ...spotFields, photo_url: photoUri, created_at: new Date().toISOString(), profiles: profile || undefined, restaurants: restaurant, likes: [{ count: 0 }] });
      }

      // XP : « Pionnier » quand personne n'avait encore noté ce lieu.
      let xpGained = 50;
      const isPioneer = !spots.some(s => s.restaurant_id === restaurant.id);
      if (isPioneer) xpGained += 100;
      if (spots.filter(s => s.user_id === user.id).length + 1 === 5) xpGained += 200;

      const newXP = (profile?.xp || 0) + xpGained;
      const oldLevel = profile?.level || 1;
      const newLevel = getLevelFromXP(newXP);

      updateXP(xpGained);
      if (isSupabaseConfigured) {
        await supabase.from("profiles").update({ xp: newXP, level: newLevel }).eq("id", user.id);
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onXPGain(xpGained, newLevel > oldLevel);
      resetAndClose();
    } catch (e) {
      Alert.alert("Publication impossible", "Le spot n'a pas été enregistré. Vérifie ta connexion et réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setStep(0); setPhotoUri(null); setRestaurantChoice(null); setDishName("");
    setDescription(""); setScore(7); setCuisine(null); setRestoStyles([]); setCategory(null);
    setPriceInput("");
    onClose();
  };

  // Un prix est optionnel, mais s'il est saisi il doit se lire comme un montant.
  const priceError = priceInput.trim() && parsePrice(priceInput) === null ? "Montant invalide : des chiffres, plus grand que zéro" : null;
  // Ce qu'il reste à faire avant de continuer, dit en clair sous le bouton grisé.
  const missing: string[] = step === 0
    ? (restaurantName ? [] : ["choisis un lieu"])
    : step === 1
      ? [
        isResto && !dishName.trim() ? "le nom du plat" : null,
        isResto && !cuisine ? "la cuisine du restaurant" : null,
        priceError ? "un prix valide" : null,
      ].filter((m): m is string => !!m)
      : [];
  const canProceed = missing.length === 0;
  const missingText = step === 0 ? "Choisis un lieu pour continuer." : `Pour continuer, il manque ${missing.length > 1 ? `${missing.slice(0, -1).join(", ")} et ${missing[missing.length - 1]}` : missing[0]}.`;

  return (
    <AppModal visible={visible} onClose={resetAndClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepCount}>Étape {step + 1} sur 3</Text>
            <Text style={text.title} accessibilityRole="header">{info.steps[step]}</Text>
          </View>
          <IconButton name="close" label="Fermer" onPress={resetAndClose} />
        </View>

        <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {[0, 1, 2].map(i => (
            <View key={i} style={[styles.progressBar, i <= step && styles.progressBarDone]} />
          ))}
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {step === 0 && (
            <RestaurantPicker
              kind={kind}
              origin={{ lat, lng }}
              originLabel={address}
              locating={locating}
              onLocate={() => useGPS()}
              known={knownRestaurants}
              value={restaurantChoice}
              onChange={chooseRestaurant}
            />
          )}

          {step === 1 && (
            <View style={styles.stepContent}>
              {photoUri ? (
                <View style={styles.photoPicker}>
                  <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" accessibilityLabel={info.photoLabel} />
                  <View style={styles.photoActions}>
                    <IconButton name="camera-outline" label="Reprendre la photo" onPress={() => pickPhoto("camera")} />
                    <IconButton name="image-outline" label="Choisir une autre photo" onPress={() => pickPhoto("library")} />
                  </View>
                </View>
              ) : (
                <View style={[styles.photoPicker, styles.photoChoice]}>
                  <PressableScale style={styles.photoOption} onPress={() => pickPhoto("camera")} accessibilityRole="button" accessibilityLabel="Prendre une photo">
                    <Icon name="camera-outline" size={30} color={colors.ink} />
                    <Text style={styles.photoOptionLabel}>Prendre une photo</Text>
                  </PressableScale>
                  <View style={styles.photoDivider} />
                  <PressableScale style={styles.photoOption} onPress={() => pickPhoto("library")} accessibilityRole="button" accessibilityLabel="Choisir une photo dans la galerie">
                    <Icon name="image-outline" size={30} color={colors.ink} />
                    <Text style={styles.photoOptionLabel}>Galerie</Text>
                  </PressableScale>
                </View>
              )}
              <View style={styles.address}>
                <Icon name="map-marker-outline" size={20} color={colors.leaf} />
                <Text style={[text.bodyStrong, { flex: 1 }]} numberOfLines={1}>{restaurantName}{knownCuisine ? ` · ${cuisineLabels[knownCuisine]}` : ""}{knownCategory ? ` · ${categoryLabels[knownCategory]}` : ""}</Text>
              </View>
              {isResto ? <Field label="Plat" required value={dishName} onChangeText={setDishName} placeholder="Thiéboudienne" /> : null}
              <View style={{ gap: 8 }}>
                <Field
                  label={info.priceLabel}
                  hint="optionnel"
                  error={priceError}
                  value={priceInput}
                  onChangeText={t => setPriceInput(sanitizePriceInput(t))}
                  placeholder={currency === "XOF" ? "3 500" : "12,50"}
                  keyboardType="decimal-pad"
                />
                <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Devise">
                  {CURRENCIES.map(c => {
                    const active = currency === c.code;
                    return (
                      <PressableScale
                        key={c.code}
                        onPress={() => setCurrency(c.code)}
                        accessibilityRole="radio"
                        accessibilityLabel={c.code === "XOF" ? "Franc CFA" : c.code}
                        selected={active}
                        style={[styles.chip, styles.currencyChip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipLabel, active && { color: colors.white }]}>{c.label}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </View>
              {isResto && !knownCuisine ? <View style={{ gap: 8 }}>
                <View style={styles.labelRow}>
                  <Text style={[text.small, { color: colors.ink }]}>Cuisine du restaurant<Text style={styles.star}> *</Text></Text>
                  <Text style={styles.hint}>obligatoire</Text>
                </View>
                <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Cuisine du restaurant, obligatoire">
                  {CUISINES.map(c => {
                    const active = cuisine === c;
                    return (
                      <PressableScale
                        key={c}
                        onPress={() => setCuisine(c)}
                        accessibilityRole="radio"
                        accessibilityLabel={cuisineLabels[c]}
                        selected={active}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Icon name={cuisineIcon[c]} size={18} color={active ? colors.white : colors.ink} />
                        <Text style={[styles.chipLabel, active && { color: colors.white }]}>{cuisineLabels[c]}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </View> : null}
              {!isResto && isNewPlace ? <View style={{ gap: 8 }}>
                <Text style={[text.small, { color: colors.ink }]}>{info.categoryLabel} <Text style={{ color: colors.inkMuted }}>· optionnel</Text></Text>
                <View style={styles.chips} accessibilityRole="radiogroup">
                  {categoryChoices.map(c => {
                    const active = category === c;
                    return (
                      <PressableScale
                        key={c}
                        onPress={() => setCategory(active ? null : c)}
                        accessibilityRole="radio"
                        accessibilityLabel={categoryLabels[c]}
                        selected={active}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Icon name={categoryIcon[c]} size={18} color={active ? colors.white : colors.ink} />
                        <Text style={[styles.chipLabel, active && { color: colors.white }]}>{categoryLabels[c]}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </View> : null}
              {isResto && isNewPlace ? <View style={{ gap: 8 }}>
                <Text style={[text.small, { color: colors.ink }]}>Formule <Text style={{ color: colors.inkMuted }}>· optionnel, plusieurs choix possibles</Text></Text>
                <View style={styles.chips}>
                  {RESTO_STYLES.map(st => {
                    const active = restoStyles.includes(st);
                    return (
                      <PressableScale
                        key={st}
                        onPress={() => toggleStyle(st)}
                        accessibilityLabel={styleLabels[st]}
                        selected={active}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Icon name={styleIcon[st]} size={18} color={active ? colors.white : colors.ink} />
                        <Text style={[styles.chipLabel, active && { color: colors.white }]}>{styleLabels[st]}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </View> : null}
              <Field
                label="Quelques mots"
                hint={`${description.length}/280`}
                value={description}
                onChangeText={t => setDescription(t.slice(0, 280))}
                placeholder={info.wordsPlaceholder}
                multiline
                style={{ height: 96, textAlignVertical: "top" }}
              />
            </View>
          )}

          {step === 2 && (
            <View style={[styles.stepContent, { alignItems: "center" }]}>
              <View style={styles.scoreRow}>
                <IconButton name="minus" label="Baisser la note d'un demi-point" onPress={() => changeScore(score - 0.5)} style={styles.stepper} />
                <View style={styles.scoreStage}>
                  <ScoreSticker score={score} width={132 + score * 6} tilt={-5} />
                </View>
                <IconButton name="plus" label="Monter la note d'un demi-point" onPress={() => changeScore(score + 0.5)} style={styles.stepper} />
              </View>
              <Text style={styles.scoreWord} accessibilityLiveRegion="polite">{scoreWord(score)}</Text>
              <View style={styles.quick}>
                {QUICK_SCORES.map(n => {
                  const active = score === n;
                  return (
                    <PressableScale
                      key={n}
                      onPress={() => changeScore(n)}
                      accessibilityLabel={`${n} sur 10`}
                      selected={active}
                      style={[styles.quickBtn, active && styles.quickBtnActive]}
                    >
                      <Text style={[styles.quickLabel, active && { color: colors.white }]}>{n}</Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>

        {!canProceed ? (
          <View style={styles.missing} accessibilityLiveRegion="polite">
            <Icon name="information-outline" size={18} color={colors.inkSoft} />
            <Text style={[text.small, { flex: 1 }]}>{missingText}</Text>
          </View>
        ) : null}
        <View style={[styles.footer, !canProceed && styles.footerJoined, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {step > 0 && (
            <Button label="Retour" variant="secondary" onPress={() => setStep(step - 1)} />
          )}
          {step < 2 ? (
            <Button label="Continuer" onPress={() => setStep(step + 1)} disabled={!canProceed} style={{ flex: 1 }} />
          ) : (
            <Button label="Coller ma note" onPress={handleSubmit} loading={loading} style={{ flex: 1 }} />
          )}
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 24 },
  stepCount: { ...text.small, marginBottom: 2 },
  progress: { flexDirection: "row", gap: 6, paddingHorizontal: 20, paddingTop: 16 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.sunk },
  progressBarDone: { backgroundColor: colors.leaf },
  body: { padding: 20, paddingBottom: 32 },
  stepContent: { gap: 18 },
  address: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.leafTint, borderRadius: 14, padding: 14 },
  photoPicker: { height: 168, backgroundColor: colors.sunk, borderRadius: 20, alignItems: "center", justifyContent: "center", gap: 8, overflow: "hidden" },
  photoPreview: { width: "100%", height: "100%" },
  photoActions: { position: "absolute", right: 12, bottom: 12, flexDirection: "row", gap: 8 },
  photoChoice: { flexDirection: "row", alignItems: "stretch", gap: 0 },
  photoOption: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  photoOptionLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  photoDivider: { width: 1, marginVertical: 28, backgroundColor: colors.line },
  currencyChip: { minWidth: 56, justifyContent: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  scoreRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch" },
  // Fixed stage: the sticker grows with the score without pushing the steppers around.
  scoreStage: { flex: 1, height: 160, alignItems: "center", justifyContent: "center" },
  stepper: { width: 48, height: 48, borderRadius: 24 },
  scoreWord: { ...text.heading, marginTop: -6 },
  quick: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 },
  quickBtn: { width: 52, height: 48, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  quickBtnActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  quickLabel: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  star: { color: colors.tomato, fontFamily: fonts.bodyBold },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.inkMuted },
  missing: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.ground },
  footerJoined: { borderTopWidth: 0, paddingTop: 10 },
  footer: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.ground },
});
