"""Extension contract. Domain processors receive the same normalized table."""
from collections.abc import Mapping
from typing import Protocol

import pandas as pd


class DomainProcessor(Protocol):
    def analyze(self, frame: pd.DataFrame) -> Mapping[str, bool | int | float | str | None]:
        """Return bounded, JSON-compatible aggregate metrics without row-level data."""


DOMAIN_PROCESSORS: dict[str, DomainProcessor] = {}
SUPPORTED_DOMAINS = ("general", "seo", "marketing", "sales", "business", "finance", "hr", "technology")
