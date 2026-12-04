import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FilteredMenu, type DiningSelection } from "@/components/menu-filters";
import { PlateBuilder } from "@/components/plate-builder";
import { isVerifiedWmUser } from "@/lib/auth/eligibility";
import { getDiningMenu } from "@/lib/dining-menu";
import type { MenuPageProps } from "@/lib/menu-filters";
import { createClient } from "@/lib/supabase/server";
import styles from "@/components/tray-workspace.module.css";

async function PlateMenu({ location, date, meal }: DiningSelection) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");
  if (!isVerifiedWmUser(user)) redirect("/auth/error?reason=account");

  const stations = await getDiningMenu(location, date, meal.id);
  if (stations === null) return <p className={styles.status} role="alert">Couldn’t load the menu. Please try again.</p>;
  if (stations.length === 0) return <p className={styles.status}>No menu is available for this date and meal.</p>;

  const hallPrefix = location === "commons-dining-hall" ? "" : `${location}:`;
  const draftKey = `foodback:plate:${user.id}:${hallPrefix}${date}:${meal.id}`;
  return <PlateBuilder stations={stations} draftKey={draftKey} key={draftKey} />;
}

export default function BuildAPlatePage({ searchParams }: MenuPageProps) {
  return (
    <>
      <header className={styles.heading}>
        <h1>Build-a-Plate</h1>
        <p>Choose foods and serving sizes from your dining hall’s menu.</p>
      </header>
      <Suspense fallback={<p className={styles.status} role="status">Loading menu…</p>}>
        <FilteredMenu action="/protected/build-a-plate" searchParams={searchParams} content={PlateMenu} />
      </Suspense>
    </>
  );
}
