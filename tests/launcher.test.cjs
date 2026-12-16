"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const app = path.join(__dirname, "..", "app");
const html = fs.readFileSync(path.join(app, "index.html"), "utf8");
const script = fs.readFileSync(path.join(app, html.match(/<script defer src="([^"]+)"/)[1]), "utf8");
const favorites = ["YouTube", "Hulu", "Netflix", "Prime Video", "Browser"];
const preferenceKey = "yktv.preferences.v1";
const defaults = { theme: "arcade", greeting: "time", name: "", clock: "12", date: true, summary: true };

function load(tizen, storage = new Map(), search = "", location = {}) {
  const document = new EventTarget();
  const window = new EventTarget();
  const timers = new Map();
  let timerId = 0;
  let now = new Date(2026, 11, 15, 20, 19, 37, 250);

  class Element extends EventTarget {
    children = [];
    dataset = {};
    attributes = new Map();
    textContent = "";
    open = false;
    hidden = false;
    value = "";

    focus() { document.activeElement = this; }
    scrollIntoView(options) { this.scroll = options; }
    click() { this.dispatchEvent(new Event("click")); }
    setAttribute(name, value) { this.attributes.set(name, value); }
    removeAttribute(name) { this.attributes.delete(name); }
    insertBefore(child, reference) {
      const index = reference === null ? this.children.length : this.children.indexOf(reference);
      assert.ok(index >= 0);
      this.children.splice(index, 0, child);
    }
    removeChild(child) {
      const index = this.children.indexOf(child);
      assert.ok(index >= 0);
      this.children.splice(index, 1);
      if (document.activeElement === child) document.activeElement = undefined;
    }
    querySelector() { return this.children.find(child => child.attributes.get("aria-current") === "true"); }

    showModal() {
      this.open = true;
      (this === elements["exit-dialog"] ? elements.stay : elements["settings-back"]).focus();
    }

    close() {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    }
  }

  const elements = Object.fromEntries(Array.from(html.matchAll(/<[^>]+ id="([^"]+)"[^>]*>/g), ([tag, id]) => {
    const element = new Element();
    element.hidden = /\shidden[\s>]/.test(tag);
    return [id, element];
  }));
  document.documentElement = new Element();
  for (const [, id, label] of html.matchAll(/<button\b[^>]*\bid="([^"]+)"[^>]*>([^<]+)<\/button>/g)) {
    elements[id].textContent = label;
  }
  document.getElementById = id => elements[id];
  document.createElement = () => new Element();
  document.hidden = false;
  window.tizen = tizen;
  window.location = { search, ...location };
  window.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  };
  window.setTimeout = (callback, delay) => {
    timers.set(++timerId, { callback, delay });
    return timerId;
  };
  window.clearTimeout = id => timers.delete(id);
  class FixedDate extends Date {
    constructor() { super(now.getTime()); }
  }

  runInNewContext(script, { document, window, Date: FixedDate });

  function key(eventName, code, repeat = false) {
    const event = new Event(eventName, { cancelable: true });
    if (typeof code === "number") event.keyCode = code;
    else event.key = code;
    event.repeat = repeat;
    document.dispatchEvent(event);
    return event.defaultPrevented;
  }

  return {
    elements,
    root: document.documentElement,
    timers,
    down(code, repeat) { return key("keydown", code, repeat); },
    press(code) {
      const handled = key("keydown", code);
      key("keyup", code);
      return handled;
    },
    visibility(hidden) {
      document.hidden = hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    },
    labels: () => Array.from(elements.menu.children, button => button.textContent),
    focused: () => document.activeElement?.textContent,
    focusedElement: () => document.activeElement,
    status: () => elements.status.textContent,
    minute(hour, minute, month = 11, day = 15) {
      now = new Date(2026, month, day, hour, minute);
      assert.equal(timers.size, 1);
      const [id, { callback }] = timers.entries().next().value;
      timers.delete(id);
      callback();
    },
    timeout() {
      const [id, { callback }] = Array.from(timers).find(([, timer]) => timer.delay === 5000);
      timers.delete(id);
      callback();
    }
  };
}

function tv(apps = []) {
  const launches = [];
  const switches = [];
  const listeners = new Map();
  const snapshots = [];
  let nextId = 0;
  let exits = 0;
  const tizen = {
    application: {
      getAppsInfo(success) { success(apps); },
      launch(id, success, fail) { launches.push({ id, success, fail }); },
      getCurrentApplication() { return { exit() { exits += 1; } }; }
    },
    systeminfo: {
      getPropertyValue(type, success) {
        assert.equal(type, "VIDEOSOURCE");
        snapshots.push(success);
      },
      addPropertyValueChangeListener(type, callback) {
        assert.equal(type, "VIDEOSOURCE");
        listeners.set(++nextId, callback);
        return nextId;
      },
      removePropertyValueChangeListener(id) { listeners.delete(id); }
    },
    tvwindow: {
      setSource(source, success, fail) { switches.push({ source, success, fail }); }
    }
  };
  return { tizen, launches, switches, listeners, snapshots, exits: () => exits };
}

function selectHdmi1() {
  const platform = tv();
  const displays = [];
  const hides = [];
  const input = { type: "HDMI", number: 1 };
  const video = platform.tizen.tvwindow;
  video.show = (success, fail, rect, type, layer) => {
    displays.push({ success, fail, rect: Array.from(rect), type, layer });
  };
  video.hide = (success, fail, type) => { hides.push(type); success(); };
  const ui = load(platform.tizen);
  platform.snapshots[0]({ connected: [input] });
  for (let n = 0; n < favorites.length; n++) ui.press(40);
  assert.equal(ui.focused(), "HDMI 1");
  ui.press(13);
  assert.equal(platform.switches[0].source, input);
  return { platform, ui, displays, hides, video };
}

test("HDMI 1 fills the screen without exiting YKTV and Back returns to the same row", () => {
  const { platform, ui, displays, hides } = selectHdmi1();
  assert.equal(displays.length, 0);
  platform.switches[0].success();
  assert.equal(platform.exits(), 0);
  assert.equal(displays.length, 1);
  const { success, rect, type, layer } = displays[0];
  assert.deepEqual(rect, ["0%", "0%", "100%", "100%"]);
  assert.equal(type, "MAIN");
  assert.equal(layer, "BEHIND");
  success();
  assert.equal(ui.root.dataset.hdmi, "hdmi-1");
  assert.equal(ui.status(), "");
  assert.equal(ui.timers.size, 0);
  assert.equal(platform.listeners.size, 1);
  ui.press(38);
  ui.press(13);
  assert.equal(platform.switches.length, 1);
  assert.equal(platform.launches.length, 0);
  assert.equal(ui.press("Home"), false);
  assert.equal(ui.press(10009), true);
  assert.deepEqual(hides, ["MAIN"]);
  assert.equal(ui.root.dataset.hdmi, undefined);
  assert.equal(ui.elements["exit-dialog"].open, false);
  assert.equal(ui.focused(), "HDMI 1");
  assert.equal(ui.timers.size, 1);
  ui.press(37);
  assert.equal(ui.focused(), "Browser");
  assert.equal(platform.exits(), 0);
});

test("a canceled or backgrounded switch cannot open a video window", () => {
  for (const cancel of ["back", "hide", "timeout", "unplug"]) {
    const { platform, ui, displays } = selectHdmi1();
    if (cancel === "back") ui.press(10009);
    if (cancel === "hide") ui.visibility(true);
    if (cancel === "timeout") ui.timeout();
    if (cancel === "unplug") [...platform.listeners.values()][0]({ connected: [] });
    const message = ui.status();
    platform.switches[0].success();
    assert.equal(displays.length, 0, cancel);
    assert.equal(ui.status(), message, cancel);
    assert.equal(platform.exits(), 0);
  }
});

test("unplugging HDMI or leaving YKTV releases the visible input", () => {
  for (const reason of ["unplug", "hide"]) {
    const { platform, ui, displays, hides } = selectHdmi1();
    platform.switches[0].success();
    displays[0].success();
    if (reason === "unplug") {
      [...platform.listeners.values()][0]({ connected: [] });
      assert.equal(ui.focused(), "Browser");
      assert.match(ui.status(), /disconnected/);
    } else {
      ui.visibility(true);
      assert.equal(ui.timers.size, 0);
      ui.visibility(false);
      assert.equal(ui.focused(), "HDMI 1");
    }
    assert.equal(ui.root.dataset.hdmi, undefined);
    assert.deepEqual(hides, ["MAIN"]);
    assert.equal(platform.exits(), 0);
  }
});

test("a failed, timed-out or dismissed display never covers the menu", () => {
  for (const reason of ["throw", "error", "timeout", "back"]) {
    const { platform, ui, displays, video } = selectHdmi1();
    if (reason === "throw") video.show = () => { throw new Error("unsupported"); };
    platform.switches[0].success();
    if (reason === "error") displays[0].fail();
    if (reason === "timeout") ui.timeout();
    if (reason === "back") ui.press(10009);
    if (reason === "timeout" || reason === "back") displays[0].success();
    if (reason === "back") assert.equal(ui.status(), "");
    else assert.match(ui.status(), /HDMI 1 under Connected Devices/);
    assert.equal(ui.root.dataset.hdmi, undefined);
    assert.equal(ui.timers.size, 1);
    ui.press(37);
    assert.equal(ui.focused(), "Browser");
    assert.equal(platform.exits(), 0);
  }
});

test("a late HDMI 1 display cannot dismiss a newer HDMI 2 session", () => {
  const { platform, ui, displays, hides } = selectHdmi1();
  platform.switches[0].success();
  ui.timeout();
  const notify = [...platform.listeners.values()][0];
  notify({ connected: [{ type: "HDMI", number: 1 }, { type: "HDMI", number: 2 }] });
  ui.press(40);
  ui.press(13);
  platform.switches[1].success();
  displays[1].success();
  displays[0].success();
  assert.equal(ui.root.dataset.hdmi, "hdmi-2");
  assert.equal(hides.length, 0);
  ui.press(10009);
  assert.equal(ui.focused(), "HDMI 2");
  assert.deepEqual(hides, ["MAIN"]);
});

test("only an explicit desktop demo shows sample ports, and the TV keeps Home and Exit", () => {
  assert.deepEqual(load().labels(), favorites);
  const ui = load(undefined, new Map(), "?demo");
  assert.deepEqual(ui.labels(), favorites.concat("HDMI 1", "HDMI 2"));
  assert.equal(ui.focused(), "YouTube");
  const [youtube, hulu] = ui.elements.menu.children;
  assert.equal(youtube.dataset.brand, "youtube");
  assert.equal(youtube.dataset.detail, "TizenTube · SponsorBlock");
  assert.equal(ui.elements["selection-detail"].textContent, youtube.dataset.detail);
  assert.equal(youtube.attributes.get("aria-current"), "true");
  assert.equal(youtube.tabIndex, 0);
  assert.equal(hulu.tabIndex, -1);
  assert.equal(ui.press("Home"), false);
  assert.equal(ui.press(10182), false);
  ui.press("ArrowDown");
  assert.equal(ui.focused(), "Hulu");
  assert.equal(hulu.dataset.brand, "hulu");
  assert.equal(hulu.dataset.detail, "");
  assert.equal(ui.elements["selection-detail"].textContent, "");
  assert.equal(hulu.attributes.get("aria-current"), "true");
  assert.equal(hulu.tabIndex, 0);
  assert.equal(youtube.attributes.has("aria-current"), false);
  assert.equal(youtube.tabIndex, -1);
  ui.press("Enter");
  assert.equal(ui.status(), "Preview selected Hulu.");
  assert.deepEqual(load({}, new Map(), "?demo").labels(), favorites);
});

test("the hosted and standalone demos never open apps or change sources", () => {
  for (const location of [
    { protocol: "http:", search: "?demo" },
    { protocol: "https:", search: "?demo" },
    { protocol: "about:", href: "about:srcdoc" }
  ]) {
    const platform = tv([]);
    const ui = load(platform.tizen, new Map(), "", location);
    assert.deepEqual(ui.labels(), favorites.concat("HDMI 1", "HDMI 2"));
    ui.press("Enter");
    assert.equal(ui.status(), "Preview selected YouTube.");
    for (let i = 0; i < favorites.length; i++) ui.press("ArrowRight");
    ui.press("Enter");
    assert.equal(ui.status(), "Preview selected HDMI 1.");
    assert.deepEqual(platform.launches, []);
    assert.deepEqual(platform.switches, []);
    assert.equal(platform.listeners.size, 0);
  }
});

test("opens verified TizenTube and only exact normalized installed favorites", () => {
  const platform = tv([
    { id: "stock.YouTube", name: "YouTube" },
    { id: "discovered.Hulu", name: "  HULU™ " },
    { id: "discovered.NetflixKids", name: "Netflix Kids" },
    { id: "hidden.Netflix", name: "Netflix", show: false },
    { id: "discovered.Prime", name: " AMAZON  PRIME-VIDEO" },
    { id: "discovered.Browser", name: "Samsung Internet" }
  ]);
  const ui = load(platform.tizen);
  for (const label of favorites) {
    assert.equal(ui.focused(), label);
    ui.press(13);
    if (label === "Netflix") assert.match(ui.status(), /Netflix was unavailable/);
    else platform.launches.at(-1).fail();
    ui.press(40);
  }
  assert.deepEqual(platform.launches.map(({ id }) => id), [
    "xvvl3S1TT1.TizenTubeStandalone", "discovered.Hulu", "discovered.Prime", "discovered.Browser"
  ]);
});

test("known app IDs keep their priority and name matches must agree across aliases", () => {
  const platform = tv([
    { id: "com.samsung.tv.knox-browser", name: "Browser" },
    { id: "other.browser", name: "Web Browser" },
    { id: "org.tizen.browser" },
    { id: "YKTVLaunch.YKTV", name: "Hulu" },
    { id: "bad hulu", name: "Hulu" },
    { id: "", name: "Hulu" },
    { id: "hidden.hulu", name: "Hulu", show: false },
    { id: "valid.hulu", name: "Ｈｕｌｕ™" },
    { id: "valid.hulu", name: "Hulu" },
    { id: "org.tizen.netflix-app", name: "Netflix", show: false },
    { id: "valid.netflix", name: "Netflix" },
    { id: "prime.one", name: "Prime Video" },
    { id: "prime.two", name: "Amazon Prime Video" }
  ]);
  const ui = load(platform.tizen);
  for (const id of ["valid.hulu", "valid.netflix"]) {
    ui.press(40);
    ui.press(13);
    assert.equal(platform.launches.at(-1)?.id, id);
    platform.launches.at(-1).fail();
  }
  ui.press(40);
  ui.press(13);
  assert.equal(platform.launches.length, 2);
  assert.match(ui.status(), /Prime Video was unavailable/);
  ui.press(40);
  ui.press(13);
  assert.equal(platform.launches.at(-1)?.id, "org.tizen.browser");
});

test("name matching keeps Unicode and leading marks while ignoring unrelated app names", () => {
  const platform = tv([
    { id: "other", name: "TV Hulu" },
    { id: "local.hulu", name: "™Ｈｕｌｕ" },
    { id: "local.netflix", name: "\tNetflix®" },
    { id: "local.prime", name: "Ａｍａｚｏｎ　Prime-Video" },
    { id: "local.web", name: "©Browser" }
  ]);
  const ui = load(platform.tizen);
  for (const id of ["local.hulu", "local.netflix", "local.prime", "local.web"]) {
    ui.press(39);
    ui.press(13);
    const request = platform.launches.at(-1);
    assert.equal(request?.id, id);
    request.fail();
  }
});

test("accepts one Enter per press, survives a stalled launch, and ignores stale callbacks", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  ui.down(13);
  platform.launches[0].success();
  ui.down(13, true);
  ui.down(13);
  ui.timeout();
  ui.down(13);
  assert.equal(platform.launches.length, 1);
  assert.match(ui.status(), /check that TizenTube Standalone is installed/i);

  ui.press(13);
  ui.press(13);
  assert.equal(platform.launches.length, 2);
  platform.launches[0].fail();
  assert.equal(ui.status(), "Opening TizenTube…");
  platform.launches[1].fail();
  assert.match(ui.status(), /TizenTube couldn’t open/);
});

test("OK, Back, OK sends one launch and still lets the user browse while the TV responds", () => {
  for (const outcome of ["error", "timeout", "resume"]) {
    const platform = tv([{ id: "installed.hulu", name: "Hulu" }]);
    const ui = load(platform.tizen);
    ui.press(13);
    platform.launches[0].success();
    ui.press(40);
    assert.equal(ui.focused(), "YouTube");
    ui.press(10009);
    ui.press(13);
    assert.equal(platform.launches.length, 1);
    assert.match(ui.status(), /still/i);
    ui.press(40);
    assert.equal(ui.focused(), "Hulu");
    ui.press(13);
    assert.equal(platform.launches.length, 1);
    if (outcome === "timeout") ui.timeout();
    if (outcome === "error") platform.launches[0].fail();
    if (outcome === "resume") {
      ui.visibility(true);
      ui.visibility(false);
    }
    assert.equal(ui.status(), "");
    ui.press(13);
    assert.equal(platform.launches[1].id, "installed.hulu");
    platform.launches[0].fail();
    assert.equal(ui.status(), "Opening Hulu…");
  }
});

test("Back blocks duplicate HDMI requests and a successful switch never closes the launcher", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  platform.snapshots[0]({ connected: [{ type: "HDMI", number: 1 }] });
  for (let i = 0; i < 5; i++) ui.press(40);
  ui.press(13);
  ui.press(10009);
  ui.press(13);
  assert.equal(platform.switches.length, 1);
  platform.switches[0].success();
  assert.equal(platform.exits(), 0);
  assert.equal(ui.status(), "");
  ui.press(13);
  assert.equal(platform.switches.length, 2);
  platform.switches[1].success();
  assert.equal(platform.exits(), 0);
  assert.equal(ui.status(), "");
});

test("a missing standalone app never launches a lookalike, while denied lookup still allows the pinned ID", () => {
  const platform = tv([{ id: "lookalike", name: "TizenTube" }, { id: "stock", name: "YouTube" }]);
  const ui = load(platform.tizen);
  platform.tizen.application.getAppInfo = () => { throw { name: "NotFoundError" }; };
  ui.press(13);
  assert.equal(platform.launches.length, 0);
  assert.match(ui.status(), /TizenTube Standalone/);
  platform.tizen.application.getAppInfo = () => { throw { name: "SecurityError" }; };
  ui.press(13);
  assert.deepEqual(platform.launches.map(app => app.id), ["xvvl3S1TT1.TizenTubeStandalone"]);
});

test("uses connected HDMI objects, deduplicates ports and stays open after a successful switch", () => {
  const platform = tv();
  const consoleInput = { type: "HDMI", number: 3, name: " Console " };
  const ui = load(platform.tizen);
  platform.snapshots[0]({ connected: [
    consoleInput, { type: "TV", number: 1 }, { type: "HDMI", number: 2 }, { type: "HDMI", number: 3 }
  ] });
  assert.deepEqual(ui.labels(), favorites.concat("HDMI 2", "Console"));
  for (let n = 0; n < 6; n++) ui.press(40);
  ui.press(13);
  ui.press(13);
  assert.equal(platform.switches.length, 1);
  assert.equal(platform.switches[0].source, consoleInput);
  assert.equal(platform.exits(), 0);
  platform.switches[0].success();
  assert.equal(platform.exits(), 0);
  assert.equal(ui.status(), "");
});

test("stops timers and listeners while hidden and restores focus across source changes", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  const firstListener = [...platform.listeners.values()][0];
  const port = { type: "HDMI", number: 2 };
  firstListener({ connected: [port] });
  platform.snapshots[0]({ connected: [] });
  for (let n = 0; n < 5; n++) ui.press(40);
  ui.press(13);
  assert.equal(ui.focused(), "HDMI 2");

  ui.visibility(true);
  assert.equal(ui.timers.size, 0);
  assert.equal(platform.listeners.size, 0);
  platform.switches[0].success();
  assert.equal(platform.exits(), 0);
  ui.visibility(false);
  platform.snapshots[1]({ connected: [{ type: "HDMI", number: 1 }, port] });
  firstListener({ connected: [] });
  assert.equal(platform.listeners.size, 1);
  assert.equal(ui.focused(), "HDMI 2");

  [...platform.listeners.values()][0]({ connected: [] });
  assert.equal(ui.focused(), "Browser");
});

test("restores the selected input on a cold return without taking focus after user movement", () => {
  const storage = new Map();
  const platform = tv();
  const input = { connected: [{ type: "HDMI", number: 3 }] };
  const ui = load(platform.tizen, storage);
  platform.snapshots[0](input);
  for (let n = 0; n < 5; n++) ui.press(40);
  ui.press(13);
  platform.switches[0].success();

  const reopened = load(platform.tizen, storage);
  platform.snapshots[1](input);
  assert.equal(reopened.focused(), "HDMI 3");

  const moved = load(platform.tizen, storage);
  moved.press(40);
  platform.snapshots[2](input);
  assert.equal(moved.focused(), "Hulu");
});

test("shows a visible fallback after synchronous failures and lets the user try again", () => {
  const platform = tv();
  platform.tizen.application.launch = () => { throw new Error("denied"); };
  platform.tizen.tvwindow = {};
  delete platform.tizen.systeminfo.addPropertyValueChangeListener;
  const ui = load(platform.tizen);
  ui.press(13);
  assert.match(ui.status(), /TizenTube couldn’t open/);
  platform.snapshots[0]({ connected: [{ type: "HDMI", number: 1 }] });
  for (let n = 0; n < 5; n++) ui.press(40);
  ui.press(13);
  assert.match(ui.status(), /choose HDMI 1 under Connected Devices/);
  ui.press(37);
  assert.equal(ui.focused(), "Browser");
});

test("Return offers Stay and Exit and restores focus on dismissal", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  ui.press(40);
  assert.equal(ui.press(10009), true);
  assert.equal(ui.focused(), "Stay");
  ui.press(13);
  assert.equal(ui.focused(), "Hulu");
  ui.press(10009);
  ui.press(39);
  assert.equal(ui.focused(), "Exit");
  ui.press(13);
  assert.equal(platform.exits(), 1);
  assert.equal(ui.focused(), "Hulu");

  ui.visibility(true);
  ui.visibility(false);
  assert.equal(ui.press(10182), false);
  assert.equal(platform.exits(), 1);
});

test("resolves an installed ID if listing is denied, and never guesses between similar names", () => {
  const platform = tv([{ name: "Netflix", id: "a" }, { name: "Netflix", id: "b" }]);
  const ui = load(platform.tizen);
  ui.press(40);
  ui.press(40);
  ui.press(13);
  assert.equal(platform.launches.length, 0);
  ui.visibility(true);
  platform.tizen.application.getAppsInfo = (_, fail) => fail();
  platform.tizen.application.getAppInfo = id => {
    if (id === "org.tizen.netflix-app") return { id, name: "Netflix" };
    throw new Error("not installed");
  };
  ui.visibility(false);
  ui.press(37);
  ui.press(13);
  assert.match(ui.status(), /app list/i);
  assert.equal(platform.launches.length, 0);
  ui.press(40);
  ui.press(13);
  assert.equal(platform.launches[0].id, "org.tizen.netflix-app");
});

test("a named input wins over an unnamed duplicate and still shows its HDMI port", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  const named = { type: "HDMI", number: 1, deviceName: "PlayStation 5" };
  platform.snapshots[0]({ connected: [
    { type: "HDMI", number: 1 }, named, { type: "HDMI", number: 0 },
    { type: "HDMI", number: -1 }, { type: "HDMI", number: 1.5 }
  ], disconnected: [{ type: "HDMI", number: 2 }] });
  assert.deepEqual(ui.labels(), favorites.concat("PlayStation 5"));
  for (let n = 0; n < 5; n++) ui.press(40);
  const button = ui.focusedElement();
  assert.equal(button.dataset.brand, "hdmi");
  assert.equal(button.dataset.detail, "HDMI 1 · Connected");
  assert.equal(ui.elements["selection-detail"].textContent, button.dataset.detail);
  ui.press(13);
  assert.equal(platform.switches[0].source, named);
});

test("hotplug preserves existing buttons and scrolls the selected input into view", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  const { menu } = ui.elements;
  const favoriteButtons = [...menu.children];
  const port2 = { type: "HDMI", number: 2 };
  const port4 = { type: "HDMI", number: 4 };
  platform.snapshots[0]({ connected: [port4, port2] });
  const [button2, button4] = menu.children.slice(favorites.length);
  for (let n = 0; n < favorites.length; n++) ui.press(40);
  assert.equal(ui.focusedElement(), button2);
  button2.scroll = undefined;

  const notify = [...platform.listeners.values()][0];
  const port1 = { type: "HDMI", number: 1 };
  const port5 = { type: "HDMI", number: 5 };
  const renamed = { ...port2, deviceName: "Console" };
  notify({ connected: [port4, renamed, port1, port5] });
  assert.deepEqual(ui.labels(), favorites.concat("HDMI 1", "Console", "HDMI 4", "HDMI 5"));
  favoriteButtons.forEach((button, i) => assert.equal(menu.children[i], button));
  assert.equal(menu.children[favorites.length + 1], button2);
  assert.equal(menu.children[favorites.length + 2], button4);
  assert.equal(ui.focusedElement(), button2);
  assert.equal(ui.elements["selection-detail"].textContent, "HDMI 2 · Connected");
  assert.equal(button2.dataset.detail, "HDMI 2 · Connected");
  assert.equal(button2.scroll?.block, "nearest");
  assert.equal(button2.scroll?.inline, "nearest");

  notify({ connected: [port1, port4] });
  assert.deepEqual(ui.labels(), favorites.concat("HDMI 1", "HDMI 4"));
  assert.equal(ui.focusedElement(), button4);
  assert.equal(button4.attributes.get("aria-current"), "true");
});

test("an identical HDMI notification keeps the menu and uses the newest native source", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  const original = { type: "HDMI", number: 1, name: "Console" };
  platform.snapshots[0]({ connected: [original] });
  for (let n = 0; n < favorites.length; n++) ui.press(40);
  const button = ui.focusedElement();
  const scroll = button.scroll;
  const count = ui.elements["input-count"];
  const countText = count.textContent;
  Object.defineProperty(count, "textContent", {
    get: () => countText,
    set: () => assert.fail("The HDMI count was rendered again")
  });

  const latest = { ...original };
  [...platform.listeners.values()][0]({ connected: [latest] });
  assert.equal(ui.elements.menu.children.at(-1), button);
  assert.equal(ui.focusedElement(), button);
  assert.equal(button.scroll, scroll);
  ui.press(13);
  assert.equal(platform.switches[0].source, latest);
});

test("alternate device labels can identify consoles and never add disconnected ports", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  platform.snapshots[0]({ connected: [
    { type: "HDMI", number: 1, name: "HDMI 1", label: "Xbox" },
    { type: "HDMI", number: 3, label: " ", title: "Nintendo Switch" }
  ], disconnected: [{ type: "HDMI", number: 2, title: "Console" }] });
  assert.deepEqual(ui.labels(), favorites.concat("Xbox", "Nintendo Switch"));
});

test("Back, unplug or a timeout prevents a late HDMI confirmation from exiting", () => {
  for (const cause of ["Back", "unplug", "timeout"]) {
    const platform = tv();
    const ui = load(platform.tizen);
    const notify = [...platform.listeners.values()][0];
    notify({ connected: [{ type: "HDMI", number: 1 }] });
    for (let n = 0; n < 5; n++) ui.press(40);
    ui.press(13);
    ui.press(38);
    assert.equal(ui.focused(), "HDMI 1");
    if (cause === "Back") ui.press(10009);
    else if (cause === "unplug") notify({ connected: [] });
    else ui.timeout();
    platform.switches[0].success();
    assert.equal(platform.exits(), 0, cause);
    assert.equal(ui.elements["exit-dialog"].open, false);
    ui.press(37);
    assert.equal(ui.focused(), cause === "unplug" ? "Prime Video" : "Browser");
  }
});

test("a resumed launcher waits for a fresh source before handing off HDMI", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  platform.snapshots[0]({ connected: [{ type: "HDMI", number: 1 }] });
  for (let n = 0; n < 5; n++) ui.press(40);
  ui.visibility(true);
  ui.visibility(false);
  ui.press(13);
  assert.equal(platform.switches.length, 0);
  const fresh = { type: "HDMI", number: 1 };
  platform.snapshots[1]({ connected: [fresh] });
  assert.equal(ui.status(), "");
  ui.press(13);
  assert.equal(platform.switches[0].source, fresh);
});

test("an unavailable input list gives the Samsung fallback and leaves apps usable", () => {
  const platform = tv();
  delete platform.tizen.systeminfo;
  const ui = load(platform.tizen);
  assert.match(ui.status(), /Connected Devices/);
  ui.press(13);
  assert.equal(platform.launches[0].id, "xvvl3S1TT1.TizenTubeStandalone");
});

test("a delayed app list cannot replace the current list or launch without a new OK", () => {
  const platform = tv();
  const snapshots = [];
  platform.tizen.application.getAppsInfo = success => snapshots.push(success);
  const ui = load(platform.tizen);
  ui.press(40);
  ui.press(13);
  assert.match(ui.status(), /Checking/);
  ui.visibility(true);
  ui.visibility(false);
  snapshots[1]([{ id: "fresh.hulu", name: "Hulu" }]);
  snapshots[0]([{ id: "old.hulu", name: "Hulu" }]);
  assert.equal(platform.launches.length, 0);
  ui.press(13);
  assert.equal(platform.launches[0].id, "fresh.hulu");
});

test("home shows local time, date and accurate input counts across snapshots and hotplug", () => {
  const preview = load(undefined, new Map(), "?demo");
  assert.equal(preview.elements["favorite-count"].textContent, "5 favorites");
  assert.equal(preview.elements["input-count"].textContent, "2 HDMI inputs");
  assert.equal(preview.elements.time.textContent, "8:19 PM");
  assert.equal(preview.elements.date.textContent, "Tue, Dec 15");
  assert.equal(preview.elements.greeting.textContent, "Good evening");
  assert.equal(preview.root.dataset.period, "evening");
  assert.deepEqual([...preview.timers.values()].map(timer => timer.delay), [22750]);
  for (const [hour, period, salutation] of [
    [23, "night", "Good evening"],
    [9, "morning", "Good morning"],
    [13, "afternoon", "Good afternoon"]
  ]) {
    preview.minute(hour, 0);
    assert.equal(preview.root.dataset.period, period);
    assert.equal(preview.elements.greeting.textContent, salutation);
    assert.deepEqual([...preview.timers.values()].map(timer => timer.delay), [60000]);
  }

  assert.equal(load().elements["input-count"].hidden, true);
  const platform = tv();
  const ui = load(platform.tizen);
  const count = ui.elements["input-count"];
  assert.equal(count.textContent, "");
  assert.equal(count.hidden, true);
  const onePort = { connected: [{ type: "HDMI", number: 1 }, { type: "HDMI", number: 1 }] };
  platform.snapshots[0](onePort);
  assert.equal(count.textContent, "1 HDMI input");
  assert.equal(count.hidden, false);
  const notify = [...platform.listeners.values()][0];
  notify({ connected: [] });
  assert.equal(count.textContent, "0 HDMI inputs");
  notify(null);
  assert.equal(count.textContent, "");
  assert.equal(count.hidden, true);
  notify(onePort);
  ui.visibility(true);
  ui.visibility(false);
  assert.equal(count.hidden, true);
  platform.snapshots[1](onePort);
  assert.equal(count.textContent, "1 HDMI input");
});

test("the local date advances across month and year boundaries", () => {
  const ui = load();
  ui.minute(23, 59, 11, 31);
  assert.equal(ui.elements.date.textContent, "Thu, Dec 31");
  ui.minute(0, 0, 12, 1);
  assert.equal(ui.elements.date.textContent, "Fri, Jan 1");
  assert.equal(ui.elements.time.textContent, "12:00 AM");
  for (let month = 0; month < 12; month++) {
    ui.minute(12, 0, month, 1);
    const expected = new Date(2026, month, 1).toLocaleDateString("en-US", {
      weekday: "short", month: "short", day: "numeric"
    });
    assert.equal(ui.elements.date.textContent, expected);
  }
});

test("stored preferences render before interaction and malformed fields fall back to defaults", () => {
  const stored = { theme: "palms", greeting: "welcome", name: "  <b>Guest</b>  ", clock: "24", date: false, summary: false };
  const ui = load(undefined, new Map([[preferenceKey, JSON.stringify(stored)]]));
  assert.equal(ui.root.dataset.theme, "palms");
  assert.equal(ui.elements.greeting.textContent, "Welcome back, <b>Guest</b>");
  assert.equal(ui.elements.time.textContent, "20:19");
  ui.minute(0, 7);
  assert.equal(ui.elements.time.textContent, "00:07");
  assert.equal(ui.elements.date.hidden, true);
  assert.equal(ui.elements.summary.hidden, true);

  for (const record of ["{", "null", "[]", JSON.stringify({ theme: ["palms"] }), JSON.stringify({
    theme: "constructor", greeting: "bad", name: 42, clock: 24, date: "false", summary: 0
  })]) {
    const bad = load(undefined, new Map([[preferenceKey, record]]));
    assert.equal(bad.root.dataset.theme, "arcade");
    assert.equal(bad.elements.greeting.textContent, "Good evening");
    assert.equal(bad.elements.time.textContent, "8:19 PM");
    assert.equal(bad.elements.date.hidden, false);
    assert.equal(bad.elements.summary.hidden, false);
  }
});

test("Arcade and Wildstyle browse across and Down, while Orbital and Palms browse vertically", () => {
  for (const theme of ["arcade", "orbital", "palms", "wildstyle"]) {
    const ui = load(undefined, new Map([[preferenceKey, JSON.stringify({ theme })]]));
    const horizontal = theme === "arcade" || theme === "wildstyle";
    const next = horizontal ? 39 : 40;
    const previous = horizontal ? 37 : 38;
    ui.press(previous);
    assert.equal(ui.focused(), "YouTube");
    for (let i = 0; i < favorites.length; i++) ui.press(next);
    assert.equal(ui.focused(), "Browser");
    assert.equal(ui.focusedElement().attributes.get("aria-current"), "true");
    assert.equal(ui.focusedElement().tabIndex, 0);
    ui.press(previous);
    assert.equal(ui.focused(), "Prime Video");
    if (horizontal) {
      ui.press(40);
      assert.equal(ui.focused(), "Browser");
    }
    ui.press(horizontal ? 38 : 39);
    assert.equal(ui.elements["settings-dialog"].open, true);
    assert.equal(ui.focusedElement(), ui.elements.themes);
    ui.press(10009);
    assert.equal(ui.focused(), horizontal ? "Browser" : "Prime Video");
    if (!horizontal) {
      ui.press(37);
      assert.equal(ui.focusedElement(), ui.elements.themes);
    }
  }
});

test("theme picker moves within a 2×2 grid and applies only on selection", () => {
  const storage = new Map();
  const ui = load(undefined, storage, "?demo");
  const elements = ui.elements;
  for (let i = 0; i < 6; i++) ui.press(39);
  assert.equal(ui.focused(), "HDMI 2");
  elements.settings.click();
  assert.equal(elements["settings-dialog"].dataset.page, "preferences");
  assert.equal(elements["settings-heading"].textContent, "Settings");
  assert.equal(elements.preferences.hidden, false);
  assert.equal(elements["theme-list"].hidden, true);
  ui.press(13);
  assert.equal(elements["settings-dialog"].dataset.page, "themes");
  assert.equal(elements["settings-heading"].textContent, "Themes");
  assert.equal(elements.preferences.hidden, true);
  assert.equal(elements["theme-list"].hidden, false);
  assert.equal(ui.focused(), "Arcade");
  assert.equal(elements["theme-arcade"].attributes.get("aria-pressed"), "true");
  ui.press(39);
  ui.press(39);
  assert.equal(ui.focused(), "Orbital");
  ui.press(40);
  assert.equal(ui.focused(), "Wildstyle");
  ui.press(37);
  assert.equal(ui.focused(), "Palms");
  assert.equal(elements["theme-palms"].attributes.get("aria-pressed"), "false");
  assert.equal(ui.root.dataset.theme, "arcade");
  assert.equal(storage.has(preferenceKey), false);
  elements["settings-back"].click();
  assert.equal(ui.focusedElement(), elements.themes);
  elements.themes.click();
  assert.equal(ui.focused(), "Arcade");
  elements["theme-palms"].click();
  assert.equal(elements["settings-dialog"].open, false);
  assert.equal(ui.root.dataset.theme, "palms");
  assert.equal(ui.focused(), "HDMI 2");
  assert.deepEqual(JSON.parse(storage.get(preferenceKey)), { ...defaults, theme: "palms" });
  assert.equal(load(undefined, storage).root.dataset.theme, "palms");

  ui.press(39);
  ui.press(13);
  assert.equal(ui.focused(), "Palms");
  assert.equal(elements["theme-palms"].attributes.get("aria-pressed"), "true");
  ui.press(38);
  ui.press(39);
  ui.press(13);
  assert.equal(ui.root.dataset.theme, "orbital");
  assert.equal(ui.focused(), "HDMI 2");
});

test("each confirmed theme survives resume, a full restart and other preference changes", () => {
  const storage = new Map();
  const platform = tv();
  for (const name of ["orbital", "palms", "wildstyle", "arcade"]) {
    const ui = load(platform.tizen, storage);
    ui.elements.settings.click();
    ui.elements.themes.click();
    ui.elements["theme-" + name].click();
    ui.elements.settings.click();
    ui.elements["show-date"].click();
    ui.press(10009);
    ui.visibility(true);
    ui.visibility(false);
    assert.equal(ui.root.dataset.theme, name);
    ui.visibility(true);

    const reopened = load(platform.tizen, storage);
    assert.equal(reopened.root.dataset.theme, name);
    reopened.elements.settings.click();
    reopened.elements.themes.click();
    assert.equal(reopened.focusedElement(), reopened.elements["theme-" + name]);
    reopened.press(10009);
    reopened.press(10009);
    reopened.visibility(true);
    assert.equal(JSON.parse(storage.get(preferenceKey)).theme, name);
  }
});

test("empty header sections stay hidden after a restart and return with their first enabled item", () => {
  const hidden = { greeting: "off", summary: false, clock: "off", date: false };
  const ui = load(undefined, new Map([[preferenceKey, JSON.stringify(hidden)]]));
  const { clock, welcome } = ui.elements;
  assert.equal(clock.hidden, true);
  assert.equal(welcome.hidden, true);
  ui.press("ArrowUp");
  ui.elements["show-date"].click();
  assert.equal(clock.hidden, false);
  assert.equal(welcome.hidden, true);
  ui.elements["show-summary"].click();
  assert.equal(welcome.hidden, false);
  ui.elements["show-date"].click();
  assert.equal(clock.hidden, true);
  assert.equal(welcome.hidden, false);
});

test("settings slow the clock to hourly for date only and stop it for a static header", () => {
  const storage = new Map();
  const { tizen } = tv();
  const ui = load(tizen, storage);
  const elements = ui.elements;
  ui.press(38);
  ui.press(40);
  assert.equal(ui.focusedElement(), elements["greeting-mode"]);
  ui.press(39);
  assert.equal(elements.greeting.textContent, "Welcome back");
  ui.press(13);
  assert.equal(elements.greeting.hidden, true);
  ui.press(37);
  assert.equal(elements.greeting.hidden, false);
  assert.equal(elements.greeting.textContent, "Welcome back");
  ui.press(40);
  ui.press(40);
  assert.equal(ui.focusedElement(), elements["clock-mode"]);
  ui.press(39);
  assert.equal(elements.time.textContent, "20:19");
  elements["clock-mode"].click();
  assert.equal(elements.time.hidden, true);
  assert.deepEqual([...ui.timers.values()].map(timer => timer.delay), [2422750]);
  elements["show-date"].click();
  elements["show-summary"].click();
  assert.equal(elements.date.hidden, true);
  assert.equal(elements.summary.hidden, true);
  assert.equal(ui.timers.size, 0);
  assert.deepEqual(JSON.parse(storage.get(preferenceKey)), {
    ...defaults, greeting: "welcome", clock: "off", date: false, summary: false
  });
  ui.press("Escape");
  assert.equal(ui.focused(), "YouTube");
  assert.equal(elements["exit-dialog"].open, false);
  const reloaded = load(tizen, storage);
  assert.equal(reloaded.elements.time.hidden, true);
  assert.equal(reloaded.elements.date.hidden, true);
  assert.equal(reloaded.elements.summary.hidden, true);
  assert.equal(reloaded.timers.size, 0);
  reloaded.press(38);
  reloaded.elements["clock-mode"].click();
  assert.deepEqual([...reloaded.timers.values()].map(timer => timer.delay), [22750]);
});

test("name editor supports native input, both Save shortcuts and cancellation", () => {
  const storage = new Map();
  const ui = load(undefined, storage);
  const elements = ui.elements;
  elements.settings.focus();
  ui.press(13);
  elements["edit-name"].click();
  assert.equal(elements["settings-dialog"].dataset.page, "name");
  assert.equal(elements["name-editor"].hidden, false);
  assert.equal(elements["settings-heading"].textContent, "Your name");
  assert.equal(ui.focusedElement(), elements.owner);
  assert.equal(ui.press(37), false);
  assert.equal(ui.press(39), false);
  elements.owner.value = "discard";
  ui.press("Escape");
  assert.equal(ui.focusedElement(), elements["edit-name"]);
  assert.equal(storage.has(preferenceKey), false);
  ui.press(13);
  assert.equal(elements.owner.value, "");
  elements.owner.value = "  123456789012345678901  ";
  ui.press(40);
  assert.equal(ui.focusedElement(), elements["save-name"]);
  ui.press(13);
  assert.equal(elements.greeting.textContent, "Good evening, 12345678901234567890");
  assert.equal(JSON.parse(storage.get(preferenceKey)).name, "12345678901234567890");
  ui.press(13);
  elements.owner.value = " Guest ";
  ui.press(65376);
  assert.equal(elements["name-value"].textContent, "Guest");
  ui.press(13);
  elements.owner.value = "   ";
  ui.press(13);
  assert.equal(elements.greeting.textContent, "Good evening");
  assert.equal(JSON.parse(storage.get(preferenceKey)).name, "");
  elements["edit-name"].click();
  elements.owner.value = "1234567890123456789🌴";
  elements["save-name"].click();
  assert.equal(JSON.parse(storage.get(preferenceKey)).name, "1234567890123456789");
});

test("denied storage preserves changes in memory and reports them until storage recovers", () => {
  const deny = () => { throw new Error("storage denied"); };
  const storage = { get: deny, set: deny };
  const ui = load(undefined, storage);
  const elements = ui.elements;
  assert.equal(ui.root.dataset.theme, "arcade");
  elements.settings.click();
  elements["greeting-mode"].click();
  assert.equal(elements.greeting.textContent, "Welcome back");
  assert.match(elements["settings-note"].textContent, /could not be saved/);
  elements.themes.click();
  ui.press(39);
  ui.press(13);
  assert.equal(ui.root.dataset.theme, "orbital");
  assert.equal(elements["settings-dialog"].open, false);
  assert.match(ui.status(), /could not be saved/);
  assert.equal(elements.greeting.textContent, "Welcome back");

  const recovered = new Map();
  storage.set = (key, value) => recovered.set(key, value);
  elements.settings.click();
  elements["show-date"].click();
  assert.equal(elements["settings-note"].textContent, "Use Up and Down to browse. Press OK to choose.");
  ui.press(10009);
  assert.equal(ui.status(), "");
  assert.deepEqual(JSON.parse(recovered.get(preferenceKey)), { ...defaults, theme: "orbital", greeting: "welcome", date: false });
});

test("hotplug leaves dialog focus alone and hiding discards the name draft", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  const elements = ui.elements;
  const port = { type: "HDMI", number: 2 };
  platform.snapshots[0]({ connected: [port] });
  for (let i = 0; i < favorites.length; i++) ui.press(39);
  ui.press(38);
  elements["edit-name"].click();
  elements.owner.value = "draft";
  [...platform.listeners.values()][0]({ connected: [
    { type: "HDMI", number: 1 }, port
  ] });
  assert.equal(ui.focusedElement(), elements.owner);
  assert.equal(elements.owner.value, "draft");
  ui.visibility(true);
  assert.equal(elements["settings-dialog"].open, false);
  assert.equal(ui.timers.size, 0);
  ui.visibility(false);
  assert.equal(ui.focused(), "HDMI 2");
  ui.press(38);
  elements["edit-name"].click();
  assert.equal(elements.owner.value, "");
  elements["settings-back"].click();
  assert.equal(ui.focusedElement(), elements["edit-name"]);
  elements["settings-back"].click();
  assert.equal(ui.focused(), "HDMI 2");
});

test("settings cannot interrupt a pending launch, an HDMI switch or fullscreen HDMI", () => {
  const platform = tv();
  const ui = load(platform.tizen);
  ui.press(13);
  ui.press(38);
  ui.elements.settings.click();
  assert.equal(ui.elements["settings-dialog"].open, false);
  platform.launches[0].fail();
  ui.elements.settings.click();
  assert.equal(ui.elements["settings-dialog"].open, true);
  assert.equal(ui.press("Home"), false);
  assert.equal(ui.press(10182), false);

  const hdmi = selectHdmi1();
  const elements = hdmi.ui.elements;
  for (const phase of ["switching", "showing", "active"]) {
    if (phase === "showing") hdmi.platform.switches[0].success();
    if (phase === "active") hdmi.displays[0].success();
    hdmi.ui.press(38);
    elements.settings.click();
    assert.equal(elements["settings-dialog"].open, false, phase);
  }
  assert.equal(hdmi.ui.timers.size, 0);
  hdmi.ui.press(10009);
  hdmi.ui.press(38);
  assert.equal(elements["settings-dialog"].open, true);
  assert.equal(hdmi.ui.timers.size, 1);
});

test("the widget requests only app launch and TV window access and loads local resources", () => {
  const manifest = fs.readFileSync(path.join(app, "config.xml"), "utf8");
  const privileges = Array.from(manifest.matchAll(/<tizen:privilege name="([^"]+)"/g), match => match[1]);
  assert.deepEqual(privileges.sort(), [
    "http://tizen.org/privilege/application.launch",
    "http://tizen.org/privilege/tv.window"
  ]);
  assert.match(manifest, /background-support="disable"/);
  assert.doesNotMatch(manifest, /<access\b/);
  const policy = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
  assert.match(policy, /default-src 'none'/);
  assert.doesNotMatch(policy, /https?:|\*|'unsafe-/);
  const css = fs.readFileSync(path.join(app, "styles.css"), "utf8");
  assert.doesNotMatch(html + script + css, /https?:\/\//i);
  for (const [, url] of css.matchAll(/url\("([^"]+)"\)/g)) {
    assert.ok(fs.statSync(path.join(app, url)).isFile(), url);
  }
  for (const theme of ["arcade", "orbital", "palms", "wildstyle"]) {
    assert.ok(css.includes(`assets/themes/${theme}.jpg`));
    assert.ok(css.includes(`assets/previews/${theme}.jpg`));
  }
});
