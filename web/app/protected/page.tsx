import { Suspense } from "react";
import { FilteredMenu, type DiningSelection } from "@/components/menu-filters";
import { MenuStations } from "@/components/menu-stations";
import styles from "@/components/tray-menu.module.css";
import { getDiningMenu } from "@/lib/dining-menu";
import { getLocationLabel, type MenuPageProps } from "@/lib/menu-filters";

async function Menu({ location, date, meal }: DiningSelection) {
  const stations = await getDiningMenu(location, date, meal.id);
  if (stations === null) return <p role="alert" className={styles.status}>Couldn’t load the menu. Please try again.</p>;
  if (stations.length === 0) return <p className={styles.status}>No menu published for this date and meal at {getLocationLabel(location)}.</p>;
  return <MenuStations location={location} date={date} meal={meal.value} stations={stations} />;
}

export default function ProtectedPage({ searchParams }: MenuPageProps) {
  return (
    <>
      <h1 className="sr-only">Dining menu</h1>
      <Suspense fallback={<p role="status" className={styles.status}>Loading menu…</p>}>
        <FilteredMenu action="/protected" searchParams={searchParams} content={Menu} />
      </Suspense>
    </>
  );
}
