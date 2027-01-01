from __future__ import annotations

import yaml
from pydantic import BaseModel, Field, HttpUrl, model_validator


class Source(BaseModel):
    id: str = Field(pattern=r"^[a-z0-9-]+$")
    name: str
    urls: list[HttpUrl] = Field(min_length=1)
    interval_minutes: int = Field(ge=1)
    render: bool = False
    wait_for_selector: str | None = None
    enabled: bool = True

    # "detail":  each url in `urls` is fetched directly.
    # "listing": each url is a page to discover links from, using
    #            link_selector (+ optional pagination).
    mode: str = "detail"  # "detail" | "listing"
    link_selector: str | None = None
    next_page_selector: str | None = None
    scroll_container_selector: str | None = None
    max_pages: int = 1
    max_links: int | None = None

    @model_validator(mode="after")
    def listing_requires_selector(self):
        if self.mode == "listing" and not self.link_selector:
            raise ValueError(
                f"source '{self.id}': mode 'listing' requires link_selector"
            )
        return self


class SourcesFile(BaseModel):
    sources: list[Source]

    @model_validator(mode="after")
    def ids_must_be_unique(self):
        ids = [s.id for s in self.sources]
        duplicates = {i for i in ids if ids.count(i) > 1}
        if duplicates:
            raise ValueError(f"duplicate source ids: {sorted(duplicates)}")
        return self


def load_sources(path: str) -> list[Source]:
    with open(path, encoding="utf-8") as f:
        data = yaml.safe_load(f) or {}
    return SourcesFile(**data).sources