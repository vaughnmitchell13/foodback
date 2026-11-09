import argparse
import json
from datetime import date, datetime, timezone
from pathlib import Path
import httpx

ENDPOINT = (
    "https://api.elevate-dxp.com/api/mesh/"
    "c087f756-cc72-4649-a36f-3a41b700c519/graphql"
)

CAMPUS_KEY = "campus"
LOCATION_KEY = "commons-dining-hall"

MEAL_PERIODS = {
    "breakfast": 10,
    "brunch": 13,
    "lunch": 25,
    "dinner": 16,
    "all-day": 4,
}

HEADERS = {
    "Accept": "application/graphql-response+json,application/json;q=0.9",
    "Content-Type": "application/json",
    "x-api-key": "ElevateAPIProd",
    "aem-elevate-clientpath": "ch/williamandmary/en",
    "Store": "ch_williamandmary_en",
    "Magento-Store-Code": "ch_williamandmary",
    "Magento-Store-View-Code": "ch_williamandmary_en",
    "Magento-Website-Code": "ch_williamandmary",
    "Origin": "https://williamandmary.mydininghub.com",
    "Referer": "https://williamandmary.mydininghub.com/",
}

QUERY = """
query getLocationRecipes(
    $campusUrlKey: String!
    $locationUrlKey: String!
    $date: String!
    $mealPeriod: Int
    $viewType: Commerce_MenuViewType!
) {
    getLocationRecipes(
        campusUrlKey: $campusUrlKey
        locationUrlKey: $locationUrlKey
        date: $date
        mealPeriod: $mealPeriod
        viewType: $viewType
    ) {
        locationRecipesMap {
            skus
            stationSkuMap {
                id
                skus
                __typename
            }
            dateSkuMap {
                date
                stations {
                    id
                    skus {
                        simple
                        configurable {
                            sku
                            variants
                            __typename
                        }
                        __typename
                    }
                    __typename
                }
                __typename
            }
            __typename
        }
        products {
            items {
                id
                name
                sku
                images {
                    label
                    roles
                    url
                    __typename
                }
                attributes {
                    name
                    value
                    __typename
                }
                ... on Catalog_SimpleProductView {
                    price {
                        final {
                            amount {
                                currency
                                value
                                __typename
                            }
                            __typename
                        }
                        __typename
                    }
                    __typename
                }
                ... on Catalog_ComplexProductView {
                    options {
                        title
                        values {
                            id
                            title
                            ... on Catalog_ProductViewOptionValueProduct {
                                product {
                                    name
                                    sku
                                    attributes {
                                        name
                                        value
                                        __typename
                                    }
                                    price {
                                        final {
                                            amount {
                                                value
                                                currency
                                                __typename
                                            }
                                            __typename
                                        }
                                        __typename
                                    }
                                }
                            }
                            __typename
                        }
                        __typename
                    }
                    __typename
                }
                __typename
            }
            __typename
        }
        __typename
    }
}
"""

def fetch_menu(menu_date: str, meal_period: int) -> dict:
    """
    Retrieve menu data for one location, date, and meal period.
    Returns the complete GraphQL JSON response.
    """

    variables = {
        "campusUrlKey": CAMPUS_KEY,
        "locationUrlKey": LOCATION_KEY,
        "date": menu_date,
        "mealPeriod": meal_period,
        "viewType": "DAILY",
    }

    params = {
        "query": QUERY,
        "operationName": "getLocationRecipes",
        "variables": json.dumps(variables),
        "extensions": json.dumps({
            "clientLibrary": {
                "name": "@apollo/client",
                "version": "4.3.0",
            }
        }),
    }

    with httpx.Client(headers=HEADERS, timeout=30.0) as client:
        response = client.get(ENDPOINT,params=params)

    # Check HTTP errors
    if response.is_error:
        raise RuntimeError(f"HTTP Error: {response.status_code}")
    
    # Parse JSON
    try:
        payload = response.json()
    except ValueError as e:
        raise RuntimeError("API response was not valid JSON.") from e

    # GraphQL errors can occur even with HTTP 200
    if payload.get("errors"):
        raise RuntimeError(f"GraphQL errors: {payload['errors']}")

    # Validate expected response structure
    result = payload.get("data", {}).get("getLocationRecipes")

    if not isinstance(result, dict):
        raise RuntimeError("Missing getLocationRecipes in response.")

    if not isinstance(result.get("products", {}).get("items"), list):
        raise RuntimeError("Missing products.items in response.")

    if not isinstance(result.get("locationRecipesMap", {}).get("dateSkuMap"), list):
        raise RuntimeError("Missing locationRecipesMap.dateSkuMap.")

    return payload

def save_menu(payload: dict, menu_date: str, meal_name: str) -> Path:
    """Save the raw GraphQL response and request metadata."""

    output_dir = (Path(__file__).resolve().parent/ "data"/ "raw")

    output_dir.mkdir(parents=True,exist_ok=True,)

    filename = (f"{LOCATION_KEY}_{menu_date}_{meal_name}.json")

    output_path = output_dir / filename

    output_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    # Save request context separately because the response
    # does not include the requested meal-period ID.
    metadata = {
        "operationName": "getLocationRecipes",
        "campusUrlKey": CAMPUS_KEY,
        "locationUrlKey": LOCATION_KEY,
        "date": menu_date,
        "mealPeriod": MEAL_PERIODS[meal_name],
        "mealName": meal_name,
        "fetchedAtUTC": datetime.now(
            timezone.utc
        ).isoformat(),
    }

    metadata_path = output_path.with_suffix(".meta.json")

    metadata_path.write_text(json.dumps(metadata, indent=2),encoding="utf-8")

    return output_path

def main():
    parser = argparse.ArgumentParser(
        description="Fetch W&M Dining menu data."
    )

    parser.add_argument(
        "--date",
        type=date.fromisoformat,
        default=date.today(),
        help="Menu date in YYYY-MM-DD format.",
    )

    parser.add_argument(
        "--meal",
        choices=MEAL_PERIODS.keys(),
        default="lunch",
        help="Meal period to retrieve.",
    )

    args = parser.parse_args()

    fetch_and_save_menu(args.date.isoformat(), args.meal)


def fetch_and_save_menu(menu_date: str, meal_name: str) -> None:
    meal_period = MEAL_PERIODS[meal_name]

    print(
        f"Fetching {LOCATION_KEY} | "
        f"{menu_date} | {meal_name}"
    )

    payload = fetch_menu(
        menu_date=menu_date,
        meal_period=meal_period,
    )

    result = payload["data"]["getLocationRecipes"]
    date_maps = result["locationRecipesMap"]["dateSkuMap"]

    # Validate requested date
    dates_returned = {
        day["date"] for day in date_maps
    }

    if (date_maps or result["products"]["items"]) and dates_returned != {menu_date}:
        raise RuntimeError(
            f"Unexpected menu dates: {dates_returned}"
        )

    # Count unique stations across returned date records
    station_ids = {
        station["id"]
        for day in date_maps
        for station in day["stations"]
    }

    product_count = len(
        result["products"]["items"]
    )

    output_path = save_menu(
        payload=payload,
        menu_date=menu_date,
        meal_name=meal_name,
    )

    print("HTTP Status: 200")
    print("Date:", menu_date)
    print("Meal:", meal_name.title())
    print("Products:", product_count)
    print("Stations:", len(station_ids))
    print("Saved:", output_path)


if __name__ == "__main__":
    main()
