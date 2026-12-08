import Link from "next/link";
import { Suspense, type ComponentType } from "react";
import { resolveDiningFilters } from "@/lib/dining-menu";
import { getLocationLabel, locations, type LocationKey, type Meal, type MenuPageProps } from "@/lib/menu-filters";
import { LiveMenuFilters, type MenuFilterRoute } from "./live-menu-filters";
import styles from "./tray-menu.module.css";

export type DiningSelection = {
  location: LocationKey;
  date: string;
  meal: Meal;
};

export async function FilteredMenu({ action, searchParams, content: Content }: MenuPageProps & {
  action: MenuFilterRoute;
  content: ComponentType<DiningSelection>;
}) {
  const { location, date, meal, status, dateNotice } = await resolveDiningFilters(await searchParams);
  let body;
  if (status === "empty") {
    body = <p className={styles.status}>No menu published for this selection at {getLocationLabel(location)}.</p>;
  } else if (status === "invalid") {
    body = <p role="alert" className={styles.status}>Choose a valid dining hall, date, and meal.</p>;
  } else if (date && meal) {
    body = (
      <Suspense key={`${location}:${date}:${meal.id}`} fallback={<p role="status" className={styles.status}>Loading menu…</p>}>
        <Content location={location} date={date} meal={meal} />
      </Suspense>
    );
  } else {
    body = <p role="alert" className={styles.status}>Couldn’t load available menus. Please try again.</p>;
  }

  return (
    <>
      <nav aria-label="Dining hall" className={styles.locations}>
        {locations.map(hall => (
          <Link key={hall.key} href={`${action}?location=${hall.key}`} prefetch={false}
            aria-current={hall.key === location ? "true" : undefined}>
            {hall.label}
          </Link>
        ))}
      </nav>
      <LiveMenuFilters action={action} location={location} date={date} meal={meal?.value}>
        {dateNotice && <p className={styles.status} role="status">{dateNotice}</p>}
        {body}
      </LiveMenuFilters>
    </>
  );
}
