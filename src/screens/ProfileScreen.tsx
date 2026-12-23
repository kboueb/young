import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useAuthStore } from "../stores/useAuthStore";
import { useSpotsStore } from "../stores/useSpotsStore";
import { BADGE_INFO, LEVEL_TITLES, type BadgeTone } from "../types";
import { getLevelFromXP, getLevelTitle, getXPProgress } from "../lib/xp";
import { earnedBadges } from "../lib/badges";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { KINDS, kindOf, spotTitle } from "../lib/kinds";
import { installContext, openInstallGuide } from "../lib/install";
import { colors, fonts, formatScore, text, tiltFor } from "../theme";
import { Avatar, Button } from "../components/ui";
import { RoundSticker, ScoreSticker } from "../components/Sticker";

const BADGE_TONES: Record<BadgeTone, { fill: string; ink: string }> = {
  banana: { fill: colors.banana, ink: colors.bananaInk },
  ink: { fill: colors.ink, ink: colors.white },
  tomato: { fill: colors.tomato, ink: colors.white },
  leaf: { fill: colors.leaf, ink: colors.white },
};

const badges = Object.entries(BADGE_INFO);

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={text.small}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen({ onClose }: { onClose: () => void }) {
  const [canInstall] = useState(() => installContext() !== null);
  const { profile, logout } = useAuthStore();
  const { spots } = useSpotsStore();
  // Place au classement, pour le badge « Top 10 ». Sans XP, personne n'est classé.
  const [rank, setRank] = useState<number | null>(null);
  const profileId = profile?.id;
  const xp = profile?.xp ?? 0;

  useEffect(() => {
    if (!profileId || xp <= 0) { setRank(null); return; }
    // Mode démo : le classement ne compte que cinq profils fictifs.
    if (!isSupabaseConfigured) { setRank(1); return; }
    let cancelled = false;
    supabase.from("profiles").select("id", { count: "exact", head: true }).gt("xp", xp)
      .then(({ count, error }) => { if (!cancelled) setRank(error || count === null ? null : count + 1); });
    return () => { cancelled = true; };
  }, [profileId, xp]);

  const earned = useMemo(
    () => (profileId ? earnedBadges(spots, profileId, rank) : new Set<string>()),
    [spots, profileId, rank],
  );

  if (!profile) return null;

  const mySpots = spots.filter(s => s.user_id === profile.id);
  const avgScore = mySpots.length
    ? formatScore(mySpots.reduce((a, s) => a + s.score, 0) / mySpots.length) : "—";
  const likes = mySpots.reduce((a, s) => a + (s.likes?.[0]?.count || 0), 0);
  const { pct, next } = getXPProgress(profile.xp);
  const level = getLevelFromXP(profile.xp);
  const isMaxLevel = level >= LEVEL_TITLES.length;
  const remaining = Math.max(0, next - profile.xp);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.identity}>
        <Avatar name={profile.username} size={72} />
        <View style={{ flex: 1 }}>
          <Text style={text.title} numberOfLines={2} accessibilityRole="header">{profile.username}</Text>
          <Text style={[text.small, { marginTop: 2 }]}>Niveau {level} · {getLevelTitle(level)}</Text>
        </View>
      </View>

      <View style={styles.xpBlock}>
        <View style={styles.xpLabels}>
          <Text style={styles.xpValue}>{profile.xp} XP</Text>
          <Text style={[text.small, { flex: 1, textAlign: "right" }]}>
            {isMaxLevel ? "Niveau maximum atteint" : `Encore ${remaining} XP avant ${getLevelTitle(level + 1)}`}
          </Text>
        </View>
        <View
          style={styles.xpTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
        >
          <View style={[styles.xpFill, { width: `${Math.max(4, pct * 100)}%` }]} />
        </View>
      </View>

      <View style={styles.stats}>
        <Stat label="Spots" value={mySpots.length} />
        <View style={styles.statRule} />
        <Stat label="Note moyenne" value={avgScore} />
        <View style={styles.statRule} />
        <Stat label="J'aime reçus" value={likes} />
      </View>

      <View style={styles.sectionRow}>
        <Text style={text.heading}>Badges</Text>
        <Text style={text.small}>{earned.size} sur {badges.length}</Text>
      </View>
      <View style={styles.sheet}>
        {badges.map(([key, info]) => earned.has(key) ? (
          <View key={key} style={styles.badge} accessible accessibilityLabel={`Badge obtenu, ${info.label} : ${info.desc}`}>
            <RoundSticker icon={info.icon} {...BADGE_TONES[info.tone]} size={60} tilt={tiltFor(key)} />
            <Text style={styles.badgeLabel}>{info.label}</Text>
            <Text style={styles.badgeDesc}>{info.desc}</Text>
          </View>
        ) : (
          // Pas encore obtenu : l'autocollant et son nom restent cachés, seule la marche à suivre est donnée.
          <View key={key} style={styles.badge} accessible accessibilityLabel={`Badge à décrocher : ${info.desc}`}>
            <RoundSticker icon="lock" fill={colors.sunk} ink={colors.inkMuted} edge={colors.line} size={60} flat />
            <Text style={[styles.badgeLabel, styles.badgeLocked]}>À décrocher</Text>
            <Text style={styles.badgeDesc}>{info.desc}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Mes spots</Text>
      {mySpots.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[text.body, { color: colors.inkSoft }]}>Tu n'as encore rien noté. Ta première note rapporte 50 XP.</Text>
          <Button label="Retour à la carte" icon="map-outline" onPress={onClose} style={{ alignSelf: "flex-start" }} />
        </View>
      ) : (
        mySpots.map((s, i) => (
          <View key={s.id} style={[styles.spotRow, i > 0 && styles.spotRowRule]}>
            <ScoreSticker score={s.score} width={58} tilt={tiltFor(s.id)} />
            <View style={{ flex: 1 }}>
              <Text style={text.bodyStrong} numberOfLines={1}>{spotTitle(s)}</Text>
              <Text style={text.small} numberOfLines={1}>{kindOf(s) === "resto" ? s.restaurant_name : KINDS[kindOf(s)].tab}</Text>
            </View>
          </View>
        ))
      )}

      {/* Seulement dans un navigateur qui sait installer, et pas dans l'app déjà installée. Le profil se referme : le tuto s'ouvre par-dessus la carte. */}
      {canInstall ? (
        <Button label="Installer l'app" icon="cellphone-arrow-down" variant="secondary" onPress={() => { onClose(); openInstallGuide(); }} style={styles.install} />
      ) : null}
      <Button label="Se déconnecter" icon="logout" variant="danger" onPress={logout} style={canInstall ? styles.logoutAfter : styles.logout} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  identity: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20 },
  xpBlock: { paddingHorizontal: 20, marginTop: 24, gap: 8 },
  xpLabels: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  xpValue: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, fontVariant: ["tabular-nums"] },
  xpTrack: { height: 14, borderRadius: 7, backgroundColor: colors.sunk, overflow: "hidden" },
  xpFill: { height: "100%", borderRadius: 7, backgroundColor: colors.leaf },
  stats: { flexDirection: "row", marginTop: 28, marginHorizontal: 20, paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  stat: { flex: 1, gap: 2 },
  statRule: { width: 1, backgroundColor: colors.line, marginHorizontal: 14 },
  statValue: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: colors.ink, fontVariant: ["tabular-nums"] },
  section: { ...text.heading, paddingHorizontal: 20, marginTop: 36, marginBottom: 14 },
  sectionRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 20, marginTop: 36, marginBottom: 14 },
  badgeLocked: { color: colors.inkMuted },
  // The backing sheet the badge stickers are peeled from.
  sheet: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: 20, backgroundColor: colors.surface, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 4 },
  badge: { width: "50%", alignItems: "center", paddingVertical: 14, paddingHorizontal: 8, gap: 4 },
  badgeLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink, marginTop: 6, textAlign: "center" },
  badgeDesc: { fontFamily: fonts.body, fontSize: 13, lineHeight: 17, color: colors.inkMuted, textAlign: "center" },
  empty: { paddingHorizontal: 20, gap: 14 },
  spotRow: { flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: 20, paddingVertical: 12 },
  spotRowRule: { borderTopWidth: 1, borderTopColor: colors.line },
  logout: { marginHorizontal: 20, marginTop: 40 },
  install: { marginHorizontal: 20, marginTop: 40 },
  logoutAfter: { marginHorizontal: 20, marginTop: 12 },
});
