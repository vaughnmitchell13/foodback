"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { DishVotes } from "@/components/dish-votes";
import { getLocationMeals, type LocationKey } from "@/lib/menu-filters";
import { formatScore, type MenuServing, type MenuStation } from "@/lib/menu-rankings";
import styles from "./tray-station-menu.module.css";

type StationMenuProps = {
  station: MenuStation;
  location: LocationKey;
  date: string;
  meal: string;
  description?: string;
  onBackToStations?: () => void;
  revealDishId?: string | null;
};

const previewCount = 4;

function portionLabel(serving: MenuServing | undefined, maximumFractionDigits = 3) {
  if (!serving) return "Serving information unavailable";
  const calories = serving.calories === null ? "Calories unavailable" : `${serving.calories.toLocaleString("en-US", { maximumFractionDigits })} cal`;
  return [calories, serving.servingSize?.trim()].filter(Boolean).join(" · ");
}

function ServingFacts({ serving }: { serving: MenuServing }) {
  const nutrients = [
    ["Protein", serving.proteinG, "g"],
    ["Carbs", serving.carbsG, "g"],
    ["Fat", serving.fatG, "g"],
    ["Sodium", serving.sodiumMg, "mg"],
  ] as const;

  return (
    <div>
      <p className={styles.portion}>{portionLabel(serving)}{!serving.servingSize?.trim() && " · Serving size not provided"}</p>
      <dl className={styles.nutrients}>
        {nutrients.map(([label, value, unit]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value === null ? "Not provided" : `${value.toLocaleString("en-US")} ${unit}`}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TrayStationMenu({ station, location, date, meal, description, onBackToStations, revealDishId }: StationMenuProps) {
  const [showAll, setShowAll] = useState(() => station.dishes.findIndex((dish) => dish.id === revealDishId) >= previewCount);
  const query = new URLSearchParams({ location, date, meal });
  const mealName = getLocationMeals(location).find((option) => option.value === meal)?.label ?? meal;
  const dishCount = station.dishes.length;
  const dishes = showAll ? station.dishes : station.dishes.slice(0, previewCount);

  useEffect(() => {
    if (!revealDishId) return;
    const dish = document.getElementById(`dish-${revealDishId}`);
    if (!(dish instanceof HTMLDetailsElement)) return;
    dish.open = true;
    dish.querySelector("summary")?.focus({ preventScroll: true });
    dish.scrollIntoView({ block: "start" });
  }, [revealDishId]);

  return (
    <section className={styles.card} aria-labelledby="station-menu-heading">
      <header className={styles.header}>
        <h2 id="station-menu-heading" tabIndex={-1}>{station.name}</h2>
        {description && <p>{description}</p>}
      </header>
      <div className={styles.rowHead}>
        <h3>{mealName} menu</h3>
        <span>{dishCount} {dishCount === 1 ? "dish" : "dishes"}</span>
      </div>
      <ul id="station-dishes" className={styles.dishes}>
        {dishes.map((dish) => (
          <li key={dish.id} className={styles.row}>
            <div className={styles.dishHeader}>
              <Link
                href={`/protected/dishes/${encodeURIComponent(dish.id)}?${query}`}
                prefetch={false}
                className={styles.dishName}
              >
                {dish.name}
              </Link>
              {(dish.canVote || dish.myVote !== null) && (
                <DishVotes
                  offeringId={dish.id}
                  name={dish.name}
                  canVote={dish.canVote}
                  initialScore={dish.score}
                  initialVote={dish.myVote}
                  voteCount={dish.voteCount}
                />
              )}
            </div>
            <details className={styles.details} id={`dish-${dish.id}`}>
              <summary aria-label={`Serving details for ${dish.name}`}>
                <span>{portionLabel(dish.servings[0], 0)}</span>
                <span className={styles.activity}>
                  {!dish.canVote && dish.myVote === null && dish.voteCount > 0 &&
                    `Score ${formatScore(dish.score)} · ${dish.voteCount} ${dish.voteCount === 1 ? "vote" : "votes"}`}
                </span>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className={styles.expanded}>
                {dish.servings.map((serving) => <ServingFacts key={serving.sku} serving={serving} />)}
                {dish.servings.length === 0 && <p>Nutrition information is unavailable for this dish.</p>}
              </div>
            </details>
          </li>
        ))}
      </ul>
      {dishCount === 0 && <p className={styles.empty}>No dishes published for this station.</p>}
      <div className={styles.actions}>
        {dishCount > previewCount && (
          <button type="button" className={styles.more} aria-expanded={showAll} aria-controls="station-dishes" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer dishes" : `Show all ${dishCount} dishes`}
          </button>
        )}
        {onBackToStations && <button type="button" className={styles.back} onClick={onBackToStations}>Back to stations</button>}
      </div>
    </section>
  );
}
