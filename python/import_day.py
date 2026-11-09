import argparse
import sys
from datetime import date

from fetch_menu import MEAL_PERIODS, fetch_and_save_menu
from load_menu import load_menu
from transform_menu import transform_menu


def import_day(menu_date: str, *, dry_run: bool = False) -> None:
    failed = []
    for meal in MEAL_PERIODS:
        try:
            fetch_and_save_menu(menu_date, meal)
            if transform_menu(menu_date, meal) == 0:
                print(f"{menu_date} {meal}: no offerings published.")
                continue
            load_menu(menu_date, meal, dry_run=dry_run)
        except Exception as error:
            print(f"{menu_date} {meal} failed: {error}", file=sys.stderr, flush=True)
            failed.append(meal)

    if failed:
        raise SystemExit(f"Failed meals for {menu_date}: {', '.join(failed)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Import every Commons meal for one service date.")
    parser.add_argument("--date", required=True, type=date.fromisoformat)
    parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without uploading.")
    args = parser.parse_args()
    import_day(args.date.isoformat(), dry_run=args.dry_run)
