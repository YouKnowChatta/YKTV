from argparse import ArgumentParser
from base64 import b64encode
from html import escape
from json import loads
from pathlib import Path
from subprocess import run
from urllib.parse import quote, urlencode


root = Path(__file__).resolve().parents[1]
app = root / "app"
catalog = (app / "catalog.js").read_text()
offers = loads(catalog.strip().removeprefix("window.yktvCatalog = ").removesuffix(";"))
tv_store = {"name": "TV-Store", "code": "assets/apps2samsung.png"}
mime = {".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2"}


def data_url(path):
    return f"data:{mime[path.suffix]};base64,{b64encode(path.read_bytes()).decode('ascii')}"


def install_link(offer):
    params = {"app": offer["name"]}
    if "file" in offer:
        params["file"] = offer["file"]
    return "https://apps2samsung.com/install/?" + urlencode(params, quote_via=quote)


def make_codes():
    (app / "assets/store").mkdir(exist_ok=True)
    for offer in [*offers, tv_store]:
        run(["qrencode", "-l", "M", "-s", "10", "-o", app / offer["code"], install_link(offer)], check=True)


def card(offer):
    icon = data_url(app / offer["icon"])
    label = escape(offer["label"])
    detail = escape(offer["detail"])
    link = escape(install_link(offer))
    return (
        f'<a class="app" href="{link}" target="_blank" rel="noopener noreferrer">'
        f'<img alt="" width="52" height="52" src="{icon}">'
        f'<span><strong>{label}</strong><small>{detail}</small></span>'
        '<span class="get">Get<span aria-hidden="true"> ↗</span></span></a>'
    )


def build_store():
    page = (root / "demo/store.html").read_text()
    for filename in ("icon.png", "arcade.woff2"):
        page = page.replace(f"../app/assets/{filename}", data_url(app / "assets" / filename))
    page = page.replace("{{cards}}", "\n".join(card(offer) for offer in offers))
    page = page.replace("{{tv_store}}", escape(install_link(tv_store)))
    output = root / "dist/YKTV-Store.html"
    output.parent.mkdir(exist_ok=True)
    output.write_text(page)
    print(output)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--codes", action="store_true", help="Regenerate the TV install codes with qrencode")
    if parser.parse_args().codes:
        make_codes()
    build_store()
