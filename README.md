# YKTV

Choose what appears on Home on a Samsung TV running Tizen 9.0. Add your favorite apps, browse community apps in YKTV Store, and switch to connected consoles. Home works offline.

**[Download YKTV V2.2.2](https://github.com/YouKnowChatta/YKTV/releases/tag/V2.2.2)** · [Try the demo](https://youknowchatta.github.io/YKTV/) · [Installation guide](INSTALL.md) · [Watch the walkthrough](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2/YKTV-V2.2-walkthrough.mp4) · [Screenshots](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2/YKTV-V2.2-screenshots.zip)

[YKTV Setup](setup/README.md) runs on Windows, macOS, and Linux. Choose **1** for YKTV and TV-Store together, or **2** for YKTV alone. Option 1 lets the TV sign future apps. Follow the final screen to finish the one-time Developer Mode change.

[![YKTV Store on the TV with a selection of community apps](media/store.jpg)](https://youknowchatta.github.io/YKTV/)

## Choose what appears on Home

On a fresh install, Home starts empty. Press **Up** or **Down** to browse and **OK** to select apps in the order you want them on Home. Press **Right** from any app to reach **Done**. Choose **Skip** to leave Home blank. YKTV remembers that choice.

Choose **Add apps** on an empty Home screen or open **Settings → Manage apps** anytime. Your selected apps appear first. Press **OK** again to remove a shortcut. The app stays installed on your TV. If two apps share a name, check the identifier under it to tell them apart.

If you press **Back** to return to **Settings**, YKTV remembers the highlighted app until you leave **Settings**. Reopen **Manage apps** to highlight the same app even if it moved.

Turn on **HDMI** to show connected inputs in port order. YKTV updates the list as you connect and unplug devices. If YKTV finds preferences or a saved selection from an older build, it keeps the original five shortcuts and connected inputs until you edit Home.

## Get apps in YKTV Store

**Keep the streaming apps you use during cleanup.** Netflix, Hulu, Prime Video, Disney+, Apple TV, Spotify and other installed apps can stay on the TV while Home starts blank. Open **Settings → Manage apps** to show just the ones you want. The store works without Samsung Apps. It cannot reinstall a deleted commercial app that only the TV manufacturer distributes.

### Install with the remote

Once [Apps2Samsung TV-Store](https://github.com/Apps2Samsung/TV-Store) is set up, select an app in YKTV and press **Get on TV**. YKTV [opens its page in TV-Store](https://github.com/Apps2Samsung/TV-Store/blob/main/docs/other-apps.md). Confirm the install there. Return to YKTV, choose **Add to Home**, then **Done**. If the app is still missing, choose **Check installation**.

If you chose **YKTV + TV-Store** in [YKTV Setup](setup/README.md), follow the final screen to finish the one-time Developer Mode change. For a standalone widget install, scan the code in **Get apps → More options** or [get TV-Store](https://apps2samsung.com/install/?app=TV-Store) on a phone or computer. Follow [the project's setup guide](https://github.com/Apps2Samsung/TV-Store#setting-it-up). This allows the TV to sign apps with your certificates. You can also keep signing on your phone or computer and use the steps below.

### Install with a phone or computer

1. Set up [Apps2Samsung](https://apps2samsung.com/) on a phone or computer on the same network as the TV. Follow its Developer Mode and signing instructions. If your TV needs the Apps panel to enable Developer Mode, set it up before cleanup.
2. Open **Get apps** in setup or **Settings → Manage apps**. Choose an app in YKTV Store. Scan its code with your phone, or choose **Get** on the same app in the [downloadable YKTV Store page](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-Store.html) on your computer.
3. Check the app and target TV in Apps2Samsung. Confirm the install. If you just downloaded Apps2Samsung, open the link again.
4. Return to YKTV and choose **Check installation**. When the TV finds the app, press **Add to Home**, then **Done**. Press **Back** instead of Done to browse more apps.

The TV catalog, icons and scannable codes are bundled with YKTV. The [app-specific links](https://github.com/Apps2Samsung/Apps2Samsung/releases/tag/v3.3.1) open the third-party installer. It downloads, signs and installs compatible apps. YKTV does not request [platform installation privileges](https://developer.samsung.com/smarttv/develop/api-references/tizen-web-device-api-references/package-api.html). Apps, builds, services and subscription requirements can change.

For YouTube with SponsorBlock, choose [TizenTube Standalone](https://github.com/reisxd/TizenTube). Its shortcut always launches TizenTube. You can also select the regular YouTube app if the TV lists it. Community clients for services such as Twitch and Crunchyroll are separate from the official TV apps.

### Install from a USB drive

Use **More options** for custom apps or to open [Apps2Samsung TV-Store](https://github.com/Apps2Samsung/TV-Store) if you already set it up. To install a file from a drive, connect the drive to your computer. [Samsung does not support installing a normal web widget straight from a USB drive in the TV](https://developer.samsung.com/smarttv/develop/faq/application-installation.html).

In Apps2Samsung, choose your TV and **Custom WGT / TPK**. Choose a trusted Tizen web app (`.wgt`) or native Tizen package (`.tpk`). Confirm the install, then refresh the installed list in YKTV. Android packages (`.apk`) are incompatible.

### Remove an app

Uncheck an app in YKTV to remove only its shortcut. To uninstall a removable app, use the installed-app controls in [Apps2Samsung](https://apps2samsung.com/). Check that you can get the app again before deleting it. [Samsung protects preinstalled apps](https://developer.samsung.com/smarttv/develop/faq/application-installation.html).

The [offline TV demo](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-demo.html) simulates installs, app launches and two HDMI ports. Use the arrow keys, Enter and Esc, or click. Scanning a code in the demo or choosing **Get** on the separate Store page opens a real installer link. Opening the page alone installs nothing.

## Make it yours

**Arcade** opens on first launch. After setup, press **Up**, choose **Themes**, then press **OK** on a preview. YKTV saves the selection on the TV and loads it directly next time. If storage is unavailable, a notice explains that changes will last for the current session.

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

Use [YKTV Setup](setup/README.md) to install the launcher and optionally set up TV-Store. The installer checks the [Apps2Samsung 3.3.1 download](https://github.com/Apps2Samsung/Apps2Samsung/releases/tag/v3.3.1) before it signs and installs YKTV.

For a manual installation, choose a widget below. Both require signing. Installing YKTV leaves Home and startup settings in place.

| Build | Application ID | Purpose |
| --- | --- | --- |
| [YKTV V2.2.2](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-unsigned.wgt) | `YKTVLaunch.YKTV` | Everyday launcher. Use your original author certificate to update in place. |
| [YKTV Profile](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-profile-unsigned.wgt) | `YKTVProf02.Profile` | Optional diagnostics with separate preferences. |

Follow the [Samsung TV setup and signing guide](INSTALL.md#standard-developer-installation). Include your TV's device ID in the certificate profile. Sign the extracted widget, install it, and open **YKTV** from **Apps**. Keep the author certificate for updates.

Run the [first launch checks](INSTALL.md#first-launch-checks) to test the remote, themes, and HDMI. **Home** still opens your current launcher. [YKTVRoot](https://github.com/YouKnowChatta/YKTVRoot) is a separate desktop app confirmed on the Samsung U8000F (UN50U8000FBXZA) running Tizen 9.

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

The builds go into `dist/`. Both widgets include the [TV runtime](app/), [license](LICENSE), and [copyright notice](NOTICE). Only the separate profiling widget loads [device timing tools](profiling/). The offline demo embeds the launcher, catalog, artwork, and fonts. The build also creates the companion page at `dist/YKTV-Store.html`. The [browser controls](demo/) stay outside the TV package.

The test suite covers simulated Tizen APIs and browser layouts at 720p, 1080p, and 4K. Check app availability, HDMI picture, and sound on your TV.

### Build the computer installer

Build the production widget first. With Go 1.23 or newer installed, run `python3 scripts/setup.py`. It runs the offline installer tests and builds a ZIP archive for the current computer under `dist/`. Add `--all` to build Windows, macOS and Linux versions for x64 and Arm64. Use `--test` for the tests alone.

The executable embeds the production widget. Running it with `--check` verifies the widget, downloads or reuses the pinned helper, checks its SHA-256 digest and prints its version. This check never connects to a TV. The installer tests use simulated responses from [Apps2Samsung's command line interface](https://github.com/Apps2Samsung/Apps2Samsung#command-line).

### Check the store catalog

To change the selection, edit [the catalog](app/catalog.js). Use the exact installer name, file variant and TV application identifier. Run `python3 scripts/store.py --codes` with `qrencode` installed, then rebuild the widgets and demo.

To decode the packaged codes and compare them with the companion links, install Pillow and zxing-cpp and run `python3 tests/store_codes.py`. To also check the current installer names and file variants, use the [Apps2Samsung command line tool](https://github.com/Apps2Samsung/Apps2Samsung#command-line).

```sh
apps2samsung-cli catalog --json > dist/available.json
python3 tests/store_codes.py --catalog dist/available.json
```

### Optional browser checks

These checks use `playwright-core` and a Chromium executable. Set `BROWSER` to the executable path and make the module available to Node. With both V1 and V2 archives in `dist/`, run the following from the project root.

```sh
python3 -m zipfile -e dist/YKTV-V1-unsigned.wgt dist/check-v1
python3 -m zipfile -e dist/YKTV-V2-unsigned.wgt dist/check-v2
python3 -m zipfile -e dist/YKTV-V2-profile-unsigned.wgt dist/check-profile
node tests/home.cjs dist/check-v2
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

App catalog by [Apps2Samsung community packages](https://github.com/Apps2Samsung/tizen-community-packages), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). YKTV adapts the selection, labels and descriptions under that license. The app icons come from their respective projects. See [NOTICE](NOTICE) for the icon sources.

[TizenTube](https://github.com/reisxd/TizenTube) provides the YouTube experience. The [community app ID list](https://github.com/arlogilbert/tizen-app-id) provided candidate identifiers for installed apps.

The local marks for [YouTube](https://commons.wikimedia.org/wiki/File:YouTube_full-color_icon_%282017%29.svg), [Hulu](https://commons.wikimedia.org/wiki/File:Hulu_logo_%282017%29.svg), [Netflix](https://commons.wikimedia.org/wiki/File:Netflix_2016_N_logo.svg), and [Prime Video](https://commons.wikimedia.org/wiki/File:Amazon_Prime_Video_logo.svg) come from Wikimedia Commons. Trademarks belong to their respective owners.
