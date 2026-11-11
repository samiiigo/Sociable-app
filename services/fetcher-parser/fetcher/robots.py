"""robots.txt rules with wildcard support (RFC 9309).

Python's urllib.robotparser (before 3.13) treats `*` and `$` in a path literally,
so `Allow: /p/*` followed by `Disallow: /` blocks everything, including /p/boot/.
Elfsight's robots.txt is exactly that. This class has the same three methods the
fetcher uses (parse, can_fetch, crawl_delay) and follows the standard:

  - the group that names our bot wins; otherwise the `*` group is used
  - `*` matches any characters, `$` at the end anchors the path
  - the longest matching rule wins; on a tie, Allow wins
  - no matching rule means allowed
"""
from __future__ import annotations

import re
from urllib.parse import urlparse


class RobotsParser:
    def __init__(self) -> None:
        # each group: {"agents": [lowercase names], "rules": [(allow, pattern)], "delay": float | None}
        self._groups: list[dict] = []

    def parse(self, lines) -> None:
        self._groups = []
        group: dict | None = None
        in_agents = False  # True while reading consecutive User-agent lines
        for raw in lines:
            line = raw.split("#", 1)[0].strip()
            if ":" not in line:
                continue
            field, value = (part.strip() for part in line.split(":", 1))
            field = field.lower()
            if field == "user-agent":
                if group is None or not in_agents:
                    group = {"agents": [], "rules": [], "delay": None}
                    self._groups.append(group)
                group["agents"].append(value.lower())
                in_agents = True
                continue
            in_agents = False
            if group is None:
                continue  # a rule before any User-agent line is ignored
            if field in ("allow", "disallow"):
                if value:  # an empty Disallow means "allow everything": no rule needed
                    group["rules"].append((field == "allow", value))
            elif field == "crawl-delay":
                try:
                    group["delay"] = float(value)
                except ValueError:
                    pass

    def can_fetch(self, user_agent: str, url: str) -> bool:
        parsed = urlparse(url)
        target = (parsed.path or "/") + (f"?{parsed.query}" if parsed.query else "")
        best_allow = True
        best_len = -1
        for allow, pattern in self._rules_for(user_agent):
            if _matches(pattern, target):
                length = len(pattern)
                if length > best_len or (length == best_len and allow):
                    best_len, best_allow = length, allow
        return best_allow

    def crawl_delay(self, user_agent: str) -> float | None:
        delays = [g["delay"] for g in self._select(user_agent) if g["delay"] is not None]
        return delays[0] if delays else None

    # ---- internals ----

    def _select(self, user_agent: str) -> list[dict]:
        ua = user_agent.lower()
        named = [g for g in self._groups if any(a != "*" and a in ua for a in g["agents"])]
        if named:
            return named
        return [g for g in self._groups if "*" in g["agents"]]

    def _rules_for(self, user_agent: str):
        for group in self._select(user_agent):
            yield from group["rules"]


def _matches(pattern: str, target: str) -> bool:
    anchored = pattern.endswith("$")
    if anchored:
        pattern = pattern[:-1]
    regex = ".*".join(re.escape(part) for part in pattern.split("*"))
    return re.match(regex + (r"\Z" if anchored else ""), target) is not None