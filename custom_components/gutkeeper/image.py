"""Bild-Entitäten: heute, 7 Tage, 30 Tage."""

from datetime import datetime

from homeassistant.components.image import ImageEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, VIEWS
from .coordinator import GutKeeperConfigEntry, GutKeeperCoordinator

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant, entry: GutKeeperConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Je Bild eine Entität anlegen."""
    async_add_entities(GutKeeperImage(hass, entry.runtime_data, view) for view in VIEWS)


class GutKeeperImage(CoordinatorEntity[GutKeeperCoordinator], ImageEntity):
    """Ein Statistik-Bild."""

    _attr_content_type = "image/svg+xml"
    _attr_has_entity_name = True

    def __init__(self, hass: HomeAssistant, coordinator: GutKeeperCoordinator, view: str) -> None:
        CoordinatorEntity.__init__(self, coordinator)
        ImageEntity.__init__(self, hass)
        entry = coordinator.config_entry
        self._view = view
        self._attr_translation_key = view
        self._attr_unique_id = f"{entry.unique_id}_{view}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, str(entry.unique_id))}, name=entry.title, entry_type=DeviceEntryType.SERVICE
        )

    @property
    def image_last_updated(self) -> datetime:
        """Zeitpunkt des letzten Abrufs."""
        return self.coordinator.fetched

    async def async_image(self) -> bytes:
        """Das zuletzt geholte Bild."""
        return self.coordinator.data[self._view]
