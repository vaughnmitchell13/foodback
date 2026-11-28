import { Suspense } from "react";
import Link from "next/link";
import { MenuFilters } from "@/components/menu-filters";
import { getCommonsMenu } from "@/lib/commons-menu";
import { resolveMenuFilters, type MenuPageProps } from "@/lib/menu-filters";
import { formatScore, getVoteSummary, rankDishes, type RankedDish } from "@/lib/menu-rankings";
import styles from "@/components/tray-workspace.module.css";

function Ranking({ title, dishes, emptyMessage, date, meal }: { title: string; dishes: RankedDish[]; emptyMessage: string; date: string; meal: string }) {
  const query = new URLSearchParams({ date, meal });
  return (
    <section className={styles.panel}>
      <h2>{title}</h2>
      {dishes.length === 0 ? (
        <p className={styles.empty}>{emptyMessage}</p>
      ) : <ol className={styles.rankings}>
        {dishes.map((dish) => (
          <li key={dish.id}>
            <div className="min-w-0">
              <Link href={`/protected/dishes/${encodeURIComponent(dish.id)}?${query}`} prefetch={false} className={styles.dishLink}>{dish.name}</Link>
              <p className={styles.detail}>{dish.stationName}</p>
            </div>
            <div className={styles.score}>
              <strong><span className="sr-only">Score: </span>{formatScore(dish.score)}</strong>
              <p className={styles.detail}>{dish.voteCount} {dish.voteCount === 1 ? "vote" : "votes"}</p>
            </div>
          </li>
        ))}
      </ol>}
    </section>
  );
}

async function Rankings({ date, meal }: { date: string; meal: { id: number; value: string } }) {
  const stations = await getCommonsMenu(date, meal.id);
  if (stations === null) return <p className={styles.status} role="alert">Couldn’t load rankings. Please try again.</p>;
  if (stations.length === 0) return <p className={styles.status}>No menu is available for this date and meal.</p>;

  const { totalVotes, ratedItems } = getVoteSummary(stations);
  if (ratedItems === 0) {
    return <p className={styles.status}><strong>No votes yet for this date and meal.</strong> Rankings will appear when students vote on the menu.</p>;
  }

  return (
    <>
      <p className={styles.summary}>
        <strong>{totalVotes} {totalVotes === 1 ? "vote" : "votes"} across {ratedItems} rated {ratedItems === 1 ? "item" : "items"}.</strong>
        {" "}Score = upvotes − downvotes. Most liked shows positive scores; least liked shows negative scores.
        {" "}Zero-score items count toward these totals but appear in neither list. Each list shows up to five items.
      </p>
      <div className={styles.rankingGrid}>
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
        <Suspense key={date + meal.value} fallback={<p className={styles.status} role="status">Loading rankings…</p>}>
          <Rankings date={date} meal={meal} />
        </Suspense>
      ) : (
        <p className={styles.status} role="alert">Choose a valid date and meal.</p>
      )}
    </>
  );
}

export default function DashboardPage({ searchParams }: MenuPageProps) {
  return (
    <>
      <header className={styles.heading}>
        <h1>Dashboard</h1>
        <p>What students think of Commons, for the selected date and meal.</p>
      </header>
      <Suspense fallback={<p className={styles.status} role="status">Loading rankings…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </>
  );
}
