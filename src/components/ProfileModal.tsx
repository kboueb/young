import React, { useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { colors } from "../theme";
import { IconButton, Segmented } from "./ui";
import ProfileScreen from "../screens/ProfileScreen";
import LeaderboardScreen from "../screens/LeaderboardScreen";

const VIEWS = [
  { key: "profile", label: "Profil" },
  { key: "leaderboard", label: "Classement" },
] as const;

interface Props {
  visible: boolean;
  onClose: () => void;
}

/** Profil et classement, ouverts depuis l'avatar de la carte. */
export default function ProfileModal({ visible, onClose }: Props) {
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("profile");

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Segmented options={VIEWS} value={view} onChange={setView} />
          </View>
          <IconButton name="close" label="Fermer" onPress={onClose} />
        </View>
        {view === "profile" ? <ProfileScreen onClose={onClose} /> : <LeaderboardScreen />}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
});
