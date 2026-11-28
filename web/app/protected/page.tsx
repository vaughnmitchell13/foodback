import { Suspense } from "react";
import { MenuFilters } from "@/components/menu-filters";
import { MenuStations } from "@/components/menu-stations";
import styles from "@/components/tray-menu.module.css";
import { getCommonsMenu } from "@/lib/commons-menu";
import { resolveMenuFilters, type MenuPageProps } from "@/lib/menu-filters";

async function Menu({ searchParams }: MenuPageProps) {
  const { date, meal } = resolveMenuFilters(await searchParams);
  const stations = date && meal ? await getCommonsMenu(date, meal.id) : null;

  return (
    <>
      <div>
        <h1 className="sr-only">Commons menu</h1>
        <MenuFilters action="/protected" date={date} meal={meal?.value} />
      </div>
      {!date || !meal ? <p role="alert" className={styles.status}>Choose a valid date and meal.</p>
        : stations === null ? <p role="alert" className={styles.status}>Couldn’t load the menu. Please try again.</p>
        : stations.length === 0 ? <p className={styles.status}>No menu published for this date and meal.</p>
        : <MenuStations key={date + meal.value} date={date} meal={meal.value} stations={stations} />}
    </>
  );
}

export default function ProtectedPage({ searchParams }: MenuPageProps) {
  return (
    <Suspense fallback={<p role="status" className={styles.status}>Loading the Commons menu…</p>}>
      <Menu searchParams={searchParams} />
    </Suspense>
  );
}
