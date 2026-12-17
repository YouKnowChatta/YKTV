"""Build a stand-alone YKTV computer installer from the production widget."""

import argparse
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


root = Path(__file__).resolve().parents[1]
dist = root / "dist"
setup = root / "setup"
targets = {
    "linux": ("linux", ""),
    "windows": ("windows", ".exe"),
    "macos": ("darwin", ".command"),
}
arches = {"x64": "amd64", "arm64": "arm64"}


def widget_version(path):
    with ZipFile(path) as z:
        config = ET.fromstring(z.read("config.xml"))
        application = config.find("{http://tizen.org/ns/widgets}application")
        version = config.get("version", "")
        if (application is None or application.get("id") != "YKTVLaunch.YKTV"
                or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version) or z.testzip()):
            raise ValueError("Build the production YKTV widget with python3 scripts/package.py first.")
        return version


def build(folder, platform, arch, version, digest):
    goos, suffix = targets[platform]
    executable = folder / ("YKTV-Setup" + suffix)
    env = dict(os.environ, CGO_ENABLED="0", GOOS=goos, GOARCH=arches[arch])
    subprocess.run(["go", "build", "-trimpath", "-buildvcs=false",
                    "-ldflags", f"-s -w -X main.version={version} -X main.widgetHash={digest}",
                    "-o", executable, "."], cwd=folder, env=env, check=True)
    target = dist / f"YKTV-Setup-{platform}-{arch}.zip"
    with ZipFile(target, "w") as z:
        for path in [executable, setup / "README.md", root / "NOTICE", root / "LICENSE"]:
            entry = ZipInfo(path.name)
            entry.external_attr = (0o100755 if path == executable else 0o100644) << 16
            entry.create_system = 3
            z.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
    print(target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all", action="store_true", help="Build all six downloads")
    parser.add_argument("--test", action="store_true", help="Run the offline setup tests only")
    args = parser.parse_args()
    widget = dist / "YKTV-V2-unsigned.wgt"
    version = widget_version(widget)
    digest = hashlib.sha256(widget.read_bytes()).hexdigest()
    with tempfile.TemporaryDirectory(prefix="yktv-build-") as tmp:
        folder = Path(tmp)
        for path in [setup / "go.mod", *setup.glob("*.go")]:
            shutil.copyfile(path, folder / path.name)
        shutil.copyfile(widget, folder / "YKTV.wgt")
        subprocess.run(["go", "test", "-ldflags", f"-X github.com/YouKnowChatta/YKTV/setup.version={version}", "./..."],
                       cwd=folder, check=True)
        if args.test:
            return
        host = subprocess.check_output(["go", "env", "GOHOSTOS", "GOHOSTARCH"], text=True).split()
        if not args.all and (host[0] not in {target[0] for target in targets.values()} or host[1] not in arches.values()):
            parser.error("Unsupported build host. Use --all to cross-compile.")
        for name, (goos, _) in targets.items():
            for arch, goarch in arches.items():
                if args.all or host == [goos, goarch]:
                    build(folder, name, arch, version, digest)


if __name__ == "__main__":
    main()
