#!/usr/bin/env python3
"""Add artifacts to the gallery and rebuild its front page. Standard library only.

  python tools/gallery.py add PATH --slug corn-combine --title "..." --summary "..." --topics "Farming, Machines"
  python tools/gallery.py build     rewrite the front page from each folder's gallery.json
  python tools/gallery.py check     fail if the front page is out of date or a folder is incomplete
"""
import argparse
import datetime
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
START, END = "<!-- cards:start (written by tools/gallery.py) -->", "<!-- cards:end -->"
BACK = '<link rel="stylesheet" href="../back.css"><nav class="gallery-back"><a href="../">Back to the gallery</a></nav>'


def entries():
    found = []
    for meta in ROOT.glob("*/gallery.json"):
        found.append({**json.loads(meta.read_text("utf-8")), "slug": meta.parent.name})
    return sorted(sorted(found, key=lambda e: e["slug"]), key=lambda e: e["added"], reverse=True)


def card(entry):
    esc = lambda text: html.escape(str(text))
    slug, folder = entry["slug"], ROOT / entry["slug"]
    pictures = "".join(
        f'<img class="on-{theme}" src="{slug}/thumb-{theme}.webp" alt="" loading="lazy">'
        for theme in ("light", "dark") if (folder / f"thumb-{theme}.webp").exists())
    day = datetime.date.fromisoformat(entry["added"])
    meta = " · ".join([*entry.get("topics", []), f"Added {day:%B} {day.day}, {day.year}"])
    return (f'<article>{pictures}<div class="about"><h2><a href="{slug}/">{esc(entry["title"])}</a></h2>'
            f'<p>{esc(entry["summary"])}</p><p class="meta">{esc(meta)}</p></div></article>')


def render():
    page = (ROOT / "index.html").read_text("utf-8")
    before, rest = page.split(START)
    return before + START + "\n" + "\n".join(map(card, entries())) + "\n" + END + rest.split(END)[1]


def problems():
    out = []
    for entry in entries():
        folder = ROOT / entry["slug"]
        if not (folder / "index.html").exists():
            out.append(f"{entry['slug']}: no index.html")
            continue
        page = (folder / "index.html").read_text("utf-8")
        if "gallery-back" not in page:
            out.append(f"{entry['slug']}: no link back to the gallery")
        for file in folder.rglob("*"):
            if file.suffix in {".html", ".js"} and "window.claude" in file.read_text("utf-8", "replace"):
                out.append(f"{entry['slug']}: {file.name} uses window.claude, which works only on claude.ai")
        for link in re.findall(r'(?:src|href)="(/[^/"][^"]*)"', page):
            out.append(f"{entry['slug']}: {link} starts with /, which breaks under a project address")
        for theme in ("light", "dark"):
            if not (folder / f"thumb-{theme}.webp").exists():
                out.append(f"{entry['slug']}: no thumb-{theme}.webp")
    return out


def add(args):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", args.slug):
        sys.exit("The slug may hold only lowercase letters, digits and single hyphens.")
    source, folder = Path(args.path).resolve(), ROOT / args.slug
    if source != folder:
        if source.is_dir():
            shutil.copytree(source, folder, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".git"))
        else:
            folder.mkdir(exist_ok=True)
            shutil.copy(source, folder / "index.html")
    index = folder / "index.html"
    page = index.read_text("utf-8")
    if "gallery-back" not in page:
        page, count = re.subn(r"<body[^>]*>", lambda m: m[0] + "\n" + BACK, page, count=1)
        if not count:
            sys.exit(f"{index} has no <body> tag.")
        index.write_text(page, "utf-8", newline="\n")
    meta = folder / "gallery.json"
    added = json.loads(meta.read_text("utf-8"))["added"] if meta.exists() else datetime.date.today().isoformat()
    meta.write_text(json.dumps({
        "title": args.title, "summary": args.summary,
        "topics": [t.strip() for t in args.topics.split(",") if t.strip()],
        "added": args.added or added}, indent=2, ensure_ascii=False) + "\n", "utf-8", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    adder = commands.add_parser("add")
    adder.add_argument("path", help="a folder with an index.html, or one .html file")
    for name in ("slug", "title", "summary"):
        adder.add_argument(f"--{name}", required=True)
    adder.add_argument("--topics", default="")
    adder.add_argument("--added", help="YYYY-MM-DD, today if left out")
    commands.add_parser("build")
    commands.add_parser("check")
    args = parser.parse_args()

    if args.command == "add":
        add(args)
    found = problems()
    if args.command == "check":
        if render() != (ROOT / "index.html").read_text("utf-8"):
            found.append("index.html is out of date: run tools/gallery.py build")
    else:
        (ROOT / "index.html").write_text(render(), "utf-8", newline="\n")
        print(f"Front page lists {len(entries())} artifacts.")
    for line in found:
        print(line, file=sys.stderr)
    if args.command == "check" and found:
        sys.exit(1)


if __name__ == "__main__":
    main()
