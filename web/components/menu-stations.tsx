"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { DishVotes } from "@/components/dish-votes";
import { formatScore, rankDishes, type MenuStation } from "@/lib/menu-rankings";

function revealDish(id: string, container: HTMLDivElement | null) {
  const dish = document.getElementById(id);
  if (!(dish instanceof HTMLDetailsElement) || !container?.contains(dish)) return;

  const station = dish.parentElement?.closest("details[data-menu-station]");
  if (station instanceof HTMLDetailsElement) station.open = true;
  dish.open = true;
  dish.querySelector("summary")?.focus({ preventScroll: true });
  dish.scrollIntoView({ block: "start" });
}

export function MenuStations({ stations, date, meal }: { stations: MenuStation[]; date: string; meal: string }) {
  const container = useRef<HTMLDivElement>(null);
  const query = new URLSearchParams({ date, meal });
  const popular = rankDishes(stations).slice(0, 3);
  const votingLocked = stations.every((station) => station.dishes.every((dish) => !dish.canVote));

  useEffect(() => {
    function revealHash() {
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (id.startsWith("dish-")) revealDish(id, container.current);
    }

    revealHash();
    window.addEventListener("hashchange", revealHash);
    return () => window.removeEventListener("hashchange", revealHash);
  }, []);

  return (
    <div ref={container} className="space-y-4">
      <section aria-labelledby="popular-today" className="space-y-2">
        <h2 id="popular-today" className="text-sm font-semibold">Popular Today</h2>
        <p className="text-sm text-muted-foreground">Highest positive scores for the selected date and meal.</p>
        {popular.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {popular.map((dish) => (
              <li key={dish.id}>
                <Link
                  href={`/protected/dishes/${encodeURIComponent(dish.id)}?${query}`}
                  prefetch={false}
                  className="inline-flex flex-wrap items-baseline gap-x-2 rounded-full border bg-muted px-3 py-2 text-sm hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span className="font-medium">{dish.name}</span>
                  <span className="text-xs text-muted-foreground">{dish.stationName}</span>
                  <span className="text-xs tabular-nums">Score {formatScore(dish.score)} · {dish.voteCount} {dish.voteCount === 1 ? "vote" : "votes"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No positively rated items for this date and meal yet.</p>
        )}
      </section>
      <p className="text-sm text-muted-foreground">Select a dish for full nutrition details, or expand Calories for a quick look. Click your selected vote again to remove it.</p>
      {votingLocked && <p className="text-sm text-muted-foreground">Voting is locked for this meal.</p>}
      {stations.map((station) => (
        <details key={station.id} data-menu-station className="group/station rounded-lg border">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg p-4 hover:bg-muted/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
            <ChevronRight size={18} aria-hidden="true" className="shrink-0 transition-transform group-open/station:rotate-90" />
            <h2 className="min-w-0 break-words font-semibold">{station.name}</h2>
            <span className="ml-auto shrink-0 text-sm text-muted-foreground">{station.dishes.length} {station.dishes.length === 1 ? "item" : "items"}</span>
          </summary>
          <ul className="divide-y border-t px-4">
            {station.dishes.map((dish) => (
              <li key={dish.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/protected/dishes/${encodeURIComponent(dish.id)}?${query}`}
                    prefetch={false}
                    className="inline-block break-words rounded-sm py-1 font-medium underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {dish.name}
                  </Link>
                <details id={`dish-${dish.id}`} className="group/dish scroll-mt-12">
                  <summary aria-label={`Calories for ${dish.name}`} className="cursor-pointer list-none rounded-sm py-1 hover:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
                    <span className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                      Calories <ChevronDown size={14} aria-hidden="true" className="transition-transform group-open/dish:rotate-180" />
                    </span>
                  </summary>
                  <div className="mt-2 space-y-2 rounded-md bg-muted/50 p-3 text-sm">
                    <h3 className="font-medium">Calories per serving</h3>
                    {dish.servings.length > 0 ? (
                      <dl className="space-y-2">
                        {dish.servings.map((serving) => (
                          <div key={serving.sku} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <dt className="break-words text-muted-foreground">{serving.servingSize?.trim() || "Serving size not provided"}</dt>
                            <dd className="font-medium tabular-nums">{serving.calories === null ? "Calories unavailable" : `${serving.calories.toLocaleString("en-US")} cal`}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="text-muted-foreground">Calorie information is not available for this dish.</p>
                    )}
                    <p className="text-xs text-muted-foreground">As published by W&amp;M Dining.</p>
                  </div>
                </details>
                </div>
                <DishVotes
                  offeringId={dish.id}
                  name={dish.name}
                  canVote={dish.canVote}
                  initialScore={dish.score}
                  initialVote={dish.myVote}
                  voteCount={dish.voteCount}
                />
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
