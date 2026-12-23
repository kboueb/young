import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from "react-native-reanimated";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { avatarTone, colors, EASE_OUT, fonts, shadow, text } from "../theme";

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function Icon({ name, size = 22, color = colors.ink }: { name: IconName; size?: number; color?: string }) {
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
  const fg = variant === "primary" ? colors.white : variant === "danger" ? colors.tomato : colors.ink;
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
        disabled && styles.buttonDisabled,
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
}

export function Field({ label, hint, style, onFocus, onBlur, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.cobalt}
        cursorColor={colors.cobalt}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={[styles.input, focused && styles.inputFocused, style]}
      />
    </View>
  );
}

interface SegmentedProps<T extends string> {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  floating?: boolean;
}

export function Segmented<T extends string>({ options, value, onChange, floating }: SegmentedProps<T>) {
  return (
    <View style={[styles.segmented, floating && shadow]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <PressableScale
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            selected={active}
            style={[styles.segment, active && styles.segmentActive]}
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
  buttonPrimary: { backgroundColor: colors.cobalt },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.ink },
  buttonDanger: { backgroundColor: colors.tomatoTint },
  buttonDisabled: { opacity: 0.4 },
  buttonLabel: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 20 },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line },
  field: { gap: 6 },
  fieldLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  fieldLabel: { ...text.small, color: colors.ink },
  fieldHint: { fontFamily: fonts.body, fontSize: 13, color: colors.inkMuted },
  input: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, minHeight: 50, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  inputFocused: { borderColor: colors.cobalt },
  segmented: { flexDirection: "row", backgroundColor: colors.surface, borderRadius: 24, padding: 4, gap: 2 },
  segment: { flex: 1, minHeight: 40, borderRadius: 20, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  segmentActive: { backgroundColor: colors.ink },
  segmentLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.inkSoft },
  segmentLabelActive: { color: colors.white },
  avatar: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.white },
});
