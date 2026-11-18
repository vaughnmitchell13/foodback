import assert from "node:assert/strict";
import test from "node:test";
import { addServing, getPlateTotals, restorePlate } from "../lib/plate.ts";

const small = { sku: "cup", servingSize: "1 cup", calories: 101.25, proteinG: 3, carbsG: 11, fatG: 0, sodiumMg: null };
const large = { sku: "bowl", servingSize: "1 bowl", calories: 212, proteinG: 7, carbsG: 24, fatG: 0, sodiumMg: 50 };
const stations = [{ dishes: [
  { id: "soup", servings: [small, large] },
  { id: "second-station", servings: [large] },
] }];

test("repeat additions merge only for the same offering and serving size", () => {
  let plate = addServing([], "soup", "bowl", 1);
  plate = addServing(plate, "soup", "cup", 2);
  plate = addServing(plate, "second-station", "bowl", 1);
  plate = addServing(plate, "soup", "cup", 1);
  assert.deepEqual(plate, [
    { offeringId: "soup", sku: "bowl", quantity: 1 },
    { offeringId: "soup", sku: "cup", quantity: 3 },
    { offeringId: "second-station", sku: "bowl", quantity: 1 },
  ]);
});

test("totals use the selected portion and quantity; unknown values affect only that nutrient", () => {
  const entries = [
    { offeringId: "soup", sku: "cup", quantity: 2 },
    { offeringId: "soup", sku: "bowl", quantity: 3 },
  ];
  assert.deepEqual(getPlateTotals(entries, stations), {
    calories: 838.5, proteinG: 27, carbsG: 94, fatG: 0, sodiumMg: null,
  });
  assert.equal(getPlateTotals(entries.slice(1), stations).sodiumMg, 150);
  assert.deepEqual(getPlateTotals([], stations), { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, sodiumMg: 0 });
});

test("restoring a plate keeps only current servings with positive whole quantities", () => {
  const valid = { offeringId: "soup", sku: "bowl", quantity: 2 };
  const rows = [null, valid, { ...valid, quantity: 1 }, { ...valid, sku: "removed" },
    { ...valid, offeringId: "past-menu" }, ...[0, -1, 0.5, "3", 1e20].map((quantity) => ({ ...valid, quantity }))];
  assert.deepEqual(restorePlate(JSON.stringify(rows), stations), [{ ...valid, quantity: 3 }]);
  for (const raw of [null, "{", "{}", "null"]) assert.deepEqual(restorePlate(raw, stations), []);
});
