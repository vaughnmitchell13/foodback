import { createClient } from "@/lib/supabase/server";
import type { MenuStation } from "@/lib/menu-rankings";
import {
  campusClock, choosePublishedMeal, getLocationMeals, menuDateNotice, resolveMenuFilters,
  type LocationKey, type MenuFilters, type Meal,
} from "@/lib/menu-filters";

type DiningSelection = {
  location: LocationKey;
  date: string | null;
  meal: Meal | undefined;
  dateNotice?: string;
  status: "invalid" | "empty" | "error" | "ready";
};

export async function resolveDiningFilters(filters: MenuFilters): Promise<DiningSelection> {
  const requested = resolveMenuFilters(filters);
  const { location, date, meal, valid } = requested;
  const selection = { location, date, meal };
  if (!valid) return { ...selection, status: "invalid" };
  if (date && meal) return { ...selection, status: "ready" };

  const now = campusClock(new Date());
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("published_menu_periods", {
    hall: location, selected_date: date, campus_date: now.date,
    period_ids: meal ? [meal.id] : getLocationMeals(location).map(period => period.id),
  }).returns<{ service_date: string; period_id: number }[]>();
  if (error || !Array.isArray(data)) return { ...selection, status: "error" };
  if (!data.length) return { ...selection, status: "empty" };

  const serviceDate = data[0].service_date;
  const selectedMeal = meal ?? choosePublishedMeal(location, serviceDate, data.map(row => row.period_id), now);
  return {
    location, date: serviceDate, meal: selectedMeal, status: selectedMeal ? "ready" : "empty",
    dateNotice: menuDateNotice(requested, serviceDate, now.date),
  };
}

export async function getDiningMenu(location: LocationKey, date: string, mealId: number) {
  const supabase = await createClient();
  const stations = new Map<number, MenuStation>();
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("menu_offerings")
      .select("offering_id, recipe_id, station_id, station_name, is_favorite, can_vote, vote_score, vote_count, offering_votes(value), offering_servings(...servings(sku, serving_size, calories, protein_g, carbs_g, fat_g, sodium_mg)), ...recipes(name)")
      .eq("location_key", location)
      .eq("date", date)
      .eq("meal_period_id", mealId)
      .order("offering_id")
      .range(offset, offset + pageSize - 1);

    if (error) return null;

    for (const row of data) {
      let station = stations.get(row.station_id);
      if (!station) {
        station = { id: row.station_id, name: row.station_name, dishes: [] };
        stations.set(station.id, station);
      }
      station.dishes.push({
        id: row.offering_id,
        recipeId: row.recipe_id,
        isFavorite: row.is_favorite,
        name: row.name,
        canVote: row.can_vote,
        score: row.vote_score,
        voteCount: row.vote_count,
        myVote: row.offering_votes[0]?.value ?? null,
        servings: row.offering_servings.map((serving) => ({
          sku: serving.sku,
          servingSize: serving.serving_size,
          calories: serving.calories,
          proteinG: serving.protein_g,
          carbsG: serving.carbs_g,
          fatG: serving.fat_g,
          sodiumMg: serving.sodium_mg,
        })),
      });
    }
    if (data.length < pageSize) break;
  }

  for (const station of stations.values()) {
    station.dishes.sort((a, b) => a.name.localeCompare(b.name, "en"));
  }
  return [...stations.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}
