from argparse import ArgumentParser
from html import unescape
from io import BytesIO
from json import loads
from pathlib import Path
from re import findall
from urllib.parse import parse_qs, urlsplit
from zipfile import ZipFile

import zxingcpp
from PIL import Image


def check_catalog(offer, apps):
    candidates = [app for app in apps if app["name"] == offer["name"] and app["installable"]
                  and not (app["root"] or app["adult"] or app["ownSource"])]
    files = [item["file"] for app in candidates for item in app["files"]
             if "file" not in offer or item["file"] == offer["file"]]
    if len(files) != 1:
        raise ValueError(f"Review {offer['label']} in Apps2Samsung. Matching files: {files}")


def check_codes(catalog):
    dist = Path(__file__).resolve().parents[1] / "dist"
    page = (dist / "YKTV-Store.html").read_text()
    links = [unescape(url) for url in findall(r'<a class="app" href="([^"]+)"', page)]
    with ZipFile(dist / "YKTV-V2-unsigned.wgt") as widget:
        offers = loads(widget.read("catalog.js").decode().strip().removeprefix("window.yktvCatalog = ").removesuffix(";"))
        offers.append({"label": "TV-Store setup", "name": "TV-Store", "code": "assets/apps2samsung.png"})
        links.append("https://apps2samsung.com/install/?app=TV-Store")
        if links[-1] not in page:
            raise ValueError("Missing TV-Store setup link")
        for offer, link in zip(offers, links, strict=True):
            with Image.open(BytesIO(widget.read(offer["code"]))) as image:
                result = zxingcpp.read_barcode(image.convert("RGBA"))
            if not result or result.text != link or parse_qs(urlsplit(link).query).get("app") != [offer["name"]]:
                raise ValueError(f"Unscannable or incorrect code for {offer['label']}")
            if catalog is not None:
                check_catalog(offer, catalog["apps"])
            print(offer["label"], "OK")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--catalog", type=Path, help="Output file from apps2samsung-cli catalog --json")
    args = parser.parse_args()
    check_codes(loads(args.catalog.read_text()) if args.catalog else None)
