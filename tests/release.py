from base64 import b64decode, b64encode
from hashlib import sha256
from html.parser import HTMLParser
from json import loads
from pathlib import Path
from re import DOTALL, findall
from unittest import TestCase, main
from urllib.parse import parse_qs, urlsplit
from xml.etree import ElementTree
from zipfile import ZipFile


root = Path(__file__).resolve().parents[1]
app = root / "app"
dist = root / "dist"


class Resources(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.urls = []
        self.offers = []
        self.frames = []
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag != "a":
            self.urls.extend(attrs[key] for key in ("href", "src") if key in attrs)
        elif attrs.get("class") == "app":
            self.offers.append(attrs["href"])
        if tag == "iframe":
            self.frames.append(attrs.get("srcdoc"))


class Release(TestCase):
    def test_widget(self):
        with ZipFile(dist / "YKTV-V2-unsigned.wgt") as archive:
            self.assertIsNone(archive.testzip())
            names = archive.namelist()
            expected = {p.relative_to(app).as_posix(): p for p in app.rglob("*") if p.is_file()}
            expected.update({"LICENSE": root / "LICENSE", "NOTICE": root / "NOTICE"})
            self.assertCountEqual(names, expected)
            for name, path in expected.items():
                self.assertEqual(archive.read(name), path.read_bytes(), name)
            manifest = ElementTree.fromstring(archive.read("config.xml"))
            application = manifest.find("{http://tizen.org/ns/widgets}application")
            self.assertEqual(manifest.get("version"), "2.2.0")
            self.assertEqual(application.get("id"), "YKTVLaunch.YKTV")
            self.assertEqual(application.get("required_version"), "9.0")
            html = Resources(archive.read("index.html").decode())
            self.assertLess(html.urls.index("catalog.js"), html.urls.index("launcher.js"))
            css = archive.read("styles.css").decode()
            for url in html.urls + findall(r'url\("([^"]+)"\)', css):
                self.assertIn(url, names)

    def test_isolated_profiler(self):
        with ZipFile(dist / "YKTV-V2-unsigned.wgt") as normal, ZipFile(dist / "YKTV-V2-profile-unsigned.wgt") as probe:
            self.assertIsNone(probe.testzip())
            self.assertCountEqual(probe.namelist(), normal.namelist() + ["profile.js", "profile.css"])
            self.assertNotIn(b"profile.js", normal.read("index.html"))
            for name in normal.namelist():
                if name not in ("config.xml", "index.html"):
                    self.assertEqual(probe.read(name), normal.read(name), name)
            for name in ("profile.js", "profile.css"):
                self.assertEqual(probe.read(name), (root / "profiling" / name).read_bytes())
            xml = ElementTree.fromstring(probe.read("config.xml"))
            base = ElementTree.fromstring(normal.read("config.xml"))
            self.assertEqual(xml.get("id"), base.attrib["id"] + "/profile")
            self.assertEqual(xml.get("version"), "2.2.0")
            self.assertEqual(xml.find("{http://www.w3.org/ns/widgets}name").text, "YKTV Profile")
            app_id = xml.find("{http://tizen.org/ns/widgets}application")
            self.assertEqual(app_id.get("id"), "YKTVProf02.Profile")
            self.assertEqual(app_id.get("package"), "YKTVProf02")
            privileges = "{http://tizen.org/ns/widgets}privilege"
            self.assertEqual([p.attrib for p in xml.findall(privileges)], [p.attrib for p in base.findall(privileges)])
            urls = Resources(probe.read("index.html").decode()).urls
            self.assertLess(urls.index("profile.js"), urls.index("launcher.js"))
            self.assertIn("profile.css", urls)
            for url in urls:
                self.assertIn(url, probe.namelist())

    def test_offline_demo(self):
        source = (dist / "YKTV-V2-demo.html").read_text()
        viewer = Resources(source)
        self.assertEqual(len(viewer.frames), 1)
        launcher = viewer.frames[0]
        self.assertIsNotNone(launcher)
        self.assertIn((app / "launcher.js").read_text(), launcher)
        self.assertNotIn("profile.js", launcher)
        self.assertIn((root / "demo" / "viewer.js").read_text(), source)
        for page in (source, launcher):
            style, = findall("<style>(.*?)</style>", page, flags=DOTALL)
            for url in Resources(page).urls + findall(r'url\("([^"]+)"\)', style):
                self.assertTrue(url.startswith("data:"), url[:80])
        for block in ("script", "style"):
            code, = findall(f"<{block}>(.*?)</{block}>", launcher, flags=DOTALL)
            digest = b64encode(sha256(code.encode()).digest()).decode()
            self.assertIn(f"{block}-src 'sha256-{digest}'", launcher)

    def test_attribution(self):
        notice = (root / "NOTICE").read_bytes()
        project = ElementTree.parse(app / "config.xml").getroot().attrib["id"]
        owner = project.rsplit("/", 2)[-2]
        self.assertIn(f"Copyright (c) 2026 {owner}".encode(), notice)
        self.assertIn(project.encode(), notice)
        self.assertIn(b"GPL-3.0-only", notice)
        source = (dist / "YKTV-V2-demo.html").read_text()
        data, = findall(r'href="data:text/plain;charset=utf-8;base64,([^"]+)"', source)
        self.assertEqual(b64decode(data, validate=True), notice + b"\n" + (root / "LICENSE").read_bytes())

    def test_store(self):
        store = (dist / "YKTV-Store.html").read_text()
        page = Resources(store)
        self.assertTrue(all(url.startswith("data:") for url in page.urls))
        self.assertIn("Apps2Samsung community packages", store)
        self.assertIn("CC BY-SA 4.0", store)
        demo, = Resources((dist / "YKTV-V2-demo.html").read_text()).frames
        with ZipFile(dist / "YKTV-V2-unsigned.wgt") as archive:
            entries = loads(archive.read("catalog.js").decode().strip().removeprefix("window.yktvCatalog = ").removesuffix(";"))
            self.assertGreater(len(entries), 0)
            self.assertEqual(len(entries), len(page.offers))
            for key in ("key", "id", "code", "icon"):
                self.assertEqual(len(entries), len({entry[key] for entry in entries}))
            for entry, url in zip(entries, page.offers):
                link = urlsplit(url)
                self.assertEqual((link.scheme, link.netloc, link.path), ("https", "apps2samsung.com", "/install/"))
                expected = {"app": [entry["name"]]}
                if "file" in entry:
                    expected["file"] = [entry["file"]]
                self.assertEqual(parse_qs(link.query), expected)
                for key in ("code", "icon"):
                    image = "data:image/png;base64," + b64encode(archive.read(entry[key])).decode()
                    self.assertIn(image, demo)
                    if key == "icon":
                        self.assertIn(image, page.urls)


if __name__ == "__main__":
    main()
