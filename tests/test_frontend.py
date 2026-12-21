import re
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

from scripts.build_pages import STATIC_FILES

ROOT = Path(__file__).resolve().parents[1]
GENERATED_FILES = {"config.js"}
STYLESHEETS = ("styles.css", "features.css", "liquid-glass.css", "liquid-glass-plus.css", "dark-theme.css", "nav-ios27.css", "glass-ios27.css")


class SiteHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.local_assets = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if attributes.get("id"):
            self.ids.append(attributes["id"])
        for name in ("src", "href"):
            value = attributes.get(name, "")
            if value.startswith("./"):
                path = urlsplit(value).path.removeprefix("./")
                if path:
                    self.local_assets.append(path)


def css_braces_are_balanced(source):
    depth = 0
    quote = None
    escaped = False
    in_comment = False
    index = 0
    while index < len(source):
        char = source[index]
        following = source[index + 1] if index + 1 < len(source) else ""
        if in_comment:
            if char == "*" and following == "/":
                in_comment = False
                index += 2
                continue
        elif quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
        elif char == "/" and following == "*":
            in_comment = True
            index += 2
            continue
        elif char in ("'", '"'):
            quote = char
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth < 0:
                return False
        index += 1
    return depth == 0 and quote is None and not in_comment


class FrontendIntegrityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "index.html").read_text(encoding="utf-8")
        cls.parser = SiteHTMLParser()
        cls.parser.feed(cls.html)

    def test_html_ids_are_unique(self):
        ids = self.parser.ids
        duplicates = sorted({item for item in ids if ids.count(item) > 1})
        self.assertEqual(duplicates, [], f"Duplicate HTML ids: {duplicates}")

    def test_all_local_html_assets_are_published(self):
        published = set(STATIC_FILES) | GENERATED_FILES
        missing = []
        for asset in sorted(set(self.parser.local_assets)):
            if asset not in published:
                missing.append(f"{asset} is not copied by the Pages build")
            elif asset not in GENERATED_FILES and not (ROOT / asset).is_file():
                missing.append(f"{asset} does not exist in the repository")
        self.assertEqual(missing, [], "\n".join(missing))

    def test_javascript_static_dom_references_exist(self):
        ids = set(self.parser.ids)
        sources = ("app.js", "features.js")
        references = set()
        for filename in sources:
            source = (ROOT / filename).read_text(encoding="utf-8")
            references.update(re.findall(r"""\$\(['"]([^'"]+)['"]\)""", source))
        missing = sorted(references - ids)
        self.assertEqual(missing, [], f"JavaScript references missing HTML ids: {missing}")

    def test_loaded_stylesheets_have_balanced_blocks(self):
        for filename in STYLESHEETS:
            source = (ROOT / filename).read_text(encoding="utf-8")
            self.assertTrue(css_braces_are_balanced(source), f"Unbalanced CSS block in {filename}")


if __name__ == "__main__":
    unittest.main()
