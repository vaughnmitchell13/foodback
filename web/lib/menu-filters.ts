export const locations = [
  { key: "commons-dining-hall", label: "Commons" },
  { key: "market-place", label: "Marketplace" },
] as const;

export type LocationKey = typeof locations[number]["key"];

export function getLocationLabel(key: LocationKey) {
  return locations.find(location => location.key === key)!.label;
}

export const meals = [
  { value: "breakfast", label: "Breakfast", id: 10 },
  { value: "brunch", label: "Brunch", id: 13 },
  { value: "lunch", label: "Lunch", id: 25 },
  { value: "dinner", label: "Dinner", id: 16 },
  { value: "all-day", label: "All day", id: 4 },
] as const;

export type Meal = typeof meals[number];

export function getLocationMeals(location: LocationKey): readonly Meal[] {
  return location === "market-place"
    ? meals.filter(meal => meal.value !== "brunch" && meal.value !== "all-day")
    : meals;
}

type FilterValue = string | string[] | undefined;
export type MenuFilters = { location?: FilterValue; date?: FilterValue; meal?: FilterValue };
export type MenuPageProps = { searchParams: Promise<MenuFilters> };

export function resolveMenuFilters(filters: MenuFilters) {
  const location = locations.find(item => item.key === (filters.location ?? locations[0].key));
  const key = location?.key ?? locations[0].key;
  const date = typeof filters.date === "string"
    && /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(filters.date)
    && new Date(filters.date).toJSON()?.slice(0, 10) === filters.date ? filters.date : null;
  const meal = getLocationMeals(key).find(item => item.value === filters.meal);
  const valid = Boolean(location && (filters.date === undefined || date) && (filters.meal === undefined || meal));
  return { location: key, date, meal, valid };
}

export function menuDateNotice(requested: ReturnType<typeof resolveMenuFilters>, serviceDate: string, today: string) {
  if (requested.date || serviceDate === today) return;
  const menu = requested.meal ? `${requested.meal.value} menu` : "menu";
  const displayedDate = new Date(serviceDate).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return `Today’s ${menu} is unavailable at ${getLocationLabel(requested.location)}. Showing ${displayedDate}.`;
}

export function campusClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)!.value;
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    minutes: Number(value("hour")) * 60 + Number(value("minute")),
  };
}

export function choosePublishedMeal(location: LocationKey, date: string, ids: number[], now: ReturnType<typeof campusClock>) {
  const available = getLocationMeals(location).filter(meal => ids.includes(meal.id));
  const day = new Date(date).getUTCDay();
  const weekend = day === 0 || day === 6;
  const marketplace = location === "market-place";
  // Only published meal periods participate. All-day is the fallback when it is the sole menu.
  const startMinutes = {
    breakfast: marketplace && weekend ? 600 : 420,
    brunch: 600,
    lunch: marketplace && !weekend ? 630 : 600,
    dinner: marketplace ? 960 : 930,
  };
  const timed = available.filter(meal => meal.value !== "all-day");
  const cutoff = date === now.date ? now.minutes : date < now.date ? Infinity : -1;
  // Menu order breaks equal start times at Marketplace on weekends.
  return timed.filter(meal => startMinutes[meal.value] <= cutoff).at(-1) ?? timed[0] ?? available[0];
}
