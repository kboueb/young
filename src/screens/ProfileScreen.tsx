import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image } from "react-native";
import { useAuthStore } from "../stores/useAuthStore";
import { useSpotsStore } from "../stores/useSpotsStore";
import { COLORS, BADGE_INFO } from "../types";
import { getLevelTitle, getXPProgress } from "../lib/xp";

export default function ProfileScreen() {
  const { profile, logout } = useAuthStore();
  const { spots } = useSpotsStore();

  if (!profile) return null;

  const mySpots = spots.filter(s => s.user_id === profile.id);
  const avgScore = mySpots.length
    ? (mySpots.reduce((a, s) => a + s.score, 0) / mySpots.length).toFixed(1) : "—";
  const { pct, next } = getXPProgress(profile.xp);

  const StatCard = ({ label, value }: { label: string; value: string | number }) => (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile.username[0]?.toUpperCase()}</Text>
        </View>
        <Text style={styles.username}>{profile.username}</Text>
        <View style={styles.levelBadge}>
          <Text style={styles.levelText}>Niv. {profile.level} — {getLevelTitle(profile.level)}</Text>
        </View>

        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <View style={styles.xpBarLabels}>
            <Text style={styles.xpBarLabel}>{profile.xp} XP</Text>
            <Text style={styles.xpBarLabel}>{next} XP</Text>
          </View>
          <View style={styles.xpBarBg}>
            <View style={[styles.xpBarFill, { width: `${pct * 100}%` }]} />
          </View>
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <StatCard label="Spots" value={mySpots.length} />
        <StatCard label="Moyenne" value={avgScore} />
        <StatCard label="Likes" value={mySpots.reduce((a, s) => a + (s.likes?.[0]?.count || 0), 0)} />
      </View>

      {/* Badges */}
      <Text style={styles.sectionTitle}>🏅 Badges</Text>
      <View style={styles.badgeGrid}>
        {Object.entries(BADGE_INFO).map(([key, info]) => (
          <View key={key} style={styles.badgeCard}>
            <Text style={styles.badgeEmoji}>{info.emoji}</Text>
            <Text style={styles.badgeLabel}>{info.label}</Text>
          </View>
        ))}
      </View>

      {/* My spots */}
      <Text style={styles.sectionTitle}>🍴 Mes spots</Text>
      {mySpots.length === 0 ? (
        <Text style={styles.emptyText}>Aucun spot pour le moment</Text>
      ) : (
        mySpots.map(s => (
          <View key={s.id} style={styles.spotRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.spotName} numberOfLines={1}>{s.restaurant_name}</Text>
              <Text style={styles.spotDish} numberOfLines={1}>{s.dish_name}</Text>
            </View>
            <Text style={styles.spotScore}>{s.score.toFixed(1)}</Text>
          </View>
        ))
      )}

      {/* Logout */}
      <TouchableOpacity style={styles.logoutBtn} onPress={logout} activeOpacity={0.8}>
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 24, paddingTop: 12 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.cardLight, borderWidth: 3, borderColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  avatarText: { fontSize: 32, fontWeight: "800", color: COLORS.primary },
  username: { fontSize: 22, fontWeight: "800", color: COLORS.textPrimary, letterSpacing: -0.5 },
  levelBadge: { backgroundColor: `${COLORS.primary}22`, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginTop: 6 },
  levelText: { color: COLORS.primary, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 },
  xpBarContainer: { width: "100%", marginTop: 16 },
  xpBarLabels: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  xpBarLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: "600" },
  xpBarBg: { height: 6, backgroundColor: COLORS.cardLight, borderRadius: 3, overflow: "hidden" },
  xpBarFill: { height: "100%", backgroundColor: COLORS.primary, borderRadius: 3 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: COLORS.card, borderRadius: 16, padding: 16, alignItems: "center", borderWidth: 1, borderColor: COLORS.border },
  statValue: { fontSize: 22, fontWeight: "800", color: COLORS.primary },
  statLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: COLORS.textSecondary, marginBottom: 12 },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 },
  badgeCard: { width: "30%", backgroundColor: COLORS.card, borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1, borderColor: COLORS.border },
  badgeEmoji: { fontSize: 24, marginBottom: 4 },
  badgeLabel: { fontSize: 9, color: COLORS.textSecondary, fontWeight: "700", textTransform: "uppercase", textAlign: "center" },
  spotRow: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.card, borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  spotName: { fontSize: 14, fontWeight: "700", color: COLORS.textPrimary },
  spotDish: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  spotScore: { fontSize: 18, fontWeight: "800", color: COLORS.primary, marginLeft: 12 },
  emptyText: { color: COLORS.textMuted, fontSize: 13, textAlign: "center", paddingVertical: 20 },
  logoutBtn: { marginTop: 24, backgroundColor: `${COLORS.danger}20`, borderWidth: 1, borderColor: `${COLORS.danger}40`, borderRadius: 14, padding: 16, alignItems: "center" },
  logoutText: { color: COLORS.danger, fontWeight: "700", fontSize: 14 },
});
