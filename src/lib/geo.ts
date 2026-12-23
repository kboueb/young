export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`, { headers: { "Accept-Language": "fr" } });
    const data = await res.json();
    // Deux repères suffisent (« Amitié 2, Fann-Point E-Amitié »), sans le préfixe des découpages administratifs.
    const parts: string[] = (data.display_name ?? "").split(",").map((p: string) => bareArea(p)).filter(Boolean);
    return parts.slice(0, 2).join(", ") || "Position inconnue";
  } catch { return "Position inconnue"; }
}

/** « Commune de Hann Bel-Air » → « Hann Bel-Air » : les découpages administratifs perdent leur préfixe. */
function bareArea(name: string): string {
  return name.replace(/^(commune d'arrondissement|commune|arrondissement)\s+(des|de la|de|du|d')\s*/i, "").trim();
}

/**
 * La rue et le quartier d'un point (« Avenue Cheikh Anta Diop, Almadies »), pour distinguer deux lieux du même nom.
 * La ville est ajoutée hors de Dakar. Null si rien n'est connu ou si la recherche échoue.
 */
export async function streetAndArea(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&zoom=18&addressdetails=1`, { headers: { "Accept-Language": "fr" } });
    const a = (await res.json()).address ?? {};
    const area = a.neighbourhood ?? a.suburb ?? a.quarter ?? a.city_district;
    const city = a.city ?? a.town ?? a.village;
    const parts = [a.road, area ? bareArea(area) : null, city && city !== "Dakar" ? city : null].filter(Boolean) as string[];
    return parts.length ? [...new Set(parts)].join(", ") : null;
  } catch { return null; }
}
