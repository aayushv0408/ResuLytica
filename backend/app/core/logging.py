import logging
import sys


import logging
import re
import sys


class PIIRedactionFilter(logging.Filter):
    """Masks authorization tokens, passwords, and sensitive keys from log output."""

    BEARER_PATTERN = re.compile(r"Bearer\s+([A-Za-z0-9\-_.]{8,})", re.IGNORECASE)
    PASSWORD_PATTERN = re.compile(r'(password["\']?\s*[:=]\s*["\'])([^"\']+)(["\'])', re.IGNORECASE)

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            msg = record.msg
            msg = self.BEARER_PATTERN.sub("Bearer [REDACTED_TOKEN]", msg)
            msg = self.PASSWORD_PATTERN.sub(r"\1[REDACTED_PASSWORD]\3", msg)
            record.msg = msg
        return True


def setup_logging():
    """Configure structured logging for TalentLens application."""
    log_format = (
        "%(asctime)s | %(levelname)-8s | %(name)s:%(lineno)d - %(message)s"
    )
    handler = logging.StreamHandler(sys.stdout)
    handler.addFilter(PIIRedactionFilter())

    logging.basicConfig(
        level=logging.INFO,
        format=log_format,
        handlers=[handler],
    )

    # Silence noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("aiosqlite").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)


logger = logging.getLogger("talentlens")
