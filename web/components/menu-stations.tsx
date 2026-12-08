"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { List, Map as MapIcon, Utensils } from "lucide-react";
import { CommonsStationMap, getMappedStation } from "@/components/commons-station-map";
import { TrayStationMenu } from "@/components/tray-station-menu";
import { getLocationLabel, type LocationKey } from "@/lib/menu-filters";
import { formatScore, rankDishes, type MenuStation } from "@/lib/menu-rankings";
import styles from "./tray-menu.module.css";

type Selection = { stationId: number; revealDishId?: string };

export function MenuStations({ stations, location, date, meal }: { stations: MenuStation[]; location: LocationKey; date: string; meal: string }) {
  const commons = location === "commons-dining-hall";
  const firstMapped = commons ? stations.find(station => getMappedStation(station.name)) : undefined;
  const defaultStation = firstMapped ?? stations[0];
  const [selection, setSelection] = useState<Selection>({ stationId: defaultStation.id });
  const [view, setView] = useState<"map" | "list">(firstMapped ? "map" : "list");
  const browser = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const selected = stations.find(station => station.id === selection.stationId) ?? defaultStation;
  const unmapped = firstMapped ? stations.filter(station => !getMappedStation(station.name)) : [];
  const popular = rankDishes(stations).slice(0, 3);
  const query = new URLSearchParams({ location, date, meal });
  const votingLocked = stations.every(station => station.dishes.every(dish => !dish.canVote));

  useEffect(() => {
    function openLinkedDish() {
      let hash: string;
      try {
        hash = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (!hash.startsWith("dish-")) return;
      const id = hash.slice("dish-".length);
      const station = stations.find(item => item.dishes.some(dish => dish.id === id));
      if (station) setSelection({ stationId: station.id, revealDishId: id });
    }
    openLinkedDish();
    window.addEventListener("hashchange", openLinkedDish);
    return () => window.removeEventListener("hashchange", openLinkedDish);
  }, [stations]);

  function chooseStation(station: MenuStation) {
    setSelection({ stationId: station.id });
    if (window.location.hash.startsWith("#dish-")) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    if (window.matchMedia("(max-width: 760px)").matches) {
      requestAnimationFrame(() => menu.current?.querySelector<HTMLElement>("#station-menu-heading")?.focus());
    }
  }

  function backToStations() {
    browser.current?.querySelector<HTMLButtonElement>('button[data-station][aria-pressed="true"]')?.focus();
  }

  function stationList(items: MenuStation[]) {
    return (
      <ul className={styles.stationList}>
        {items.map(station => {
          const Icon = (commons && getMappedStation(station.name)?.icon) || Utensils;
          return (
            <li key={station.id}>
              <button type="button" data-station={station.name} aria-pressed={selected.id === station.id}
                className={styles.stationRow} onClick={() => chooseStation(station)}>
                <Icon size={18} aria-hidden="true" />
                <span>{station.name}</span>
                <span className={styles.itemCount}>{station.dishes.length} <span className="sr-only">dishes</span></span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <div className={styles.board}>
        <section ref={browser} aria-labelledby="explore-caf" className={styles.browser}>
          <div className={styles.browserHeading}>
            <h2 id="explore-caf">{commons ? "Explore Caf" : `Explore ${getLocationLabel(location)}`}</h2>
            {firstMapped && (
              <div className={styles.viewSwitch} role="group" aria-label="Browse stations by">
                <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}><MapIcon size={16} aria-hidden="true" />Map</button>
                <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16} aria-hidden="true" />List ({stations.length})</button>
              </div>
            )}
          </div>
          {view === "map" && firstMapped ? (
            <>
              <CommonsStationMap availableStationNames={stations.map(station => station.name)}
                selectedStationName={selected.name} onSelect={name => {
                  const station = stations.find(item => item.name === name);
                  if (station) chooseStation(station);
                }} />
              {unmapped.length > 0 && (
                <section className={styles.offMap} aria-label="Stations off the map">
                  <h3>Stations off the map</h3>
                  {stationList(unmapped)}
                </section>
              )}
            </>
          ) : stationList(stations)}
        </section>
        <div ref={menu} className={styles.detail}>
          <TrayStationMenu key={selection.revealDishId ?? selected.id} station={selected}
            location={location} date={date} meal={meal} description={commons ? getMappedStation(selected.name)?.food : undefined}
            revealDishId={selection.revealDishId} onBackToStations={backToStations} />
          {votingLocked && <p className={styles.votingNote}>Voting is locked for this meal.</p>}
        </div>
      </div>
      <section aria-labelledby="popular-today" className={styles.popular}>
        <h2 id="popular-today">Popular for this meal</h2>
        {popular.length ? (
          <ul>
            {popular.map(dish => (
              <li key={dish.id}>
                <Link href={`/protected/dishes/${encodeURIComponent(dish.id)}?${query}`} prefetch={false}>
                  <strong>{dish.name}</strong>
                  <span>{dish.stationName} · Score {formatScore(dish.score)} · {dish.voteCount} {dish.voteCount === 1 ? "vote" : "votes"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p>No positively rated dishes for this date and meal yet.</p>}
      </section>
    </>
  );
}
