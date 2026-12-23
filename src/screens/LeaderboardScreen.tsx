import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { useAuthStore } from "../stores/useAuthStore";
import { getLevelTitle } from "../lib/xp";
import { colors, fonts, shadow, text } from "../theme";
import { Avatar } from "../components/ui";

interface Entry { id: string; username: string; xp: number; level: number; spot_count: number }

const DEMO_LB: Entry[] = [
  { id: "u3", username: "GourmetKing",  xp: 1200, level: 4, spot_count: 18 },
  { id: "u2", username: "DakarFoodie",  xp: 800,  level: 4, spot_count: 12 },
  { id: "demo-user", username: "FoodExplorer", xp: 450, level: 3, spot_count: 7 },
  { id: "u4", username: "SenFoodie",    xp: 320,  level: 2, spot_count: 5 },
  { id: "u5", username: "TasteHunter",  xp: 200,  level: 2, spot_count: 4 },
];

export default function LeaderboardScreen() {
  const { user } = useAuthStore();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) { setEntries(DEMO_LB); setLoading(false); return; }
    supabase.from("profiles").select("id,username,xp,level").order("xp", { ascending: false }).limit(50)
      .then(
        ({ data }) => { setEntries((data as Entry[]) || DEMO_LB); setLoading(false); },
        () => { setEntries(DEMO_LB); setLoading(false); },
      );
  }, []);

  const renderItem = ({ item, index }: { item: Entry; index: number }) => {
    const isMe = item.id === user?.id;
    const first = index === 0;
    return (
      <View
        style={[styles.row, isMe && styles.rowMe]}
        accessible
        accessibilityLabel={`${index + 1}e, ${item.username}${isMe ? " (toi)" : ""}, ${getLevelTitle(item.level)}, ${item.xp} XP`}
      >
        <View style={styles.rankCell}>
          {first ? (
            <View style={[styles.rankFirst, shadow]}>
              <Text style={[styles.rank, { color: colors.bananaInk }]}>1</Text>
            </View>
          ) : (
            <Text style={[styles.rank, index > 2 && { color: colors.inkMuted }]}>{index + 1}</Text>
          )}
        </View>
        <Avatar name={item.username} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={text.bodyStrong} numberOfLines={1}>
            {item.username}{isMe ? <Text style={styles.me}>  toi</Text> : null}
          </Text>
          <Text style={text.small} numberOfLines={1}>{getLevelTitle(item.level)}</Text>
        </View>
        <Text style={styles.xp}>{item.xp}<Text style={styles.xpUnit}> XP</Text></Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={loading ? [] : entries}
        keyExtractor={i => i.id}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={text.small}>Chaque note publiée rapporte de l'XP.</Text>
          </View>
        }
        ListEmptyComponent={
          loading
            ? <ActivityIndicator color={colors.leaf} style={{ marginTop: 64 }} />
            : <Text style={styles.empty}>Personne au classement pour l'instant. Publie une note pour l'ouvrir.</Text>
        }
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, minHeight: 72 },
  rowMe: { backgroundColor: colors.leafTint },
  separator: { height: 1, backgroundColor: colors.line, marginLeft: 76 },
  // Fixed-width columns keep ranks and XP aligned down the whole list.
  rankCell: { width: 44, alignItems: "center" },
  rankFirst: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.banana, borderWidth: 3, borderColor: colors.white, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-6deg" }] },
  rank: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, color: colors.ink, fontVariant: ["tabular-nums"] },
  me: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.leaf },
  xp: { fontFamily: fonts.display, fontSize: 26, color: colors.ink, fontVariant: ["tabular-nums"], minWidth: 84, textAlign: "right" },
  xpUnit: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkMuted },
  empty: { ...text.body, color: colors.inkSoft, paddingHorizontal: 20, marginTop: 32 },
});
