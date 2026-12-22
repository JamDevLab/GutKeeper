import pytest


@pytest.fixture(autouse=True)
def _custom_integrations(enable_custom_integrations):
    """custom_components/ aus diesem Repository laden."""


@pytest.fixture(name="mock_bluetooth_adapters")
def _no_bluetooth():
    """Die Vorlage des Testpakets passt nicht zu jeder habluetooth-Version; wir brauchen kein Bluetooth."""
