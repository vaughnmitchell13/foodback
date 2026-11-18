import { Suspense } from "react";
import { MenuFilters } from "@/components/menu-filters";
import { MenuStations } from "@/components/menu-stations";
import { getCommonsMenu } from "@/lib/commons-menu";
import { resolveMenuFilters, type MenuPageProps } from "@/lib/menu-filters";

async function Stations({ date, meal }: { date: string; meal: { id: number; value: string } }) {
  const stations = await getCommonsMenu(date, meal.id);
  if (stations === null) return <p role="alert">Couldn’t load the menu. Please try again.</p>;
  if (stations.length === 0) return <p>No menu is available for this date and meal.</p>;

  return <MenuStations stations={stations} date={date} meal={meal.value} />;
}

async function Menu({ searchParams }: MenuPageProps) {
  const { date, meal } = resolveMenuFilters(await searchParams);

  return (
    <>
      <MenuFilters action="/protected" date={date} meal={meal?.value} />
      {date && meal ? (
        <Suspense key={date + meal.value} fallback={<p role="status">Loading menu…</p>}>
          <Stations date={date} meal={meal} />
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
