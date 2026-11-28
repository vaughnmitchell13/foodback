def extract_menu_rows(payload: dict) -> tuple[list, list]:
    """Read the products and dated station menus from a Dining response."""
    if not isinstance(payload, dict):
        raise RuntimeError("Expected a GraphQL response object.")
    if payload.get("errors"):
        raise RuntimeError(f"GraphQL errors: {payload['errors']}")

    data = payload.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("getLocationRecipes"), dict):
        raise RuntimeError("Missing getLocationRecipes in response.")

    menu = data["getLocationRecipes"]
    products = menu.get("products", {})
    recipes_map = menu.get("locationRecipesMap", {})
    # Dining sends both fields explicitly set to null for an unpublished meal.
    if products is None and recipes_map is None:
        return [], []

    if not isinstance(products, dict) or not isinstance(products.get("items"), list):
        raise RuntimeError("Missing products.items in response.")
    if not isinstance(recipes_map, dict) or not isinstance(recipes_map.get("dateSkuMap"), list):
        raise RuntimeError("Missing locationRecipesMap.dateSkuMap.")

    return products["items"], recipes_map["dateSkuMap"]
