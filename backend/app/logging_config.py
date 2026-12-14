"""Structured JSON audit logging. Never pass request bodies or passwords here."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone


class JsonFormatter(logging.Formatter):
    """Serialize allow-listed audit fields as one JSON object per log line."""

    ALLOWED_EXTRA_FIELDS = (
        "event",
        "login",
        "user_id",
        "endpoint",
        "fields",
        "resource_id",
        "clearance",
        "classification",
        "reason",
    )

    def format(self, record: logging.LogRecord) -> str:
        item = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        for field in self.ALLOWED_EXTRA_FIELDS:
            value = getattr(record, field, None)
            if value is not None:
                item[field] = value
        return json.dumps(item, ensure_ascii=False, separators=(",", ":"))


def configure_logging() -> logging.Logger:
    """Configure the application audit logger once and return it."""
    logger = logging.getLogger("app.audit")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False
    return logger


audit_logger = configure_logging()
