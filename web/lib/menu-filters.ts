export const meals = [
  { value: "breakfast", label: "Breakfast", id: 10 },
  { value: "brunch", label: "Brunch", id: 13 },
  { value: "lunch", label: "Lunch", id: 25 },
  { value: "dinner", label: "Dinner", id: 16 },
  { value: "all-day", label: "All day", id: 4 },
] as const;

export type MenuFilters = { date?: string | string[]; meal?: string | string[] };
export type MenuPageProps = { searchParams: Promise<MenuFilters> };

function isMenuDate(value: MenuFilters["date"]): value is string {
  return (
    typeof value === "string"
    && /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)
    && new Date(value).toJSON()?.slice(0, 10) === value
  );
}

export function resolveMenuFilters(filters: MenuFilters) {
  const requestedDate = filters.date ?? new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return {
    date: isMenuDate(requestedDate) ? requestedDate : null,
    meal: meals.find((option) => option.value === (filters.meal ?? "lunch")),
  };
}
