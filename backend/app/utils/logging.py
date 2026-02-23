"""Application logging system with in-memory ring buffer for WebUI access."""
import logging
import sys
from datetime import datetime, timezone
from collections import deque
from typing import Optional

# Ring buffer to store recent log entries
_MAX_LOG_ENTRIES = 500
_log_buffer: deque[dict] = deque(maxlen=_MAX_LOG_ENTRIES)


class BufferHandler(logging.Handler):
    """Custom logging handler that stores records in a ring buffer."""

    def emit(self, record: logging.LogRecord):
        try:
            entry = {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "level": record.levelname,
                "logger": record.name,
                "message": self.format(record),
            }
            _log_buffer.append(entry)
        except Exception:
            pass


def setup_logging():
    """Set up application logging with both console and buffer output."""
    formatter = logging.Formatter(
        "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    # Buffer handler — captures logs for WebUI
    buffer_handler = BufferHandler()
    buffer_handler.setFormatter(formatter)
    buffer_handler.setLevel(logging.DEBUG)

    # Console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(formatter)
    console_handler.setLevel(logging.INFO)

    # Configure root logger
    root_logger = logging.getLogger()
    root_logger.setLevel(logging.DEBUG)
    root_logger.addHandler(buffer_handler)
    root_logger.addHandler(console_handler)

    # Reduce noise from third-party libraries
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("watchfiles").setLevel(logging.WARNING)

    return root_logger


def get_logs(
    limit: int = 200,
    level: Optional[str] = None,
    search: Optional[str] = None,
) -> list[dict]:
    """Retrieve log entries from the buffer with optional filtering."""
    entries = list(_log_buffer)

    if level:
        level_upper = level.upper()
        entries = [e for e in entries if e["level"] == level_upper]

    if search:
        search_lower = search.lower()
        entries = [e for e in entries if search_lower in e["message"].lower()]

    # Return most recent entries
    return entries[-limit:]
