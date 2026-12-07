import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DishNutrition } from "@/components/dish-nutrition";
import { DishComments } from "@/components/dish-comments";
import { getDishComments } from "@/lib/dish-comments";
import { createClient } from "@/lib/supabase/server";
import { DishVotes } from "@/components/dish-votes";
import { getDishDetails } from "@/lib/dish-details";
import { getLocationLabel, getLocationMeals } from "@/lib/menu-filters";

type DishPageProps = { params: Promise<{ offeringId: string }> };

async function Comments({ offeringId }: { offeringId: string }) {
  const client = await createClient();
  const page = await getDishComments(client, offeringId).catch(() => null);
  return <DishComments key={offeringId} offeringId={offeringId} initial={page} />;
}

async function Dish({ params }: DishPageProps) {
  const { offeringId: encodedOfferingId } = await params;
  let offeringId: string;
  try {
    // Next passes this route's pipe-separated ID as an encoded URL segment.
    offeringId = decodeURIComponent(encodedOfferingId);
  } catch {
    notFound();
  }
  const result = await getDishDetails(offeringId);

  if (result.status === "not-found") notFound();
  if (result.status === "error") {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl">Dish details</h1>
        <p role="alert">Couldn’t load this dish. Please try again.</p>
        <Link href="/protected" className="inline-block text-sm underline underline-offset-4">Back to menu</Link>
      </div>
    );
  }

  const { dish } = result;
  const meal = getLocationMeals(dish.location).find((option) => option.id === dish.mealId);
  const query = new URLSearchParams({ location: dish.location, date: dish.date });
  if (meal) query.set("meal", meal.value);
  const menuHref = `/protected?${query}#${encodeURIComponent(`dish-${dish.id}`)}`;

  return (
    <>
      <Link href={menuHref} prefetch={false} className="inline-block text-sm underline underline-offset-4">← Back to menu</Link>
      <header className="space-y-3">
        <p className="text-sm text-muted-foreground">{getLocationLabel(dish.location)} · {dish.stationName} · {dish.date}{meal ? ` · ${meal.label}` : ""}</p>
        <div className="flex items-start justify-between gap-4">
          <h1 className="min-w-0 break-words text-2xl">{dish.name}</h1>
          <DishVotes
            offeringId={dish.id}
            location={dish.location}
            recipeId={dish.recipeId}
            isFavorite={dish.isFavorite}
            name={dish.name}
            canVote={dish.canVote}
            initialScore={dish.score}
            initialVote={dish.myVote}
            voteCount={dish.voteCount}
          />
        </div>
        {dish.description?.trim() && <p className="whitespace-pre-wrap break-words text-muted-foreground">{dish.description}</p>}
      </header>
      <DishNutrition key={dish.id} servings={dish.servings} />
      <Suspense fallback={<p role="status">Loading dish comments…</p>}>
        <Comments offeringId={dish.id} />
      </Suspense>
    </>
  );
}

export default function DishPage({ params }: DishPageProps) {
  return (
    <Suspense fallback={<p role="status">Loading dish details…</p>}>
      <Dish params={params} />
    </Suspense>
  );
}
