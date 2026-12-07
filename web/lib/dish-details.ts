import { createClient } from "@/lib/supabase/server";
import { locations, type LocationKey } from "@/lib/menu-filters";

export type NutritionServing = {
  sku: string;
  servingSize: string | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  sodiumMg: number | null;
  ingredients: string | null;
  allergenStatement: string | null;
  allergenInformationIncomplete: boolean | null;
};

export type DishDetails = {
  id: string;
  recipeId: string;
  isFavorite: boolean;
  location: LocationKey;
  name: string;
  description: string | null;
  stationName: string;
  date: string;
  mealId: number;
  canVote: boolean;
  score: number;
  voteCount: number;
  myVote: number | null;
  servings: NutritionServing[];
};

export type DishDetailsResult =
  | { status: "found"; dish: DishDetails }
  | { status: "not-found" }
  | { status: "error" };

export async function getDishDetails(offeringId: string): Promise<DishDetailsResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("menu_offerings")
      .select(`
        offering_id, recipe_id, is_favorite, location_key, station_name, date, meal_period_id,
        can_vote, vote_score, vote_count, offering_votes(value),
        ...recipes(name, description),
        offering_servings(...servings(
          sku, serving_size, calories, protein_g, carbs_g, fat_g, sodium_mg,
          ingredients, allergen_statement, allergen_information_incomplete
        ))
      `)
      .eq("offering_id", offeringId)
      .in("location_key", locations.map(location => location.key))
      .maybeSingle();

    if (error) return { status: "error" };
    if (!data) return { status: "not-found" };

    return {
      status: "found",
      dish: {
        id: data.offering_id,
        recipeId: data.recipe_id,
        isFavorite: data.is_favorite,
        location: data.location_key,
        name: data.name,
        description: data.description,
        stationName: data.station_name,
        date: data.date,
        mealId: data.meal_period_id,
        canVote: data.can_vote,
        score: data.vote_score,
        voteCount: data.vote_count,
        myVote: data.offering_votes[0]?.value ?? null,
        servings: data.offering_servings
          .map((serving) => ({
            sku: serving.sku,
            servingSize: serving.serving_size,
            calories: serving.calories,
            proteinG: serving.protein_g,
            carbsG: serving.carbs_g,
            fatG: serving.fat_g,
            sodiumMg: serving.sodium_mg,
            ingredients: serving.ingredients,
            allergenStatement: serving.allergen_statement,
            allergenInformationIncomplete: serving.allergen_information_incomplete,
          }))
          .sort((a, b) =>
            (a.servingSize ?? "").localeCompare(b.servingSize ?? "", "en", { numeric: true })
            || a.sku.localeCompare(b.sku, "en"),
          ),
      },
    };
  } catch {
    return { status: "error" };
  }
}
