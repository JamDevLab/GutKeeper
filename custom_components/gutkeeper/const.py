"""Konstanten der GutKeeper-Integration."""

from datetime import timedelta

DOMAIN = "gutkeeper"
VIEWS = ("today", "week", "month")
UPDATE_INTERVAL = timedelta(minutes=15)
CARD_URL = "/gutkeeper/gutkeeper-card.js"
