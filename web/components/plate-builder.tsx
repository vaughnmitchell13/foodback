"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { MenuServing, MenuStation } from "@/lib/menu-rankings";
import { addServing, getPlateTotals, restorePlate, type PlateEntry } from "@/lib/plate";
import styles from "./tray-workspace.module.css";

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

  if (!entries) return <p className={styles.status} role="status">Loading your plate…</p>;

  const dishes = stations.flatMap((station) => station.dishes.map((dish) => ({ dish, stationName: station.name })));
  const byId = new Map(dishes.map((item) => [item.dish.id, item]));
  const servings = byId.get(dishId)?.dish.servings ?? [];
  const selectedSku = servings.length === 1 ? servings[0].sku : sku;
  const serving = servings.find((option) => option.sku === selectedSku);
  const totals = getPlateTotals(entries, stations);

  return (
    <div className={styles.plateGrid}>
      <form
        className={styles.picker}
        onSubmit={(event) => {
          event.preventDefault();
          if (serving) updatePlate(addServing(entries, dishId, serving.sku, 1));
        }}
      >
        <label>
          Menu item
          <select value={dishId} onChange={(event) => {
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
        <label>
          Serving size
          <select value={selectedSku} disabled={!servings.length} onChange={(event) => setSku(event.target.value)}>
            {servings.length !== 1 && <option value="">{dishId && !servings.length ? "No published servings" : "Choose a size"}</option>}
            {servings.map((option, index) => <option key={option.sku} value={option.sku}>{servingLabel(option, index)}</option>)}
          </select>
        </label>
        <Button type="submit" disabled={!serving}>Add to plate</Button>
      </form>

      <section aria-labelledby="plate-heading" className={styles.panel}>
        <h2 id="plate-heading">Your plate</h2>
        <p className={styles.detail} role={storageUnavailable ? "alert" : undefined}>
          {storageUnavailable ? "Your browser couldn’t save this draft. Refreshing may lose your changes." : "Draft for this date and meal, saved in this tab."}
        </p>
        {entries.length === 0 ? <p className={styles.empty}>Your plate is empty.</p> : (
          <ul className={styles.plateItems}>
            {entries.map((entry) => {
              const item = byId.get(entry.offeringId);
              if (!item) return null;
              const index = item.dish.servings.findIndex((option) => option.sku === entry.sku);
              const portion = item.dish.servings[index];
              if (!portion) return null;
              const size = servingLabel(portion, index);
              const label = `${item.dish.name}, ${item.stationName}, ${size}`;
              return (
                <li key={JSON.stringify([entry.offeringId, entry.sku])}>
                  <div className={styles.plateDish}>
                    <p>{item.dish.name}</p>
                    <p className={styles.detail}>{item.stationName} · {size}</p>
                  </div>
                  <div className={styles.servings}>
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
        <section aria-labelledby="plate-totals" className={`${styles.panel} ${styles.totals}`}>
          <h2 id="plate-totals">Nutrition totals</h2>
          <dl aria-live="polite" aria-atomic="true">
            {nutrients.map(({ key, label, unit }) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{totals[key] === null ? "Incomplete" : `${totals[key].toLocaleString("en-US")} ${unit}`}</dd>
              </div>
            ))}
          </dl>
          {Object.values(totals).includes(null) && <p className={styles.detail}>Incomplete totals have a missing value for at least one serving on your plate.</p>}
        </section>
      )}
    </div>
  );
}
