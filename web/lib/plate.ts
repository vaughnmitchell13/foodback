const nutrientKeys = ["calories", "proteinG", "carbsG", "fatG", "sodiumMg"] as const;

export type PlateTotals = Record<(typeof nutrientKeys)[number], number | null>;
export type PlateServing = PlateTotals & { sku: string; servingSize: string | null };
export type PlateEntry = { offeringId: string; sku: string; quantity: number };

type PlateMenu = { dishes: { id: string; servings: PlateServing[] }[] }[];

function menuDishes(stations: PlateMenu) {
  return new Map(stations.flatMap((station) => station.dishes.map((dish) => [dish.id, dish] as const)));
}

export function addServing(entries: PlateEntry[], offeringId: string, sku: string, quantity: number): PlateEntry[] {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return entries;

  const existing = entries.find((entry) => entry.offeringId === offeringId && entry.sku === sku);
  if (!existing) return [...entries, { offeringId, sku, quantity }];

  const combined = existing.quantity + quantity;
  if (!Number.isSafeInteger(combined)) return entries;
  return entries.map((entry) => entry === existing ? { ...entry, quantity: combined } : entry);
}

export function restorePlate(raw: string | null, stations: PlateMenu): PlateEntry[] {
  if (!raw) return [];
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(saved)) return [];

  const dishes = menuDishes(stations);
  let entries: PlateEntry[] = [];
  for (const row of saved) {
    if (!row || typeof row !== "object") continue;
    const dish = dishes.get(row.offeringId);
    if (dish?.servings.some((serving) => serving.sku === row.sku)) {
      entries = addServing(entries, dish.id, row.sku, row.quantity);
    }
  }
  return entries;
}

export function getPlateTotals(entries: PlateEntry[], stations: PlateMenu): PlateTotals {
  const dishes = menuDishes(stations);
  const totals: PlateTotals = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, sodiumMg: 0 };
  for (const entry of entries) {
    const serving = dishes.get(entry.offeringId)?.servings.find((option) => option.sku === entry.sku);
    for (const nutrient of nutrientKeys) {
      const amount = serving?.[nutrient];
      const subtotal = totals[nutrient];
      totals[nutrient] = amount == null || subtotal === null ? null : subtotal + amount * entry.quantity;
    }
  }
  return totals;
}
