#!/usr/bin/env python3
"""Take the light and dark front-page pictures of an artifact.

  pip install playwright pillow        (uses the Chrome or Edge already on the machine)
  python tools/thumbs.py corn-combine --selector "#stage" --hide "#clock,#names" --run "document.querySelector('#play').click()"
"""
import argparse
import functools
import http.server
import io
import shutil
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import Error, sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def launch(play):
    for channel in ("chrome", "msedge"):
        try:
            return play.chromium.launch(channel=channel)
        except Error:
            continue
    path = shutil.which("google-chrome") or shutil.which("chromium")
    return play.chromium.launch(executable_path=path)


def two_to_one(image):
    """Fill the short side with the picture's corner color, so nothing is cropped on the front page."""
    width, height = max(image.width, image.height * 2), max(image.height, image.width // 2)
    out = Image.new("RGB", (width, height), image.getpixel((2, 2)))
    out.paste(image, ((width - image.width) // 2, (height - image.height) // 2))
    out.thumbnail((1400, 700))
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("slug")
    parser.add_argument("--selector", default="body", help="CSS selector of the part to picture")
    parser.add_argument("--hide", help="CSS selector of parts to leave out")
    parser.add_argument("--run", help="JavaScript to run first, such as pausing at a good moment")
    parser.add_argument("--wait", type=int, default=1500, help="milliseconds to let the page settle")
    args = parser.parse_args()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as play:
        browser = launch(play)
        for theme in ("light", "dark"):
            page = browser.new_page(viewport={"width": 1300, "height": 1000}, color_scheme=theme)
            page.on("pageerror", lambda error: print(f"Page error: {error}"))
            page.goto(f"http://127.0.0.1:{server.server_port}/{args.slug}/")
            page.wait_for_timeout(args.wait)
            if args.hide:
                page.add_style_tag(content=f"{args.hide}{{display:none!important}}")
            if args.run:
                page.evaluate(f"() => {{ {args.run} }}")
                page.wait_for_timeout(args.wait)
            target = page.locator(args.selector).first
            shot = target.screenshot() if args.selector != "body" else page.screenshot()
            picture = Image.open(io.BytesIO(shot)).convert("RGB")
            picture = picture.crop((2, 2, picture.width - 2, picture.height - 2))
            out = ROOT / args.slug / f"thumb-{theme}.webp"
            two_to_one(picture).save(out, quality=86)
            print(f"Wrote {out.relative_to(ROOT)}")
        browser.close()


if __name__ == "__main__":
    main()
