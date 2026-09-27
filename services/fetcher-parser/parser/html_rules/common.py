from datetime import datetime

def clean_text(element):
    if element is None:
        return None
    return " ".join(element.get_text(" ", strip=True).split()) or None


def meta_content(soup, property_name: str):
    tag = soup.select_one(f'meta[property="{property_name}"]')
    return tag.get("content") if tag else None


def parse_date(text: str, date_format: str):
    try:
        return datetime.strptime(text, date_format).isoformat()
    except ValueError:
        return None