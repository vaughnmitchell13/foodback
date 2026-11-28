"use client";

import { useRef, type MouseEvent, type TouchEvent } from "react";
import {
  ArrowUp, ChefHat, Cookie, CookingPot, CupSoda, Flame, Globe, Pizza,
  Salad, Sandwich, Soup, Sprout, Utensils, type LucideIcon,
} from "lucide-react";
import styles from "./commons-station-map.module.css";
import floorPlan from "./commons-dining-hall.svg";

type MapStation = {
  name: string;
  food: string;
  icon: LucideIcon;
  anchor: [number, number];
  label: [number, number];
};

// Both points use the illustration's viewBox. The anchor sits on the actual counter.
const stations: MapStation[] = [
  { name: "Confectionary", food: "Sweets & baked goods", icon: Cookie, anchor: [511, 124], label: [509, 70] },
  { name: "Greens & Grains", food: "Salad bar", icon: Salad, anchor: [477, 169], label: [260, 140] },
  { name: "Savory Stack", food: "Sandwiches & wraps", icon: Sandwich, anchor: [545, 169], label: [756, 140] },
  { name: "Ignite", food: "Grill", icon: Flame, anchor: [509, 257], label: [455, 215] },
  { name: "Simmer & Thyme", food: "Soups", icon: Soup, anchor: [572, 259], label: [715, 266] },
  { name: "Foodie Fest", food: "Rotating specials", icon: ChefHat, anchor: [380, 350], label: [280, 342] },
  { name: "One World Kitchen", food: "Global kitchen", icon: Globe, anchor: [640, 350], label: [735, 392] },
  { name: "Savor & Spice", food: "Comfort food", icon: CookingPot, anchor: [351, 420], label: [274, 468] },
  { name: "Piazza", food: "Pizza & pasta", icon: Pizza, anchor: [509, 458], label: [509, 491] },
  { name: "Root", food: "Plant-forward dishes", icon: Sprout, anchor: [668, 420], label: [735, 518] },
  { name: "TB Smoothies", food: "Smoothies", icon: CupSoda, anchor: [451, 558], label: [279, 597] },
  { name: "True Balance", food: "True Balance counter", icon: Utensils, anchor: [474, 581], label: [509, 665] },
];

function stationKey(name: string) {
  return name.toLowerCase().replace(/&|\band\b/g, " ").trim().replace(/\s+/g, "-");
}

const stationsByKey = new Map(stations.map((station) => [stationKey(station.name), station]));

export function getMappedStation(name: string) {
  return stationsByKey.get(stationKey(name));
}

type CommonsStationMapProps = {
  availableStationNames: readonly string[];
  selectedStationName: string | null;
  onSelect: (stationName: string) => void;
};

function counterAt(target: EventTarget | null) {
  return target instanceof Element ? target.closest("[data-counter]")?.getAttribute("data-counter") : null;
}

export function CommonsStationMap({ availableStationNames, selectedStationName, onSelect }: CommonsStationMapProps) {
  const touchedCounter = useRef<string | null>(null);
  const names = new Map<string, string>();
  for (const name of availableStationNames) {
    const key = stationKey(name);
    if (!names.has(key) || name === selectedStationName) names.set(key, name);
  }

  const counters = stations.map((station) => {
    const key = stationKey(station.name);
    const menuName = names.get(key);
    return { ...station, key, menuName, selected: menuName !== undefined && menuName === selectedStationName };
  });

  function rememberTouch(event: TouchEvent<SVGSVGElement>) {
    // Touch browsers can shift a synthesized click into an adjacent narrow counter.
    const touch = event.changedTouches[0];
    touchedCounter.current = counterAt(document.elementFromPoint(touch.clientX, touch.clientY)) ?? null;
  }

  function selectCounter(event: MouseEvent<SVGSVGElement>) {
    const key = touchedCounter.current ?? counterAt(event.target);
    touchedCounter.current = null;
    const name = key && names.get(key);
    if (name) onSelect(name);
  }

  return (
    <div className={styles.map} role="group" aria-label="Commons station map, entrance at the bottom">
      <div className={styles.floor}>
        <svg
          className={styles.drawing}
          viewBox="140 6 735 789"
          aria-hidden="true"
          onPointerDown={() => { touchedCounter.current = null; }}
          onTouchEnd={rememberTouch}
          onClick={selectCounter}
        >
          <use href={floorPlan.src + "#room"} pointerEvents="none" />
          {counters.map(({ key, menuName, selected }) => (
            <use
              key={key}
              href={floorPlan.src + "#" + key}
              data-counter={key}
              data-active={selected}
              data-available={menuName !== undefined}
              className={styles.counter}
            />
          ))}
          <g pointerEvents="none">
            {counters.map(({ key, anchor: [x, y], label: [lx, ly], menuName, selected }) => (
              <g key={key} className={styles.leader} data-active={selected} data-available={menuName !== undefined}>
                <line x1={x} y1={y} x2={lx} y2={ly} />
                <circle cx={x} cy={y} r="4.5" />
              </g>
            ))}
          </g>
        </svg>
        {counters.map(({ key, name, icon: Icon, menuName, label: [x, y], selected }) => (
          <button
            key={key}
            className={styles.chip}
            type="button"
            data-station={menuName ?? name}
            disabled={menuName === undefined}
            aria-pressed={selected}
            aria-label={menuName === undefined ? name + ", no dishes listed" : name}
            style={{ left: ((x - 140) / 735) * 100 + "%", top: ((y - 6) / 789) * 100 + "%" }}
            onClick={() => { if (menuName !== undefined) onSelect(menuName); }}
          >
            <Icon aria-hidden="true" />
            <span>{name}</span>
          </button>
        ))}
        <span className={styles.entrance}><ArrowUp aria-hidden="true" />Entrance</span>
      </div>
      {counters.some((station) => station.menuName === undefined) && (
        <p className={styles.key}>Faded stations have no dishes listed for this menu.</p>
      )}
    </div>
  );
}
