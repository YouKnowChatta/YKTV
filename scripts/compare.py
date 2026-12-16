import json
from pathlib import Path
from statistics import median
from sys import argv


def summarize(rows):
    pairs = {}
    for row in rows:
        key = row["trial"], row["build"], row["theme"]
        if key in pairs or row["errors"] or row["moves"] != 48:
            raise ValueError(f"Invalid or duplicate run {key}")
        pairs[key] = row
    trials = sorted({row["trial"] for row in rows})
    themes = ("arcade", "orbital", "palms", "wildstyle")
    expected = {(n, build, theme) for n in trials for build in (0, 1) for theme in themes}
    if len(trials) < 5 or set(pairs) != expected:
        raise ValueError("At least five complete paired trials are required")
    print(f"{len(trials)} paired trials, {len(pairs)} contexts, {len(pairs) * 48} menu moves, zero errors")
    print()
    print("| Milliseconds | V1 median [range] | V2 median [range] | Time saved | Speed ratio |")
    print("| --- | ---: | ---: | ---: | ---: |")
    for key, title in (
        ("imageStart", "Start wallpaper request"),
        ("ready", "DOMContentLoaded"),
        ("firstPaint", "First contentful paint"),
        ("keyMedian", "Key handler median"),
        ("keyP95", "Key handler p95"),
        ("nextFrame", "Time to next frame callback"),
        ("lookup", "Resolve a 124-app catalog"),
        ("plugBurst", "Process 24 HDMI changes"),
        ("plugFrame", "HDMI changes through next frame callback"),
    ):
        values = []
        columns = []
        for build in (0, 1):
            samples = [median(pairs[n, build, theme][key] for theme in themes) for n in trials]
            value = median(samples)
            values.append(value)
            columns.append(f"{value:.3f} [{min(samples):.3f}–{max(samples):.3f}]")
        before, after = values
        saved = f"{100 * (1 - after / before):.1f}%" if before else "—"
        speed = f"{before / after:.2f}×" if after else "—"
        print(f"| {title} | {columns[0]} | {columns[1]} | {saved} | {speed} |")


if __name__ == "__main__":
    summarize([json.loads(line) for line in Path(argv[1]).read_text().splitlines() if line])
