import { Suspense } from "react";
import { DishVotes } from "@/components/dish-votes";
import { LogoutButton } from "@/components/logout-button";
import { Button } from "@/components/ui/button";
import { getCommonsMenu, meals } from "@/lib/commons-menu";

type MenuFilters = { date?: string | string[]; meal?: string | string[] };
type MenuPageProps = { searchParams: Promise<MenuFilters> };

function isMenuDate(value: MenuFilters["date"]): value is string {
  return (
    typeof value === "string" &&
    /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(value).toJSON()?.slice(0, 10) === value
  );
}

async function Stations({ date, mealId }: { date: string; mealId: number }) {
  const stations = await getCommonsMenu(date, mealId);
  if (stations === null) return <p role="alert">Couldn’t load the menu. Please try again.</p>;
  if (stations.length === 0) return <p>No menu is available for this date and meal.</p>;

  const votingLocked = stations.every((station) => station.dishes.every((dish) => !dish.canVote));
  return (
    <>
      {votingLocked && <p className="text-sm text-muted-foreground">Voting is locked for this meal.</p>}
      {stations.map((station) => (
        <section key={station.id}>
          <h2 className="text-lg font-semibold">{station.name}</h2>
          <ul className="mt-1 divide-y">
            {station.dishes.map((dish) => (
              <li key={dish.id} className="flex items-center justify-between gap-3 py-1">
                <span>{dish.name}</span>
                <DishVotes
                  offeringId={dish.id}
                  name={dish.name}
                  canVote={dish.canVote}
                  initialScore={dish.score}
                  initialVote={dish.myVote}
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
  const filters = await searchParams;
  const date = filters.date ?? new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const validDate = isMenuDate(date);
  const meal = meals.find((option) => option.value === (filters.meal ?? "lunch"));

  return (
    <>
      <form
        action="/protected"
        method="get"
        className="flex flex-wrap items-end gap-3 border-b pb-5"
      >
        <div className="grid gap-1 text-sm">
          <label htmlFor="menu-date">Date</label>
          <input
            id="menu-date"
            type="date"
            name="date"
            defaultValue={validDate ? date : ""}
            required
            className="h-9 rounded-md border bg-background px-2"
          />
        </div>
        <div className="grid gap-1 text-sm">
          <label htmlFor="menu-meal">Meal</label>
          <select
            id="menu-meal"
            name="meal"
            defaultValue={meal?.value ?? "lunch"}
            className="h-9 rounded-md border bg-background px-2"
          >
            {meals.map((option) => (
              <option key={option.id} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="outline">Show menu</Button>
      </form>
      {validDate && meal ? (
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
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Commons menu</h1>
        <LogoutButton />
      </header>
      <Suspense fallback={<p role="status">Loading menu…</p>}>
        <Menu searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
