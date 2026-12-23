import { Easing } from "react-native-reanimated";

export const colors = {
  ground: "#EEF3EA",
  surface: "#FFFFFF",
  sunk: "#E1E9DC",
  line: "#CBD6C6",
  ink: "#10231A",
  inkSoft: "#3D5146",
  inkMuted: "#56685D",
  cobalt: "#2438D6",
  cobaltTint: "#DFE3FB",
  banana: "#FFD426",
  bananaInk: "#352A00",
  leaf: "#128247",
  leafTint: "#D9EEDF",
  tomato: "#D8361F",
  tomatoTint: "#FBE4DF",
  white: "#FFFFFF",
  scrim: "rgba(16,35,26,0.38)",
} as const;

// Custom faces carry their own weight: never pair these with fontWeight.
export const fonts = {
  display: "SofiaSansCondensed_900Black",
  displayBold: "SofiaSansCondensed_800ExtraBold",
  body: "SofiaSans_400Regular",
  bodyMedium: "SofiaSans_600SemiBold",
  bodyBold: "SofiaSans_700Bold",
} as const;

export const text = {
  title: { fontFamily: fonts.display, fontSize: 38, lineHeight: 38, color: colors.ink, textTransform: "uppercase" },
  heading: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 26, color: colors.ink, textTransform: "uppercase" },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19, color: colors.inkSoft },
} as const;

export const shadow = {
  shadowColor: colors.ink,
  shadowOpacity: 0.2,
  shadowRadius: 5,
  shadowOffset: { width: 0, height: 3 },
  elevation: 4,
} as const;

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

export function scoreTone(score: number): { fill: string; text: string; tint: string } {
  if (score >= 8) return { fill: colors.leaf, text: colors.white, tint: colors.leafTint };
  if (score >= 6) return { fill: colors.banana, text: colors.bananaInk, tint: "#FFF3BF" };
  return { fill: colors.tomato, text: colors.white, tint: colors.tomatoTint };
}

export function scoreWord(score: number): string {
  if (score >= 9) return "Incontournable";
  if (score >= 8) return "Excellent";
  if (score >= 6) return "Bon";
  if (score >= 4) return "Moyen";
  return "À éviter";
}

export function formatScore(score: number): string {
  return score.toFixed(1).replace(".", ",");
}

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** A stable tilt between -6° and 6°, so a sticker never moves between renders. */
export function tiltFor(seed: string): number {
  return (hash(seed) % 13) - 6;
}

const AVATAR_TONES = [
  { fill: colors.cobalt, text: colors.white },
  { fill: colors.leaf, text: colors.white },
  { fill: colors.tomato, text: colors.white },
  { fill: colors.banana, text: colors.bananaInk },
];

export function avatarTone(name: string) {
  return AVATAR_TONES[hash(name) % AVATAR_TONES.length];
}

/** Sticker width on the map grows with the score, from 44 to 64. */
export function pinWidth(score: number): number {
  const s = Math.min(10, Math.max(1, score));
  return Math.round(44 + ((s - 1) / 9) * 20);
}
