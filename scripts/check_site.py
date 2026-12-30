#!/usr/bin/env python3
"""Checks the brochure before any push: everything it loads is its own, PNGs carry no metadata.

  python3 scripts/check_site.py          # report; exit 1 on a problem
  python3 scripts/check_site.py --strip  # first strip every PNG down to its picture chunks
"""
import re
import struct
import sys
import zlib
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
KEEP = {b"IHDR", b"PLTE", b"tRNS", b"IDAT", b"IEND"}  # the picture, nothing about where it came from
LOADS = re.compile(r"""(?:src|href)\s*=\s*["']([^"']+)["']|url\(\s*["']?([^"')]+)""", re.I)
LINK_OK = ("https://github.com/Pixel-Interrupt/", "https://assets.pixelinterrupt.nz/", "https://studio.pixelinterrupt.nz/", "https://get.pixelinterrupt.nz/")  # links people follow (an <a>), never something loaded


def chunks(data: bytes):
    i = 8
    while i < len(data):
        n = struct.unpack(">I", data[i:i + 4])[0]
        yield data[i + 4:i + 8], data[i:i + 12 + n]
        i += 12 + n


def strip(path: Path) -> bool:
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise SystemExit(f"{path}: not a PNG")
    kept = data[:8] + b"".join(c for t, c in chunks(data) if t in KEEP)
    if kept != data:
        path.write_bytes(kept)
        return True
    return False


def main() -> int:
    problems = []
    if "--strip" in sys.argv:
        for p in sorted(SITE.rglob("*.png")):
            if strip(p):
                print(f"stripped {p.relative_to(SITE)}")
    for p in sorted(SITE.rglob("*.png")):
        extra = sorted({t.decode() for t, _ in chunks(p.read_bytes()) if t not in KEEP})
        if extra:
            problems.append(f"{p.relative_to(SITE)}: metadata chunks {extra} (run with --strip)")
    for p in sorted(list(SITE.rglob("*.html")) + list(SITE.rglob("*.css"))):
        text = p.read_text(encoding="utf-8")
        anchors = set(re.findall(r"<a\b[^>]*href=[\"']([^\"']+)", text, re.I))
        for m in LOADS.finditer(text):
            ref = m.group(1) or m.group(2)
            if not re.match(r"^[a-z]+:|^//", ref, re.I):
                if not (SITE / ref.split("#")[0].split("?")[0]).exists() and not ref.startswith("#"):
                    problems.append(f"{p.relative_to(SITE)}: {ref} is missing")
                continue
            if ref in anchors and ref.startswith(LINK_OK):
                continue
            problems.append(f"{p.relative_to(SITE)}: {ref} loads from, or links to, another site")
        if re.search(r"<script\b", text, re.I):
            problems.append(f"{p.relative_to(SITE)}: has a script (the page is static)")
    for msg in problems:
        print("PROBLEM", msg)
    print("site check:", "clean" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
