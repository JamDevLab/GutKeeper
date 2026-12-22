"""GutKeeper: Statistik-Bilder vom eigenen Server im Dashboard."""

from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .const import CARD_URL, DOMAIN
from .coordinator import GutKeeperConfigEntry, GutKeeperCoordinator

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.IMAGE]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Die Dashboard-Karte einmal bereitstellen und in jedem Dashboard laden."""
    card = Path(__file__).parent / "frontend" / "gutkeeper-card.js"
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(card), False)])
    version = (await async_get_integration(hass, DOMAIN)).version
    add_extra_js_url(hass, f"{CARD_URL}?v={version}")  # neue Version = neue Adresse, sonst zeigt der Browser die alte Karte
    return True


async def async_setup_entry(hass: HomeAssistant, entry: GutKeeperConfigEntry) -> bool:
    """Ein GutKeeper-Konto einrichten."""
    coordinator = GutKeeperCoordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: GutKeeperConfigEntry) -> bool:
    """Ein GutKeeper-Konto entfernen."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
