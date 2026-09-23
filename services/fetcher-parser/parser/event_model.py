from dataclasses import asdict, dataclass

@dataclass
class Event:
    event_name: str | None = None
    date: str | None = None
    time: str | None = None
    location: str | None = None
    description: str | None = None
    category: str | None = None
    source: str | None = None

    def to_dict(self) -> dict[str, str | None]:
        return asdict(self)
