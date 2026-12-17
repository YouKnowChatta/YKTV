from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from store import offers


root = Path(__file__).resolve().parents[1]
app = root / "app"
output = root / "dist"
themes = ("arcade", "orbital", "palms", "wildstyle")
files = (
    "config.xml", "index.html", "styles.css", "catalog.js", "launcher.js",
    "assets/arcade.woff2", "assets/icon.png", "assets/icons.svg", "assets/wide.svg", "assets/apps2samsung.png",
    *(f"assets/{folder}/{theme}.jpg" for folder in ("themes", "previews") for theme in themes),
    *(offer[key] for offer in offers for key in ("code", "icon")),
)


def package(filename, contents):
    target = output / filename
    with ZipFile(target, "w") as archive:
        for name, content in contents.items():
            entry = ZipInfo(name)
            entry.external_attr = 0o100644 << 16
            codec = ZIP_STORED if name.endswith((".jpg", ".png", ".woff2")) else ZIP_DEFLATED
            archive.writestr(entry, content, compress_type=codec)
    print(target)


def substitute(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Expected one occurrence of {old}")
    return source.replace(old, new)


def profiling_build(contents):
    manifest = contents["config.xml"].decode()
    manifest = substitute(manifest, 'id="YKTVLaunch.YKTV" package="YKTVLaunch"',
                          'id="YKTVProf02.Profile" package="YKTVProf02"')
    widget_id = ElementTree.fromstring(manifest).attrib["id"]
    manifest = substitute(manifest, f'id="{widget_id}"', f'id="{widget_id}/profile"')
    manifest = substitute(manifest, "<name>YKTV</name>", "<name>YKTV Profile</name>")
    script = '<script defer src="launcher.js"></script>'
    html = substitute(contents["index.html"].decode(), script,
                      '<link rel="stylesheet" href="profile.css">\n  <script defer src="profile.js"></script>\n  ' + script)
    return {
        **contents, "config.xml": manifest.encode(), "index.html": html.encode(),
        "profile.js": (root / "profiling/profile.js").read_bytes(),
        "profile.css": (root / "profiling/profile.css").read_bytes()
    }


output.mkdir(exist_ok=True)
runtime = {name: (app / name).read_bytes() for name in files}
runtime.update({name: (root / name).read_bytes() for name in ("LICENSE", "NOTICE")})
package("YKTV-V2-unsigned.wgt", runtime)
package("YKTV-V2-profile-unsigned.wgt", profiling_build(runtime))
