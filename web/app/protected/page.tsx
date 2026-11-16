import { Suspense } from "react";
import { DishVotes } from "@/components/dish-votes";
import { MenuFilters } from "@/components/menu-filters";
import { getCommonsMenu } from "@/lib/commons-menu";
import { resolveMenuFilters, type MenuPageProps } from "@/lib/menu-filters";
import { formatScore, rankDishes } from "@/lib/menu-rankings";

async function Stations({ date, mealId }: { date: string; mealId: number }) {
  const stations = await getCommonsMenu(date, mealId);
  if (stations === null) return <p role="alert">Couldn’t load the menu. Please try again.</p>;
  if (stations.length === 0) return <p>No menu is available for this date and meal.</p>;

  const popular = rankDishes(stations).slice(0, 3);
  const votingLocked = stations.every((station) => station.dishes.every((dish) => !dish.canVote));

  return (
    <>
      <section aria-labelledby="popular-today" className="space-y-2">
        <h2 id="popular-today" className="text-sm font-semibold">Popular Today</h2>
        <p className="text-sm text-muted-foreground">Highest positive scores for the selected date and meal.</p>
        {popular.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {popular.map((dish) => (
              <li key={dish.id}>
                <a
                  href={`#dish-${encodeURIComponent(dish.id)}`}
                  className="inline-flex flex-wrap items-baseline gap-x-2 rounded-full border bg-muted px-3 py-2 text-sm hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <span className="font-medium">{dish.name}</span>
                  <span className="text-xs text-muted-foreground">{dish.stationName}</span>
                  <span className="text-xs tabular-nums">Score {formatScore(dish.score)} · {dish.voteCount} {dish.voteCount === 1 ? "vote" : "votes"}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No positively rated items for this date and meal yet.</p>
        )}
      </section>
      {votingLocked && <p className="text-sm text-muted-foreground">Voting is locked for this meal.</p>}
      <p className="text-sm text-muted-foreground">Click your selected vote again to remove it.</p>
      {stations.map((station) => (
        <section key={station.id}>
          <h2 className="text-lg font-semibold">{station.name}</h2>
          <ul className="mt-1 divide-y">
            {station.dishes.map((dish) => (
              <li
                key={dish.id}
                id={`dish-${dish.id}`}
                className="flex scroll-mt-4 items-center justify-between gap-3 py-2"
              >
                <span>{dish.name}</span>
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
        </section>
      ))}
    </>
  );
}

async function Menu({ searchParams }: MenuPageProps) {
  const { date, meal } = resolveMenuFilters(await searchParams);

  return (
    <>
      <MenuFilters action="/protected" date={date} meal={meal?.value} />
      {date && meal ? (
        <Suspense key={date + meal.value} fallback={<p role="status">Loading menu…</p>}>
          <Stations date={date} mealId={meal.id} />
        </Suspense>
      ) : (
        <p role="alert">Choose a valid date and meal.</p>
      )}
    </>
  );
}

export default function ProtectedPage({ searchParams }: MenuPageProps) {
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Today’s Menu</h1>
        <p className="mt-1 text-sm text-muted-foreground">Commons Dining Hall</p>
      </div>
      <Suspense fallback={<p role="status">Loading menu…</p>}>
        <Menu searchParams={searchParams} />
      </Suspense>
    </>
  );
}
