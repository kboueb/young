import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle, Modal, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from "react-native-reanimated";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Svg, { Path, Rect } from "react-native-svg";
import { avatarTone, colors, EASE_OUT, fonts, shadow, text } from "../theme";

/** Les icônes de la bibliothèque, plus celles dessinées pour l'app quand elle n'en a pas. */
export type IconName = keyof typeof MaterialCommunityIcons.glyphMap | "hookah";

// Chicha : foyer, plateau, colonne, vase et tuyau. Tracée sur la même grille 24 × 24 que la bibliothèque.
function HookahIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7.6 2.5h5.8l-1 2.9H8.6z" fill={color} />
      <Rect x={6.3} y={6.4} width={8.4} height={1.5} rx={0.75} fill={color} />
      <Rect x={9.6} y={5} width={1.8} height={8.6} fill={color} />
      <Path d="M10.5 12.6c-3 0-4.7 2.2-4.7 4.6 0 1.7.9 3.2 2.3 3.8h4.8c1.4-.6 2.3-2.1 2.3-3.8 0-2.4-1.7-4.6-4.7-4.6z" fill={color} />
      <Path d="M11.4 10.4c4.4 0 7.4 1.6 7.4 5v2.2" stroke={color} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Rect x={17.8} y={17.2} width={2} height={4.3} rx={1} fill={color} />
    </Svg>
  );
}

export function Icon({ name, size = 22, color = colors.ink }: { name: IconName; size?: number; color?: string }) {
  if (name === "hookah") return <HookahIcon size={size} color={color} />;
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressableScaleProps {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "tab" | "radio";
  selected?: boolean;
  hitSlop?: number;
}

/** Feedback on press-in: the whole control shrinks a little, label included. */
export function PressableScale({
  onPress, disabled, style, children, accessibilityLabel, accessibilityRole = "button", selected, hitSlop,
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({
    opacity: 1 - 0.12 * pressed.get(),
    transform: [{ scale: reduced ? 1 : 1 - 0.03 * pressed.get() }],
  }));
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      pressRetentionOffset={16}
      onPressIn={() => pressed.set(withTiming(1, { duration: 110, easing: EASE_OUT }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: 160, easing: EASE_OUT }))}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, selected }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, variant = "primary", icon, loading, disabled, style }: ButtonProps) {
  // Un bouton principal indisponible devient franchement gris : pâlir le vert le laissait passer pour actif.
  const off = !!disabled && variant === "primary";
  const fg = off ? colors.inkMuted : variant === "primary" ? colors.white : variant === "danger" ? colors.tomato : colors.ink;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      style={[
        styles.button,
        variant === "primary" && styles.buttonPrimary,
        variant === "secondary" && styles.buttonSecondary,
        variant === "danger" && styles.buttonDanger,
        disabled && (off ? styles.buttonOff : styles.buttonDisabled),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.buttonLabel, { color: fg }]} numberOfLines={1}>{label}</Text>
        </>
      )}
    </PressableScale>
  );
}

export function IconButton({ name, onPress, label, style }: { name: IconName; onPress: () => void; label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} hitSlop={6} style={[styles.iconButton, style]}>
      <Icon name={name} size={20} />
    </PressableScale>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
  /** Champ obligatoire : marqué d'un astérisque, et signalé s'il est quitté vide. */
  required?: boolean;
  /** Ce qui ne va pas dans la valeur saisie. */
  error?: string | null;
}

const REVEAL_SIZE = 44;

export function Field({ label, hint, required, error, style, onFocus, onBlur, secureTextEntry, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  // On ne reproche un champ vide qu'une fois qu'il a été visité.
  const [visited, setVisited] = useState(false);
  const problem = error ?? (required && visited && !focused && !input.value?.trim() ? "À remplir pour continuer" : null);
  // Un champ secret (mot de passe) reçoit un œil pour afficher ou masquer ce qu'on tape.
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}{required ? <Text style={styles.fieldStar}> *</Text> : null}</Text>
        {hint ?? (required ? "obligatoire" : null) ? <Text style={styles.fieldHint}>{hint ?? "obligatoire"}</Text> : null}
      </View>
      <View>
      <TextInput
        {...input}
        secureTextEntry={secureTextEntry && !revealed}
        accessibilityLabel={required ? `${label}, obligatoire` : label}
        aria-invalid={!!problem}
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.leaf}
        cursorColor={colors.leaf}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); setVisited(true); onBlur?.(e); }}
        style={[styles.input, focused && styles.inputFocused, !!problem && styles.inputError, secureTextEntry && styles.inputWithReveal, style]}
      />
      {secureTextEntry ? (
        <Pressable
          onPress={() => setRevealed((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={revealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          hitSlop={4}
          style={styles.reveal}
        >
          <Icon name={revealed ? "eye-off-outline" : "eye-outline"} size={22} color={colors.inkSoft} />
        </Pressable>
      ) : null}
      </View>
      {problem ? (
        <View style={styles.fieldProblem} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={16} color={colors.tomato} />
          <Text style={styles.fieldProblemText}>{problem}</Text>
        </View>
      ) : null}
    </View>
  );
}

interface SegmentedProps<T extends string> {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  floating?: boolean;
}

/**
 * Fait couler un indicateur vers une nouvelle position : son bord avant part vite, son bord arrière
 * le rattrape, si bien qu'il s'étire puis se resserre comme une goutte. `x` est null tant que la
 * mesure n'est pas connue ; le premier placement est immédiat.
 * À poser sur un élément absolu et sans enfant : animer sa largeur ne déplace alors rien d'autre et garde ses coins ronds.
 */
/** Largeur à partir de laquelle l'app quitte la mise en page téléphone : onglets en colonne, fiches en panneau, fenêtres centrées. */
export const WIDE = 900;

export function useWide(): boolean {
  return useWindowDimensions().width >= WIDE;
}

/**
 * La fenêtre des écrans secondaires (ajout, profil, formules) : feuille plein écran sur téléphone,
 * fenêtre centrée sur un voile quand l'écran est large.
 */
export function AppModal({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (width < WIDE) {
    return <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>{children}</Modal>;
  }
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={modalStyles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" accessibilityRole="button" />
        <View style={[modalStyles.card, shadow, { height: Math.min(height - 64, 780) }]}>{children}</View>
      </View>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center", padding: 32 },
  card: { width: "100%", maxWidth: 520, borderRadius: 28, overflow: "hidden", backgroundColor: colors.ground },
});

export function useLiquidSlide(x: number | null, size: number) {
  const reduced = useReducedMotion();
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const placed = React.useRef(false);

  useEffect(() => {
    if (x === null) return;
    if (!placed.current || reduced) {
      left.set(x);
      right.set(x + size);
      placed.current = true;
      return;
    }
    const goingRight = x > left.get();
    const lead = { duration: 200, easing: EASE_OUT };
    const trail = { duration: 440, easing: EASE_OUT };
    left.set(withTiming(x, goingRight ? trail : lead));
    right.set(withTiming(x + size, goingRight ? lead : trail));
  }, [x, size, reduced]);

  return useAnimatedStyle(() => ({ left: left.get(), width: Math.max(0, right.get() - left.get()) }));
}

const SEG_PAD = 4;
const SEG_GAP = 2;

export function Segmented<T extends string>({ options, value, onChange, floating }: SegmentedProps<T>) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const segment = width ? (width - SEG_PAD * 2 - SEG_GAP * (options.length - 1)) / options.length : 0;

  const pillStyle = useLiquidSlide(segment ? SEG_PAD + index * (segment + SEG_GAP) : null, segment);

  return (
    <View
      style={[styles.segmented, floating && shadow]}
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {segment ? <Animated.View style={[styles.segmentPill, pillStyle]} /> : null}
      {options.map((o) => {
        const active = o.key === value;
        return (
          <PressableScale
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            selected={active}
            style={styles.segment}
          >
            <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]} numberOfLines={1}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const tone = avatarTone(name);
  return (
    <View
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.fill }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: size * 0.5, lineHeight: size * 0.56, color: tone.text }}>
        {name[0]?.toUpperCase() || "?"}
      </Text>
    </View>
  );
}

/** A sticker being pressed onto the surface: it lands from slightly larger. */
export function StickIn({ delay = 0, style, children }: { delay?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, { duration: 280, easing: EASE_OUT })));
  }, []);
  const animated = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: reduced ? 1 : 1.14 - 0.14 * progress.get() }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 26, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  // Le vert des autocollants de note : le bouton principal reprend la couleur du logo.
  buttonPrimary: { backgroundColor: colors.leaf },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink },
  buttonDanger: { backgroundColor: colors.tomatoTint },
  buttonDisabled: { opacity: 0.4 },
  buttonOff: { backgroundColor: colors.line },
  buttonLabel: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 20 },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line },
  field: { gap: 6 },
  fieldLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  fieldLabel: { ...text.small, color: colors.ink },
  fieldHint: { fontFamily: fonts.body, fontSize: 13, color: colors.inkMuted },
  input: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, minHeight: 50, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  inputFocused: { borderColor: colors.leaf },
  inputError: { borderColor: colors.tomato },
  fieldStar: { color: colors.tomato, fontFamily: fonts.bodyBold },
  fieldProblem: { flexDirection: "row", alignItems: "center", gap: 6 },
  fieldProblemText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.tomato },
  inputWithReveal: { paddingRight: REVEAL_SIZE + 6 },
  reveal: { position: "absolute", right: 4, top: 0, bottom: 0, width: REVEAL_SIZE, alignItems: "center", justifyContent: "center" },
  segmented: { flexDirection: "row", backgroundColor: colors.surface, borderRadius: 24, padding: 4, gap: 2 },
  segment: { flex: 1, minHeight: 40, borderRadius: 20, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  segmentPill: { position: "absolute", top: SEG_PAD, bottom: SEG_PAD, borderRadius: 20, backgroundColor: colors.ink },
  segmentLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.inkSoft },
  segmentLabelActive: { color: colors.white },
  avatar: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.white },
});
