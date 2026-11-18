import { createClient } from "@/lib/supabase/server";
import type { MenuStation } from "@/lib/menu-rankings";

export async function getCommonsMenu(date: string, mealId: number) {
  const supabase = await createClient();
  const stations = new Map<number, MenuStation>();
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("menu_offerings")
      .select("offering_id, station_id, station_name, can_vote, vote_score, vote_count, offering_votes(value), offering_servings(...servings(sku, serving_size, calories, protein_g, carbs_g, fat_g, sodium_mg)), ...recipes(name)")
      .eq("location_key", "commons-dining-hall")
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
