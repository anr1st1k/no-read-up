import pytest

from backend.app.access import can_read


@pytest.mark.parametrize(
    ("clearance", "classification", "expected"),
    [
        ("public", "public", True),
        ("public", "internal", False),
        ("public", "confidential", False),
        ("public", "secret", False),
        ("internal", "public", True),
        ("internal", "internal", True),
        ("internal", "confidential", False),
        ("internal", "secret", False),
        ("confidential", "public", True),
        ("confidential", "internal", True),
        ("confidential", "confidential", True),
        ("confidential", "secret", False),
        ("secret", "public", True),
        ("secret", "internal", True),
        ("secret", "confidential", True),
        ("secret", "secret", True),
    ],
)
def test_can_read_for_known_levels(clearance, classification, expected):
    assert can_read(clearance, classification) is expected


@pytest.mark.parametrize(
    ("clearance", "classification"),
    [
        ("unknown", "public"),
        ("secret", "unknown"),
    ],
)
def test_can_read_rejects_unknown_level(clearance, classification):
    assert can_read(clearance, classification) is False
