import React, { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, ScrollView, ActivityIndicator, Alert, Image } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { COLORS, cuisineEmoji, cuisineLabels, type CuisineType } from "../types";
import { useAuthStore } from "../stores/useAuthStore";
import { useSpotsStore } from "../stores/useSpotsStore";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { distanceMeters, reverseGeocode } from "../lib/geo";
import { getLevelFromXP } from "../lib/xp";

const CUISINES: CuisineType[] = ["senegalese", "french", "asian", "african", "fast-food", "other"];

interface Props {
  visible: boolean;
  onClose: () => void;
  initialCoord: { latitude: number; longitude: number } | null;
  onXPGain: (amount: number, leveledUp: boolean) => void;
}

export default function AddSpotModal({ visible, onClose, initialCoord, onXPGain }: Props) {
  const { user, profile, updateXP } = useAuthStore();
  const { spots, addSpot } = useSpotsStore();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // Location
  const [lat, setLat] = useState(initialCoord?.latitude || 14.7167);
  const [lng, setLng] = useState(initialCoord?.longitude || -17.4677);
  const [address, setAddress] = useState("");

  // Info
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState("");
  const [dishName, setDishName] = useState("");
  const [cuisine, setCuisine] = useState<CuisineType>("senegalese");
  const [description, setDescription] = useState("");

  // Score
  const [score, setScore] = useState(7);

  useEffect(() => {
    if (initialCoord) {
      setLat(initialCoord.latitude);
      setLng(initialCoord.longitude);
      reverseGeocode(initialCoord.latitude, initialCoord.longitude).then(setAddress);
    }
  }, [initialCoord]);

  const useGPS = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permission refusée", "Active la localisation dans les réglages"); return; }
    const loc = await Location.getCurrentPositionAsync({});
    setLat(loc.coords.latitude);
    setLng(loc.coords.longitude);
    const addr = await reverseGeocode(loc.coords.latitude, loc.coords.longitude);
    setAddress(addr);
  };

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled) setPhotoUri(result.assets[0].uri);
  };

  const handleSubmit = async () => {
    if (!user || !restaurantName || !dishName) return;
    setLoading(true);

    try {
      let photoUrl: string | null = null;

      // Upload photo (only when Supabase configured)
      if (photoUri && isSupabaseConfigured) {
        const filename = `spots/${user.id}/${Date.now()}.jpg`;
        const blob = await (await fetch(photoUri)).blob();
        await supabase.storage.from("photos").upload(filename, blob, { contentType: "image/jpeg" });
        const { data } = supabase.storage.from("photos").getPublicUrl(filename);
        photoUrl = data.publicUrl;
      }

      const newSpot = { id: `local-${Date.now()}`, user_id: user.id, restaurant_name: restaurantName, dish_name: dishName, description: description || null, photo_url: photoUri || photoUrl, score, lat, lng, cuisine_type: cuisine, created_at: new Date().toISOString(), profiles: profile || undefined, likes: [{ count: 0 }] };

      if (isSupabaseConfigured) {
        const { data } = await supabase.from("spots").insert({ user_id: user.id, restaurant_name: restaurantName, dish_name: dishName, description: description || null, photo_url: photoUrl, score, lat, lng, cuisine_type: cuisine }).select().single();
        if (data) addSpot(data as any);
      } else {
        addSpot(newSpot as any);
      }

      // XP
      let xpGained = 50;
      const isPioneer = !spots.some(s => distanceMeters(lat, lng, s.lat, s.lng) < 100);
      if (isPioneer) xpGained += 100;
      if (spots.filter(s => s.user_id === user.id).length + 1 === 5) xpGained += 200;

      const newXP = (profile?.xp || 0) + xpGained;
      const oldLevel = profile?.level || 1;
      const newLevel = getLevelFromXP(newXP);

      updateXP(xpGained);
      if (isSupabaseConfigured) {
        await supabase.from("profiles").update({ xp: newXP, level: newLevel }).eq("id", user.id);
      }

      onXPGain(xpGained, newLevel > oldLevel);
      resetAndClose();
    } catch (e) {
      Alert.alert("Erreur", "Une erreur est survenue");
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setStep(0); setPhotoUri(null); setRestaurantName(""); setDishName("");
    setDescription(""); setScore(7); setCuisine("senegalese");
    onClose();
  };

  const canProceed = step === 0 || (step === 1 && restaurantName && dishName) || step === 2;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={resetAndClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {step === 0 ? "📍 Position" : step === 1 ? "📸 Infos du plat" : "⭐ Ta note"}
          </Text>
          <TouchableOpacity onPress={resetAndClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Steps indicator */}
        <View style={styles.stepsRow}>
          {[0,1,2].map(i => (
            <View key={i} style={[styles.stepDot, i <= step && styles.stepDotActive]} />
          ))}
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {/* Step 0: Location */}
          {step === 0 && (
            <View style={styles.stepContent}>
              <TouchableOpacity style={styles.gpsBtn} onPress={useGPS} activeOpacity={0.8}>
                <Text style={styles.gpsBtnText}>📍 Utiliser ma position GPS</Text>
              </TouchableOpacity>
              <View style={styles.coordRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Latitude</Text>
                  <TextInput style={styles.input} value={String(lat.toFixed(4))} onChangeText={v => setLat(parseFloat(v) || 0)} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Longitude</Text>
                  <TextInput style={styles.input} value={String(lng.toFixed(4))} onChangeText={v => setLng(parseFloat(v) || 0)} keyboardType="decimal-pad" />
                </View>
              </View>
              {address ? <Text style={styles.addressText}>📍 {address}</Text> : null}
            </View>
          )}

          {/* Step 1: Info */}
          {step === 1 && (
            <View style={styles.stepContent}>
              <TouchableOpacity style={styles.photoPicker} onPress={pickPhoto} activeOpacity={0.8}>
                {photoUri
                  ? <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
                  : <Text style={styles.photoPickerText}>📸  Ajouter une photo</Text>
                }
              </TouchableOpacity>
              <Text style={styles.inputLabel}>Nom du restaurant *</Text>
              <TextInput style={styles.input} value={restaurantName} onChangeText={setRestaurantName} placeholder="Ex: Chez Loutcha" placeholderTextColor={COLORS.textMuted} />
              <Text style={styles.inputLabel}>Nom du plat *</Text>
              <TextInput style={styles.input} value={dishName} onChangeText={setDishName} placeholder="Ex: Thiéboudienne" placeholderTextColor={COLORS.textMuted} />
              <Text style={styles.inputLabel}>Type de cuisine</Text>
              <View style={styles.cuisineGrid}>
                {CUISINES.map(c => (
                  <TouchableOpacity key={c} style={[styles.cuisineBtn, cuisine === c && styles.cuisineBtnActive]} onPress={() => setCuisine(c)} activeOpacity={0.8}>
                    <Text style={styles.cuisineEmoji}>{cuisineEmoji[c]}</Text>
                    <Text style={[styles.cuisineLabel, cuisine === c && { color: "#fff" }]}>
                      {c === "fast-food" ? "Fast-food" : cuisineLabels[c].slice(0, 6)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.inputLabel}>Description <Text style={{ color: COLORS.textMuted }}>(optionnel)</Text></Text>
              <TextInput style={[styles.input, { height: 80, textAlignVertical: "top" }]} value={description} onChangeText={t => setDescription(t.slice(0, 280))} placeholder="Quelques mots sur le plat..." placeholderTextColor={COLORS.textMuted} multiline />
              <Text style={{ color: COLORS.textMuted, fontSize: 11, textAlign: "right" }}>{description.length}/280</Text>
            </View>
          )}

          {/* Step 2: Score */}
          {step === 2 && (
            <View style={[styles.stepContent, { alignItems: "center", paddingTop: 24 }]}>
              <View style={styles.scoreCircle}>
                <Text style={styles.scoreNum}>{score.toFixed(1)}</Text>
                <Text style={styles.scoreDenom}>/10</Text>
              </View>
              <Text style={styles.scoreHint}>Glisse pour ajuster</Text>
              <View style={styles.scoreBtns}>
                {[1,2,3,4,5,6,7,8,9,10].map(n => (
                  <TouchableOpacity key={n} style={[styles.scoreBtn, score === n && styles.scoreBtnActive]} onPress={() => setScore(n)} activeOpacity={0.8}>
                    <Text style={[styles.scoreBtnText, score === n && { color: "#fff" }]}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: "row", marginTop: 16, gap: 4 }}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <Text key={i} style={[styles.star, i < Math.round(score / 2) && styles.starFilled]}>★</Text>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Navigation */}
        <View style={styles.footer}>
          {step > 0 && (
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(step - 1)} activeOpacity={0.8}>
              <Text style={styles.backBtnText}>Retour</Text>
            </TouchableOpacity>
          )}
          {step < 2 ? (
            <TouchableOpacity style={[styles.nextBtn, !canProceed && styles.nextBtnDisabled]} onPress={() => canProceed && setStep(step + 1)} activeOpacity={0.85}>
              <Text style={styles.nextBtnText}>Suivant</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.nextBtn, loading && styles.nextBtnDisabled]} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextBtnText}>🍴 Publier le spot</Text>}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerTitle: { fontSize: 17, fontWeight: "800", color: COLORS.textPrimary },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.cardLight, alignItems: "center", justifyContent: "center" },
  closeBtnText: { color: COLORS.textSecondary, fontWeight: "700" },
  stepsRow: { flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 12 },
  stepDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.cardLight },
  stepDotActive: { backgroundColor: COLORS.primary, width: 24 },
  body: { padding: 20, paddingBottom: 40 },
  stepContent: { gap: 12 },
  gpsBtn: { backgroundColor: `${COLORS.primary}18`, borderWidth: 2, borderStyle: "dashed", borderColor: COLORS.primary, borderRadius: 16, padding: 20, alignItems: "center" },
  gpsBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 15 },
  coordRow: { flexDirection: "row", gap: 12 },
  inputLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: COLORS.textPrimary },
  addressText: { fontSize: 12, color: COLORS.textSecondary, fontStyle: "italic" },
  photoPicker: { height: 150, backgroundColor: COLORS.card, borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.border, borderRadius: 16, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  photoPreview: { width: "100%", height: "100%" },
  photoPickerText: { color: COLORS.textMuted, fontSize: 14, fontWeight: "600" },
  cuisineGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cuisineBtn: { width: "30%", backgroundColor: COLORS.card, borderRadius: 12, padding: 10, alignItems: "center", borderWidth: 1, borderColor: COLORS.border },
  cuisineBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  cuisineEmoji: { fontSize: 20, marginBottom: 2 },
  cuisineLabel: { fontSize: 10, color: COLORS.textSecondary, fontWeight: "700" },
  scoreCircle: { width: 140, height: 140, borderRadius: 70, backgroundColor: `${COLORS.primary}18`, borderWidth: 3, borderColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 12, shadowColor: COLORS.primary, shadowOpacity: 0.3, shadowRadius: 16 },
  scoreNum: { fontSize: 42, fontWeight: "800", color: COLORS.primary },
  scoreDenom: { fontSize: 13, color: COLORS.textMuted, fontWeight: "600" },
  scoreHint: { color: COLORS.textMuted, fontSize: 12, marginBottom: 16 },
  scoreBtns: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  scoreBtn: { width: 48, height: 48, borderRadius: 12, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  scoreBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  scoreBtnText: { fontSize: 16, fontWeight: "700", color: COLORS.textSecondary },
  star: { fontSize: 24, color: COLORS.cardLight },
  starFilled: { color: COLORS.primary },
  footer: { flexDirection: "row", gap: 12, padding: 20, borderTopWidth: 1, borderTopColor: COLORS.border },
  backBtn: { paddingHorizontal: 20, paddingVertical: 14, backgroundColor: COLORS.card, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border },
  backBtnText: { color: COLORS.textSecondary, fontWeight: "700", fontSize: 14 },
  nextBtn: { flex: 1, backgroundColor: COLORS.primary, borderRadius: 14, padding: 16, alignItems: "center", shadowColor: COLORS.primary, shadowOpacity: 0.3, shadowRadius: 8 },
  nextBtnDisabled: { opacity: 0.45 },
  nextBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
