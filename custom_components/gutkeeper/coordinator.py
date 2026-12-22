"""Holt die Bilder in festem Abstand."""

import asyncio
from datetime import datetime
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_API_KEY, CONF_URL, CONF_VERIFY_SSL
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import GutKeeperClient, GutKeeperError, InvalidKey
from .const import DOMAIN, UPDATE_INTERVAL, VIEWS

_LOGGER = logging.getLogger(__name__)

type GutKeeperConfigEntry = ConfigEntry[GutKeeperCoordinator]


class GutKeeperCoordinator(DataUpdateCoordinator[dict[str, bytes]]):
    """Alle Bilder eines Kontos."""

    config_entry: GutKeeperConfigEntry
    # Zeitpunkt des Abrufs, nicht der letzten Änderung: Home Assistant zeichnet ihn auf, und eine Änderung verriete, wann ein Eintrag dazukam
    fetched: datetime

    def __init__(self, hass: HomeAssistant, entry: GutKeeperConfigEntry) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=UPDATE_INTERVAL)
        self._client = GutKeeperClient(
            async_get_clientsession(hass), entry.data[CONF_URL], entry.data[CONF_API_KEY], entry.data[CONF_VERIFY_SSL]
        )

    async def _async_update_data(self) -> dict[str, bytes]:
        lang = "de" if self.hass.config.language.startswith("de") else "en"
        try:
            images = await asyncio.gather(*(self._client.image(view, lang) for view in VIEWS))
        except InvalidKey as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except GutKeeperError as err:
            raise UpdateFailed(str(err)) from err
        self.fetched = dt_util.utcnow()
        return dict(zip(VIEWS, images, strict=True))
