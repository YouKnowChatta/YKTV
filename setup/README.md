# Install YKTV and TV-Store together

Download [YKTV Setup for Windows, macOS, or Linux](https://github.com/YouKnowChatta/YKTV/releases/tag/V2.2.2) on a computer connected to the same home network as your Samsung TV. The TV needs Tizen 9 or later. If you already have YKTV, use this installer to add TV-Store.

1. Turn on the TV. Find its **IP address** under Network Status. An Internet Protocol address identifies a device on your network.
2. Unzip the download for your computer. On Windows, open **YKTV-Setup.exe**. On macOS, open **YKTV-Setup.command**. On Linux, open a terminal in the extracted folder and run `./YKTV-Setup`.
3. Enter the TV address. Setup downloads [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/releases/tag/v3.3.1) and checks it before use. If asked, enable [Developer Mode](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) on the TV, set **Host PC IP** to the computer's address, restart the TV and run Setup again.
4. Check the TV name and address. Choose **1** to install both apps and let TV-Store sign future installs. Choose **2** for YKTV alone. Press Enter without a choice to cancel.
5. If Samsung sign-in opens in your browser, finish it there. Setup checks the installed apps, installs missing components and verifies the result.
6. For remote installs, follow the final screen. If **Host PC IP** still points to the computer, change it to the **TV's own address** in Developer Mode and restart the TV. This setting tells the TV which device can install apps.
7. Open YKTV. Choose **Get apps** during first setup or **Settings → Manage apps → Get apps** later. Choose an app, press **Get on TV**, then confirm in TV-Store.

## What you are approving

Signing makes a Tizen app installable on your TV. Option 1 lets [TV-Store](https://github.com/Apps2Samsung/TV-Store#setting-it-up) use signing credentials on the TV. Only choose it on a TV you trust. Apps2Samsung uses a separate YKTV folder for this TV, so its existing desktop profiles stay separate. Keep that folder private and retain it for updates. YKTV Setup never asks for your password.

## Resume setup

- If the TV asks you to confirm an installation, accept it there and run Setup again. It checks the TV before each retry. A current or newer YKTV stays installed.
- If you installed YKTV with another tool, updates can require the original author certificate. Update it with that tool first. Setup never removes an app to force an update.
- If TV-Store already handles installs, Setup leaves that configuration in place. Open TV-Store on the TV to check it. To reconnect this computer later, see [TV-Store's setup guide](https://github.com/Apps2Samsung/TV-Store#setting-it-up).
- The TV's Home button and startup settings stay as they were. Installing a standalone YKTV widget only installs YKTV.

These desktop builds have no publisher signature. Your operating system can restrict opening them. The optional `--check` command verifies the bundled widget and the Apps2Samsung download without contacting a TV.
