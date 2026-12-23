#!/usr/bin/env python3
"""Enregistre dans la table `restaurants` les lieux nommés d'un export Overpass (JSON).

Usage :
  SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_KEY=<clé service> \
    python3 scripts/import_osm_places.py export.json [--dry-run]

Les lieux déjà présents (même osm_type + osm_id) sont laissés tels quels : le script peut être relancé.
Les correspondances cuisine / formule / type reprennent celles de src/lib/osm.ts.
Données © les contributeurs d'OpenStreetMap (ODbL).
"""
import json, math, os, sys, urllib.request

RESTO = {"restaurant", "fast_food", "cafe", "food_court"}
CLUB = {"nightclub", "bar", "pub", "hookah_lounge"}

CUISINES = {
    "senegalese": "senegalese",
    "french": "french", "crepe": "french", "bistro": "french",
    "asian": "asian", "chinese": "asian", "japanese": "asian", "sushi": "asian", "ramen": "asian", "noodle": "asian",
    "vietnamese": "asian", "thai": "asian", "korean": "asian", "indian": "asian",
    "african": "african", "west_african": "african", "ivorian": "african", "ethiopian": "african",
    "moroccan": "african", "cameroonian": "african", "malian": "african",
    "burger": "fast-food", "pizza": "fast-food", "kebab": "fast-food", "sandwich": "fast-food",
    "fried_chicken": "fast-food", "chicken": "fast-food", "hot_dog": "fast-food", "fast_food": "fast-food",
}
STYLES = {
    "seafood": "seafood", "fish": "seafood", "fish_and_chips": "seafood",
    "fine_dining": "gastro", "buffet": "buffet", "brunch": "brunch", "breakfast": "brunch",
    "hookah": "bar_chicha", "shisha": "bar_chicha",
}
CATEGORIES = {
    "amenity:nightclub": "nightclub", "amenity:bar": "bar", "amenity:pub": "pub", "amenity:hookah_lounge": "chicha",
    "leisure:beach_resort": "beach",
    "leisure:sports_centre": "sport", "leisure:fitness_centre": "sport", "leisure:swimming_pool": "sport",
    "leisure:golf_course": "sport", "leisure:horse_riding": "sport", "leisure:stadium": "sport", "leisure:dance": "sport",
    "leisure:park": "nature", "leisure:nature_reserve": "nature", "tourism:zoo": "nature", "tourism:aquarium": "nature",
    "tourism:viewpoint": "nature",
    "leisure:bowling_alley": "games", "leisure:amusement_arcade": "games", "leisure:escape_game": "games",
    "leisure:miniature_golf": "games", "leisure:trampoline_park": "games", "leisure:water_park": "games",
    "tourism:theme_park": "games",
    "tourism:museum": "culture", "tourism:gallery": "culture", "tourism:attraction": "culture", "amenity:arts_centre": "culture",
    "amenity:cinema": "show", "amenity:theatre": "show",
}


# Un nom qui ne dit que le genre du lieu (« Restaurant », « fast food ») ne permet de reconnaître personne : on l'écarte.
GENERIC = {"restaurant", "resto", "restau", "fast", "food", "fastfood", "bar", "cafe", "café", "snack", "dibiterie", "tangana",
           "gargote", "cafeteria", "cafétéria", "pizzeria", "boulangerie", "patisserie", "pâtisserie", "club", "night", "nightclub",
           "pub", "lounge", "parc", "park", "jardin", "stade", "terrain", "gym", "salle", "de", "du", "le", "la", "les", "sport",
           "sports", "et", "the", "foot", "football", "basket", "public", "municipal"}


def is_generic(name):
    words = "".join(c if c.isalnum() else " " for c in name.lower()).split()
    return all(w in GENERIC for w in words)


def to_row(e):
    tags = e.get("tags") or {}
    name = " ".join((tags.get("name") or "").split())
    lat = e.get("lat", (e.get("center") or {}).get("lat"))
    lng = e.get("lon", (e.get("center") or {}).get("lon"))
    if len(name) < 2 or is_generic(name) or lat is None or lng is None:
        return None
    amenity = tags.get("amenity")
    cuisine, styles, category = None, [], None
    if amenity in RESTO:
        kind = "resto"
        values = [v.strip() for v in (tags.get("cuisine") or "").lower().replace(",", ";").split(";") if v.strip()]
        cuisine = next((CUISINES[v] for v in values if v in CUISINES), None)
        if cuisine is None:
            cuisine = "fast-food" if amenity == "fast_food" else ("other" if values else None)
        styles = list(dict.fromkeys(STYLES[v] for v in values if v in STYLES))
    else:
        kind = "club" if amenity in CLUB else "activity"
        keys = ["amenity"] if kind == "club" else ["leisure", "tourism", "amenity"]
        category = next((CATEGORIES[f"{k}:{tags[k]}"] for k in keys if f"{k}:{tags.get(k)}" in CATEGORIES), None)
        if category is None:
            return None
    address = " ".join(p for p in (tags.get("addr:housenumber"), tags.get("addr:street")) if p).strip() or None
    return {
        "name": name[:120], "lat": lat, "lng": lng, "address": address,
        "osm_type": e["type"], "osm_id": e["id"], "created_by": None,
        "kind": kind, "cuisine_type": cuisine, "styles": styles, "category": category,
    }


def meters(a, b):
    dx = (a["lng"] - b["lng"]) * 111320 * math.cos(math.radians(a["lat"]))
    return math.hypot(dx, (a["lat"] - b["lat"]) * 110540)


def call(method, path, body=None, extra=None):
    key = os.environ["SUPABASE_SERVICE_KEY"]
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json", **(extra or {})}
    req = urllib.request.Request(os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/" + path,
                                 data=json.dumps(body).encode() if body is not None else None, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=60) as res:
        raw = res.read()
        return json.loads(raw) if raw else None


def main():
    path = next(a for a in sys.argv[1:] if not a.startswith("--"))
    dry = "--dry-run" in sys.argv
    rows = [r for r in map(to_row, json.load(open(path))["elements"]) if r]

    # Un même lieu est parfois saisi deux fois (un point et son bâtiment) : même nom à moins de 60 m, on n'en garde qu'un.
    kept = []
    for r in rows:
        if not any(k["kind"] == r["kind"] and k["name"].lower() == r["name"].lower() and meters(k, r) < 60 for k in kept):
            kept.append(r)

    existing = set()
    if not dry:
        start = 0
        while True:
            page = call("GET", f"restaurants?select=osm_type,osm_id&osm_id=not.is.null&order=id&offset={start}&limit=1000")
            existing.update((p["osm_type"], p["osm_id"]) for p in page)
            if len(page) < 1000:
                break
            start += 1000
    todo = [r for r in kept if (r["osm_type"], r["osm_id"]) not in existing]

    counts = {}
    for r in todo:
        counts[r["kind"]] = counts.get(r["kind"], 0) + 1
    print(f"{len(rows)} lieux lus, {len(rows) - len(kept)} doublons écartés, {len(kept) - len(todo)} déjà en base, {len(todo)} à ajouter : {counts}")
    if dry:
        return
    for i in range(0, len(todo), 200):
        call("POST", "restaurants", todo[i:i + 200], {"Prefer": "return=minimal"})
    print("Import terminé.")


if __name__ == "__main__":
    main()
