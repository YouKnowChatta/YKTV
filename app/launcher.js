(() => {
  "use strict";

  const consoleNames = {};
  const favorites = [
    { key: "youtube", label: "YouTube", detail: "TizenTube · SponsorBlock", id: "xvvl3S1TT1.TizenTubeStandalone" },
    { key: "hulu", label: "Hulu", ids: ["LBUAQX1exg.Hulu"] },
    { key: "netflix", label: "Netflix", ids: ["org.tizen.netflix-app"] },
    { key: "prime", label: "Prime Video", ids: ["org.tizen.primevideo"], aliases: ["amazon prime video"] },
    { key: "browser", label: "Browser", detail: "Web browser", ids: ["org.tizen.browser", "com.samsung.tv.knox-browser"],
      aliases: ["web browser", "internet", "samsung internet"] }
  ];

  const storageKey = "yktv.preferences.v1";
  const defaults = { theme: "arcade", greeting: "time", name: "", clock: "12", date: true, summary: true };
  const themes = {
    arcade: { label: "Arcade", horizontal: true },
    orbital: { label: "Orbital", horizontal: false },
    palms: { label: "Palms", horizontal: false },
    wildstyle: { label: "Wildstyle", horizontal: true }
  };
  const choices = {
    greeting: new Map([["time", "Time of day"], ["welcome", "Welcome back"], ["off", "Off"]]),
    clock: new Map([["12", "12-hour"], ["24", "24-hour"], ["off", "Off"]]),
    date: new Map([[true, "On"], [false, "Off"]]),
    summary: new Map([[true, "On"], [false, "Off"]])
  };

  const preview = window.location.search === "?demo" || window.location.href === "about:srcdoc";
  const device = preview && ["https:", "about:"].includes(window.location.protocol) ? undefined : window.tizen;
  const demo = preview && !device;
  const root = document.documentElement;
  const menu = document.getElementById("menu");
  const status = document.getElementById("status");
  const selectionDetail = document.getElementById("selection-detail");
  const greeting = document.getElementById("greeting");
  const time = document.getElementById("time");
  const date = document.getElementById("date");
  const summary = document.getElementById("summary");
  const favoriteCount = document.getElementById("favorite-count");
  const inputCount = document.getElementById("input-count");
  const settings = document.getElementById("settings");
  const settingsDialog = document.getElementById("settings-dialog");
  const settingsBack = document.getElementById("settings-back");
  const settingsHeading = document.getElementById("settings-heading");
  const settingsNote = document.getElementById("settings-note");
  const themesControl = document.getElementById("themes");
  const editName = document.getElementById("edit-name");
  const owner = document.getElementById("owner");
  const saveName = document.getElementById("save-name");
  const themeValue = document.getElementById("theme-value");
  const nameValue = document.getElementById("name-value");
  const themeOptions = Object.keys(themes).map(value => ({ value, button: document.getElementById("theme-" + value) }));
  const preferenceOptions = [
    { button: themesControl },
    { button: document.getElementById("greeting-mode"), key: "greeting", label: document.getElementById("greeting-value") },
    { button: editName },
    { button: document.getElementById("clock-mode"), key: "clock", label: document.getElementById("clock-value") },
    { button: document.getElementById("show-date"), key: "date", label: document.getElementById("date-value") },
    { button: document.getElementById("show-summary"), key: "summary", label: document.getElementById("summary-value") }
  ];
  const settingsPages = {
    preferences: { section: document.getElementById("preferences"), title: "Settings", hint: "Use Up and Down to browse. Press OK to choose." },
    themes: { section: document.getElementById("theme-list"), title: "Themes", hint: "Use the arrows to browse. Press OK to apply." },
    name: { section: document.getElementById("name-editor"), title: "Your name", hint: "Enter up to 20 characters. Leave blank to clear your name." }
  };
  const dialog = document.getElementById("exit-dialog");
  const stay = document.getElementById("stay");
  const exit = document.getElementById("exit");
  const dateFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
  const remoteKeys = { 13: "Enter", 37: "ArrowLeft", 38: "ArrowUp", 39: "ArrowRight", 40: "ArrowDown", 10009: "Back", 65376: "Done" };

  const focusKey = "yktv.focus";
  const checkingApps = "Checking installed apps. Press OK to retry or use Samsung Home.";
  const checkingInputs = "Checking HDMI inputs. Press OK to retry or use Connected Devices.";
  const inputFallback = "For HDMI, press Home and open Connected Devices.";
  const busy = "The TV is still responding. Try again in a moment.";
  const unsaved = "Changes apply for this session. Settings could not be saved.";
  let preferences = loadPreferences();
  let preferencesUnsaved = false;
  let rememberedKey = "";
  try {
    rememberedKey = device ? window.localStorage.getItem(focusKey) : "";
  } catch {}

  let rows = favorites;
  let selectedKey = favorites.find(row => row.key === rememberedKey)?.key || favorites[0].key;
  let restoreInput = /^hdmi-[1-9][0-9]*$/.test(rememberedKey) ? rememberedKey : "";
  let enterHeld = false;
  let pending = null;
  let visible = null;

  function cleanName(value) {
    return value.trim().slice(0, 20).replace(/[\uD800-\uDBFF]$/, "").trimEnd();
  }

  function loadPreferences() {
    const result = { ...defaults };
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey));
      if (!stored || typeof stored !== "object" || Array.isArray(stored)) return result;
      if (themeOptions.some(({ value }) => value === stored.theme)) result.theme = stored.theme;
      if (typeof stored.name === "string") result.name = cleanName(stored.name);
      for (const [key, values] of Object.entries(choices)) {
        if (values.has(stored[key])) result[key] = stored[key];
      }
    } catch {}
    return result;
  }

  function savePreference(key, value) {
    preferences = { ...preferences, [key]: value };
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(preferences));
      preferencesUnsaved = false;
      if (status.textContent === unsaved) status.textContent = "";
    } catch {
      preferencesUnsaved = true;
    }
    renderPreferences();
    tick(visible);
  }

  function renderPreferences() {
    root.dataset.theme = preferences.theme;
    themeValue.textContent = themes[preferences.theme].label;
    nameValue.textContent = preferences.name || "None";
    for (const { key, label } of preferenceOptions) {
      if (key) label.textContent = choices[key].get(preferences[key]);
    }
    for (const { value, button } of themeOptions) {
      button.setAttribute("aria-pressed", String(value === preferences.theme));
    }
    const page = settingsPages[settingsDialog.dataset.page];
    if (page) settingsNote.textContent = preferencesUnsaved ? unsaved : page.hint;
  }

  function showSettingsPage(page, focus) {
    settingsDialog.dataset.page = page;
    for (const [key, { section }] of Object.entries(settingsPages)) section.hidden = key !== page;
    const { title, hint } = settingsPages[page];
    settingsHeading.textContent = title;
    settingsNote.textContent = preferencesUnsaved ? unsaved : hint;
    owner.value = preferences.name;
    focus.focus();
  }

  function openSettings() {
    if (!visible || root.dataset.hdmi || pending?.waiting || dialog.open || settingsDialog.open) return;
    settingsDialog.showModal();
    showSettingsPage("preferences", themesControl);
  }

  function closeSettings() {
    settingsDialog.close();
    owner.value = preferences.name;
    select(rows.findIndex(row => row.key === selectedKey));
    if (preferencesUnsaved) status.textContent = unsaved;
  }

  function backFromSettings() {
    switch (settingsDialog.dataset.page) {
      case "themes":
        showSettingsPage("preferences", themesControl);
        break;
      case "name":
        showSettingsPage("preferences", editName);
        break;
      default:
        closeSettings();
    }
  }

  function changePreference(key, offset) {
    const values = Array.from(choices[key].keys());
    const index = values.indexOf(preferences[key]);
    savePreference(key, values[(index + offset + values.length) % values.length]);
  }

  function moveInSettings(event, key) {
    const active = document.activeElement;
    const down = key === "ArrowDown";
    const vertical = down || key === "ArrowUp";
    const offset = down || key === "ArrowRight" ? 1 : -1;
    switch (settingsDialog.dataset.page) {
      case "name":
        if (!vertical) return;
        event.preventDefault();
        (down ? saveName : owner).focus();
        break;
      case "themes": {
        event.preventDefault();
        const index = themeOptions.findIndex(({ button }) => button === active);
        if (index < 0) {
          themeOptions.find(({ value }) => value === preferences.theme).button.focus();
          return;
        }
        const axis = vertical ? Math.floor(index / 2) : index % 2;
        if (axis + offset >= 0 && axis + offset < 2) {
          themeOptions[index + offset * (vertical ? 2 : 1)].button.focus();
        }
        break;
      }
      case "preferences": {
        event.preventDefault();
        const index = preferenceOptions.findIndex(({ button }) => button === active);
        if (vertical) {
          const next = index < 0 ? (down ? 0 : preferenceOptions.length - 1) : index + offset;
          preferenceOptions[next]?.button.focus();
        } else if (preferenceOptions[index]?.key && !event.repeat) {
          changePreference(preferenceOptions[index].key, offset);
        }
        break;
      }
    }
  }

  function normalize(name) {
    return name.replace(/[™®©]/g, "").normalize("NFKC").trim().toLowerCase().replace(/[\s-]+/g, " ");
  }

  function resolveApps(apps) {
    const installed = apps.filter(app =>
      app && typeof app.id === "string" && /^\S+$/.test(app.id) &&
      app.id !== "YKTVLaunch.YKTV" && app.show !== false
    );
    const targets = new Map();
    for (const { key, label, id, ids, aliases = [] } of favorites) {
      const known = (ids || [id]).find(candidate => installed.some(app => app.id === candidate));
      if (known) {
        targets.set(key, known);
        continue;
      }
      if (id) continue;
      const names = [normalize(label), ...aliases];
      const matches = new Set(installed
        .filter(app => typeof app.name === "string" && names.includes(normalize(app.name)))
        .map(app => app.id));
      if (matches.size === 1) targets.set(key, matches.values().next().value);
    }
    return targets;
  }

  function installedId(id) {
    try {
      const info = device.application.getAppInfo(id);
      return info.id === id && info.show !== false;
    } catch (error) {
      return error?.name === "NotFoundError" ? false : undefined;
    }
  }

  function hdmiRows(connected) {
    const ports = new Map();
    if (!Array.isArray(connected)) return [];
    for (const source of connected) {
      if (source?.type !== "HDMI" || !Number.isInteger(source.number) || source.number < 1) continue;
      const port = source.number;
      const portLabel = "HDMI " + port;
      const title = [consoleNames[port], source.deviceName, source.name, source.label, source.title]
        .find(value => typeof value === "string" && value.trim() && !/^hdmi\s*\d*$/i.test(value.trim()));
      if (ports.has(port) && (!title || ports.get(port).label !== portLabel)) continue;
      ports.set(port, {
        key: "hdmi-" + port,
        label: title?.trim() || portLabel,
        detail: title ? portLabel + " · Connected" : "Connected input",
        portLabel,
        source
      });
    }
    return Array.from(ports.values()).sort((a, b) => a.source.number - b.source.number);
  }

  function rememberFocus() {
    if (!device || restoreInput || rememberedKey === selectedKey) return;
    try {
      window.localStorage.setItem(focusKey, selectedKey);
      rememberedKey = selectedKey;
    } catch {}
  }

  function select(index, userMoved = false) {
    if (userMoved) restoreInput = "";
    const row = rows[index];
    const button = menu.children[index];
    const previous = menu.querySelector('[aria-current="true"]');

    if (selectedKey !== row.key) status.textContent = "";
    selectedKey = row.key;
    selectionDetail.textContent = row.detail || "";
    if (previous && previous !== button) {
      previous.removeAttribute("aria-current");
      previous.tabIndex = -1;
    }
    button.setAttribute("aria-current", "true");
    button.tabIndex = 0;

    if (visible && !dialog.open && !settingsDialog.open && !root.dataset.hdmi) {
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function drawMenu(nextRows, preferredKey = selectedKey) {
    const unchanged = menu.children.length === nextRows.length &&
      nextRows.every((row, i) => row.key === rows[i].key && row.label === rows[i].label && row.detail === rows[i].detail);
    if (unchanged && preferredKey === selectedKey) {
      rows = nextRows;
      return;
    }
    const previousIndex = rows.findIndex(row => row.key === selectedKey);
    const disconnected = pending && !nextRows.some(row => row.key === pending.key);
    const lostVideo = root.dataset.hdmi && !nextRows.some(row => row.key === root.dataset.hdmi);
    const reportDisconnect = lostVideo || (disconnected && pending.waiting);
    if (lostVideo) hideInput();
    if (disconnected) clearPending();
    rows = nextRows;
    const buttons = rows.map(row => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = row.label;
      button.dataset.brand = row.source ? "hdmi" : row.key;
      button.dataset.detail = row.detail || "";
      if (row.key === "youtube") button.setAttribute("aria-label", "YouTube via TizenTube");
      button.tabIndex = -1;
      return button;
    });
    menu.replaceChildren(...buttons);

    const index = rows.findIndex(row => row.key === preferredKey);
    select(index < 0 ? Math.min(previousIndex, rows.length - 1) : index);
    if (reportDisconnect) status.textContent = "HDMI input disconnected.";
  }

  function clearPending() {
    if (pending) window.clearTimeout(pending.timeout);
    if (status.textContent === busy) status.textContent = "";
    pending = null;
  }

  function request(opening, fallback, run) {
    const action = { key: selectedKey, waiting: true };
    pending = action;
    status.textContent = opening;
    const finish = () => {
      if (pending !== action) return false;
      clearPending();
      return action.waiting;
    };
    const fail = () => {
      if (finish()) status.textContent = fallback;
    };
    action.timeout = window.setTimeout(fail, 5000);
    try {
      run(fail, finish);
    } catch {
      fail();
    }
  }

  function exitLauncher() {
    if (!visible) return;
    if (dialog.open) dialog.close();
    if (!device) {
      status.textContent = "Exit is available on the TV.";
      return;
    }
    rememberFocus();
    clearPending();
    request("Exiting launcher…", "Press Home to leave the launcher.", () => {
      device.application.getCurrentApplication().exit();
    });
  }

  function hideInput() {
    if (root.dataset.hdmi) {
      delete root.dataset.hdmi;
      if (visible) tick(visible);
    }
    try {
      device.tvwindow.hide(() => {}, () => {}, "MAIN");
    } catch {}
  }

  function showInput(row, fallback) {
    status.textContent = "";
    const video = device.tvwindow;
    if (typeof video.show !== "function" || typeof video.hide !== "function") return;
    const view = visible;
    request("Displaying " + row.portLabel + "…", fallback, (fail, finish) => {
      video.show(() => {
        if (finish()) {
          root.dataset.hdmi = row.key;
          window.clearTimeout(view.clock);
          status.textContent = "";
        } else if (visible === view && !pending && !root.dataset.hdmi) {
          hideInput();
        }
      }, fail, ["0%", "0%", "100%", "100%"], "MAIN", "BEHIND");
    });
  }

  function activate() {
    if (!visible || root.dataset.hdmi || pending?.waiting) return;
    if (pending) {
      status.textContent = busy;
      return;
    }
    const row = rows.find(item => item.key === selectedKey);
    if (!device) {
      status.textContent = "Preview selected " + row.label + ".";
      return;
    }

    restoreInput = "";
    rememberFocus();
    if (row.source) {
      if (!visible.sourcesReady) {
        status.textContent = checkingInputs;
        return;
      }
      const fallback = "Press Source or choose " + row.portLabel + " under Connected Devices on Home.";
      request("Switching to " + row.label + "…", fallback, (fail, finish) => {
        device.tvwindow.setSource(row.source, () => {
          if (finish()) showInput(row, fallback);
        }, fail);
      });
      return;
    }

    const discovered = visible.appIds?.get(row.key);
    if (row.id && !discovered && installedId(row.id) === false) {
      status.textContent = "TizenTube Standalone was not found on this TV.";
      return;
    }
    const id = discovered || row.id || row.ids.find(installedId);
    if (!id) {
      if (visible.appIds === undefined) status.textContent = checkingApps;
      else if (visible.appIds === null) status.textContent = "App list unavailable. Open " + row.label + " from Samsung Home.";
      else status.textContent = row.label + " was unavailable. Open it from Samsung Home.";
      return;
    }
    const fallback = row.key === "youtube"
      ? "TizenTube couldn’t open. Check that TizenTube Standalone is installed."
      : row.label + " couldn’t open. Try opening it from Samsung Home.";
    const target = row.key === "youtube" ? "TizenTube" : row.label;
    request("Opening " + target + "…", fallback, fail => {
      device.application.launch(id, () => {}, fail);
    });
  }

  function renderHome(now) {
    const hour = now.getHours();
    const period = hour < 5 || hour >= 21 ? "night" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    root.dataset.period = period;
    const salutation = period === "night" ? "Good evening" : "Good " + period;
    greeting.hidden = preferences.greeting === "off";
    greeting.textContent = greeting.hidden ? "" : (preferences.greeting === "welcome" ? "Welcome back" : salutation) +
      (preferences.name ? ", " + preferences.name : "");

    time.hidden = preferences.clock === "off";
    if (time.hidden) {
      time.textContent = "";
    } else {
      const minutes = String(now.getMinutes()).padStart(2, "0");
      time.textContent = preferences.clock === "24"
        ? String(hour).padStart(2, "0") + ":" + minutes
        : (hour % 12 || 12) + ":" + minutes + (hour < 12 ? " AM" : " PM");
    }
    date.hidden = !preferences.date;
    date.textContent = date.hidden ? "" : dateFormat.format(now);
    summary.hidden = !preferences.summary;
  }

  function setInputCount(count) {
    inputCount.hidden = count === null;
    inputCount.textContent = inputCount.hidden ? "" : count + (count === 1 ? " HDMI input" : " HDMI inputs");
  }

  function tick(view) {
    if (!view || visible !== view || root.dataset.hdmi) return;
    window.clearTimeout(view.clock);
    const now = new Date();
    renderHome(now);
    if (preferences.clock === "off" && !preferences.date && preferences.greeting !== "time") return;
    const delay = preferences.clock === "off"
      ? (60 - now.getMinutes()) * 60000 - (now.getTime() % 60000)
      : 60000 - (now.getTime() % 60000);
    view.clock = window.setTimeout(() => tick(view), delay);
  }

  function show() {
    if (document.hidden || visible) return;
    const view = { clock: null, listener: null, sourcesReady: false };
    visible = view;
    status.textContent = "";
    if (device) setInputCount(null);
    select(rows.findIndex(row => row.key === selectedKey));
    tick(view);
    if (!device) return;

    const updateApps = apps => {
      if (visible !== view) return;
      view.appIds = Array.isArray(apps) ? resolveApps(apps) : null;
      if (status.textContent === checkingApps) status.textContent = "";
    };
    try {
      device.application.getAppsInfo(updateApps, () => updateApps(null));
    } catch {
      updateApps(null);
    }

    const updateSources = info => {
      if (visible !== view) return;
      if ([checkingInputs, inputFallback].includes(status.textContent)) status.textContent = "";
      view.sourcesReady = true;
      const connected = info?.connected;
      const inputs = hdmiRows(connected);
      setInputCount(Array.isArray(connected) ? inputs.length : null);
      drawMenu(favorites.concat(inputs), restoreInput || selectedKey);
      restoreInput = "";
      if (!Array.isArray(connected) && !status.textContent) status.textContent = inputFallback;
    };
    try {
      view.listener = device.systeminfo.addPropertyValueChangeListener("VIDEOSOURCE", updateSources);
    } catch {}
    const snapshot = info => {
      if (!view.sourcesReady) updateSources(info);
    };
    try {
      device.systeminfo.getPropertyValue("VIDEOSOURCE", snapshot, () => snapshot(null));
    } catch {
      snapshot(null);
    }
  }

  function hide() {
    if (!visible) return;
    const view = visible;
    rememberFocus();
    visible = null;
    if (root.dataset.hdmi) hideInput();
    window.clearTimeout(view.clock);
    clearPending();
    enterHeld = false;
    if (dialog.open) dialog.close();
    if (settingsDialog.open) {
      settingsDialog.close();
      owner.value = preferences.name;
    }
    if (view.listener !== null && view.listener !== undefined) {
      try {
        device.systeminfo.removePropertyValueChangeListener(view.listener);
      } catch {}
    }
  }

  function keyOf(event) {
    return remoteKeys[event.keyCode] || event.key;
  }

  function handleKey(event) {
    if (!visible) return;
    const key = keyOf(event);
    switch (key) {
      case "Escape":
      case "Back":
      case "XF86Back":
      case "GoBack":
      case "BrowserBack":
        event.preventDefault();
        if (event.repeat) return;
        if (root.dataset.hdmi) {
          hideInput();
          select(rows.findIndex(row => row.key === selectedKey));
        } else if (pending?.waiting) {
          pending.waiting = false;
          status.textContent = "";
        } else if (settingsDialog.open) {
          backFromSettings();
        } else if (dialog.open) dialog.close();
        else dialog.showModal();
        break;
      case "ArrowUp":
      case "ArrowDown":
      case "ArrowLeft":
      case "ArrowRight": {
        if (settingsDialog.open) {
          if (!event.isComposing) moveInSettings(event, key);
          return;
        }
        event.preventDefault();
        if (root.dataset.hdmi || pending?.waiting) return;
        const forward = key === "ArrowDown" || key === "ArrowRight";
        if (dialog.open) {
          (forward ? exit : stay).focus();
        } else {
          const horizontal = themes[preferences.theme].horizontal;
          const shortcut = horizontal ? key === "ArrowUp" : key === "ArrowLeft" || key === "ArrowRight";
          if (shortcut) {
            if (!event.repeat) openSettings();
            return;
          }
          const index = rows.findIndex(row => row.key === selectedKey);
          const next = index + (forward ? 1 : -1);
          if (next >= 0 && next < rows.length) select(next, true);
        }
        break;
      }
      case "Done":
      case "Enter":
        if (event.isComposing || (key === "Done" && (!settingsDialog.open || settingsDialog.dataset.page !== "name"))) return;
        event.preventDefault();
        if (event.repeat || enterHeld) return;
        enterHeld = true;
        if (settingsDialog.open) {
          const active = document.activeElement;
          if (key === "Done" || active === owner) saveName.click();
          else active.click();
        } else if (!dialog.open) {
          if (document.activeElement === settings) openSettings();
          else activate();
        } else if (document.activeElement === exit) exitLauncher();
        else dialog.close();
        break;
    }
  }

  menu.addEventListener("click", event => {
    const index = Array.from(menu.children).indexOf(event.target);
    if (index < 0 || !visible || root.dataset.hdmi || dialog.open || settingsDialog.open || pending?.waiting) return;
    select(index, true);
    activate();
  });
  settings.addEventListener("click", openSettings);
  settingsBack.addEventListener("click", backFromSettings);
  settingsDialog.addEventListener("cancel", event => {
    event.preventDefault();
    backFromSettings();
  });
  themesControl.addEventListener("click", () => {
    const current = themeOptions.find(({ value }) => value === preferences.theme);
    showSettingsPage("themes", current.button);
  });
  editName.addEventListener("click", () => showSettingsPage("name", owner));
  saveName.addEventListener("click", () => {
    savePreference("name", cleanName(owner.value));
    showSettingsPage("preferences", editName);
  });
  for (const { key, button } of preferenceOptions) {
    if (key) button.addEventListener("click", () => changePreference(key, 1));
  }
  for (const { value, button } of themeOptions) {
    button.addEventListener("click", () => {
      savePreference("theme", value);
      closeSettings();
    });
  }
  stay.addEventListener("click", () => dialog.close());
  exit.addEventListener("click", exitLauncher);
  dialog.addEventListener("close", () => {
    select(rows.findIndex(row => row.key === selectedKey));
  });
  document.addEventListener("keydown", handleKey);
  document.addEventListener("keyup", event => {
    const key = keyOf(event);
    if (key === "Enter" || key === "Done") enterHeld = false;
  });
  document.addEventListener("visibilitychange", () => document.hidden ? hide() : show());
  window.addEventListener("blur", () => { enterHeld = false; });
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);

  const samplePorts = [{ type: "HDMI", number: 1 }, { type: "HDMI", number: 2 }];
  renderPreferences();
  favoriteCount.textContent = favorites.length + (favorites.length === 1 ? " favorite" : " favorites");
  setInputCount(demo ? samplePorts.length : null);
  drawMenu(demo ? favorites.concat(hdmiRows(samplePorts)) : favorites);
  show();
})();
