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

  function loadPreferences(rememberedKey) {
    const result = { ...defaults };
    let previous = favoritesByKey.has(rememberedKey) || /^hdmi-[1-9][0-9]*$/.test(rememberedKey);
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey));
      if (stored && typeof stored === "object" && !Array.isArray(stored)) {
        if (typeof stored.theme === "string" && Object.hasOwn(themes, stored.theme)) {
          result.theme = stored.theme;
          previous = true;
        }
        if (typeof stored.name === "string") {
          result.name = cleanName(stored.name);
          previous = true;
        }
        for (const [key, values] of Object.entries(choices)) {
          if (values.has(stored[key])) {
            result[key] = stored[key];
            previous = true;
          }
        }
        if (Object.hasOwn(stored, "home")) result.home = readHome(stored.home);
      }
    } catch {}
    if (!result.home && previous) result.home = { apps: favorites.map(row => row.key), inputs: true };
    return result;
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
  const popular = new Set([
    "youtube", "youtube tv", "netflix", "hulu", "prime video", "amazon prime video", "disney+", "disney plus",
    "spotify", "twitch", "apple tv", "apple tv+", "hbo max", "max", "plex", "peacock", "paramount+", "tubi", "pluto tv"
  ]);
  const favoritesByKey = new Map(favorites.map(row => [row.key, row]));
  const appsById = new Map();
  const appsByName = new Map();
  for (const row of favorites) {
    for (const id of row.ids || [row.id]) appsById.set(id, row);
    if (row.id) continue;
    appsByName.set(normalize(row.label), row.key);
    for (const alias of row.aliases || []) appsByName.set(alias, row.key);
  }

  const demo = window.location.search === "?demo" || window.location.href === "about:srcdoc";
  const device = demo ? undefined : window.tizen;
  const storeApps = window.yktvCatalog || [];
  const storeAppsById = new Map(storeApps.map(app => [app.id, app]));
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
  const manageApps = document.getElementById("manage-apps");
  const appCount = document.getElementById("app-count");
  const finishApps = document.getElementById("finish-apps");
  const pickerCount = document.getElementById("picker-count");
  const getApps = document.getElementById("get-apps");
  const pickerInputs = document.getElementById("picker-inputs");
  const pickerStatus = document.getElementById("picker-status");
  const appList = document.getElementById("app-list");
  const editName = document.getElementById("edit-name");
  const owner = document.getElementById("owner");
  const saveName = document.getElementById("save-name");
  const themeValue = document.getElementById("theme-value");
  const nameValue = document.getElementById("name-value");
  const themeOptions = Object.keys(themes).map(value => ({ value, button: document.getElementById("theme-" + value) }));
  const preferenceOptions = [
    { button: themesControl },
    { button: manageApps },
    { button: document.getElementById("greeting-mode"), key: "greeting", label: document.getElementById("greeting-value") },
    { button: editName },
    { button: document.getElementById("clock-mode"), key: "clock", label: document.getElementById("clock-value") },
    { button: document.getElementById("show-date"), key: "date", label: document.getElementById("date-value") },
    { button: document.getElementById("show-summary"), key: "summary", label: document.getElementById("summary-value") }
  ];
  const settingsPages = {
    preferences: { section: document.getElementById("preferences"), title: "Settings", hint: "Use Up and Down to browse. Press OK to choose." },
    store: { section: document.getElementById("store"), title: "YKTV Store", hint: "Use the arrows to browse. Press OK to choose." },
    "store-app": { section: document.getElementById("store-app"), hint: "" },
    "store-more": { section: document.getElementById("store-more"), title: "More options", hint: "" },
    apps: { section: document.getElementById("app-picker"), title: "Manage apps", hint: "↑ ↓ Browse  ·  OK Add or remove  ·  ← Get apps  ·  → Finish" },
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

  let preferences = loadPreferences(rememberedKey);
  let horizontal;
  root.dataset.theme = preferences.theme;
  if (window.Image && window.location.protocol !== "about:") {
    const preloadedArt = new window.Image();
    preloadedArt.src = "assets/themes/" + preferences.theme + ".jpg";
    preloadedArt.decode?.().catch(() => {});
  }

  const emptyHome = { apps: [], inputs: false };
  const addApps = { key: "add-apps", label: "Add apps", detail: "Choose what appears on Home" };
  let picker = null;
  let sources = null;
  let rows = [];
  let selectedButton = null;
  let selectedIndex = 0;
  let selectedKey = rememberedKey || "";
  let restoreInput = preferences.home?.inputs && /^hdmi-[1-9][0-9]*$/.test(rememberedKey) ? rememberedKey : "";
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
    if (preferences.home) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(preferences));
        preferencesUnsaved = false;
        if (statusText === unsaved) setStatus("");
      } catch {
        preferencesUnsaved = true;
      }
    }
    renderPreferences();
    tick(visible);
  }

  function renderPreferences() {
    horizontal = themes[preferences.theme].horizontal;
    if (root.dataset.theme !== preferences.theme) root.dataset.theme = preferences.theme;
    themeValue.textContent = themes[preferences.theme].label;
    appCount.textContent = countApps(preferences.home?.apps.length || 0);
    nameValue.textContent = preferences.name || "None";
    for (const { key, label } of preferenceOptions) {
      if (key) label.textContent = choices[key].get(preferences[key]);
    }
    for (const { value, button } of themeOptions) {
      button.setAttribute("aria-pressed", String(value === preferences.theme));
    }
    const page = settingsPages[settingsDialog.dataset.page];
    if (page && !settingsDialog.dataset.page.startsWith("store")) setSettingsNote(page.hint);
  }

  function setSettingsNote(message) {
    settingsNote.textContent = preferencesUnsaved ? unsaved : message;
  }

  function showSettingsPage(page, focus) {
    settingsDialog.dataset.page = page;
    for (const [key, { section }] of Object.entries(settingsPages)) section.hidden = key !== page;
    const { title, hint } = settingsPages[page];
    settingsHeading.textContent = page === "apps" && picker.setup ? "Choose your apps" :
      page === "store-app" ? picker.storeEntry.label : title;
    settingsBack.hidden = page === "apps" && picker.setup;
    finishApps.hidden = page !== "apps";
    setSettingsNote(hint);
    owner.value = preferences.name;
    focus.focus();
  }

  function openSettings() {
    if (!visible || hdmiKey || pending?.waiting || dialog.open || settingsDialog.open) return;
    settingsDialog.showModal();
    showSettingsPage("preferences", themesControl);
  }

  function closeSettings() {
    visible.manageAppsKey = undefined;
    settingsDialog.close();
    owner.value = preferences.name;
    select(selectedIndex);
    if (preferencesUnsaved) setStatus(unsaved);
  }

  function backFromSettings() {
    switch (settingsDialog.dataset.page) {
      case "store":
        showPicker(getApps);
        break;
      case "store-app":
      case "store-more": {
        const fromMore = settingsDialog.dataset.page === "store-more";
        picker.returnFromTvStore = false;
        cancelStoreAction();
        showStore(fromMore ? storeMore : undefined);
        break;
      }
      case "apps":
        finishPicker(true);
        break;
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
      case "store":
      case "store-app":
      case "store-more":
        event.preventDefault();
        moveInStore(active, key, offset);
        break;
      case "apps":
        event.preventDefault();
        moveInPicker(active, key);
        break;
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

  function validAppId(id) {
    return typeof id === "string" && /^[^\s\u0000-\u001f\u007f]+$/.test(id) && id !== "YKTVLaunch.YKTV" && id !== "YKTVProf02.Profile";
  }

  function isVisibleApp(app) {
    return app.show !== false && app.enabled !== false && app.disabled !== true;
  }

  function appLabel(name) {
    return typeof name === "string" ? name.replace(/[\u0000-\u001f\u007f]/g, " ").trim() : "";
  }

  function refKey(ref) {
    return typeof ref === "string" ? ref : "app:" + ref.id;
  }

  function readHome(value) {
    const apps = [];
    const seen = new Set();
    if (Array.isArray(value?.apps)) {
      for (const ref of value.apps) {
        const known = favoritesByKey.has(ref);
        const label = known ? "" : appLabel(ref?.label);
        if (!known && (!label || !validAppId(ref?.id))) continue;
        const key = refKey(ref);
        if (seen.has(key)) continue;
        seen.add(key);
        apps.push(known ? ref : { id: ref.id, label });
      }
    }
    return { apps, inputs: value?.inputs === true };
  }

  function readCatalog(info) {
    const apps = new Map();
    const hidden = new Set();
    for (const app of info) {
      if (!validAppId(app?.id)) continue;
      if (!isVisibleApp(app)) hidden.add(app.id);
      else if (!apps.get(app.id)) apps.set(app.id, appLabel(app.name));
    }
    for (const id of hidden) apps.delete(id);

    const targets = new Map();
    for (const row of favorites) {
      const id = row.id ? (apps.has(row.id) ? row.id : undefined) : row.ids.find(id => apps.has(id));
      if (id) targets.set(row.key, id);
    }

    const matches = new Map();
    for (const [id, label] of apps) {
      if (!label || appsById.has(id)) continue;
      const key = appsByName.get(normalize(label));
      if (!key || targets.has(key)) continue;
      matches.set(key, matches.has(key) ? null : id);
    }
    for (const [key, id] of matches) {
      if (id) targets.set(key, id);
    }
    return { apps, targets, hidden };
  }

  function appRows(refs) {
    const counts = new Map();
    const result = refs.map(ref => {
      const favorite = typeof ref === "string" ? favoritesByKey.get(ref) : appsById.get(ref.id);
      const offer = storeAppsById.get(ref.id);
      const row = {
        ...favorite, key: refKey(ref), brand: favorite?.key || (offer ? "community" : "app"), exactId: ref.id,
        icon: offer?.icon, label: offer?.label || favorite?.label || visible.catalog?.apps.get(ref.id) || ref.label
      };
      counts.set(row.label, (counts.get(row.label) || 0) + 1);
      return row;
    });
    for (const row of result) {
      if (counts.get(row.label) <= 1) continue;
      if (row.exactId) row.detail = row.exactId;
      else if (row.brand === "youtube") row.label = "TizenTube";
    }
    return result;
  }

  function countApps(count) {
    return count + (count === 1 ? " app" : " apps");
  }

  function renderPickerSummary() {
    const count = picker.home.apps.length;
    const total = appList.children.length;
    showText(pickerCount, total ? count + " of " + total + " selected" : "0 apps selected");
    const label = picker.setup && !count && !picker.home.inputs ? "Skip" : "Done";
    if (finishApps.textContent !== label) finishApps.textContent = label;
  }

  function focusPicker(button) {
    if (button.parentNode === appList) picker.row = button;
    if (document.activeElement === button) return;
    button.focus({ preventScroll: true });
    if (button.parentNode === appList) button.scrollIntoView({ block: "nearest" });
  }

  function setButtonIcon(button, row) {
    button.dataset.brand = row.source ? "hdmi" : row.brand || row.key;
    if (row.icon) button.style.setProperty("--app-icon", 'url("' + row.icon + '")');
    if (row.brand === "app") button.dataset.initial = Array.from(row.label)[0].toUpperCase();
  }

  function renderPicker(preferredKey) {
    if (!picker) return;
    const catalog = visible.catalog;
    if (catalog && picker.renderedCatalog === catalog && picker.renderedApps === picker.home.apps) {
      renderPickerStatus();
      return;
    }
    picker.renderedCatalog = catalog;
    picker.renderedApps = picker.home.apps;
    const refs = [...picker.home.apps];
    const covered = new Set(refs.map(shortcutId));
    for (const [id, row] of appsById) {
      if (covered.has(id)) continue;
      if (catalog?.apps.has(id) || (catalog === null && !refs.includes(row.key) && installedId(id))) {
        refs.push({ id, label: row.label });
      }
    }
    const familiar = [];
    const extra = [];
    for (const [id, installedLabel] of catalog?.apps || []) {
      const label = storeAppsById.get(id)?.label || installedLabel;
      if (!label || appsById.has(id) || covered.has(id)) continue;
      const group = storeAppsById.has(id) || popular.has(normalize(label)) ? familiar : extra;
      group.push({ id, label });
    }
    const byName = (a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id);
    refs.push(...familiar.sort(byName), ...extra.sort(byName));
    const focused = document.activeElement?.parentNode === appList;
    const key = preferredKey || visible.manageAppsKey || (focused ? document.activeElement : picker.row)?.dataset.key;
    if (catalog !== undefined) visible.manageAppsKey = undefined;
    picker.row = null;
    while (appList.children.length) appList.removeChild(appList.children[0]);
    for (const [index, row] of appRows(refs).entries()) {
      const ref = refs[index];
      const missing = catalog && !(row.exactId ? catalog.apps.has(row.exactId) : catalog.targets.has(row.key));
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.key = row.key;
      if (row.key === key) picker.row = button;
      button.setAttribute("aria-pressed", String(index < picker.home.apps.length));
      setButtonIcon(button, row);
      const name = document.createElement("span");
      name.textContent = row.brand === "youtube" ? "TizenTube Standalone" : row.label;
      button.insertBefore(name, null);
      let detail = row.brand === "youtube" ? "YouTube · SponsorBlock" : row.detail || "";
      if (missing) detail += (detail ? " · " : "") + "Not found on TV";
      if (detail) {
        const note = document.createElement("small");
        note.textContent = detail;
        button.insertBefore(note, null);
      }
      button.setAttribute("aria-label", name.textContent + (detail ? ", " + detail : ""));
      button.addEventListener("click", () => {
        visible.manageAppsKey = undefined;
        const apps = picker.home.apps.slice();
        const selected = apps.findIndex(app => refKey(app) === row.key);
        if (selected < 0) apps.push(ref);
        else apps.splice(selected, 1);
        picker.home = { ...picker.home, apps };
        button.setAttribute("aria-pressed", String(selected < 0));
        focusPicker(button);
        renderPickerSummary();
      });
      appList.insertBefore(button, null);
    }
    if (!picker.row && favoritesByKey.has(key)) {
      const id = catalog?.targets.get(key);
      const index = refs.findIndex(ref => id ? ref.id === id : appsById.get(ref.id)?.key === key);
      picker.row = appList.children[index];
    }
    picker.row ||= appList.children[0];
    pickerInputs.setAttribute("aria-pressed", String(picker.home.inputs));
    renderPickerSummary();
    if (focused) focusPicker(picker.row || getApps);
    renderPickerStatus();
  }

  function renderPickerStatus() {
    if (!picker) return;
    const count = sources?.length;
    pickerInputs.textContent = "Show HDMI inputs" + (count === undefined ? "" : " (" + count + " connected)");
    let message = "App list unavailable. To retry, choose Get apps, then More options.";
    if (demo) message = "This preview uses simulated apps and HDMI inputs.";
    else if (visible.catalog) message = appList.children.length
      ? "Removing a shortcut keeps the app on your TV."
      : "No apps found. Choose Get apps to open the YKTV Store.";
    else if (visible.catalog === undefined && !visible.appListTimedOut) message = "Checking installed apps… You can finish anytime.";
    showText(pickerStatus, message);
    if (settingsDialog.dataset.page === "apps" && !preferencesUnsaved) {
      setSettingsNote(appList.children.length ? settingsPages.apps.hint : "Press OK to choose or Back to finish.");
    }
  }

  const storeList = document.getElementById("store-list");
  const storeMore = document.getElementById("store-more-button");
  const storeDetail = document.getElementById("store-app-detail");
  const storeInstall = document.getElementById("store-install");
  const storeInstalled = document.getElementById("store-installed");
  const storeCode = document.getElementById("store-code");
  const storeInstallerName = document.getElementById("store-installer-name");
  const tvGuide = document.getElementById("store-tv-guide");
  const phoneGuide = document.getElementById("store-phone-guide");
  const getOnTv = document.getElementById("get-on-tv");
  const storeShortcut = document.getElementById("store-shortcut");
  const storeDone = document.getElementById("store-done");
  const checkInstall = document.getElementById("check-install");
  const communityApps = document.getElementById("community-apps");
  const refreshApps = document.getElementById("refresh-apps");
  const communityStoreId = "A2STVStore.Store";
  let storeAction = null;

  const storeTiles = storeApps.map(app => {
    const button = document.createElement("button");
    button.type = "button";
    const badge = document.createElement("img");
    badge.className = "store-badge";
    badge.alt = "";
    badge.src = app.icon;
    const name = document.createElement("span");
    name.className = "store-label";
    name.textContent = app.label;
    const detail = document.createElement("span");
    detail.className = "store-description";
    detail.textContent = app.detail;
    const status = document.createElement("span");
    status.className = "store-tile-status";
    button.insertBefore(badge, null);
    button.insertBefore(name, null);
    button.insertBefore(detail, null);
    button.insertBefore(status, null);
    button.addEventListener("click", () => {
      picker.storeEntry = app;
      showStoreApp();
    });
    storeList.insertBefore(button, null);
    return { app, button, status };
  });
  document.getElementById("store-empty").hidden = storeTiles.length > 0;

  function shortcutId(ref) {
    return typeof ref === "string" ? visible.catalog?.targets.get(ref) || favoritesByKey.get(ref).id : ref.id;
  }

  function hasShortcut(app) {
    return picker.home.apps.some(ref => shortcutId(ref) === app.id);
  }

  function renderStoreList() {
    const catalog = visible.catalog;
    for (const { app, status } of storeTiles) {
      let label = "";
      if (catalog?.hidden.has(app.id)) label = "Hidden or disabled";
      else if (catalog?.apps.has(app.id)) label = hasShortcut(app) ? "On Home" : "On TV";
      else if (catalog && hasShortcut(app)) label = "Missing from TV";
      showText(status, label);
    }
  }

  function showStore(focus) {
    renderStoreList();
    showSettingsPage("store", focus || storeTiles.find(tile => tile.app === picker.storeEntry)?.button ||
      storeTiles[0]?.button || storeMore);
  }

  function renderStoreApp(focusAction = false) {
    const app = picker.storeEntry;
    const installed = !!visible.catalog?.apps.has(app.id);
    const pinned = hasShortcut(app);
    const active = document.activeElement;
    const disabled = !!visible.catalog?.hidden.has(app.id);
    storeInstall.hidden = installed || disabled;
    getOnTv.hidden = storeInstall.hidden || !visible.catalog?.apps.has(communityStoreId) ||
      !device?.application?.launchAppControl || !device.ApplicationControl || !device.ApplicationControlData;
    tvGuide.hidden = getOnTv.hidden;
    phoneGuide.hidden = !getOnTv.hidden;
    checkInstall.hidden = installed;
    storeShortcut.hidden = !installed && !pinned;
    storeShortcut.textContent = pinned ? "Remove from Home" : "Add to Home";
    storeDone.hidden = !installed || !pinned;
    let status = "";
    if (installed) status = pinned ? "On Home. Removing the shortcut keeps the app installed." : "On your TV. Add a shortcut to open it from Home.";
    else if (disabled) status = "This app is hidden or disabled. Enable it on your TV and check again.";
    else if (pinned && visible.catalog) status = "The shortcut is saved, but this app is missing from your TV.";
    showText(storeInstalled, status);
    const actions = [getOnTv, checkInstall, storeDone, storeShortcut];
    if (focusAction || (actions.includes(active) && active.hidden)) actions.find(button => !button.hidden).focus();
  }

  storeCode.addEventListener("load", () => {
    if (storeCode.currentSrc === storeCode.src) storeCode.style.visibility = "visible";
  });
  storeCode.addEventListener("error", () => {
    if (picker && settingsDialog.dataset.page === "store-app" && !storeInstall.hidden) {
      setSettingsNote("Code unavailable. Look for " + picker.storeEntry.name + " in Apps2Samsung.");
    }
  });

  function showStoreApp() {
    const app = picker.storeEntry;
    showSettingsPage("store-app", settingsBack);
    storeDetail.textContent = app.detail;
    storeInstallerName.textContent = app.name;
    document.getElementById("store-tv-name").textContent = app.name;
    storeCode.style.visibility = "hidden";
    storeCode.src = app.code;
    storeCode.alt = "QR code for " + app.label + " in Apps2Samsung";
    checkInstall.textContent = demo ? "Simulate install" : "Check installation";
    renderStoreApp(true);
    if (picker.returnFromTvStore && !checkInstall.hidden) checkInstall.focus();
    picker.returnFromTvStore = false;
    if (demo && !storeInstall.hidden) setSettingsNote("The button simulates installation. Scanning opens the real installer.");
  }

  function showStoreMore() {
    const returning = picker.returnFromTvStore;
    picker.returnFromTvStore = false;
    showSettingsPage("store-more", returning ? refreshApps : communityApps);
    if (returning) setSettingsNote("Refresh installed apps to find the apps you installed.");
  }

  function moveInStore(active, key, offset) {
    const page = settingsDialog.dataset.page;
    if (page !== "store") {
      const controls = page === "store-app" ? [getOnTv, checkInstall, storeShortcut, storeDone] : [communityApps, refreshApps];
      const buttons = [settingsBack, ...controls.filter(button => !button.hidden)];
      buttons[Math.max(0, buttons.indexOf(active) + offset)]?.focus();
      return;
    }

    const buttons = storeTiles.map(tile => tile.button);
    const index = buttons.indexOf(active);
    const columns = 3;
    if (active === settingsBack && offset > 0) {
      (buttons[0] || storeMore).focus();
    } else if (active === storeMore && offset < 0) {
      (buttons.at(-1) || settingsBack).focus();
    } else if (index >= 0) {
      if (key === "ArrowDown") (buttons[index + columns] || storeMore).focus();
      else if (key === "ArrowUp") (buttons[index - columns] || settingsBack).focus();
      else if (Math.floor(index / columns) === Math.floor((index + offset) / columns)) {
        buttons[index + offset]?.focus();
      }
    }
  }

  function cancelStoreAction() {
    const action = storeAction;
    storeAction = null;
    action?.cancel?.();
  }

  function beginStoreAction(message) {
    if (storeAction) return null;
    const action = {};
    storeAction = action;
    setSettingsNote(message);
    return action;
  }

  function finishStoreAction(action, message) {
    if (storeAction !== action) return false;
    cancelStoreAction();
    setSettingsNote(message);
    return true;
  }

  function openCommunityStore(app) {
    if (!device) {
      setSettingsNote(demo ? "Preview only. On the TV, this opens an installed TV-Store." : "TV-Store can be opened on the TV.");
      return;
    }
    if (storeAction) return;
    const catalog = visible.catalog;
    if (!(catalog ? catalog.apps.has(communityStoreId) : installedId(communityStoreId))) {
      setSettingsNote("TV-Store is unavailable. Scan to get it, then refresh installed apps.");
      return;
    }

    if (picker.home !== emptyHome) saveHome();
    const action = beginStoreAction("Opening TV-Store…");
    picker.returnFromTvStore = true;
    const source = app ? getOnTv : communityApps;
    const next = app ? checkInstall : refreshApps;
    const opened = () => {
      if (finishStoreAction(action, "After installing, return here and choose " + next.textContent + ".") &&
          document.activeElement === source) next.focus();
    };
    const fail = () => {
      if (finishStoreAction(action, "TV-Store couldn’t open. Scan the code with your phone to get started.")) {
        picker.returnFromTvStore = false;
        if (document.activeElement === getOnTv) checkInstall.focus();
      }
    };
    const timer = window.setTimeout(fail, 5000);
    action.cancel = () => window.clearTimeout(timer);
    try {
      if (app) {
        const data = new device.ApplicationControlData("app", [app.file ? app.id : app.name]);
        const control = new device.ApplicationControl("http://tizen.org/appcontrol/operation/default", null, null, null, [data]);
        device.application.launchAppControl(control, communityStoreId, opened, fail);
      } else {
        device.application.launch(communityStoreId, opened, fail);
      }
    } catch {
      fail();
    }
  }

  getApps.addEventListener("click", () => showStore());
  storeMore.addEventListener("click", showStoreMore);
  storeDone.addEventListener("click", () => finishPicker(false));
  communityApps.addEventListener("click", () => openCommunityStore());
  getOnTv.addEventListener("click", () => openCommunityStore(picker.storeEntry));
  checkInstall.addEventListener("click", () => {
    const app = picker.storeEntry;
    if (visible.catalog?.apps.has(app.id)) return;
    if (demo) {
      demoApps.push({ id: app.id, name: app.label });
      visible.catalog = readCatalog(demoApps);
      renderPicker();
      renderStoreApp();
      setSettingsNote(app.label + " is installed in the preview. Press Add to Home for a shortcut.");
      return;
    }
    if (!device) {
      setSettingsNote("Open YKTV on your TV to check installed apps.");
      return;
    }
    const action = beginStoreAction("Checking for " + app.label + "…");
    if (!action) return;
    action.cancel = discoverApps(visible, catalog => {
      let message = "Couldn’t check installed apps. Try again.";
      if (catalog?.apps.has(app.id)) message = "The TV found " + app.label + ".";
      else if (catalog?.hidden.has(app.id)) message = app.label + " is hidden or disabled on this TV.";
      else if (catalog) message = "The TV hasn’t found " + app.label + " yet. Confirm the installation on your phone, then check again.";
      finishStoreAction(action, message);
    });
  });
  storeShortcut.addEventListener("click", () => {
    const app = picker.storeEntry;
    const pinned = hasShortcut(app);
    if (!pinned && !visible.catalog?.apps.has(app.id)) return;
    picker.home = {
      ...picker.home, apps: pinned ? picker.home.apps.filter(ref => shortcutId(ref) !== app.id) :
        [...picker.home.apps, { id: app.id, label: app.label }]
    };
    saveHome();
    renderPicker("app:" + app.id);
    renderStoreApp(true);
    setSettingsNote(pinned ? "Shortcut removed. The TV app is unchanged." : app.label + " added to Home. Press Back to browse more apps.");
  });
  refreshApps.addEventListener("click", () => {
    if (demo) return showPicker();
    if (!device) {
      setSettingsNote("Open YKTV on your TV to refresh installed apps.");
      return;
    }
    const action = beginStoreAction("Refreshing installed apps…");
    if (!action) return;
    picker.returnFromTvStore = false;
    action.cancel = discoverApps(visible, catalog => {
      if (finishStoreAction(action, catalog ? "" : "Couldn’t refresh installed apps. Try again.") && catalog) showPicker();
    });
  });

  function openPicker(from) {
    if (!visible || hdmiKey || pending?.waiting || dialog.open || (settingsDialog.open && picker)) return;
    if (!settingsDialog.open) settingsDialog.showModal();
    const returning = picker && settingsDialog.dataset.page;
    picker ||= { from, setup: !preferences.home, home: preferences.home || emptyHome };
    if (device && preferences.home && (visible.catalog === null || visible.appListTimedOut)) discoverApps(visible);
    if (returning === "store-app") showStoreApp();
    else if (returning === "store-more") showStoreMore();
    else if (returning === "store") showStore();
    else showPicker();
  }

  function showPicker(focus) {
    window.clearTimeout(picker.timeout);
    showSettingsPage("apps", finishApps);
    renderPicker();
    focusPicker(focus || picker.row || getApps);
    if (device && visible.catalog === undefined) {
      picker.timeout = window.setTimeout(() => {
        visible.appListTimedOut = true;
        renderPickerStatus();
      }, 5000);
    }
  }

  function saveHome() {
    if (picker.home !== preferences.home || preferencesUnsaved) {
      savePreference("home", picker.home);
      drawHome();
    }
  }

  function finishPicker(back) {
    const { from, timeout, row } = picker;
    window.clearTimeout(timeout);
    saveHome();
    picker = null;
    if (back && from === "preferences") {
      visible.manageAppsKey ||= row?.dataset.key;
      showSettingsPage("preferences", manageApps);
    } else closeSettings();
  }

  function moveInPicker(active, key) {
    const inList = active?.parentNode === appList;
    if (inList) picker.row = active;
    const last = picker.row || getApps;
    if (active === getApps) {
      if (key === "ArrowDown") focusPicker(last);
      else if (key === "ArrowRight") focusPicker(pickerInputs);
      else if (key === "ArrowUp") focusPicker(finishApps);
      else if (!picker.setup) focusPicker(settingsBack);
    } else if (key === "ArrowRight") {
      focusPicker(finishApps);
    } else if (key === "ArrowLeft") {
      if (active === finishApps) focusPicker(last);
      else focusPicker(getApps);
    } else if (inList) {
      focusPicker(key === "ArrowUp" ? active.previousElementSibling || pickerInputs : active.nextElementSibling || active);
    } else if (active === pickerInputs) {
      focusPicker(key === "ArrowUp" ? finishApps : appList.children[0] || finishApps);
    } else {
      focusPicker(last);
    }
    if (document.activeElement !== active) {
      visible.manageAppsKey = undefined;
      picker.navigated = true;
    }
  }

  function installedId(id) {
    try {
      const info = device.application.getAppInfo(id);
      return info.id === id && isVisibleApp(info);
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
    if (!device || preferencesUnsaved || restoreInput || selectedKey === addApps.key || rememberedKey === selectedKey) return;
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

  function setMenuLabel(button, row) {
    button.textContent = row.label;
    setButtonIcon(button, row);
    if (row.exactId) {
      button.setAttribute("aria-label", row.detail ? row.label + ", " + row.detail : row.label);
    }
    if (row.brand === "youtube") {
      button.setAttribute("aria-label", row.label === "YouTube" ? "YouTube via TizenTube Standalone" : "TizenTube Standalone");
    }
  }

  function createMenuButton(row) {
    const button = document.createElement("button");
    button.type = "button";
    setMenuLabel(button, row);
    button.dataset.detail = row.detail || "";
    button.tabIndex = -1;
    return button;
  }

  function updateMenuButtons(nextRows, start) {
    const keys = new Set();
    for (let i = start; i < nextRows.length; i++) keys.add(nextRows[i].key);
    const disconnected = pending && pending.key.startsWith("hdmi-") && !keys.has(pending.key);
    const lostVideo = hdmiKey && !keys.has(hdmiKey);
    const reportDisconnect = lostVideo || (disconnected && pending.waiting);
    if (lostVideo) hideInput();
    if (disconnected) clearPending();

    const buttons = new Map();
    for (let i = menu.children.length - 1; i >= start; i--) {
      const button = menu.children[i];
      const row = rows[i];
      if (keys.has(row.key)) buttons.set(row.key, { row, button });
      else menu.removeChild(button);
    }

    for (let i = start; i < nextRows.length; i++) {
      const row = nextRows[i];
      const previous = buttons.get(row.key);
      const button = previous?.button || createMenuButton(row);
      if (previous) {
        if (row.label !== previous.row.label || row.detail !== previous.row.detail) {
          setMenuLabel(button, row);
          button.dataset.detail = row.detail || "";
        }
      }
      if (menu.children[i] !== button) menu.insertBefore(button, menu.children[i] || null);
    }
    return reportDisconnect;
  }

  function drawHome({ inputsOnly = false } = {}) {
    const configuration = preferences.home || emptyHome;
    if (inputsOnly && !configuration.inputs) return;
    const preferredKey = inputsOnly && restoreInput ? restoreInput : selectedKey;
    const start = inputsOnly ? configuration.apps.length : 0;
    const nextRows = inputsOnly ? rows.slice(0, start) : appRows(configuration.apps);
    if (configuration.inputs && sources) nextRows.push(...sources);
    showText(favoriteCount, configuration.apps.length + (configuration.apps.length === 1 ? " favorite" : " favorites"));
    setInputCount(configuration.inputs && visible.sourcesReady ? sources?.length ?? null : null);
    if (!nextRows.length) nextRows.push(addApps);

    let changed = rows.length !== nextRows.length;
    for (let i = start; !changed && i < nextRows.length; i++) {
      const previous = rows[i];
      const next = nextRows[i];
      changed = next.key !== previous.key || next.label !== previous.label || next.detail !== previous.detail;
    }
    if (!changed && preferredKey === selectedKey) {
      rows = nextRows;
      return;
    }

    if (changed) {
      if (nextRows.length < 5) menu.dataset.sparse = "true";
      else delete menu.dataset.sparse;
    }
    const previousIndex = selectedIndex;
    const reportDisconnect = changed && updateMenuButtons(nextRows, start);
    rows = nextRows;

    const index = rows[previousIndex]?.key === preferredKey
      ? previousIndex
      : rows.findIndex(row => row.key === preferredKey);
    const stillFocused = index === previousIndex && menu.children[index] === document.activeElement;
    if (!stillFocused || (rows[index].detail || "") !== detailText) {
      select(index < 0 ? Math.min(previousIndex, rows.length - 1) : index);
    }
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
    if (row === addApps) {
      openPicker("home");
      return;
    }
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

    const catalog = visible.catalog;
    const discovered = row.exactId
      ? catalog?.apps.has(row.exactId) && row.exactId
      : catalog?.targets.get(row.key);
    const legacyId = row.exactId ? undefined : row.id;
    if (legacyId && !discovered && (catalog?.hidden.has(legacyId) || installedId(legacyId) === false)) {
      setStatus("TizenTube Standalone was not found. Open Settings → Manage apps → Get apps.");
      return;
    }
    const id = discovered || legacyId || (row.exactId
      ? (!catalog && installedId(row.exactId) ? row.exactId : undefined)
      : row.ids.find(id => !catalog?.hidden.has(id) && installedId(id)));
    if (!id) {
      if (catalog === undefined) {
        if (statusText === checkingApps) discoverApps(visible);
        else setStatus(checkingApps);
      } else if (catalog === null) setStatus("App list unavailable. Refresh it in Settings → Manage apps → Get apps.");
      else setStatus(row.label + " was unavailable. Open Settings → Manage apps → Get apps.");
      return;
    }
    const fallback = row.brand === "youtube"
      ? "TizenTube couldn’t open. Check that TizenTube Standalone is installed."
      : row.label + " couldn’t open. Try opening it from Samsung Home.";
    const target = row.brand === "youtube" ? "TizenTube" : row.label;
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
    const view = { clock: null, listener: null, sourcesReady: demo, catalog: demo ? readCatalog(demoApps) : device ? undefined : null };
    visible = view;
    setStatus("");
    tick(view);
    drawHome();
    if (device) {
      discoverApps(view);
      discoverInputs(view);
    }
    if (picker || !preferences.home) openPicker("home");
    else if (document.activeElement !== selectedButton) select(selectedIndex);
    profile?.end("menu");
  }

  function discoverApps(view, complete) {
    window.clearTimeout(view.appTimer);
    if (!complete) {
      view.catalog = undefined;
      view.appListTimedOut = false;
    }
    const updateApps = apps => {
      if (visible !== view || view.appRequest !== updateApps) return;
      if (complete) view.appRequest = null;
      window.clearTimeout(view.appTimer);
      const catalog = Array.isArray(apps) ? readCatalog(apps) : null;
      if (catalog || !complete || view.catalog === undefined) view.catalog = catalog;
      profile?.end("apps", catalog !== null);
      if (statusText === checkingApps) setStatus("");
      drawHome();
      if (picker && settingsDialog.open) {
        window.clearTimeout(picker.timeout);
        const waiting = !picker.navigated && !appList.children.length && document.activeElement === getApps;
        renderPicker();
        if (waiting && picker.row) focusPicker(picker.row);
        if (settingsDialog.dataset.page === "store") renderStoreList();
        if (settingsDialog.dataset.page === "store-app") renderStoreApp();
      }
      complete?.(catalog);
    };
    view.appRequest = updateApps;
    if (complete) view.appTimer = window.setTimeout(() => updateApps(null), 5000);
    profile?.start("apps");
    try {
      device.application.getAppsInfo(updateApps, () => updateApps(null));
    } catch {
      updateApps(null);
    }
    return () => {
      if (view.appRequest !== updateApps) return;
      view.appRequest = null;
      window.clearTimeout(view.appTimer);
    };
  }

  function discoverInputs(view) {
    const updateSources = info => {
      if (visible !== view) return;
      view.sourcesReady = true;
      const connected = info?.connected;
      sources = Array.isArray(connected) ? hdmiRows(connected) : null;
      if (statusText === checkingInputs || (sources && statusText === inputFallback)) setStatus("");
      drawHome({ inputsOnly: true });
      renderPickerStatus();
      profile?.end("inputs", sources !== null);
      restoreInput = "";
      if (!sources && preferences.home?.inputs && !statusText) setStatus(inputFallback);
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
    window.clearTimeout(view.appTimer);
    clearPending();
    cancelStoreAction();
    enterHeld = false;
    if (dialog.open) dialog.close();
    if (settingsDialog.open) {
      if (picker) window.clearTimeout(picker.timeout);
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
  manageApps.addEventListener("click", () => openPicker("preferences"));
  finishApps.addEventListener("click", () => finishPicker(false));
  pickerInputs.addEventListener("click", () => {
    picker.home = { ...picker.home, inputs: !picker.home.inputs };
    pickerInputs.setAttribute("aria-pressed", String(picker.home.inputs));
    renderPickerSummary();
  });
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
      if (!picker) closeSettings();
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

  const demoApps = demo ? [
    ...favorites.map(row => ({ id: row.id || row.ids[0], name: row.label })),
    ...(preferences.home?.apps || []).filter(ref => storeAppsById.has(ref.id)).map(ref => ({ id: ref.id, name: ref.label })),
    { id: "demo.apple", name: "Apple TV" },
    { id: "demo.disney", name: "Disney+" },
    { id: "demo.max", name: "Max" },
    { id: "demo.plex", name: "Plex" },
    { id: "demo.spotify", name: "Spotify" },
    { id: "demo.twitch", name: "Twitch" },
    { id: "demo.youtube", name: "YouTube" }
  ] : [];
  if (demo) sources = hdmiRows([{ type: "HDMI", number: 1 }, { type: "HDMI", number: 2 }]);
  renderPreferences();
  show();
})();
