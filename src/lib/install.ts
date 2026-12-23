import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * D'où la personne ouvre le site, pour lui montrer les bons gestes d'installation.
 * Null quand il n'y a rien à montrer : app native, app déjà installée, navigateur qui n'installe pas.
 */
export type InstallContext = "ios-safari" | "ios-browser" | "ios-inapp" | "android" | "prompt";

const SEEN_KEY = "youtag:install-guide-seen";

interface InstallPrompt {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// L'invitation du navigateur arrive souvent avant que l'app ne démarre : index.html la met de côté ici.
const pending = (): InstallPrompt | null => (globalThis as any).__youtagInstall ?? null;

export const canPrompt = (): boolean => Platform.OS === "web" && !!pending();

export function isInstalled(): boolean {
  if (Platform.OS !== "web") return true;
  return (navigator as any).standalone === true || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

export function installContext(): InstallContext | null {
  if (Platform.OS !== "web" || isInstalled()) return null;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) {
    // Les navigateurs intégrés aux apps (Instagram, Facebook, TikTok…) ne savent pas installer : il faut passer par Safari.
    if (/FBAN|FBAV|Instagram|TikTok|musical_ly|Snapchat|Line\//.test(ua)) return "ios-inapp";
    return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "ios-browser" : "ios-safari";
  }
  if (/Android/.test(ua)) return "android";
  // Ordinateur : seulement si le navigateur propose lui-même l'installation.
  return pending() ? "prompt" : null;
}

/** Ouvre l'invitation d'installation du navigateur. Vrai si la personne a accepté. */
export async function promptInstall(): Promise<boolean> {
  const event = pending();
  if (!event) return false;
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    (globalThis as any).__youtagInstall = null;
    return outcome === "accepted";
  } catch {
    return false;
  }
}

const OPEN_EVENT = "youtag-install-guide";

/** Rouvre le tuto à la demande (depuis le profil), même s'il a déjà été fermé. */
export function openInstallGuide(): void {
  if (Platform.OS === "web") window.dispatchEvent(new Event(OPEN_EVENT));
}

/** Écoute cette demande. Rend de quoi arrêter l'écoute. */
export function onInstallGuideRequest(listener: () => void): () => void {
  if (Platform.OS !== "web") return () => {};
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

export async function guideSeen(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(SEEN_KEY)) === "1"; } catch { return false; }
}

export function markGuideSeen(): void {
  AsyncStorage.setItem(SEEN_KEY, "1").catch(() => {});
}
