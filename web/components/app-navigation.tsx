"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import styles from "./app-shell.module.css";

const pages = [
  { href: "/protected", label: "Menu" },
  { href: "/protected/dashboard", label: "Dashboard" },
  { href: "/protected/favorites", label: "Favorites" },
  { href: "/protected/build-a-plate", label: "Build-a-Plate" },
];

export function AppNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = new URLSearchParams();

  for (const key of ["location", "date", "meal"]) {
    const value = searchParams.get(key);
    if (value) filters.set(key, value);
  }

  const query = filters.toString();

  return (
    <nav aria-label="Foodback" className={styles.navigation}>
      {pages.map((page) => (
        <Link
          key={page.href}
          href={query ? `${page.href}?${query}` : page.href}
          prefetch={false}
          aria-current={pathname === page.href || (page.href === "/protected" && pathname.startsWith("/protected/dishes/")) ? "page" : undefined}
        >
          {page.label}
        </Link>
      ))}
    </nav>
  );
}
