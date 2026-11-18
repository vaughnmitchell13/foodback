import { Suspense } from "react";
import Link from "next/link";
import { MenuFilters } from "@/components/menu-filters";
import { getCommonsMenu } from "@/lib/commons-menu";
import { resolveMenuFilters, type MenuPageProps } from "@/lib/menu-filters";
import { formatScore, getVoteSummary, rankDishes, type RankedDish } from "@/lib/menu-rankings";

function Ranking({ title, dishes, emptyMessage, date, meal }: { title: string; dishes: RankedDish[]; emptyMessage: string; date: string; meal: string }) {
  const query = new URLSearchParams({ date, meal });
  return (
    <section className="rounded-lg border p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {dishes.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{emptyMessage}</p>
      ) : <ol className="mt-3 divide-y">
        {dishes.map((dish) => (
          <li key={dish.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <Link href={`/protected/dishes/${encodeURIComponent(dish.id)}?${query}`} prefetch={false} className="break-words font-medium underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground">{dish.name}</Link>
              <p className="text-sm text-muted-foreground">{dish.stationName}</p>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="font-semibold"><span className="sr-only">Score: </span>{formatScore(dish.score)}</p>
              <p className="text-sm text-muted-foreground">{dish.voteCount} {dish.voteCount === 1 ? "vote" : "votes"}</p>
            </div>
          </li>
        ))}
      </ol>}
    </section>
  );
}

async function Rankings({ date, meal }: { date: string; meal: { id: number; value: string } }) {
  const stations = await getCommonsMenu(date, meal.id);
  if (stations === null) return <p role="alert">Couldn’t load rankings. Please try again.</p>;
  if (stations.length === 0) return <p>No menu is available for this date and meal.</p>;

  const { totalVotes, ratedItems } = getVoteSummary(stations);
  if (ratedItems === 0) {
    return <p className="text-muted-foreground">No votes yet for this date and meal. Rankings will appear when students vote on the menu.</p>;
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {totalVotes} {totalVotes === 1 ? "vote" : "votes"} across {ratedItems} rated {ratedItems === 1 ? "item" : "items"}.
        {" "}Score = upvotes − downvotes. Most liked shows positive scores; least liked shows negative scores.
        {" "}Zero-score items count toward these totals but appear in neither list. Each list shows up to five items.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <Ranking title="Most liked" dishes={rankDishes(stations).slice(0, 5)} emptyMessage="No positively rated items yet." date={date} meal={meal.value} />
        <Ranking title="Least liked" dishes={rankDishes(stations, "least").slice(0, 5)} emptyMessage="No negatively rated items yet." date={date} meal={meal.value} />
      </div>
    </>
  );
}

async function Dashboard({ searchParams }: MenuPageProps) {
  const { date, meal } = resolveMenuFilters(await searchParams);

  return (
    <>
      <MenuFilters action="/protected/dashboard" date={date} meal={meal?.value} />
      {date && meal ? (
        <Suspense key={date + meal.value} fallback={<p role="status">Loading rankings…</p>}>
          <Rankings date={date} meal={meal} />
        </Suspense>
      ) : (
        <p role="alert">Choose a valid date and meal.</p>
      )}
    </>
  );
}

export default function DashboardPage({ searchParams }: MenuPageProps) {
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">What students think of Commons, for the selected date and meal.</p>
      </div>
      <Suspense fallback={<p role="status">Loading rankings…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </>
  );
}
