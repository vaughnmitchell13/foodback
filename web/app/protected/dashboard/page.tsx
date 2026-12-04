import { Suspense } from "react";
import Link from "next/link";
import { FilteredMenu, type DiningSelection } from "@/components/menu-filters";
import { getDiningMenu } from "@/lib/dining-menu";
import type { MenuPageProps } from "@/lib/menu-filters";
import { formatScore, getVoteSummary, rankDishes, type RankedDish } from "@/lib/menu-rankings";
import styles from "@/components/tray-workspace.module.css";

function Ranking({ title, dishes, emptyMessage, query }: { title: string; dishes: RankedDish[]; emptyMessage: string; query: string }) {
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

async function Rankings({ location, date, meal }: DiningSelection) {
  const stations = await getDiningMenu(location, date, meal.id);
  if (stations === null) return <p className={styles.status} role="alert">Couldn’t load rankings. Please try again.</p>;
  if (stations.length === 0) return <p className={styles.status}>No menu is available for this date and meal.</p>;

  const { totalVotes, ratedItems } = getVoteSummary(stations);
  const query = new URLSearchParams({ location, date, meal: meal.value }).toString();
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
        <Ranking title="Most liked" dishes={rankDishes(stations).slice(0, 5)} emptyMessage="No positively rated items yet." query={query} />
        <Ranking title="Least liked" dishes={rankDishes(stations, "least").slice(0, 5)} emptyMessage="No negatively rated items yet." query={query} />
      </div>
    </>
  );
}

export default function DashboardPage({ searchParams }: MenuPageProps) {
  return (
    <>
      <header className={styles.heading}>
        <h1>Dashboard</h1>
        <p>See how students rated dishes at your dining hall for the selected meal.</p>
      </header>
      <Suspense fallback={<p className={styles.status} role="status">Loading rankings…</p>}>
        <FilteredMenu action="/protected/dashboard" searchParams={searchParams} content={Rankings} />
      </Suspense>
    </>
  );
}
