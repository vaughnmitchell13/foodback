import Link from "next/link";
import { Suspense } from "react";
import { FavoriteButton } from "@/components/favorite-button";
import styles from "@/components/tray-workspace.module.css";
import { getLocationLabel, type LocationKey } from "@/lib/menu-filters";
import { createClient } from "@/lib/supabase/server";

type Favorite = {
  recipe_id: string;
  location_key: LocationKey;
  name: string;
  stations: string[];
  servings: { serving_size: string | null; calories: number | null }[];
};

async function SavedDishes() {
  const supabase = await createClient();
  const favorites: Favorite[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.rpc("read_recipe_favorites")
      .order("name").order("location_key").order("recipe_id")
      .range(offset, offset + pageSize - 1)
      .returns<Favorite[]>();
    if (error || !Array.isArray(data)) {
      return <p className={styles.status} role="alert">Couldn’t load your favorites. Please try again.</p>;
    }
    favorites.push(...data);
    if (data.length < pageSize) break;
  }

  if (!favorites.length) {
    return (
      <p className={styles.status}>
        <strong>No favorites yet.</strong>
        Use the star beside a dish on the <Link className={styles.dishLink} href="/protected">menu</Link> to save it here.
      </p>
    );
  }

  return (
    <ul className={styles.rankingGrid} aria-label="Favorite dishes">
      {favorites.map((dish) => (
        <li key={`${dish.location_key}:${dish.recipe_id}`} className={styles.panel}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 break-words">
              <h2>{dish.name}</h2>
              <p className={styles.detail}>
                {getLocationLabel(dish.location_key)} · {dish.stations.join(", ") || "Station unavailable"}
              </p>
            </div>
            <FavoriteButton location={dish.location_key} recipeId={dish.recipe_id} name={dish.name} isFavorite />
          </div>
          {dish.servings.length ? (
            <dl className="mt-4 divide-y border-t text-sm" aria-label="Calories per serving">
              {dish.servings.map(({ serving_size, calories }) => (
                <div key={JSON.stringify([serving_size, calories])} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 last:pb-0">
                  <dt className="min-w-0 break-words">{serving_size?.trim() || "Serving size unavailable"}</dt>
                  <dd className="font-semibold tabular-nums">
                    {calories === null ? "Calories unavailable" : `${calories.toLocaleString("en-US", { maximumFractionDigits: 0 })} cal`}
                  </dd>
                </div>
              ))}
            </dl>
          ) : <p className={styles.empty}>Calories per serving unavailable.</p>}
        </li>
      ))}
    </ul>
  );
}

export default function FavoritesPage() {
  return (
    <>
      <header className={styles.heading}><h1>Favorites</h1></header>
      <Suspense fallback={<p className={styles.status} role="status">Loading favorites…</p>}>
        <SavedDishes />
      </Suspense>
    </>
  );
}
