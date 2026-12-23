import type { PlaceKind, Spot } from "../types";
import { kindOf } from "./kinds";
import { restaurantKeyOf } from "../stores/useSpotsStore";

/** Notes d'un même univers à publier pour son badge (Fine bouche, Noctambule, Aventurier). */
const KIND_GOAL = 5;
/** Notes sur un même lieu pour « Fidèle ». */
const LOYAL_GOAL = 3;

const KIND_BADGE: Record<PlaceKind, string> = { resto: "foodie", club: "night_owl", activity: "adventurer" };

/**
 * Les badges obtenus par une personne, déduits des notes publiées.
 * `rank` est sa place au classement (1 = première), ou null si elle est inconnue.
 */
export function earnedBadges(spots: Spot[], userId: string, rank: number | null): Set<string> {
  const earned = new Set<string>();
  const mine = spots.filter(s => s.user_id === userId);
  if (mine.length === 0) return earned;
  earned.add("first_spot");

  // Pionnier : la plus ancienne note d'un lieu est la sienne.
  const firstByPlace = new Map<string, Spot>();
  for (const s of spots) {
    const key = restaurantKeyOf(s);
    const first = firstByPlace.get(key);
    if (!first || s.created_at < first.created_at) firstByPlace.set(key, s);
  }
  for (const first of firstByPlace.values()) {
    if (first.user_id === userId) { earned.add("pioneer"); break; }
  }

  const perKind: Record<PlaceKind, number> = { resto: 0, club: 0, activity: 0 };
  const perPlace = new Map<string, number>();
  for (const s of mine) {
    perKind[kindOf(s)] += 1;
    const key = restaurantKeyOf(s);
    perPlace.set(key, (perPlace.get(key) ?? 0) + 1);
  }
  for (const kind of Object.keys(perKind) as PlaceKind[]) {
    if (perKind[kind] >= KIND_GOAL) earned.add(KIND_BADGE[kind]);
  }
  if (perKind.resto > 0 && perKind.club > 0 && perKind.activity > 0) earned.add("all_rounder");
  for (const n of perPlace.values()) {
    if (n >= LOYAL_GOAL) { earned.add("loyal"); break; }
  }

  if (rank !== null && rank <= 10) earned.add("top10");
  return earned;
}
