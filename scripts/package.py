from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


root = Path(__file__).resolve().parents[1]
app = root / "app"
output = root / "dist" / "YKTV-V1-unsigned.wgt"
themes = ("arcade", "orbital", "palms", "wildstyle")
files = (
    "config.xml", "index.html", "styles.css", "launcher.js",
    "assets/arcade.woff2", "assets/icon.png", "assets/gear.svg",
    "assets/heart.svg", "assets/youtube.svg",
    "assets/hulu.svg", "assets/netflix.svg", "assets/prime.svg",
    "assets/browser.svg", "assets/hdmi.svg",
    *(f"assets/{folder}/{theme}.webp" for folder in ("themes", "previews") for theme in themes),
)

contents = {name: (app / name).read_bytes() for name in files}
output.parent.mkdir(exist_ok=True)
with ZipFile(output, "w") as archive:
    for name, content in contents.items():
        entry = ZipInfo(name)
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, content, compress_type=ZIP_DEFLATED)
print(output)
