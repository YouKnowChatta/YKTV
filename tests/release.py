from base64 import b64encode
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from re import DOTALL, findall
from unittest import TestCase, main
from xml.etree import ElementTree
from zipfile import ZipFile


root = Path(__file__).resolve().parents[1]
app = root / "app"
dist = root / "dist"


class Resources(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.urls = []
        self.frames = []
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag != "a":
            self.urls.extend(attrs[key] for key in ("href", "src") if key in attrs)
        if tag == "iframe":
            self.frames.append(attrs.get("srcdoc"))


class Release(TestCase):
    def test_widget(self):
        with ZipFile(dist / "YKTV-V1-unsigned.wgt") as archive:
            self.assertIsNone(archive.testzip())
            names = archive.namelist()
            self.assertCountEqual(names, [p.relative_to(app).as_posix() for p in app.rglob("*") if p.is_file()])
            for name in names:
                self.assertEqual(archive.read(name), (app / name).read_bytes(), name)
            manifest = ElementTree.fromstring(archive.read("config.xml"))
            application = manifest.find("{http://tizen.org/ns/widgets}application")
            self.assertEqual(manifest.get("version"), "1.0.0")
            self.assertEqual(application.get("id"), "YKTVLaunch.YKTV")
            self.assertEqual(application.get("required_version"), "9.0")
            html = Resources(archive.read("index.html").decode())
            css = archive.read("styles.css").decode()
            for url in html.urls + findall(r'url\("([^"]+)"\)', css):
                self.assertIn(url, names)

    def test_offline_demo(self):
        source = (dist / "YKTV-V1-demo.html").read_text()
        viewer = Resources(source)
        self.assertEqual(len(viewer.frames), 1)
        launcher = viewer.frames[0]
        self.assertIsNotNone(launcher)
        self.assertIn((app / "launcher.js").read_text(), launcher)
        self.assertIn((root / "demo" / "viewer.js").read_text(), source)
        for page in (source, launcher):
            for url in Resources(page).urls + findall(r'url\("([^"]+)"\)', page):
                self.assertTrue(url.startswith("data:"), url[:80])
        for block in ("script", "style"):
            code, = findall(f"<{block}>(.*?)</{block}>", launcher, flags=DOTALL)
            digest = b64encode(sha256(code.encode()).digest()).decode()
            self.assertIn(f"{block}-src 'sha256-{digest}'", launcher)


if __name__ == "__main__":
    main()
