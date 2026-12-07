import { Suspense } from "react";
import Link from "next/link";
import { FilteredMenu, type DiningSelection } from "@/components/menu-filters";
import { getDiningMenu } from "@/lib/dining-menu";
import { createClient } from "@/lib/supabase/server";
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

type StudentNote = { comment_id: string; offering_id: string; dish_name: string; station_name: string; body: string };

async function StudentNotes({ location, date, meal }: DiningSelection) {
  const client = await createClient();
  const { data, error } = await client.rpc("read_student_notes", {
    p_location: location, p_date: date, p_meal_id: meal.id,
  }).returns<StudentNote[]>();
  const query = new URLSearchParams({ location, date, meal: meal.value }).toString();

  return (
    <section className={styles.panel} aria-labelledby="student-notes">
      <h2 id="student-notes">Student notes</h2>
      {error || !Array.isArray(data) ? <p className={styles.empty} role="alert">Couldn’t load student notes.</p>
        : data.length === 0 ? <p className={styles.empty}>No featured comments for this meal yet.</p>
        : <ul className={styles.rankings}>
            {data.map(note => (
              <li key={note.comment_id}>
                <div className="min-w-0">
                  <Link className={styles.dishLink}
                    href={`/protected/dishes/${encodeURIComponent(note.offering_id)}?${query}#comments-heading`}>
                    {note.dish_name}
                  </Link>
                  <p className={styles.detail}>{note.station_name}</p>
                  <blockquote className="mt-2 whitespace-pre-wrap break-words">{note.body}</blockquote>
                </div>
              </li>
            ))}
          </ul>}
    </section>
  );
}

function DashboardMeal(selection: DiningSelection) {
  return (
    <>
      <Suspense fallback={<p role="status">Loading rankings…</p>}><Rankings {...selection} /></Suspense>
      <Suspense fallback={<p role="status">Loading student notes…</p>}><StudentNotes {...selection} /></Suspense>
    </>
  );
}

export default function DashboardPage({ searchParams }: MenuPageProps) {
  return (
    <>
      <header className={styles.heading}>
        <h1>Dashboard</h1>
        <p>See student ratings and comments for the selected meal.</p>
      </header>
      <Suspense fallback={<p className={styles.status} role="status">Loading rankings…</p>}>
        <FilteredMenu action="/protected/dashboard" searchParams={searchParams} content={DashboardMeal} />
      </Suspense>
    </>
  );
}
