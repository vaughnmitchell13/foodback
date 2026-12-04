import argparse
import json
from datetime import date
from pathlib import Path

from dining_locations import COMMONS, LOCATION_MEALS, MEAL_PERIODS, STATIONS
from menu_response import extract_menu_rows

BASE_DIR = Path(__file__).resolve().parent
RAW_DIR = BASE_DIR/"data"/"raw"
PROCESSED_DIR = BASE_DIR/"data"/"processed"

def load_json(path: Path) -> dict:
    """Read a JSON file."""

    if not path.exists():
        raise FileNotFoundError(f"File not found: {path}. Run fetch_menu.py first.")

    return json.loads(path.read_text(encoding="utf-8"))

def save_json(path:Path, data) -> None:
    """Write formatted JSON to disk."""

    path.parent.mkdir(parents=True, exist_ok=True)

    path.write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding="utf-8")
    return

def get_attributes(product: dict) -> dict:
    """Convert the GraphQL attributes array into a dictionary for easier access."""

    return {attribute["name"]: attribute["value"] for attribute in product.get("attributes",[])}

def to_float(value):
    """Convert numerical strings; preserve missing values."""

    if value in [None, "", "N/A"]:
        return None

    return float(value)

def has_unknown_allergens(value) -> bool:
    """Identify incomplete allergen data."""

    if isinstance(value, list):
        return len(value) > 0

    if isinstance(value, str):
        return value.strip() not in ("", "0", "[]")

    return bool(value)   

def catalog_id(source_id: str, location: str) -> str:
    # Commons keys predate multi-hall imports. Other halls can reuse recipe IDs
    # with different metadata, and each serving must keep its hall's recipe.
    return source_id if location == COMMONS else f"{location}|{source_id}"


def transform_products(products: list, *, location: str = COMMONS):
    """
    Extract unique recipes and serving options.

    Simple products contain nutrition directly.
    Complex products store nutrition for each serving
    inside configurable_option_attributes.
    """

    recipes = {}
    servings = {}
    product_to_recipe = {}

    for product in products:
        attrs = get_attributes(product)

        recipe_id = catalog_id(attrs["recipe_id"], location)
        product_sku = product["sku"]

        product_to_recipe[product_sku] = recipe_id

        recipes[recipe_id] = {
            "recipe_id": recipe_id,
            "name": (
                attrs.get("marketing_name") or product["name"]
            ).strip(),
            "description": attrs.get("marketing_description"),
            "recipe_type": attrs.get("master_recipe_type"),
            "source_product_sku": product_sku,
            "is_mto": attrs.get("is_mto") == "yes",
            "minimized": attrs.get("minimized") == "yes",
            "ingredient_item": (
                attrs.get("ingredient_item") == "yes"
            ),
        }

        if product["__typename"] == "Catalog_SimpleProductView":
            options = [
                (
                    product_sku,
                    attrs.get("serving_combined"),
                    attrs,
                )
            ]

        elif product["__typename"] == "Catalog_ComplexProductView":

            # This attribute is itself a JSON string.
            variant_data = json.loads(
                attrs["configurable_option_attributes"]
            )

            # Match encoded option IDs to serving labels.
            labels = {
                value["id"]: value["title"]
                for option in product.get("options", [])
                for value in option["values"]
            }

            options = [
                (
                    variant["sku"],
                    labels.get(option_id),
                    variant,
                )
                for option_id, variant in variant_data.items()
            ]

        else:
            raise ValueError(f"Unknown product type: {product['__typename']}")

        for sku, serving_size, nutrition in options:

            unknown_allergens = nutrition.get(
                "allergens_intolerances_unknown",
                attrs.get("allergens_intolerances_unknown"),
            )

            servings[sku] = {
                "sku": catalog_id(sku, location),
                "recipe_id": recipe_id,
                "serving_size": serving_size,

                "calories": to_float(
                    nutrition.get("calories")
                ),
                "protein_g": to_float(
                    nutrition.get("protein")
                ),
                "carbs_g": to_float(
                    nutrition.get("total_carbohydrates")
                ),
                "fat_g": to_float(
                    nutrition.get("total_fat")
                ),
                "sodium_mg": to_float(
                    nutrition.get("sodium")
                ),

                "allergen_statement": nutrition.get(
                    "allergen_statement",
                    attrs.get("allergen_statement"),
                ),
                "allergen_information_incomplete": (
                    has_unknown_allergens(unknown_allergens)
                ),
                "ingredients": (
                    nutrition.get("recipe_ingredients")
                    or attrs.get("recipe_ingredients")
                ),
            }

    return recipes, servings, product_to_recipe

def transform_offerings(
    date_sku_map: list, meal_period_id: int, product_to_recipe: dict, servings: dict,
    *, location: str = COMMONS,
):
    """
    Associate recipes with dates, meal periods,
    stations, and their available serving SKUs.
    """

    offerings = {}
    offering_servings = []
    seen_links = set()

    for day in date_sku_map:
        menu_date = day["date"]

        for station in day["stations"]:
            station_id = station["id"]

            station_name = STATIONS[location].get(
                station_id,
                f"Unknown station {station_id}",
            )

            # Simple products have one serving SKU.
            scheduled = [
                (sku, [sku])
                for sku in station["skus"]["simple"]
            ]

            # Configurable products have multiple serving SKUs.
            scheduled += [
                (item["sku"], item["variants"])
                for item in station["skus"]["configurable"]
            ]

            for product_sku, variant_skus in scheduled:

                if product_sku not in product_to_recipe:
                    raise ValueError(f"Missing product: {product_sku}")

                recipe_id = product_to_recipe[product_sku]

                # Deterministic key for the scheduled offering.
                offering_id = (
                    f"{location}|{menu_date}|"
                    f"{meal_period_id}|{station_id}|"
                    f"{product_sku}"
                )

                offerings[offering_id] = {
                    "offering_id": offering_id,
                    "location_key": location,
                    "date": menu_date,
                    "meal_period_id": meal_period_id,
                    "station_id": station_id,
                    "station_name": station_name,
                    "recipe_id": recipe_id,
                    "source_product_sku": product_sku,
                }

                # Connect the offering to its valid servings.
                for serving_sku in variant_skus:

                    if serving_sku not in servings:
                        raise ValueError(f"Missing serving: {serving_sku}")

                    link_key = (offering_id, serving_sku)

                    if link_key in seen_links:
                        continue

                    seen_links.add(link_key)

                    offering_servings.append({
                        "offering_id": offering_id,
                        "serving_sku": servings[serving_sku]["sku"],
                    })

    return offerings, offering_servings

def transform_menu(menu_date: str, meal_name: str, *, location: str = COMMONS):
    """Load a raw menu and save normalized datasets."""

    filename = f"{location}_{menu_date}_{meal_name}.json"

    raw_path = RAW_DIR / filename
    metadata_path = raw_path.with_suffix(".meta.json")

    payload = load_json(raw_path)
    metadata = load_json(metadata_path)

    meal_period_id = MEAL_PERIODS[meal_name]

    # Verify the raw file matches its request metadata.
    if (
        metadata["date"] != menu_date
        or metadata["mealPeriod"] != meal_period_id
        or metadata["locationUrlKey"] != location
    ):
        raise ValueError("Request metadata does not match the selected menu.")

    products, date_sku_map = extract_menu_rows(payload)

    if (date_sku_map or products) and {day["date"] for day in date_sku_map} != {menu_date}:
        raise ValueError("Response date does not match requested date.")

    # Transform the products.
    recipes, servings, product_to_recipe = transform_products(products, location=location)

    # Transform the scheduled offerings.
    offerings, offering_servings = transform_offerings(
        date_sku_map, meal_period_id, product_to_recipe, servings, location=location,
    )

    # Saving the menu/meal data
    output_dir = PROCESSED_DIR / f"{location}_{menu_date}_{meal_name}"

    save_json(output_dir / "recipes.json", list(recipes.values()))

    save_json(output_dir / "servings.json", list(servings.values()))

    save_json(output_dir / "menu_offerings.json", list(offerings.values()))

    save_json(output_dir / "offering_servings.json", offering_servings)

    print("Transformation complete.")
    print("Date:", menu_date)
    print("Meal:", meal_name.title())
    print("Recipes:", len(recipes))
    print("Servings:", len(servings))
    print("Menu offerings:", len(offerings))
    print("Offering servings:", len(offering_servings))
    print("Output:", output_dir)
    return len(offerings)

def main():
    parser = argparse.ArgumentParser(description="Transform W&M Dining GraphQL menus.")
    parser.add_argument("--location", choices=LOCATION_MEALS, default=COMMONS)

    parser.add_argument(
        "--date",
        required=True,
        type=date.fromisoformat,
        help="Menu date in YYYY-MM-DD format.",
    )

    parser.add_argument(
        "--meal",
        required=True,
        choices=MEAL_PERIODS.keys(),
        help="Meal period to transform.",
    )

    args = parser.parse_args()

    transform_menu(
        menu_date=args.date.isoformat(),
        meal_name=args.meal,
        location=args.location,
    )


if __name__ == "__main__":
    main()
