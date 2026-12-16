# Install YKTV V2 on a Samsung TV

YKTV targets Samsung TVs running Tizen 9.0. To try the layout on a computer, open the [offline demo](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-demo.html) in a browser. It uses simulated apps and inputs.

## Choose the right widget

Both widgets require a Samsung TV signature. Installing either widget leaves the TV's current Home and startup settings in place.

| Download | Application ID | Use |
| --- | --- | --- |
| [YKTV V2](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-unsigned.wgt) | `YKTVLaunch.YKTV` | Everyday launcher. Choose this for a first install or a V1 update. |
| [YKTV Profile](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-profile-unsigned.wgt) | `YKTVProf02.Profile` | Optional diagnostic app with separate storage. Press **Back** on its dashboard to see timings. |

**Updating V1?** Use the same author certificate that signed your installed copy. V2 uses the same application ID and preference keys. Update in place to retain settings. Uninstalling first can erase them.

**Already using Coast as Home?** Read [the custom TV setup](#custom-tv-setup) before changing anything. Coast and YKTV have separate IDs and settings.

## Standard developer installation

### Prepare the TV and computer

1. Install Tizen Studio with the TV Extension, Samsung Certificate Extension, and Web CLI. Put the Tizen CLI on your command path.
2. Follow Samsung's [TV connection guide](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html). Enable **Developer Mode**, enter the computer's IP address, and restart the TV.
3. Connect the TV in **Device Manager**. Record the target name for the install command.
4. In **Certificate Manager**, create or select a [Samsung TV certificate profile](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html). Include this TV's device ID (DUID) in the distributor certificate. Keep a private backup of the author certificate.
5. In **Device Manager**, right-click the connected TV and choose **Permit to install applications**.

### Verify and sign the download

1. Download the [everyday widget](https://github.com/YouKnowChatta/YKTV/releases/download/V2/YKTV-V2-unsigned.wgt) and [SHA256SUMS.txt](https://github.com/YouKnowChatta/YKTV/releases/download/V2/SHA256SUMS.txt) into the same folder. For diagnostics, substitute the Profile filename throughout this section.
2. Run the following command in that folder. Compare the result with the matching line in the checksum file. Stop if they differ.

   ```sh
   sha256sum YKTV-V2-unsigned.wgt
   ```

3. Extract the unsigned widget into a new, empty directory. It already contains the web application with `config.xml` at the root.

   ```sh
   python3 -m zipfile -e YKTV-V2-unsigned.wgt yktv-widget
   ```

4. Replace `TV_PROFILE` with the certificate profile name. Use the [Tizen CLI](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html) to sign the extracted application.

   ```sh
   tizen package -t wgt -s "TV_PROFILE" -- ./yktv-widget
   ```

5. Note the signed widget's filename and directory in the command output. Signing changes the file checksum. Keep the original download separate.

### Install and launch

1. Replace `TV_NAME` with the connected target name. Substitute the signed filename and its containing directory.

   ```sh
   tizen install -t "TV_NAME" --name "SIGNED_FILE.wgt" -- "SIGNED_DIRECTORY"
   ```

2. Open **YKTV** from **Apps** or launch it by ID. For the diagnostic build, use `YKTVProf02.Profile` in place of `YKTVLaunch.YKTV`.

   ```sh
   tizen run -t "TV_NAME" -p YKTVLaunch.YKTV
   ```

3. Run the [first launch checks](#first-launch-checks). On a stock TV, **Home** still opens Samsung Home. To remove YKTV, use the TV's app manager.

## Custom TV setup

This is the installation history for a customized Samsung UN50U8000FBXZA running Tizen 9.0. It had an existing administrative session, and the Samsung store and Apps panel were absent. A standard developer installation does not require those changes.

1. The original launcher was `Coast-unsigned.wgt` 0.2.0, with application ID `CoastLnchr.Coast`. The unsigned archive was 1,680,816 bytes. Its SHA-256 was `8ef01eeeb788cf69d3672f5645f95d2bb141c25f2ba6420248a0e5f4db155b5f`. Use the V2 checksums for YKTV.
2. The installer reused valid Samsung developer certificates already configured for that TV in the TizenBrew installer. A Node.js script used `reisxd/tizen.js` to sign the widget. This step used neither a new certificate profile nor the Tizen Studio CLI. Keep all certificate files and installer configuration private.
3. The installer transferred the signed widget to the TV. In the existing in-memory administrative shell, the installer ran the following command. The path refers to the signed file on the TV.

   ```sh
   pkgcmd -i -t wgt -p /path/on/tv/SIGNED_FILE.wgt --global
   ```

4. A separate configuration change set the native main app-control target, `home_appid`, and `startup_appid` to `CoastLnchr.Coast`. Power-on and **Home** then opened Coast. The widget installer does not perform this change.
5. TizenTube 2.1.1 and TizenBrew 2.0.5 were already installed separately. Those versions describe this TV's setup.

For a V2 trial, keep the working Home target and launch `YKTVLaunch.YKTV` directly through the existing installation environment. YKTV does not import Coast settings. Verify that **Home** still returns to the working launcher. Keep Profile out of the startup configuration.

Before removing a launcher that handles Home, restore a working Home and startup target. Verify both **Home** and a fresh start before removing the old package.

## First launch checks

- In **Arcade**, press **Up**, select **Themes**, and choose a theme. Close and reopen YKTV. The saved theme should load immediately.
- Install [TizenTube Standalone](https://github.com/reisxd/TizenTube) separately for YouTube. Enable SponsorBlock there. The YouTube tile targets the standalone app, never stock YouTube.
- Check Hulu, Netflix, Prime Video, and the browser. YKTV opens installed apps. Availability varies by model and region.
- Connect an HDMI device and select its tile. Check picture and sound. Press **Back** to return to the same tile. If the TV cannot show the input, use **Source** or **Connected Devices** on Samsung Home.
- Press **Home** and check that the TV opens its configured launcher.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The TV rejects the package | Confirm that you selected the signed output. Check the target DUID, certificate validity, and installation permission. |
| V2 will not update V1 | Check the original author certificate before removing anything. |
| The previous launcher still opens at startup | Launch YKTV by ID. Installation does not change startup routing. |
| A theme resets after restart | Check for a storage warning. The everyday and Profile widgets save settings separately. |
| An app tile is unavailable | Verify that the app is installed and opens independently. YKTV skips ambiguous name matches. |
