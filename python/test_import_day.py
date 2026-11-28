from unittest.mock import Mock

import httpx
import pytest

import fetch_menu
import import_day
import transform_menu


def menu_response(result, **fields):
    return httpx.Response(200, json={"data": {"getLocationRecipes": result}, **fields})


def test_null_menu_is_reported_without_loading(monkeypatch, tmp_path, capsys):
    response = menu_response({"products": None, "locationRecipesMap": None})
    monkeypatch.setattr(httpx.Client, "get", Mock(return_value=response))
    monkeypatch.setattr(import_day, "MEAL_PERIODS", {"dinner": 16})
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
