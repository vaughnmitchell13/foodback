"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const pages = [
  { href: "/protected", label: "Today's Menu", keepFilters: true },
  { href: "/protected/dashboard", label: "Dashboard", keepFilters: true },
  { href: "/protected/favorites", label: "Favorites", keepFilters: false },
  { href: "/protected/build-a-plate", label: "Build-A-Plate", keepFilters: false },
];

export function AppNavigation() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = new URLSearchParams();

  for (const key of ["date", "meal"]) {
    const value = searchParams.get(key);
    if (value) filters.set(key, value);
  }

  const query = filters.toString();

  return (
    <nav aria-label="Foodback" className="flex flex-wrap gap-2">
      {pages.map((page) => (
        <Link
          key={page.href}
          href={page.keepFilters && query ? `${page.href}?${query}` : page.href}
          prefetch={false}
          aria-current={pathname === page.href || (page.href === "/protected" && pathname.startsWith("/protected/dishes/")) ? "page" : undefined}
          className="rounded-md px-3 py-2 text-sm font-medium hover:bg-muted aria-[current=page]:bg-foreground aria-[current=page]:text-background"
        >
          {page.label}
        </Link>
      ))}
    </nav>
  );
}
