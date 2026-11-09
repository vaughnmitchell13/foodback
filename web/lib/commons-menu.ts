import { createClient } from "@/lib/supabase/server";

export const meals = [
  { value: "breakfast", label: "Breakfast", id: 10 },
  { value: "brunch", label: "Brunch", id: 13 },
  { value: "lunch", label: "Lunch", id: 25 },
  { value: "dinner", label: "Dinner", id: 16 },
  { value: "all-day", label: "All day", id: 4 },
] as const;

type Station = {
  id: number;
  name: string;
  dishes: { id: string; name: string; canVote: boolean; score: number; myVote: number | null }[];
};

export async function getCommonsMenu(date: string, mealId: number) {
  const supabase = await createClient();
  const stations = new Map<number, Station>();
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("menu_offerings")
      .select("offering_id, station_id, station_name, can_vote, vote_score, offering_votes(value), ...recipes(name)")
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
        myVote: row.offering_votes[0]?.value ?? null,
      });
    }
    if (data.length < pageSize) break;
  }

  for (const station of stations.values()) {
    station.dishes.sort((a, b) => a.name.localeCompare(b.name, "en"));
  }
  return [...stations.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}
