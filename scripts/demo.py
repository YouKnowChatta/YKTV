from base64 import b64encode
from hashlib import sha256
from html import escape
from pathlib import Path
from re import sub


root = Path(__file__).resolve().parents[1]
app = root / "app"
mime = {".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2"}


def data_url(path):
    return f"data:{mime[path.suffix]};base64,{b64encode(path.read_bytes()).decode('ascii')}"


def stylesheet(path):
    def embed(match):
        return f'url("{data_url(path.parent / match[1])}")'

    return sub(r'url\("([^"]+)"\)', embed, path.read_text())


def digest(text):
    return "'sha256-" + b64encode(sha256(text.encode()).digest()).decode("ascii") + "'"


def replace_once(text, original, replacement):
    if text.count(original) != 1:
        raise ValueError(f"Expected one occurrence of {original}")
    return text.replace(original, replacement)


def inline(html, css, js):
    folder = html.parent
    styles = stylesheet(folder / css)
    code = (folder / js).read_text()
    page = replace_once(html.read_text(), f'<link rel="stylesheet" href="{css}">', f"<style>{styles}</style>")
    page = replace_once(page, f'<script defer src="{js}"></script>', "")
    if folder == app:
        page = replace_once(page, 'href="assets/icon.png"', f'href="{data_url(app / "assets/icon.png")}"')
        page = replace_once(page, "script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'",
                            f"script-src {digest(code)}; style-src {digest(styles)}; font-src data:; img-src data:")
    return replace_once(page, "</body>", f"<script>{code}</script></body>")


launcher = inline(app / "index.html", "styles.css", "launcher.js")
viewer = inline(root / "index.html", "demo/viewer.css", "demo/viewer.js")
terms = (root / "NOTICE").read_bytes() + b"\n" + (root / "LICENSE").read_bytes()
license_url = "data:text/plain;charset=utf-8;base64," + b64encode(terms).decode("ascii")
viewer = replace_once(viewer, 'href="LICENSE"', f'href="{license_url}"')
viewer = viewer.replace("app/assets/icon.png", data_url(app / "assets/icon.png"))
viewer = replace_once(viewer, 'src="app/index.html?demo"', f'srcdoc="{escape(launcher, quote=True)}"')
output = root / "dist" / "YKTV-V2-demo.html"
output.parent.mkdir(exist_ok=True)
output.write_text(viewer)
print(output)
