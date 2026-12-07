"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import type { LocationKey } from "@/lib/menu-filters";
import { createClient } from "@/lib/supabase/client";

type FavoriteButtonProps = {
  location: LocationKey;
  recipeId: string;
  name: string;
  isFavorite: boolean;
};

export function FavoriteButton({ location, recipeId, name, isFavorite }: FavoriteButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function toggleFavorite() {
    setFailed(false);
    startTransition(async () => {
      try {
        const { error } = await createClient().rpc("set_recipe_favorite", {
          p_location_key: location,
          p_recipe_id: recipeId,
          p_saved: !isFavorite,
        });
        if (error) throw error;
        router.refresh();
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <span className="inline-flex flex-col items-center">
      <button
        type="button"
        aria-label={`Favorite ${name}`}
        aria-pressed={isFavorite}
        title={isFavorite ? "Remove from favorites" : "Add to favorites"}
        className="inline-flex size-8 items-center justify-center rounded-full text-foreground hover:bg-accent aria-pressed:bg-[var(--tray-gold)] aria-pressed:text-[#133e2b] disabled:opacity-40 [@media(pointer:coarse)]:size-11"
        disabled={pending}
        onClick={toggleFavorite}
      >
        <Star size={16} aria-hidden="true" fill={isFavorite ? "currentColor" : "none"} />
      </button>
      {failed && <span role="alert" className="max-w-20 text-center text-xs">Couldn’t update favorite. Try again.</span>}
    </span>
  );
}
