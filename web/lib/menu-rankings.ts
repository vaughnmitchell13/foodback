import type { PlateServing } from "@/lib/plate";

export type MenuServing = PlateServing;

export type MenuDish = {
  id: string;
  recipeId: string;
  isFavorite: boolean;
  name: string;
  canVote: boolean;
  score: number;
  voteCount: number;
  myVote: number | null;
  servings: MenuServing[];
};

export type MenuStation = {
  id: number;
  name: string;
  dishes: MenuDish[];
};

export type RankedDish = MenuDish & { stationName: string };

export function rankDishes(
  stations: MenuStation[],
  order: "most" | "least" = "most",
): RankedDish[] {
  return stations
    .flatMap((station) => station.dishes.map((dish) => ({
      ...dish,
      stationName: station.name,
    })))
    .filter((dish) => dish.voteCount > 0 && (order === "most" ? dish.score > 0 : dish.score < 0))
    .sort((a, b) =>
      (order === "most" ? b.score - a.score : a.score - b.score)
      || b.voteCount - a.voteCount
      || a.name.localeCompare(b.name, "en")
      || a.id.localeCompare(b.id, "en"),
    );
}

export function getVoteSummary(stations: MenuStation[]) {
  const rated = stations.flatMap((station) => station.dishes).filter((dish) => dish.voteCount > 0);
  return {
    totalVotes: rated.reduce((total, dish) => total + dish.voteCount, 0),
    ratedItems: rated.length,
  };
}

export function formatScore(score: number) {
  return score > 0 ? `+${score}` : String(score);
}
