
import argparse
import json
import os
from datetime import date
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client

from dining_locations import COMMONS, LOCATION_MEALS, MEAL_PERIODS

BASE_DIR = Path(__file__).resolve().parent
PROCESSED_DIR = BASE_DIR / "data" / "processed"

BATCH_SIZE = 100

# Table name, JSON file, conflict columns
TABLES = [
    ("recipes", "recipes.json", "recipe_id"),
    ("servings", "servings.json", "sku"),
    (
        "menu_offerings",
        "menu_offerings.json",
        "offering_id",
    ),
    (
        "offering_servings",
        "offering_servings.json",
        "offering_id,serving_sku",
    ),
]

def read_rows(path: Path) -> list[dict]:
    if not path.exists():
        raise FileNotFoundError(f"Missing file: {path}")

    rows = json.loads(path.read_text(encoding="utf-8"))

    if not isinstance(rows, list):
        raise ValueError(f"Expected a JSON array in {path.name}")

    return rows


def validate_references(datasets: dict) -> None:
    """Check foreign-key relationships before uploading."""

    recipe_ids = {
        row["recipe_id"]
        for row in datasets["recipes"]
    }

    serving_skus = {
        row["sku"]
        for row in datasets["servings"]
    }

    offering_ids = {
        row["offering_id"]
        for row in datasets["menu_offerings"]
    }

    for serving in datasets["servings"]:
        if serving["recipe_id"] not in recipe_ids:
            raise ValueError(
                f"Unknown recipe: {serving['recipe_id']}"
            )

    for offering in datasets["menu_offerings"]:
        if offering["recipe_id"] not in recipe_ids:
            raise ValueError(
                f"Unknown recipe: {offering['recipe_id']}"
            )

    for link in datasets["offering_servings"]:
        if link["offering_id"] not in offering_ids:
            raise ValueError(
                f"Unknown offering: {link['offering_id']}"
            )

        if link["serving_sku"] not in serving_skus:
            raise ValueError(
                f"Unknown serving: {link['serving_sku']}"
            )


def upsert_rows(client, table, rows, conflict):
    """Insert or update rows in batches."""

    if not rows:
        print(f"{table}: No rows to upload.")
        return

    for start in range(0, len(rows), BATCH_SIZE):
        batch = rows[start:start + BATCH_SIZE]

        client.table(table).upsert(
            batch,
            on_conflict=conflict,
            returning="minimal",
        ).execute()

    print(f"{table}: Upserted {len(rows)} rows.")

def main():
    parser = argparse.ArgumentParser(
        description="Load transformed Foodback menus."
    )
    parser.add_argument("--location", choices=LOCATION_MEALS, default=COMMONS)

    parser.add_argument(
        "--date",
        required=True,
        type=date.fromisoformat,
    )

    parser.add_argument(
        "--meal",
        required=True,
        choices=MEAL_PERIODS,
    )

    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate files without uploading.",
    )

    args = parser.parse_args()

    load_menu(args.date.isoformat(), args.meal, location=args.location, dry_run=args.dry_run)


def load_menu(menu_date: str, meal_name: str, *, location: str = COMMONS, dry_run: bool = False) -> None:
    folder = PROCESSED_DIR / f"{location}_{menu_date}_{meal_name}"

    # Read every dataset before writing anything
    datasets = {
        table: read_rows(folder / filename)
        for table, filename, _ in TABLES
    }

    # Validate the relationships
    validate_references(datasets)

    print("Dataset validation passed.")

    for table, rows in datasets.items():
        print(f"{table}: {len(rows)} records")

    if dry_run:
        print("Dry run complete. Nothing uploaded.")
        return

    # Load local credentials
    load_dotenv(BASE_DIR / ".env")

    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SECRET_KEY")

    if not url or not key:
        raise RuntimeError(
            "Missing SUPABASE_URL or "
            "SUPABASE_SECRET_KEY in .env"
        )

    client = create_client(url, key)

    # Upload in foreign-key dependency order
    for table, _, conflict in TABLES:
        upsert_rows(
            client,
            table,
            datasets[table],
            conflict,
        )

    print("Menu load complete.")


if __name__ == "__main__":
    main()
