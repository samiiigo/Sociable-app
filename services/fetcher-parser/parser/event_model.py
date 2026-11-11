from dataclasses import asdict, dataclass, field

@dataclass
class Event:
    event_title: str | None = None
    description: str | None = None
    venue: str | None = None
    city: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    category: str | None = None
    tags: list[str] = field(default_factory=list)
    host: str | None = None
    event_date: str | None = None
    starts_at: str | None = None
    ends_at: str | None = None
    image_url: str | None = None
    source_link: str | None = None
    attendee_count: int | None = None
    attendees: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, object]:
        return asdict(self)
