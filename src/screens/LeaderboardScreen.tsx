import React, { useEffect, useState } from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { useAuthStore } from "../stores/useAuthStore";
import { COLORS } from "../types";
import { getLevelTitle } from "../lib/xp";

interface Entry { id: string; username: string; xp: number; level: number; spot_count: number }

const DEMO_LB: Entry[] = [
  { id: "u3", username: "GourmetKing",  xp: 1200, level: 4, spot_count: 18 },
  { id: "u2", username: "DakarFoodie",  xp: 800,  level: 4, spot_count: 12 },
  { id: "demo-user", username: "FoodExplorer", xp: 450, level: 3, spot_count: 7 },
  { id: "u4", username: "SenFoodie",    xp: 320,  level: 2, spot_count: 5 },
  { id: "u5", username: "TasteHunter",  xp: 200,  level: 2, spot_count: 4 },
];

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardScreen() {
  const { user } = useAuthStore();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) { setEntries(DEMO_LB); setLoading(false); return; }
    supabase.from("profiles").select("id,username,xp,level").order("xp", { ascending: false }).limit(50)
      .then(({ data }) => { setEntries((data as Entry[]) || DEMO_LB); setLoading(false); })
      .catch(() => { setEntries(DEMO_LB); setLoading(false); });
  }, []);

  const renderItem = ({ item, index }: { item: Entry; index: number }) => {
    const isMe = item.id === user?.id;
    return (
      <View style={[styles.row, isMe && styles.rowMe]}>
        <View style={styles.rankBox}>
          {index < 3
            ? <Text style={styles.medal}>{MEDALS[index]}</Text>
            : <Text style={styles.rankNum}>#{index + 1}</Text>
          }
        </View>
        <View style={[styles.miniAvatar, isMe && { borderColor: COLORS.primary }]}>
          <Text style={[styles.miniAvatarText, isMe && { color: COLORS.primary }]}>
            {item.username[0]?.toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowName, isMe && { color: COLORS.primary }]} numberOfLines={1}>{item.username}</Text>
          <Text style={styles.rowLevel}>{getLevelTitle(item.level)}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.rowXP}>{item.xp} <Text style={styles.rowXPlabel}>XP</Text></Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>🏆 Classement</Text>
      {loading
        ? <ActivityIndicator color={COLORS.primary} style={{ marginTop: 80 }} size="large" />
        : (
          <FlatList
            data={entries}
            keyExtractor={i => i.id}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          />
        )
      }
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { fontSize: 20, fontWeight: "800", color: COLORS.textPrimary, padding: 20, paddingBottom: 8, letterSpacing: -0.5 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: COLORS.card, borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  rowMe: { borderColor: COLORS.primary, backgroundColor: `${COLORS.primary}12` },
  rankBox: { width: 32, alignItems: "center" },
  medal: { fontSize: 20 },
  rankNum: { fontSize: 12, color: COLORS.textMuted, fontWeight: "700" },
  miniAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.cardLight, borderWidth: 2, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  miniAvatarText: { fontSize: 15, fontWeight: "800", color: COLORS.textSecondary },
  rowName: { fontSize: 14, fontWeight: "700", color: COLORS.textPrimary },
  rowLevel: { fontSize: 10, color: COLORS.textMuted, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  rowXP: { fontSize: 16, fontWeight: "800", color: COLORS.primary },
  rowXPlabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: "600" },
});
