import argparse
import sys
from datetime import date

from dining_locations import COMMONS, LOCATION_MEALS
from fetch_menu import fetch_and_save_menu
from load_menu import load_menu
from transform_menu import transform_menu


def import_day(menu_date: str, *, location: str = COMMONS, dry_run: bool = False) -> None:
    failed = []
    locations = LOCATION_MEALS if location == "all" else (location,)
    for hall in locations:
        for meal in LOCATION_MEALS[hall]:
            try:
                fetch_and_save_menu(menu_date, meal, location=hall)
                if transform_menu(menu_date, meal, location=hall) == 0:
                    print(f"{hall} {menu_date} {meal}: no menu published.")
                    continue
                load_menu(menu_date, meal, location=hall, dry_run=dry_run)
            except Exception as error:
                print(f"{hall} {menu_date} {meal} failed: {error}", file=sys.stderr, flush=True)
                failed.append(f"{hall}/{meal}")

    if failed:
        raise SystemExit(f"Failed meals for {menu_date}: {', '.join(failed)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Import dining hall menus for one service date.")
    parser.add_argument("--date", required=True, type=date.fromisoformat)
    parser.add_argument("--location", choices=["all", *LOCATION_MEALS], default=COMMONS)
    parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without uploading.")
    args = parser.parse_args()
    import_day(args.date.isoformat(), location=args.location, dry_run=args.dry_run)
