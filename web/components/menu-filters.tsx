import { Button } from "@/components/ui/button";
import { meals } from "@/lib/menu-filters";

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
      className="flex flex-wrap items-end gap-3 border-b pb-5"
    >
      <div className="grid gap-1 text-sm">
        <label htmlFor="menu-date">Date</label>
        <input
          id="menu-date"
          type="date"
          name="date"
          defaultValue={date ?? ""}
          required
          className="h-9 rounded-md border bg-background px-2"
        />
      </div>
      <div className="grid gap-1 text-sm">
        <label htmlFor="menu-meal">Meal</label>
        <select
          id="menu-meal"
          name="meal"
          defaultValue={meal ?? "lunch"}
          className="h-9 rounded-md border bg-background px-2"
        >
          {meals.map((option) => (
            <option key={option.id} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      <Button type="submit" variant="outline">Show {action === "/protected/dashboard" ? "rankings" : "menu"}</Button>
    </form>
  );
}
