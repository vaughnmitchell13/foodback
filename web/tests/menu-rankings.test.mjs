import assert from "node:assert/strict";
import test from "node:test";
import { getVoteSummary, rankDishes } from "../lib/menu-rankings.ts";
import { resolveMenuFilters } from "../lib/menu-filters.ts";

function dish(id, score, voteCount) {
  return { id, name: id, score, voteCount, canVote: true, myVote: null, servings: [] };
}

test("positive and negative rankings are disjoint and exclude neutral or unrated offerings", () => {
  const stations = [{ id: 1, name: "Station", dishes: [
    dish("liked", 1, 1),
    dish("unrated", 0, 0),
    dish("balanced", 0, 2),
    dish("disliked", -1, 1),
  ] }];

  assert.deepEqual(rankDishes(stations).map((item) => item.id), ["liked"]);
  assert.deepEqual(rankDishes(stations, "least").map((item) => item.id), ["disliked"]);
  assert.deepEqual(getVoteSummary(stations), { totalVotes: 4, ratedItems: 3 });
  assert.deepEqual(rankDishes([{ ...stations[0], dishes: [dish("unrated", 0, 0)] }]), []);
  assert.deepEqual(rankDishes([]), []);
});

test("negative-only and balanced-only menus still report their real votes", () => {
  const negative = [{ id: 1, name: "Station", dishes: [dish("disliked", -1, 1)] }];
  assert.deepEqual(rankDishes(negative), []);
  assert.deepEqual(rankDishes(negative, "least").map((item) => item.id), ["disliked"]);
  assert.deepEqual(getVoteSummary(negative), { totalVotes: 1, ratedItems: 1 });

  const balanced = [{ id: 1, name: "Station", dishes: [dish("balanced", 0, 2)] }];
  assert.deepEqual(rankDishes(balanced), []);
  assert.deepEqual(rankDishes(balanced, "least"), []);
  assert.deepEqual(getVoteSummary(balanced), { totalVotes: 2, ratedItems: 1 });
});

test("a menu with no remaining votes has empty rankings and zero participation", () => {
  const stations = [{ id: 1, name: "Station", dishes: [dish("cleared", 0, 0)] }];
  assert.deepEqual(rankDishes(stations), []);
  assert.deepEqual(rankDishes(stations, "least"), []);
  assert.deepEqual(getVoteSummary(stations), { totalVotes: 0, ratedItems: 0 });
  assert.deepEqual(getVoteSummary([]), { totalVotes: 0, ratedItems: 0 });
});

test("net score outranks voting activity across all stations without changing the menu", () => {
  const stations = [
    { id: 1, name: "First station", dishes: [dish("busy", 1, 21), dish("negative", -5, 7), dish("less-negative", -2, 2)] },
    { id: 2, name: "Second station", dishes: [dish("favorite", 3, 3), dish("runner-up", 2, 2)] },
  ];
  const before = structuredClone(stations);

  const ranked = rankDishes(stations);
  assert.deepEqual(ranked.slice(0, 3).map((item) => item.id), ["favorite", "runner-up", "busy"]);
  assert.equal(ranked[0].stationName, "Second station");
  assert.deepEqual(rankDishes(stations, "least").map((item) => item.id), ["negative", "less-negative"]);
  assert.deepEqual(stations, before);
});

test("ties use participation and stable offering identity, retaining repeated dish names", () => {
  const dishes = [dish("b", 1, 3), dish("a", 1, 3), dish("c", 1, 5)]
    .map((item) => ({ ...item, name: "Same dish" }));
  const stations = [{ id: 1, name: "Station", dishes }];

  assert.deepEqual(rankDishes(stations).map((item) => item.id), ["c", "a", "b"]);
  assert.deepEqual(rankDishes([{ ...stations[0], dishes: [...dishes].reverse() }]).map((item) => item.id), ["c", "a", "b"]);
});

test("both pages resolve valid selections and reject impossible or repeated filter values", () => {
  assert.equal(resolveMenuFilters({ date: "2028-02-29", meal: "dinner" }).date, "2028-02-29");
  assert.equal(resolveMenuFilters({ date: "2028-02-29", meal: "dinner" }).meal.id, 16);
  assert.equal(resolveMenuFilters({ date: "2026-02-29" }).date, null);
  assert.equal(resolveMenuFilters({ date: ["2026-11-16", "2026-11-17"] }).date, null);
  assert.equal(resolveMenuFilters({ date: "2026-11-16", meal: ["lunch", "dinner"] }).meal, undefined);
  assert.equal(resolveMenuFilters({ date: "2026-11-16", meal: "unknown" }).meal, undefined);
  assert.equal(resolveMenuFilters({ date: "2026-11-16" }).meal.value, "lunch");
});
