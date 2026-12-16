# YKTV

A home screen for Samsung TVs running Tizen 9.0. Pick a favorite, switch to a connected console, or change the whole layout from the couch. The launcher runs offline.

**[Try the demo](https://youknowchatta.github.io/YKTV/)** · [Download V2](https://github.com/YouKnowChatta/YKTV/releases/tag/V2) · [Installation guide](INSTALL.md) · [Watch the walkthrough](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-walkthrough.mp4) · [Screenshots](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-screenshots.zip)

For help installing YKTV and its four built-in themes, see [YKTVRoot](https://github.com/YouKnowChatta/YKTVRoot). Once installed, choose a theme in **Settings → Themes**.

[![Arcade with the five favorites and two simulated HDMI inputs](media/arcade.jpg)](https://youknowchatta.github.io/YKTV/)

## What's new in V2

YKTV starts decoding your saved wallpaper while it builds the menu. It loads the four small previews when you open the theme picker. Connecting a console updates the HDMI tiles without rebuilding the favorites. An optional [profiling widget](#measure-on-a-tv) lets you check timings on your own TV.

## What's on the screen

- **YouTube** opens [TizenTube Standalone](https://github.com/reisxd/TizenTube). Install it separately and configure SponsorBlock there. YKTV never falls back to stock YouTube.
- **Hulu, Netflix, Prime Video and Browser** open apps already installed on the TV. YKTV checks the installed IDs and looks for a unique matching name if necessary.
- **HDMI** shows connected inputs in port order. If the TV supplies a device name, YKTV shows it alongside the port. Connecting or unplugging a device updates the list.

The two demo ports are simulated. You can also [download the offline demo](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-demo.html) and open it in a browser. Click a tile or use the arrows, Enter and Esc. App and input selections stay inside the preview.

## Make it yours

**Arcade** opens on first launch. Press **Up**, choose **Themes**, then press **OK** on a preview. YKTV saves the selection on the TV and loads it directly next time. If storage is unavailable, a notice explains that changes will last for the current session.

| Arcade · Pixel sunset | Orbital · Earth at night |
| --- | --- |
| [![Arcade](media/arcade.jpg)](media/arcade.jpg) | [![Orbital](media/orbital.jpg)](media/orbital.jpg) |
| **Palms · Beach postcard** | **Wildstyle · Graffiti wall** |
| [![Palms](media/palms.jpg)](media/palms.jpg) | [![Wildstyle](media/wildstyle.jpg)](media/wildstyle.jpg) |

Choose a time-of-day greeting, “Welcome back” or no greeting. Add a name, switch between 12-hour and 24-hour time, or hide the clock. The date and the counts for favorites and inputs have separate switches.

| Settings | Theme picker |
| --- | --- |
| [![Greeting, name, clock and date settings](media/settings.jpg)](media/settings.jpg) | [![Four theme previews with Arcade selected](media/themes.jpg)](media/themes.jpg) |

## Remote controls

| Layout | Browse | Open Settings |
| --- | --- | --- |
| Arcade and Wildstyle | Left / Right | Up |
| Orbital and Palms | Up / Down | Left or Right |

**OK** opens the selection. **Back** leaves a settings page, returns from full-screen HDMI, or asks before exiting YKTV. The TV handles **Home** and **Exit**.

If a source has no picture, use **Source** or, on stock Samsung Home, **Connected Devices**. Input switching and full-screen video depend on the TV and firmware.

## Install on a TV

Start with the [everyday widget](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-unsigned.wgt). Both widgets require signing. Installing a widget leaves the TV's current Home and startup settings in place.

| Build | Application ID | Purpose |
| --- | --- | --- |
| [YKTV V2](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-unsigned.wgt) | `YKTVLaunch.YKTV` | Everyday launcher. Updates V1 with the same author certificate. |
| [YKTV Profile](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-profile-unsigned.wgt) | `YKTVProf02.Profile` | Optional diagnostics with separate preferences. |

### Standard developer installation

Follow the [Samsung TV setup, signing, and install steps](INSTALL.md#standard-developer-installation). Use a profile that includes your TV's device ID. Sign the extracted widget and install the signed copy. On a stock TV, open YKTV from **Apps**. Keep the original author certificate for updates.

### Custom TV installation

The [custom TV setup](INSTALL.md#custom-tv-setup) documents a separate installation on a Samsung UN50U8000FBXZA without an Apps panel. The installer reused Samsung certificates from the TizenBrew installer, signed with `reisxd/tizen.js`, and installed the signed widget with `pkgcmd`. A separate change made the earlier Coast app handle Home and startup.

Coast uses `CoastLnchr.Coast`. YKTV can run alongside it. Launch `YKTVLaunch.YKTV` by ID to test it while keeping your existing Home fallback. See the [first launch checks](INSTALL.md#first-launch-checks).

## Measure on a TV

Sign and install **YKTV Profile** separately. Open it by its own application ID. Navigate with the arrows, open an HDMI input, and press Back to return. From the dashboard press **Back** again to see the timing panel in the exit dialog. Choose **Stay** to keep testing.

The panel shows the first menu, first contentful paint when supported, latest app and input discovery, HDMI callbacks, and the last 120 successful navigation moves. The next-frame value measures time to the browser callback. The TV can present pixels later. JS heap is optional and excludes image and graphics memory. A dash means no successful sample is available. Opening the panel also prints the results to the local console. Closing the app discards the samples.

## Build and test

From a checkout with Node.js 22 or newer and Python 3.10 or newer, run the following commands. These steps use the standard libraries.

```sh
node --test tests/launcher.test.cjs
python3 scripts/package.py
python3 scripts/demo.py
python3 tests/release.py
```

The builds go into `dist/`. Both widgets include the [TV runtime](app/), [license](LICENSE), and [copyright notice](NOTICE). Only the separate profiling widget loads [device timing tools](profiling/). The standalone HTML embeds the same launcher, artwork and fonts. The [browser controls](demo/) stay outside the TV package.

The test suite covers simulated Tizen APIs and browser layouts at 720p, 1080p, and 4K. Check app availability, HDMI picture, and sound on your TV.

### Optional browser checks

These checks use `playwright-core` and a Chromium executable. Set `BROWSER` to the executable path and make the module available to Node. With both V1 and V2 archives in `dist/`, run the following from the project root.

```sh
python3 -m zipfile -e dist/YKTV-V1-unsigned.wgt dist/check-v1
python3 -m zipfile -e dist/YKTV-V2-unsigned.wgt dist/check-v2
python3 -m zipfile -e dist/YKTV-V2-profile-unsigned.wgt dist/check-profile
node tests/profile.cjs dist/check-profile
node tests/performance.cjs dist/check-v1 dist/check-v2 9 > dist/measurements.jsonl
python3 scripts/compare.py dist/measurements.jsonl
```

The comparison alternates the build order in fresh offline browser contexts. Each trial covers all four themes. The summary reports the median of each trial’s four-theme medians and the range across trials. It rejects incomplete pairs and missing moves. App and HDMI results cover local work with synchronous callbacks. Confirm real service latency in YKTV Profile and check picture and sound on the TV.

## License

Copyright © 2026 YouKnowChatta.

YKTV uses the [GNU General Public License version 3 only](LICENSE) (`GPL-3.0-only`). You can use and change it privately without publishing your changes.

If you distribute a fork, keep the [copyright and license notices](NOTICE) crediting YouKnowChatta, identify and date your changes, and license the fork under GPLv3. If you distribute a build, give recipients access to its complete corresponding source as described in section 6 of the GPL.

Third-party logos and trademarks remain subject to their owners’ rights. See the [credits](#credits) below.

## Credits

[TizenTube](https://github.com/reisxd/TizenTube) provides the YouTube experience. The [community app ID list](https://github.com/arlogilbert/tizen-app-id) provided candidate identifiers for installed apps.

The local marks for [YouTube](https://commons.wikimedia.org/wiki/File:YouTube_full-color_icon_%282017%29.svg), [Hulu](https://commons.wikimedia.org/wiki/File:Hulu_logo_%282017%29.svg), [Netflix](https://commons.wikimedia.org/wiki/File:Netflix_2016_N_logo.svg), and [Prime Video](https://commons.wikimedia.org/wiki/File:Amazon_Prime_Video_logo.svg) come from Wikimedia Commons. Trademarks belong to their respective owners.
