"""Zugriff auf den GutKeeper-Server: nur die Bilder und die Angaben zum Konto."""

import asyncio
import json
from typing import Any

import aiohttp
from yarl import URL

TIMEOUT = aiohttp.ClientTimeout(total=15)


class GutKeeperError(Exception):
    """Server nicht erreichbar oder unerwartete Antwort."""


class InvalidKey(GutKeeperError):
    """Der Schlüssel ist falsch oder gesperrt."""


class ImagesDisabled(GutKeeperError):
    """Der Server ist zu alt oder STATS_IMAGES ist nicht gesetzt."""


class GutKeeperClient:
    """Kleiner Client mit dem Bild-Schlüssel im Header (nie in der Adresse)."""

    def __init__(self, session: aiohttp.ClientSession, url: str, key: str, verify_ssl: bool) -> None:
        self._session = session
        self._url = URL(url)
        self._key = key
        self._ssl = verify_ssl

    async def _get(self, path: str, **query: str) -> bytes:
        try:
            # Ohne Weiterleitungen: Der Schlüssel geht nur an die eingetragene Adresse
            async with self._session.get(
                self._url.joinpath("api", "image", path).with_query(query),
                headers={"Authorization": f"Bearer {self._key}"},
                allow_redirects=False,
                ssl=self._ssl,
                timeout=TIMEOUT,
            ) as resp:
                if resp.status == 401:
                    raise InvalidKey("Access key rejected")
                if resp.status == 404:
                    raise ImagesDisabled("Statistic images are not enabled on the server")
                if resp.status != 200:
                    raise GutKeeperError(f"HTTP {resp.status}")
                return await resp.read()
        except (aiohttp.ClientError, asyncio.TimeoutError) as err:
            raise GutKeeperError(str(err) or type(err).__name__) from err

    async def info(self) -> dict[str, Any]:
        """Kennung und Name des Kontos."""
        try:
            data = json.loads(await self._get("info"))
            return {"id": str(data["id"]), "name": str(data["name"]), "version": str(data["version"])}
        except (ValueError, KeyError, TypeError) as err:
            raise GutKeeperError("Not a GutKeeper server") from err

    async def image(self, view: str, lang: str) -> bytes:
        """Ein Bild als SVG."""
        svg = await self._get(f"{view}.svg", lang=lang)
        if not svg.startswith(b"<svg"):
            raise GutKeeperError("Not an SVG image")
        return svg
