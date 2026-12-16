(() => {
  "use strict";

  const root = document.documentElement;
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

  function cleanName(value) {
    return value.trim().slice(0, 20).replace(/[\uD800-\uDBFF]$/, "").trimEnd();
  }

  function loadPreferences() {
    const result = { ...defaults };
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey));
      if (!stored || typeof stored !== "object" || Array.isArray(stored)) return result;
      if (typeof stored.theme === "string" && Object.hasOwn(themes, stored.theme)) result.theme = stored.theme;
      if (typeof stored.name === "string") result.name = cleanName(stored.name);
      for (const [key, values] of Object.entries(choices)) {
        if (values.has(stored[key])) result[key] = stored[key];
      }
    } catch {}
    return result;
  }

  let preferences = loadPreferences();
  let horizontal;
  root.dataset.theme = preferences.theme;
  if (window.Image && window.location.protocol !== "about:") {
    const preloadedArt = new window.Image();
    preloadedArt.src = "assets/themes/" + preferences.theme + ".jpg";
    preloadedArt.decode?.().catch(() => {});
  }

  const consoleNames = {};
  const visibleTiles = 8;
  const favorites = [
    { key: "youtube", label: "YouTube", detail: "TizenTube · SponsorBlock", id: "xvvl3S1TT1.TizenTubeStandalone" },
    { key: "hulu", label: "Hulu", ids: ["LBUAQX1exg.Hulu"] },
    { key: "netflix", label: "Netflix", ids: ["org.tizen.netflix-app"] },
    { key: "prime", label: "Prime Video", ids: ["org.tizen.primevideo"], aliases: ["amazon prime video"] },
    { key: "browser", label: "Browser", detail: "Web browser", ids: ["org.tizen.browser", "com.samsung.tv.knox-browser"],
      aliases: ["web browser", "internet", "samsung internet"] }
  ];
  const appsById = new Map();
  const appsByName = new Map();
  for (const row of favorites) {
    for (const id of row.ids || [row.id]) appsById.set(id, row);
    if (row.id) continue;
    appsByName.set(normalize(row.label), row.key);
    for (const alias of row.aliases || []) appsByName.set(alias, row.key);
  }

  const appInitials = new Set();
  for (const name of appsByName.keys()) {
    appInitials.add(name[0]);
    appInitials.add(name[0].toUpperCase());
  }

  const preview = window.location.search === "?demo" || window.location.href === "about:srcdoc";
  const device = preview && ["http:", "https:", "about:"].includes(window.location.protocol) ? undefined : window.tizen;
  const demo = preview && !device;
  const profile = window.yktvProfile;
  const home = document.getElementById("home");
  const clockSection = document.getElementById("clock");
  const welcomeSection = document.getElementById("welcome");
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
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const remoteKeys = { 13: "Enter", 37: "ArrowLeft", 38: "ArrowUp", 39: "ArrowRight", 40: "ArrowDown", 10009: "Back", 65376: "Done" };

  const focusKey = "yktv.focus";
  const checkingApps = "Checking installed apps. Press OK to retry or use Samsung Home.";
  const checkingInputs = "Checking HDMI inputs. Press OK to retry or use Connected Devices.";
  const inputFallback = "For HDMI, press Home and open Connected Devices.";
  const busy = "The TV is still responding. Try again in a moment.";
  const unsaved = "Changes apply for this session. Settings could not be saved.";
  let preferencesUnsaved = false;
  let rememberedKey = "";
  try {
    rememberedKey = device ? window.localStorage.getItem(focusKey) : "";
  } catch {}

  let rows = favorites;
  let selectedButton = null;
  let selectedIndex = Math.max(0, favorites.findIndex(row => row.key === rememberedKey));
  let selectedKey = favorites[selectedIndex].key;
  let restoreInput = /^hdmi-[1-9][0-9]*$/.test(rememberedKey) ? rememberedKey : "";
  let statusText = "";
  let detailText = "";
  let hdmiKey = "";
  let enterHeld = false;
  let pending = null;
  let visible = null;

  function setStatus(text) {
    if (statusText === text) return;
    statusText = text;
    status.textContent = text;
    if (text) home.dataset.status = "true";
    else delete home.dataset.status;
  }

  function savePreference(key, value) {
    preferences = { ...preferences, [key]: value };
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(preferences));
      preferencesUnsaved = false;
      if (statusText === unsaved) setStatus("");
    } catch {
      preferencesUnsaved = true;
    }
    renderPreferences();
    tick(visible);
  }

  function renderPreferences() {
    horizontal = themes[preferences.theme].horizontal;
    if (root.dataset.theme !== preferences.theme) root.dataset.theme = preferences.theme;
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
    if (!visible || hdmiKey || pending?.waiting || dialog.open || settingsDialog.open) return;
    settingsDialog.showModal();
    showSettingsPage("preferences", themesControl);
  }

  function closeSettings() {
    settingsDialog.close();
    owner.value = preferences.name;
    select(selectedIndex);
    if (preferencesUnsaved) setStatus(unsaved);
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
    if (/^[a-z0-9]+(?: [a-z0-9]+)*$/i.test(name)) return name.toLowerCase();
    return name.replace(/[™®©]/g, "").normalize("NFKC").trim().toLowerCase().replace(/[\s-]+/g, " ");
  }

  function resolveApps(apps) {
    const targets = new Map();
    for (const app of apps) {
      const id = app?.id;
      const row = appsById.get(id);
      if (!row || app.show === false) continue;
      const previous = targets.get(row.key);
      if (!previous || (row.ids && row.ids.indexOf(id) < row.ids.indexOf(previous))) targets.set(row.key, id);
    }
    if (favorites.every(row => row.id || targets.has(row.key))) return targets;

    const matches = new Map();
    for (const app of apps) {
      const name = app?.name;
      if (typeof name !== "string" || !name) continue;
      const first = name[0];
      if (first >= "!" && first <= "~" && !appInitials.has(first)) continue;
      const key = appsByName.get(normalize(name));
      if (!key || targets.has(key) || app.show === false) continue;
      const id = app.id;
      if (typeof id !== "string" || !/^\S+$/.test(id) || id === "YKTVLaunch.YKTV") continue;
      const previous = matches.get(key);
      matches.set(key, previous === undefined || previous === id ? id : null);
    }
    for (const [key, id] of matches) {
      if (id) targets.set(key, id);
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

  function cleanDeviceName(value) {
    if (typeof value !== "string") return "";
    const name = value.trim();
    return name && !/^hdmi\s*\d*$/i.test(name) ? name : "";
  }

  function hdmiRows(connected) {
    const ports = new Map();
    for (let i = 0; i < connected.length; i++) {
      const source = connected[i];
      if (source?.type !== "HDMI") continue;
      const port = source.number;
      if (!Number.isInteger(port) || port < 1) continue;
      const portLabel = "HDMI " + port;
      const previous = ports.get(port);
      if (previous && previous.label !== portLabel) continue;
      const title = cleanDeviceName(consoleNames[port]) || cleanDeviceName(source.deviceName) ||
        cleanDeviceName(source.name) || cleanDeviceName(source.label) || cleanDeviceName(source.title);
      if (!title && previous) continue;
      ports.set(port, {
        key: "hdmi-" + port,
        label: title || portLabel,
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
    const prev = selectedButton;
    const canFocus = visible && !dialog.open && !settingsDialog.open && !hdmiKey;
    if (prev !== button) button.tabIndex = 0;
    if (canFocus && document.activeElement !== button) button.focus({ preventScroll: true });

    if (selectedKey !== row.key && statusText) setStatus("");
    selectedIndex = index;
    selectedKey = row.key;
    const detail = row.detail || "";
    if (detailText !== detail) {
      detailText = detail;
      selectionDetail.textContent = detail;
    }
    if (prev !== button) {
      if (prev) {
        prev.tabIndex = -1;
        prev.removeAttribute("aria-current");
      }
      selectedButton = button;
      button.setAttribute("aria-current", "true");
    }
    if (canFocus && rows.length > visibleTiles) {
      button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function createMenuButton(row) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = row.label;
    button.dataset.brand = row.source ? "hdmi" : row.key;
    button.dataset.detail = row.detail || "";
    if (row.key === "youtube") button.setAttribute("aria-label", "YouTube via TizenTube");
    button.tabIndex = -1;
    return button;
  }

  function updateInputButtons(nextRows) {
    const start = favorites.length;
    const toInsert = new Map();
    for (let i = start; i < nextRows.length; i++) toInsert.set(nextRows[i].key, nextRows[i]);
    const disconnected = pending && pending.key.startsWith("hdmi-") && !toInsert.has(pending.key);
    const lostVideo = hdmiKey && !toInsert.has(hdmiKey);
    const reportDisconnect = lostVideo || (disconnected && pending.waiting);
    if (lostVideo) hideInput();
    if (disconnected) clearPending();

    for (let i = menu.children.length - 1; i >= start; i--) {
      const previous = rows[i];
      const row = toInsert.get(previous.key);
      const button = menu.children[i];
      if (!row) {
        menu.removeChild(button);
        continue;
      }
      toInsert.delete(row.key);
      if (row.label !== previous.label) button.textContent = row.label;
      if (row.detail !== previous.detail) button.dataset.detail = row.detail || "";
    }

    for (let i = start; i < nextRows.length && toInsert.size; i++) {
      const row = nextRows[i];
      if (!toInsert.delete(row.key)) continue;
      menu.insertBefore(createMenuButton(row), menu.children[i] || null);
    }
    return reportDisconnect;
  }

  function drawMenu(nextRows, preferredKey = selectedKey) {
    const childCount = menu.children.length;
    let changed = childCount !== nextRows.length;
    for (let i = favorites.length; !changed && i < nextRows.length; i++) {
      const previous = rows[i];
      const next = nextRows[i];
      changed = next.key !== previous.key || next.label !== previous.label || next.detail !== previous.detail;
    }
    if (!changed && preferredKey === selectedKey) {
      rows = nextRows;
      return;
    }

    const previousIndex = selectedIndex;
    let reportDisconnect = false;
    if (!childCount) {
      for (const row of nextRows) menu.insertBefore(createMenuButton(row), null);
    } else if (changed) {
      reportDisconnect = updateInputButtons(nextRows);
    }
    rows = nextRows;

    const index = rows[previousIndex]?.key === preferredKey
      ? previousIndex
      : rows.findIndex(row => row.key === preferredKey);
    select(index < 0 ? Math.min(previousIndex, rows.length - 1) : index);
    if (reportDisconnect) setStatus("HDMI input disconnected.");
  }

  function clearPending() {
    if (pending) window.clearTimeout(pending.timeout);
    if (statusText === busy) setStatus("");
    pending = null;
  }

  function request(opening, fallback, run) {
    const action = { key: selectedKey, waiting: true };
    pending = action;
    setStatus(opening);
    const finish = () => {
      if (pending !== action) return false;
      clearPending();
      return action.waiting;
    };
    const fail = () => {
      if (finish()) setStatus(fallback);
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
      setStatus("Exit is available on the TV.");
      return;
    }
    rememberFocus();
    clearPending();
    request("Exiting launcher…", "Press Home to leave the launcher.", () => {
      device.application.getCurrentApplication().exit();
    });
  }

  function hideInput() {
    if (hdmiKey) {
      hdmiKey = "";
      delete root.dataset.hdmi;
      if (visible) tick(visible);
    }
    try {
      device.tvwindow.hide(() => {}, () => {}, "MAIN");
    } catch {}
  }

  function showInput(row, fallback) {
    setStatus("");
    const video = device.tvwindow;
    if (typeof video.show !== "function" || typeof video.hide !== "function") return;
    const view = visible;
    request("Displaying " + row.portLabel + "…", fallback, (fail, finish) => {
      profile?.start("display");
      video.show(() => {
        if (finish()) {
          profile?.end("display");
          hdmiKey = row.key;
          root.dataset.hdmi = row.key;
          window.clearTimeout(view.clock);
          setStatus("");
        } else if (visible === view && !pending && !hdmiKey) {
          hideInput();
        }
      }, fail, ["0%", "0%", "100%", "100%"], "MAIN", "BEHIND");
    });
  }

  function activate() {
    if (!visible || hdmiKey || pending?.waiting) return;
    if (pending) {
      setStatus(busy);
      return;
    }
    const row = rows[selectedIndex];
    if (!device) {
      setStatus("Preview selected " + row.label + ".");
      return;
    }

    restoreInput = "";
    rememberFocus();
    if (row.source) {
      if (!visible.sourcesReady) {
        setStatus(checkingInputs);
        return;
      }
      const fallback = "Press Source or choose " + row.portLabel + " under Connected Devices on Home.";
      request("Switching to " + row.label + "…", fallback, (fail, finish) => {
        profile?.start("switch");
        device.tvwindow.setSource(row.source, () => {
          if (finish()) {
            profile?.end("switch");
            showInput(row, fallback);
          }
        }, fail);
      });
      return;
    }

    const discovered = visible.appIds?.get(row.key);
    if (row.id && !discovered && installedId(row.id) === false) {
      setStatus("TizenTube Standalone was not found on this TV.");
      return;
    }
    const id = discovered || row.id || row.ids.find(installedId);
    if (!id) {
      if (visible.appIds === undefined) setStatus(checkingApps);
      else if (visible.appIds === null) setStatus("App list unavailable. Open " + row.label + " from Samsung Home.");
      else setStatus(row.label + " was unavailable. Open it from Samsung Home.");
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

  function showText(element, value) {
    if (element.textContent !== value) element.textContent = value;
    if (element.hidden !== !value) element.hidden = !value;
  }

  function renderHome(now) {
    const hour = now.getHours();
    const period = hour < 5 || hour >= 21 ? "night" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    if (root.dataset.period !== period) root.dataset.period = period;
    const salutation = period === "night" ? "Good evening" : "Good " + period;
    showText(greeting, preferences.greeting === "off" ? "" : (preferences.greeting === "welcome" ? "Welcome back" : salutation) +
      (preferences.name ? ", " + preferences.name : ""));

    let clock = "";
    if (preferences.clock !== "off") {
      const minutes = String(now.getMinutes()).padStart(2, "0");
      clock = preferences.clock === "24"
        ? String(hour).padStart(2, "0") + ":" + minutes
        : (hour % 12 || 12) + ":" + minutes + (hour < 12 ? " AM" : " PM");
    }
    showText(time, clock);
    showText(date, preferences.date ? weekdays[now.getDay()] + ", " + months[now.getMonth()] + " " + now.getDate() : "");
    if (summary.hidden !== !preferences.summary) summary.hidden = !preferences.summary;
    const hideClock = time.hidden && date.hidden;
    if (clockSection.hidden !== hideClock) clockSection.hidden = hideClock;
    const hideWelcome = greeting.hidden && summary.hidden;
    if (welcomeSection.hidden !== hideWelcome) welcomeSection.hidden = hideWelcome;
  }

  function setInputCount(count) {
    showText(inputCount, count === null ? "" : count + (count === 1 ? " HDMI input" : " HDMI inputs"));
  }

  function tick(view) {
    if (!view || visible !== view || hdmiKey) return;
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
    profile?.start("menu");
    const view = { clock: null, listener: null, sourcesReady: false };
    visible = view;
    setStatus("");
    if (device) setInputCount(null);
    tick(view);
    if (device) discover(view);
    if (!menu.children.length) drawMenu(favorites);
    else if (!view.sourcesReady || document.activeElement !== selectedButton) select(selectedIndex);
    profile?.end("menu");
  }

  function discover(view) {
    const updateApps = apps => {
      if (visible !== view) return;
      view.appIds = Array.isArray(apps) ? resolveApps(apps) : null;
      profile?.end("apps", view.appIds !== null);
      if (statusText === checkingApps) setStatus("");
    };
    profile?.start("apps");
    try {
      device.application.getAppsInfo(updateApps, () => updateApps(null));
    } catch {
      updateApps(null);
    }

    const updateSources = info => {
      if (visible !== view) return;
      view.sourcesReady = true;
      const connected = info?.connected;
      const inputs = Array.isArray(connected) ? hdmiRows(connected) : null;
      const count = inputs?.length ?? null;
      if (statusText === checkingInputs || (inputs && statusText === inputFallback)) setStatus("");
      setInputCount(count);
      drawMenu(inputs ? favorites.concat(inputs) : favorites, restoreInput || selectedKey);
      profile?.end("inputs", inputs !== null);
      restoreInput = "";
      if (!inputs && !statusText) setStatus(inputFallback);
    };
    profile?.start("inputs");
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
    if (hdmiKey) hideInput();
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
        if (hdmiKey) {
          hideInput();
          select(selectedIndex);
        } else if (pending?.waiting) {
          pending.waiting = false;
          setStatus("");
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
        if (hdmiKey || pending?.waiting) return;
        const forward = key === "ArrowDown" || key === "ArrowRight";
        if (dialog.open) {
          (forward ? exit : stay).focus();
        } else {
          const shortcut = horizontal ? key === "ArrowUp" : key === "ArrowLeft" || key === "ArrowRight";
          if (shortcut) {
            if (!event.repeat) openSettings();
            return;
          }
          const next = selectedIndex + (forward ? 1 : -1);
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
    if (index < 0 || !visible || hdmiKey || dialog.open || settingsDialog.open || pending?.waiting) return;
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
    select(selectedIndex);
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
  if (demo) drawMenu(favorites.concat(hdmiRows(samplePorts)));
  show();
  if (!menu.children.length) drawMenu(favorites);
})();
