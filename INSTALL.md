# Install YKTV V2.2.2 on a Samsung TV

YKTV targets Samsung TVs running Tizen 9.0. To try the layout on a computer, open the [offline demo](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-demo.html) in a browser. It uses simulated apps and inputs.

## Set up YKTV on a computer

1. Download [YKTV Setup for your computer](https://github.com/YouKnowChatta/YKTV/releases/tag/V2.2.2) and unzip it.
2. Follow the [setup guide](setup/README.md) to connect to your TV. Choose **1** to install YKTV and allow TV-Store to sign apps on this TV. Choose **2** for YKTV alone.
3. Follow the final prompt. To install apps with the remote, you may need to set **Host PC IP** to the TV's own address and restart the TV.
4. Open YKTV and [choose your apps](#first-launch-checks).

If a different tool signed your installed copy, use that tool and the original author certificate to update YKTV first. You can then use YKTV Setup to add TV-Store.

## Choose a widget for manual installation

Both widgets require a Samsung TV signature. Installing either widget leaves the TV's current Home and startup settings in place.

| Download | Application ID | Use |
| --- | --- | --- |
| [YKTV V2.2.2](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-unsigned.wgt) | `YKTVLaunch.YKTV` | Everyday launcher. Choose this for a first install or an update. |
| [YKTV Profile](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-profile-unsigned.wgt) | `YKTVProf02.Profile` | Optional diagnostic app with separate storage. Press **Back** on its dashboard to see timings. |

**Updating an earlier version?** Use the same author certificate that signed your installed copy. V2.2.2 uses the same application ID and preference keys. Update in place to retain settings. Uninstalling first can erase them.

## Standard developer installation

### Prepare the TV and computer

1. Install Tizen Studio with the TV Extension, Samsung Certificate Extension, and Web CLI. Put the Tizen CLI on your command path.
2. Follow Samsung's [TV connection guide](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html). Enable **Developer Mode**, enter the computer's IP address, and restart the TV.
3. Connect the TV in **Device Manager**. Record the target name for the install command.
4. In **Certificate Manager**, create or select a [Samsung TV certificate profile](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html). Include this TV's device ID (DUID) in the distributor certificate. Keep a private backup of the author certificate.
5. In **Device Manager**, right-click the connected TV and choose **Permit to install applications**.

### Verify and sign the download

1. Download the [everyday widget](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/YKTV-V2.2.2-unsigned.wgt) and [SHA256SUMS.txt](https://github.com/YouKnowChatta/YKTV/releases/download/V2.2.2/SHA256SUMS.txt) into the same folder. For diagnostics, substitute the Profile filename throughout this section.
2. Run the following command in that folder. Compare the result with the matching line in the checksum file. Stop if they differ.

   ```sh
   sha256sum YKTV-V2.2.2-unsigned.wgt
   ```

3. Extract the unsigned widget into a new, empty directory. It already contains the web application with `config.xml` at the root.

   ```sh
   python3 -m zipfile -e YKTV-V2.2.2-unsigned.wgt yktv-widget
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

## First launch checks

- On a fresh install, select the apps you want, turn on **HDMI** for connected devices, and choose **Done**. **Skip** leaves Home empty. Existing preferences carry over on update.
- Open **Settings → Manage apps**. Remove a shortcut and check that the app stays installed. To add a community app, choose **Get apps** and follow the [store guide](README.md#get-apps-in-yktv-store).
- In Arcade, press **Up**, select **Themes**, and choose a theme. Reopen YKTV to check that the theme and shortcuts persist.
- Connect an HDMI device and select its tile. Check picture and sound. Press **Back** to return to the same tile. If the TV cannot show the input, use **Source** or **Connected Devices** on Samsung Home.
- Press **Home** and check that the TV opens its configured launcher.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The TV rejects the package | Confirm that you selected the signed output. Check the target DUID, certificate validity, and installation permission. |
| YKTV will not update | Check the original author certificate before removing anything. |
| The previous launcher still opens at startup | Launch YKTV by ID. Installation does not change startup routing. |
| A theme resets after restart | Check for a storage warning. The everyday and Profile widgets save settings separately. |
| An app tile is unavailable | Verify that the app is installed and opens independently. YKTV skips ambiguous name matches. |
