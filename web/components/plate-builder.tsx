"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { MenuServing, MenuStation } from "@/lib/menu-rankings";
import { addServing, getPlateTotals, restorePlate, type PlateEntry } from "@/lib/plate";

const nutrients = [
  { key: "calories", label: "Calories", unit: "cal" },
  { key: "proteinG", label: "Protein", unit: "g" },
  { key: "carbsG", label: "Carbohydrates", unit: "g" },
  { key: "fatG", label: "Total fat", unit: "g" },
  { key: "sodiumMg", label: "Sodium", unit: "mg" },
] as const;

function servingLabel(serving: MenuServing, index: number) {
  return serving.servingSize?.trim() || `Size not provided (option ${index + 1})`;
}

export function PlateBuilder({ stations, draftKey }: { stations: MenuStation[]; draftKey: string }) {
  const [entries, setEntries] = useState<PlateEntry[] | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [dishId, setDishId] = useState("");
  const [sku, setSku] = useState("");

  useEffect(() => {
    try {
      setEntries(restorePlate(sessionStorage.getItem(draftKey), stations));
    } catch {
      setEntries([]);
      setStorageUnavailable(true);
    }
  }, [draftKey, stations]);

  function updatePlate(next: PlateEntry[]) {
    setEntries(next);
    try {
      if (next.length) sessionStorage.setItem(draftKey, JSON.stringify(next));
      else sessionStorage.removeItem(draftKey);
      setStorageUnavailable(false);
    } catch {
      setStorageUnavailable(true);
    }
  }

  if (!entries) return <p role="status">Loading your plate…</p>;

  const dishes = stations.flatMap((station) => station.dishes.map((dish) => ({ dish, stationName: station.name })));
  const byId = new Map(dishes.map((item) => [item.dish.id, item]));
  const servings = byId.get(dishId)?.dish.servings ?? [];
  const selectedSku = servings.length === 1 ? servings[0].sku : sku;
  const serving = servings.find((option) => option.sku === selectedSku);
  const totals = getPlateTotals(entries, stations);
  const selectClass = "h-10 w-full min-w-0 rounded-md border bg-background px-2 text-sm";

  return (
    <div className="space-y-6">
      <form
        className="grid items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          if (serving) updatePlate(addServing(entries, dishId, serving.sku, 1));
        }}
      >
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Menu item
          <select className={selectClass} value={dishId} onChange={(event) => {
            setDishId(event.target.value);
            setSku("");
          }}>
            <option value="">Choose a dish</option>
            {stations.map((station) => (
              <optgroup key={station.id} label={station.name}>
                {station.dishes.map((dish) => <option key={dish.id} value={dish.id}>{dish.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Serving size
          <select className={selectClass} value={selectedSku} disabled={!servings.length} onChange={(event) => setSku(event.target.value)}>
            {servings.length !== 1 && <option value="">{dishId && !servings.length ? "No published servings" : "Choose a size"}</option>}
            {servings.map((option, index) => <option key={option.sku} value={option.sku}>{servingLabel(option, index)}</option>)}
          </select>
        </label>
        <Button className="h-10" type="submit" disabled={!serving}>Add to plate</Button>
      </form>

      <section aria-labelledby="plate-heading" className="rounded-lg border p-4">
        <h2 id="plate-heading" className="text-lg font-semibold">Your plate</h2>
        <p className="mt-1 text-sm text-muted-foreground" role={storageUnavailable ? "alert" : undefined}>
          {storageUnavailable ? "Your browser couldn’t save this draft. Refreshing may lose your changes." : "Draft for this date and meal, saved in this tab."}
        </p>
        {entries.length === 0 ? <p className="mt-4 text-sm">Your plate is empty.</p> : (
          <ul className="mt-2 divide-y">
            {entries.map((entry) => {
              const item = byId.get(entry.offeringId);
              if (!item) return null;
              const index = item.dish.servings.findIndex((option) => option.sku === entry.sku);
              const portion = item.dish.servings[index];
              if (!portion) return null;
              const size = servingLabel(portion, index);
              const label = `${item.dish.name}, ${item.stationName}, ${size}`;
              return (
                <li key={JSON.stringify([entry.offeringId, entry.sku])} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium">{item.dish.name}</p>
                    <p className="text-sm text-muted-foreground">{item.stationName} · {size}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" aria-label={`Decrease servings of ${label}`} disabled={entry.quantity <= 1}
                      onClick={() => updatePlate(entries.map((line) => line === entry ? { ...line, quantity: line.quantity - 1 } : line))}>−</Button>
                    <span className="text-sm tabular-nums">{entry.quantity} {entry.quantity === 1 ? "serving" : "servings"}</span>
                    <Button variant="outline" size="sm" aria-label={`Increase servings of ${label}`} disabled={entry.quantity >= Number.MAX_SAFE_INTEGER}
                      onClick={() => updatePlate(addServing(entries, entry.offeringId, entry.sku, 1))}>+</Button>
                    <Button variant="ghost" size="sm" aria-label={`Remove ${label}`} onClick={() => updatePlate(entries.filter((line) => line !== entry))}>Remove</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {entries.length > 0 && (
        <section aria-labelledby="plate-totals" className="space-y-3">
          <h2 id="plate-totals" className="text-lg font-semibold">Nutrition totals</h2>
          <dl aria-live="polite" aria-atomic="true" className="grid grid-cols-2 gap-4 rounded-lg bg-muted p-4 sm:grid-cols-5">
            {nutrients.map(({ key, label, unit }) => (
              <div key={key}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums">{totals[key] === null ? "Incomplete" : `${totals[key].toLocaleString("en-US")} ${unit}`}</dd>
              </div>
            ))}
          </dl>
          {Object.values(totals).includes(null) && <p className="text-sm text-muted-foreground">Incomplete totals have a missing value for at least one serving on your plate.</p>}
        </section>
      )}
    </div>
  );
}
