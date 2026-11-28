import { meals } from "@/lib/menu-filters";
import styles from "./tray-menu.module.css";

type MenuFilterProps = {
  action: "/protected" | "/protected/dashboard" | "/protected/build-a-plate";
  date: string | null;
  meal?: string;
};

export function MenuFilters({ action, date, meal }: MenuFilterProps) {
  return (
    <form
      key={`${date}-${meal}`}
      action={action}
      method="get"
      className={styles.filters}
    >
      <label>
        Date
        <input
          id="menu-date"
          type="date"
          name="date"
          defaultValue={date ?? ""}
          required
        />
      </label>
      <label>
        Meal
        <select
          id="menu-meal"
          name="meal"
          defaultValue={meal ?? "lunch"}
        >
          {meals.map((option) => (
            <option key={option.id} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <button type="submit">Show {action === "/protected/dashboard" ? "rankings" : "menu"}</button>
    </form>
  );
}
