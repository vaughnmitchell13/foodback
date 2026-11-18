import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MenuFilters } from "@/components/menu-filters";
import { PlateBuilder } from "@/components/plate-builder";
import { isVerifiedWmUser } from "@/lib/auth/eligibility";
import { getCommonsMenu } from "@/lib/commons-menu";
import { resolveMenuFilters, type MenuPageProps } from "@/lib/menu-filters";
import { createClient } from "@/lib/supabase/server";

async function PlateMenu({ date, mealId }: { date: string; mealId: number }) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");
  if (!isVerifiedWmUser(user)) redirect("/auth/error?reason=account");

  const stations = await getCommonsMenu(date, mealId);
  if (stations === null) return <p role="alert">Couldn’t load the menu. Please try again.</p>;
  if (stations.length === 0) return <p>No menu is available for this date and meal.</p>;

  const draftKey = `foodback:plate:${user.id}:${date}:${mealId}`;
  return <PlateBuilder stations={stations} draftKey={draftKey} key={draftKey} />;
}

async function Plate({ searchParams }: MenuPageProps) {
  const { date, meal } = resolveMenuFilters(await searchParams);

  return (
    <>
      <MenuFilters action="/protected/build-a-plate" date={date} meal={meal?.value} />
      {date && meal ? (
        <Suspense key={date + meal.value} fallback={<p role="status">Loading menu…</p>}>
          <PlateMenu date={date} mealId={meal.id} />
        </Suspense>
      ) : (
        <p role="alert">Choose a valid date and meal.</p>
      )}
    </>
  );
}

export default function BuildAPlatePage({ searchParams }: MenuPageProps) {
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Build-A-Plate</h1>
        <p className="mt-1 text-sm text-muted-foreground">Choose foods from the Commons menu and build a plate.</p>
      </div>
      <Suspense fallback={<p role="status">Loading menu…</p>}>
        <Plate searchParams={searchParams} />
      </Suspense>
    </>
  );
}
