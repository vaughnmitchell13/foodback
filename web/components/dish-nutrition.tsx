"use client";

import { useState } from "react";
import type { NutritionServing } from "@/lib/dish-details";

function amount(value: number | null, unit: string) {
  return value === null ? "Not provided" : `${value.toLocaleString("en-US")} ${unit}`;
}

export function DishNutrition({ servings }: { servings: NutritionServing[] }) {
  const [selectedSku, setSelectedSku] = useState(servings[0]?.sku ?? "");
  const serving = servings.find((option) => option.sku === selectedSku) ?? servings[0];

  if (!serving) {
    return <p className="text-muted-foreground">Nutrition information is not available for this dish.</p>;
  }

  const nutrients = [
    { label: "Protein", value: serving.proteinG, unit: "g" },
    { label: "Carbohydrates", value: serving.carbsG, unit: "g" },
    { label: "Total fat", value: serving.fatG, unit: "g" },
    { label: "Sodium", value: serving.sodiumMg, unit: "mg" },
  ];
  const allergens = serving.allergenStatement?.trim();
  const hasAllergenText = allergens && !/^contains:\s*$/i.test(allergens);

  return (
    <div className="space-y-6">
      <section aria-labelledby="nutrition-heading" className="space-y-4 rounded-lg border p-4 sm:p-6">
        <h2 id="nutrition-heading" className="text-xl font-semibold">Nutrition</h2>
        <div className="grid gap-2">
          <label htmlFor="serving-size" className="text-sm font-medium">Serving size</label>
          <select
            id="serving-size"
            value={serving.sku}
            onChange={(event) => setSelectedSku(event.target.value)}
            className="min-w-0 max-w-full rounded-md border bg-background p-2 text-sm sm:max-w-sm"
          >
            {servings.map((option, index) => (
              <option key={option.sku} value={option.sku}>
                {option.servingSize?.trim() || `Size not provided (option ${index + 1})`}
              </option>
            ))}
          </select>
        </div>
        <div aria-live="polite" aria-atomic="true" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Values for {serving.servingSize?.trim() || "the selected serving (size not provided)"}.
          </p>
          <dl>
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b pb-4">
              <dt className="font-medium">Calories</dt>
              <dd className="text-2xl font-semibold tabular-nums">{amount(serving.calories, "cal")}</dd>
            </div>
            {nutrients.map((nutrient) => (
              <div key={nutrient.label} className="flex flex-wrap items-baseline justify-between gap-3 border-b py-3 last:border-0 last:pb-0">
                <dt>{nutrient.label}</dt>
                <dd className="font-medium tabular-nums">{amount(nutrient.value, nutrient.unit)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section aria-labelledby="ingredients-heading" className="space-y-2">
        <h2 id="ingredients-heading" className="text-lg font-semibold">Ingredients</h2>
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{serving.ingredients?.trim() || "Ingredients not provided."}</p>
      </section>
      <section aria-labelledby="allergens-heading" className="space-y-2">
        <h2 id="allergens-heading" className="text-lg font-semibold">Allergens</h2>
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{hasAllergenText ? allergens : "Allergen information not provided."}</p>
        {serving.allergenInformationIncomplete && (
          <p className="rounded-md border p-3 text-sm">The source marks this allergen information as incomplete.</p>
        )}
      </section>
      <p className="text-xs text-muted-foreground">Nutrition, ingredients, and allergen information as published by W&amp;M Dining for the selected serving.</p>
    </div>
  );
}
