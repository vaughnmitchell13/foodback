import json
from unittest.mock import Mock

import httpx
import pytest

import fetch_menu
import import_day
import load_menu
import transform_menu
from dining_locations import COMMONS, MARKETPLACE


def menu_response(result, **fields):
    return httpx.Response(200, json={"data": {"getLocationRecipes": result}, **fields})


def test_null_menu_is_reported_without_loading(monkeypatch, tmp_path, capsys):
    response = menu_response({"products": None, "locationRecipesMap": None})
    monkeypatch.setattr(httpx.Client, "get", Mock(return_value=response))
    monkeypatch.setattr(import_day, "LOCATION_MEALS", {COMMONS: ("dinner",)})
    monkeypatch.setattr(fetch_menu, "RAW_DIR", tmp_path / "data" / "raw")
    monkeypatch.setattr(transform_menu, "RAW_DIR", tmp_path / "data" / "raw")
    monkeypatch.setattr(transform_menu, "PROCESSED_DIR", tmp_path / "data" / "processed")
    loader = Mock()
    monkeypatch.setattr(import_day, "load_menu", loader)

    import_day.import_day("2026-11-28", dry_run=True)

    assert "no menu published" in capsys.readouterr().out.lower()
    loader.assert_not_called()


@pytest.mark.parametrize("response", [
    pytest.param(menu_response({}), id="missing-fields"),
    pytest.param(menu_response({"products": None}), id="missing-map"),
    pytest.param(menu_response({"locationRecipesMap": None}), id="missing-products"),
    pytest.param(menu_response({"products": None, "locationRecipesMap": {"dateSkuMap": []}}), id="null-products"),
    pytest.param(menu_response({"products": {"items": []}, "locationRecipesMap": None}), id="null-map"),
    pytest.param(menu_response(None), id="null-result"),
    pytest.param(menu_response({"products": None, "locationRecipesMap": None},
                             errors=[{"message": "Resolver failed"}]), id="graphql-error"),
    pytest.param(httpx.Response(503), id="http-error"),
    pytest.param(httpx.Response(200, content=b"invalid JSON"), id="invalid-json"),
])
def test_unavailable_or_malformed_responses_raise(monkeypatch, response):
    monkeypatch.setattr(httpx.Client, "get", Mock(return_value=response))

    with pytest.raises(RuntimeError):
        fetch_menu.fetch_menu("2026-11-28", 16)


def test_transport_error_surfaces(monkeypatch):
    monkeypatch.setattr(httpx.Client, "get", Mock(side_effect=httpx.ReadTimeout("Timed out")))

    with pytest.raises(httpx.ReadTimeout):
        fetch_menu.fetch_menu("2026-11-28", 16)


def test_shared_catalog_ids_remain_separate_per_hall(monkeypatch, tmp_path):
    menu_date = "2026-12-03"
    stations = {COMMONS: 131770, MARKETPLACE: 291624}

    def get_menu(client, endpoint, *, params):
        variables = json.loads(params["variables"])
        location = variables["locationUrlKey"]
        assert variables["date"] == menu_date and variables["mealPeriod"] == 25
        return menu_response({
            "products": {"items": [{
                "__typename": "Catalog_SimpleProductView", "sku": "soup", "name": f"{location} soup",
                "attributes": [{"name": "recipe_id", "value": "r1"}],
            }]},
            "locationRecipesMap": {"dateSkuMap": [{"date": menu_date, "stations": [{
                "id": stations[location], "skus": {"simple": ["soup"], "configurable": []},
            }]}]},
        })

    monkeypatch.setattr(httpx.Client, "get", get_menu)
    monkeypatch.setattr(import_day, "LOCATION_MEALS", {hall: ("lunch",) for hall in stations})
    monkeypatch.setattr(fetch_menu, "RAW_DIR", tmp_path / "raw")
    monkeypatch.setattr(transform_menu, "RAW_DIR", tmp_path / "raw")
    monkeypatch.setattr(transform_menu, "PROCESSED_DIR", tmp_path / "processed")
    monkeypatch.setattr(load_menu, "PROCESSED_DIR", tmp_path / "processed")

    import_day.import_day(menu_date, location="all", dry_run=True)

    for hall, station_id in stations.items():
        stem = f"{hall}_{menu_date}_lunch"
        metadata = json.loads((tmp_path / "raw" / f"{stem}.meta.json").read_text())
        assert metadata["locationUrlKey"] == hall
        folder = tmp_path / "processed" / stem
        recipes = load_menu.read_rows(folder / "recipes.json")
        servings = load_menu.read_rows(folder / "servings.json")
        offering, = load_menu.read_rows(folder / "menu_offerings.json")
        link, = load_menu.read_rows(folder / "offering_servings.json")
        prefix = "" if hall == COMMONS else f"{hall}|"
        assert offering["location_key"] == hall
        assert offering["station_name"] == ("Ignite" if hall == COMMONS else "Grill")
        assert offering["source_product_sku"] == recipes[0]["source_product_sku"] == "soup"
        assert offering["offering_id"] == link["offering_id"] == f"{hall}|{menu_date}|25|{station_id}|soup"
        assert offering["recipe_id"] == servings[0]["recipe_id"] == recipes[0]["recipe_id"] == prefix + "r1"
        assert link["serving_sku"] == servings[0]["sku"] == prefix + "soup"


def test_failed_meal_still_attempts_other_hall(monkeypatch):
    monkeypatch.setattr(import_day, "LOCATION_MEALS", {COMMONS: ("lunch",), MARKETPLACE: ("lunch",)})
    monkeypatch.setattr(import_day, "fetch_and_save_menu", Mock(side_effect=[RuntimeError("outage"), None]))
    monkeypatch.setattr(import_day, "transform_menu", Mock(return_value=1))
    loader = Mock()
    monkeypatch.setattr(import_day, "load_menu", loader)

    with pytest.raises(SystemExit, match=f"{COMMONS}/lunch"):
        import_day.import_day("2026-12-03", location="all", dry_run=True)

    loader.assert_called_once_with("2026-12-03", "lunch", location=MARKETPLACE, dry_run=True)
