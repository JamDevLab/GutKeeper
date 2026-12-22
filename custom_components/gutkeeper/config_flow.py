"""Einrichtung in der Oberfläche: Adresse und Schlüssel."""

from collections.abc import Mapping
from typing import Any

import voluptuous as vol
from yarl import URL

from homeassistant.config_entries import SOURCE_REAUTH, SOURCE_RECONFIGURE, ConfigFlow, ConfigFlowResult
from homeassistant.const import CONF_API_KEY, CONF_URL, CONF_VERIFY_SSL
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import TextSelector, TextSelectorConfig, TextSelectorType

from .api import GutKeeperClient, GutKeeperError, ImagesDisabled, InvalidKey
from .const import DOMAIN

KEY_FIELD = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))
KEY_SCHEMA = vol.Schema({vol.Required(CONF_API_KEY): KEY_FIELD})
FULL_SCHEMA = vol.Schema(
    {
        vol.Required(CONF_URL): TextSelector(TextSelectorConfig(type=TextSelectorType.URL)),
        vol.Required(CONF_API_KEY): KEY_FIELD,
        vol.Required(CONF_VERIFY_SSL, default=True): bool,
    }
)


def clean_url(value: str) -> str | None:
    """Adresse ohne Zugangsdaten, Parameter und Schrägstrich am Ende; None = keine gültige http(s)-Adresse."""
    try:
        url = URL(value.strip())
    except ValueError:
        return None
    if url.scheme not in ("http", "https") or not url.host:
        return None
    return str(url.with_user(None).with_query(None).with_fragment(None)).rstrip("/")


class GutKeeperConfigFlow(ConfigFlow, domain=DOMAIN):
    """Einrichten, neu anmelden (Schlüssel gesperrt) und ändern (z. B. neue Adresse)."""

    async def _finish(self, data: dict[str, Any], errors: dict[str, str]) -> ConfigFlowResult | None:
        """Zugang prüfen und speichern; None = Fehler steht in errors."""
        url = clean_url(data[CONF_URL])
        if url is None:
            errors[CONF_URL] = "invalid_url"
            return None
        data = {**data, CONF_URL: url, CONF_API_KEY: data[CONF_API_KEY].strip()}
        client = GutKeeperClient(async_get_clientsession(self.hass), url, data[CONF_API_KEY], data[CONF_VERIFY_SSL])
        try:
            info = await client.info()
        except InvalidKey:
            errors[CONF_API_KEY] = "invalid_auth"
        except ImagesDisabled:
            errors["base"] = "images_disabled"
        except GutKeeperError:
            errors["base"] = "cannot_connect"
        else:
            await self.async_set_unique_id(info["id"])
            if self.source in (SOURCE_REAUTH, SOURCE_RECONFIGURE):
                # Ein Schlüssel eines anderen Kontos würde sonst unbemerkt fremde Bilder auf dieselbe Karte legen
                self._abort_if_unique_id_mismatch(reason="wrong_account")
                entry = self._get_reauth_entry() if self.source == SOURCE_REAUTH else self._get_reconfigure_entry()
                return self.async_update_reload_and_abort(entry, data_updates=data)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(title=f"GutKeeper {info['name']}".strip(), data=data)
        return None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Neu einrichten."""
        errors: dict[str, str] = {}
        if user_input is not None and (result := await self._finish(user_input, errors)):
            return result
        return self.async_show_form(
            step_id="user", data_schema=self.add_suggested_values_to_schema(FULL_SCHEMA, user_input), errors=errors
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Adresse oder Schlüssel ändern."""
        errors: dict[str, str] = {}
        if user_input is not None and (result := await self._finish(user_input, errors)):
            return result
        current = {k: v for k, v in self._get_reconfigure_entry().data.items() if k != CONF_API_KEY}
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(FULL_SCHEMA, user_input or current),
            errors=errors,
        )

    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        """Der Schlüssel gilt nicht mehr."""
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Neuen Schlüssel abfragen."""
        errors: dict[str, str] = {}
        if user_input is not None and (
            result := await self._finish({**self._get_reauth_entry().data, **user_input}, errors)
        ):
            return result
        return self.async_show_form(step_id="reauth_confirm", data_schema=KEY_SCHEMA, errors=errors)
