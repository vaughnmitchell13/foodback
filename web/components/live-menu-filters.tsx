"use client";

import { useLayoutEffect, useRef, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getLocationMeals, type LocationKey } from "@/lib/menu-filters";
import styles from "./tray-menu.module.css";

export type MenuFilterRoute = "/protected" | "/protected/dashboard" | "/protected/build-a-plate";

export function LiveMenuFilters({ action, location, date, meal, children }: {
  action: MenuFilterRoute;
  location: LocationKey;
  date: string | null;
  meal?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const dateField = useRef<HTMLInputElement>(null);
  const mealField = useRef<HTMLSelectElement>(null);

  // Back/Forward and hall changes can select a new menu without a field change.
  useLayoutEffect(() => {
    if (pending) return;
    if (dateField.current && dateField.current.value !== (date ?? "")) dateField.current.value = date ?? "";
    if (mealField.current) mealField.current.value = meal ?? "";
  }, [location, date, meal, pending]);

  function applyFilters() {
    const dateInput = dateField.current;
    const mealInput = mealField.current;
    if (!dateInput || !mealInput || dateInput.validity.badInput) return;

    // Read both live fields so a second edit includes the first, even during navigation.
    const query = new URLSearchParams({ location });
    if (dateInput.value) query.set("date", dateInput.value);
    if (mealInput.value) query.set("meal", mealInput.value);
    startTransition(() => router.push(`${action}?${query}`, { scroll: false }));
  }

  return (
    <>
      <form action={action} method="get" className={styles.filters}
        onChange={applyFilters} onSubmit={event => { event.preventDefault(); applyFilters(); }}>
        <input type="hidden" name="location" value={location} />
        <label>
          Date
          <input ref={dateField} id="menu-date" type="date" name="date" defaultValue={date ?? ""} required />
        </label>
        <label>
          Meal
          <select ref={mealField} id="menu-meal" name="meal" defaultValue={meal ?? ""} required>
            <option value="" disabled>Choose a meal</option>
            {getLocationMeals(location).map(option => (
              <option key={option.id} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <noscript><button type="submit">Apply filters</button></noscript>
      </form>
      {pending ? <p role="status" className={styles.status}>
        {action === "/protected/dashboard" ? "Updating rankings…" : "Updating menu…"}
      </p> : children}
    </>
  );
}
