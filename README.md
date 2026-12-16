# YKTV

A home screen for Samsung TVs running Tizen 9.0. Pick a favorite, switch to a connected console, or change the whole layout from the couch. The launcher runs offline.

**[Try the live demo](https://youknowchatta.github.io/YKTV/)** · **[Download V1](https://github.com/YouKnowChatta/YKTV/releases/tag/V1)** · [31-second walkthrough](https://github.com/YouKnowChatta/YKTV/releases/download/V1/YKTV-V1-walkthrough.mp4) · [Full-resolution screenshots](https://github.com/YouKnowChatta/YKTV/releases/download/V1/YKTV-V1-screenshots.zip)

[![Arcade with the five favorites and two simulated HDMI inputs](media/arcade.jpg)](https://youknowchatta.github.io/YKTV/)

## What's on the screen

- **YouTube** opens [TizenTube Standalone](https://github.com/reisxd/TizenTube). Install it separately and configure SponsorBlock there. YKTV never falls back to stock YouTube.
- **Hulu, Netflix, Prime Video and Browser** open apps already installed on the TV. YKTV checks the installed IDs and looks for a unique matching name if necessary.
- **HDMI** shows connected inputs in port order. If the TV supplies a device name, YKTV shows it alongside the port. Connecting or unplugging a device updates the list.

The two demo ports are simulated. You can also [download the offline demo](https://github.com/YouKnowChatta/YKTV/releases/download/V1/YKTV-V1-demo.html) and open it in a browser. Click a tile or use the arrows, Enter and Esc. App and input selections stay inside the preview.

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

If a source has no picture, open **Connected Devices** from Samsung Home or use **Source**. Input switching and full-screen video depend on the TV and firmware.

## Install on a TV

YKTV is a Tizen web app. It leaves Samsung Home, startup behavior and firmware unchanged. V1 targets Tizen 9.0 and the Samsung TV profile. The application ID is `YKTVLaunch.YKTV`.

1. Download [YKTV-V1-unsigned.wgt](https://github.com/YouKnowChatta/YKTV/releases/download/V1/YKTV-V1-unsigned.wgt). The archive **requires signing** before the TV will accept it.
2. Follow Samsung’s [TV setup guide](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) and [certificate guide](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html). Create a Samsung TV profile whose distributor certificate includes the target TV’s device ID (DUID).
3. Extract the widget into an empty folder and sign the files with the [Tizen CLI](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html). Replace `myCert` with your certificate profile.

```sh
python3 -m zipfile -e YKTV-V1-unsigned.wgt yktv-widget
tizen package -t wgt -s myCert -- ./yktv-widget
```

4. Install the resulting signed widget using Tizen Studio or the CLI. Use your TV’s target name and the actual filename and directory printed by the packaging command.

```sh
tizen install -t TV_NAME --name SIGNED_FILE.wgt -- SIGNED_DIRECTORY
```

Launch **YKTV** from Apps. To leave, press **Home**. You can remove YKTV from the TV’s app manager. Keep your author certificate for future updates.

## Build and test

From a checkout with Node.js 22 or newer and Python 3.10 or newer, run the following commands. No dependency installation is required.

```sh
node --test tests/launcher.test.cjs
python3 scripts/package.py
python3 scripts/demo.py
python3 tests/release.py
```

The builds go into `dist/`. The widget includes only the [TV runtime](app/). The standalone HTML embeds the same launcher, artwork and fonts. The [browser controls](demo/) stay outside the TV package.

V1 was tested with simulated Tizen APIs and browser layouts at 1280 × 720, 1920 × 1080 and 3840 × 2160. Actual app availability, HDMI picture and sound still need verification on each target TV.

## Credits

[TizenTube](https://github.com/reisxd/TizenTube) provides the YouTube experience. The [community app ID list](https://github.com/arlogilbert/tizen-app-id) provided candidate identifiers for installed apps.

The local marks for [YouTube](https://commons.wikimedia.org/wiki/File:YouTube_full-color_icon_%282017%29.svg), [Hulu](https://commons.wikimedia.org/wiki/File:Hulu_logo_%282017%29.svg), [Netflix](https://commons.wikimedia.org/wiki/File:Netflix_2016_N_logo.svg), and [Prime Video](https://commons.wikimedia.org/wiki/File:Amazon_Prime_Video_logo.svg) come from Wikimedia Commons. Trademarks belong to their respective owners.
