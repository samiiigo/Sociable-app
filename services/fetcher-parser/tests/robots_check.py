"""Checks for the wildcard-aware robots.txt parser.

Run from services/fetcher-parser:   python tests/robots_check.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fetcher.robots import RobotsParser  # noqa: E402

UA = "EventScraperFetcher/1.0 (+https://sociableapp.live/bot)"
passed = 0


def rules(*lines):
    rp = RobotsParser()
    rp.parse(list(lines))
    return rp


def check(name, condition):
    global passed
    if not condition:
        print(f"FAIL {name}")
        sys.exit(1)
    passed += 1
    print(f"ok   {passed:2d}. {name}")


boot = "https://core.service.elfsight.com/p/boot/?page=https%3A%2F%2Fexample.com%2Fx.html&w=abc"

# The case that started this: Elfsight's real robots.txt
elf = rules("User-agent: *", "Allow: /p/*", "Disallow: /")
check("Elfsight: /p/boot/ is allowed", elf.can_fetch(UA, boot))
check("Elfsight: everything else is still blocked", not elf.can_fetch(UA, "https://core.service.elfsight.com/") and not elf.can_fetch(UA, "https://core.service.elfsight.com/admin"))

# Standard behaviour
check("no rules allows everything", rules().can_fetch(UA, "https://x.example/anything"))
check("Disallow: / blocks everything", not rules("User-agent: *", "Disallow: /").can_fetch(UA, "https://x.example/a"))
check("empty Disallow allows everything", rules("User-agent: *", "Disallow:").can_fetch(UA, "https://x.example/a"))
longest = rules("User-agent: *", "Disallow: /a", "Allow: /a/b")
check("longest match wins (allow)", longest.can_fetch(UA, "https://x.example/a/b/c"))
check("longest match wins (disallow)", not longest.can_fetch(UA, "https://x.example/a/x"))
check("tie goes to Allow", rules("User-agent: *", "Disallow: /a", "Allow: /a").can_fetch(UA, "https://x.example/a"))
anchored = rules("User-agent: *", "Disallow: /*.pdf$")
check("$ anchors the end", not anchored.can_fetch(UA, "https://x.example/f/doc.pdf") and anchored.can_fetch(UA, "https://x.example/f/doc.pdf.html"))
check("wildcard matches the query string", not rules("User-agent: *", "Disallow: /*?session=").can_fetch(UA, "https://x.example/p?session=1"))
check("rule order does not matter", rules("User-agent: *", "Disallow: /", "Allow: /p/*").can_fetch(UA, boot))

# Which group applies
named = rules("User-agent: *", "Disallow: /", "", "User-agent: EventScraperFetcher", "Allow: /")
check("our named group beats the * group", named.can_fetch(UA, "https://x.example/a"))
other = rules("User-agent: SomeoneElse", "Disallow: /", "", "User-agent: *", "Allow: /")
check("another bot's group does not apply to us", other.can_fetch(UA, "https://x.example/a"))
check("a rule before any User-agent is ignored", rules("Disallow: /", "User-agent: *", "Allow: /").can_fetch(UA, "https://x.example/a"))
shared = rules("User-agent: bot-a", "User-agent: EventScraperFetcher", "Disallow: /private")
check("several User-agent lines share one group", not shared.can_fetch(UA, "https://x.example/private/x") and shared.can_fetch(UA, "https://x.example/public"))

# Formatting
messy = rules("# comment", "USER-AGENT: *   # trailing comment", "disallow: /secret")
check("case-insensitive fields and comments", not messy.can_fetch(UA, "https://x.example/secret") and messy.can_fetch(UA, "https://x.example/ok"))

# Crawl-delay (the fetcher reads it through the same object)
check("Crawl-delay is read", rules("User-agent: *", "Crawl-delay: 7").crawl_delay(UA) == 7.0)
check("no Crawl-delay gives None", rules("User-agent: *", "Disallow: /x").crawl_delay(UA) is None)
check("a bad Crawl-delay is ignored", rules("User-agent: *", "Crawl-delay: soon").crawl_delay(UA) is None)

print(f"\nALL {passed} ROBOTS CHECKS PASSED")