"""Tests der Home-Assistant-Integration gegen einen nachgestellten GutKeeper-Server."""

from datetime import timedelta

from homeassistant import config_entries
from homeassistant.config_entries import ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from custom_components.gutkeeper.config_flow import clean_url
from custom_components.gutkeeper.const import CARD_URL, DOMAIN

URL = "http://gutkeeper.test:3000"
KEY = "gki_test"
DATA = {"url": URL, "api_key": KEY, "verify_ssl": True}
INFO = {"id": "konto1", "name": "jam", "version": "1.4.0", "views": ["today", "week", "month"]}


def serve(mock, status=200, svg="<svg>eins</svg>", info=INFO):
    mock.clear_requests()
    mock.get(f"{URL}/api/image/info", status=status, json=info)
    for view in ("today", "week", "month"):
        for lang in ("de", "en"):
            mock.get(f"{URL}/api/image/{view}.svg?lang={lang}", status=status, text=svg)


@pytest.fixture
async def entry(hass, aioclient_mock):
    serve(aioclient_mock)
    entry = MockConfigEntry(domain=DOMAIN, title="GutKeeper jam", unique_id="konto1", data=DATA)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def ids(hass, entry):
    return {e.translation_key: e.entity_id for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id)}


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (" http://192.168.1.10:3000/ ", "http://192.168.1.10:3000"),
        ("https://user:pw@example.org/gut/?a=1#x", "https://example.org/gut"),
        ("192.168.1.10:3000", None),
        ("ftp://example.org", None),
        ("", None),
    ],
)
def test_clean_url(value, expected):
    assert clean_url(value) == expected


async def test_user_flow(hass, aioclient_mock):
    serve(aioclient_mock, status=401)
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    step = lambda data: hass.config_entries.flow.async_configure(flow["flow_id"], data)  # noqa: E731
    assert (await step({**DATA, "url": "unsinn"}))["errors"] == {"url": "invalid_url"}
    assert (await step(DATA))["errors"] == {"api_key": "invalid_auth"}
    serve(aioclient_mock, status=404)
    assert (await step(DATA))["errors"] == {"base": "images_disabled"}
    serve(aioclient_mock, status=302)
    assert (await step(DATA))["errors"] == {"base": "cannot_connect"}
    serve(aioclient_mock, info=["kein GutKeeper"])
    assert (await step(DATA))["errors"] == {"base": "cannot_connect"}
    serve(aioclient_mock)
    done = await step({**DATA, "url": URL + "/"})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    assert done["title"] == "GutKeeper jam"
    assert done["data"] == DATA
    method, url, _, headers = aioclient_mock.mock_calls[0]
    assert headers["Authorization"] == f"Bearer {KEY}"
    assert KEY not in str(url)


async def test_same_account_only_once(hass, aioclient_mock, entry):
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER}, data=DATA)
    assert flow["reason"] == "already_configured"


async def test_images(hass, hass_client, hass_client_no_auth, entry):
    entities = ids(hass, entry)
    assert set(entities) == {"today", "week", "month"}
    client = await hass_client()
    resp = await client.get(f"/api/image_proxy/{entities['week']}")
    assert resp.status == 200
    assert resp.content_type == "image/svg+xml"
    assert await resp.text() == "<svg>eins</svg>"
    assert (await (await hass_client_no_auth()).get(f"/api/image_proxy/{entities['week']}")).status == 403
    card = await client.get(CARD_URL)
    assert card.status == 200
    assert "gutkeeper-card" in await card.text()
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert entry.state is ConfigEntryState.NOT_LOADED


async def test_state_does_not_reveal_changes(hass, aioclient_mock, entry, freezer):
    """Der aufgezeichnete Zustand ändert sich bei jedem Abruf, auch wenn das Bild gleich bleibt."""
    week = ids(hass, entry)["week"]
    before = hass.states.get(week)
    freezer.tick(timedelta(minutes=16))
    async_fire_time_changed(hass, dt_util.utcnow())
    await hass.async_block_till_done(wait_background_tasks=True)
    after = hass.states.get(week)
    assert after.state != before.state
    assert "eins" not in str(after.as_dict())


async def test_outage_and_revoked_key(hass, aioclient_mock, entry, freezer):
    week = ids(hass, entry)["week"]

    async def refresh(**kwargs):
        serve(aioclient_mock, **kwargs)
        freezer.tick(timedelta(minutes=16))
        async_fire_time_changed(hass, dt_util.utcnow())
        await hass.async_block_till_done(wait_background_tasks=True)

    await refresh(status=500)
    assert hass.states.get(week).state == "unavailable"
    await refresh(svg="<html>Anmeldung</html>")
    assert hass.states.get(week).state == "unavailable"
    await refresh()
    assert hass.states.get(week).state != "unavailable"
    await refresh(status=401)
    (flow,) = hass.config_entries.flow.async_progress()
    assert flow["step_id"] == "reauth_confirm"

    serve(aioclient_mock, info={**INFO, "id": "konto2"})
    wrong = await hass.config_entries.flow.async_configure(flow["flow_id"], {"api_key": "gki_fremd"})
    assert wrong["reason"] == "wrong_account"
    assert entry.data["api_key"] == KEY

    serve(aioclient_mock)
    entry.async_start_reauth(hass)
    await hass.async_block_till_done()
    (flow,) = hass.config_entries.flow.async_progress()
    done = await hass.config_entries.flow.async_configure(flow["flow_id"], {"api_key": " gki_neu "})
    assert done["reason"] == "reauth_successful"
    await hass.async_block_till_done()
    assert entry.data["api_key"] == "gki_neu"
    assert hass.states.get(week).state != "unavailable"


async def test_reconfigure(hass, aioclient_mock, entry):
    flow = await entry.start_reconfigure_flow(hass)
    assert KEY not in str(flow["data_schema"].schema)
    done = await hass.config_entries.flow.async_configure(flow["flow_id"], {**DATA, "verify_ssl": False})
    assert done["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    assert entry.data["verify_ssl"] is False
