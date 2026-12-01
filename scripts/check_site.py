"""Sanity checks for the site, using only the standard library.

Not a linter. These are the failures that would actually embarrass me on a
page recruiters read: a broken in-page link, a missing local file, a
placeholder left in, an image without alt text, and a page without a title.
"""

from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path

PLACEHOLDERS = ["lorem ipsum", "TODO", "FIXME", "your-name"]


class Collector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: set[str] = set()
        self.links: list[str] = []
        self.refs: list[str] = []
        self.imgs_without_alt: list[str] = []
        self.title = ""
        self._in_title = False
        self._in_svg = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        d = dict(attrs)
        if d.get("id"):
            self.ids.add(d["id"])
        if tag == "a":
            self.links.append(d.get("href") or "")
        for key in ("src", "href"):
            if tag in ("img", "script", "link", "source") and d.get(key):
                self.refs.append(d[key])
        if tag == "img" and "alt" not in d:
            self.imgs_without_alt.append(d.get("src") or "?")
        if tag == "svg":
            self._in_svg = True
        if tag == "title" and not self._in_svg:
            self._in_title = True

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
        if tag == "svg":
            self._in_svg = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title += data.strip()


def is_local(ref: str) -> bool:
    return not re.match(r"^(https?:|mailto:|tel:|data:|#|//)", ref)


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    pages = ["index.html", "404.html", *sorted(str(p.relative_to(root)) for p in (root / "blog").glob("*.html"))]
    failures: list[str] = []
    total_links = 0

    for page_name in pages:
        page = root / page_name
        html = page.read_text(encoding="utf-8")
        parser = Collector()
        parser.feed(html)
        total_links += len(parser.links)

        if not parser.title:
            failures.append(f"{page_name} has no <title>")

        for marker in PLACEHOLDERS:
            if marker.lower() in html.lower():
                failures.append(f"placeholder text left in {page_name}: {marker!r}")

        for href in parser.links:
            if not href:
                failures.append(f"an <a> in {page_name} has an empty href")
            elif href.startswith("#") and len(href) > 1 and href[1:] not in parser.ids:
                failures.append(f"in-page link {href} in {page_name} points at no element")

        for ref in parser.refs + [h for h in parser.links if h]:
            if not is_local(ref):
                continue
            target = ref.split("#")[0].split("?")[0]
            if not target:
                continue
            path = (root / target.lstrip("/")) if target.startswith("/") else (page.parent / target)
            if path.is_dir():
                path = path / "index.html"
            if not path.exists():
                failures.append(f"{page_name} references a missing file: {ref}")

        for src in parser.imgs_without_alt:
            failures.append(f"<img> without alt text in {page_name}: {src}")

    if failures:
        print("Site check failed:")
        for f in failures:
            print(f"  - {f}")
        return 1

    print(f"Site check passed. {len(pages)} pages, {total_links} links.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
