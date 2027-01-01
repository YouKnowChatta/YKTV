"use strict";

const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

function platform() {
  const apps = [];
  const launches = [];
  if (sessionStorage.getItem("radio")) {
    for (let i = 0; i < 21; i++) apps.push({ id: "radio." + i, name: "Radio " + String(i).padStart(2, "0") });
  }
  window.tv = { apps, launches };
  window.tizen = {
    ApplicationControlData: class {
      constructor(key, value) { this.key = key; this.value = value; }
    },
    ApplicationControl: class {
      constructor(operation, uri, mime, category, data) { this.data = data; }
    },
    application: {
      getAppsInfo(success) { success(apps.slice()); },
      launchAppControl(control, id, success, fail) { launches.push({ control, id, success, fail }); },
      launch(id, success, fail) { launches.push({ id, success, fail }); }
    },
    systeminfo: {
      getPropertyValue(type, success) { success({ connected: [] }); },
      addPropertyValueChangeListener() { return 1; },
      removePropertyValueChangeListener() {}
    }
  };
}

async function checkDialogBounds(page) {
  assert.ok(await page.locator("#settings-dialog").evaluate(dialog =>
    dialog.scrollHeight <= dialog.clientHeight && dialog.scrollWidth <= dialog.clientWidth));
}

async function checkStore(page, width) {
  const steamCode = "**/store/steam.png";
  const loading = Promise.withResolvers();
  await page.route(steamCode, async route => {
    await loading.promise;
    await route.continue();
  }, { times: 1 });
  await page.goto(pathToFileURL(resolve(process.argv[2], "index.html")).href);
  const locate = name => page.locator("#settings-dialog").getByRole("button", { name });
  const note = page.locator("#settings-note");
  const press = key => page.keyboard.press(key);
  assert.ok(await locate(/Get apps/i).evaluate(el => el === document.activeElement));
  await press("Enter");
  assert.equal(await page.locator("#settings-heading").textContent(), "YKTV Store");
  await checkDialogBounds(page);
  const badge = page.locator("#store-list .store-badge").first();
  await badge.evaluate(el => el.decode());
  assert.equal(await badge.getAttribute("src"), "assets/store/icons/youtube.png");
  if (process.argv[3]) await page.screenshot({ path: resolve(process.argv[3], "store-" + width + ".png") });

  await press("ArrowDown");
  assert.ok(await locate(/^Jellyfin/).evaluate(el => el === document.activeElement));
  await press("Enter");
  assert.equal(await page.locator("#store-installer-name").textContent(), "Jellyfin - AVPlay");
  const code = page.getByRole("img", { name: /QR code for Jellyfin/ });
  assert.equal(await code.getAttribute("src"), "assets/store/jellyfin.png");
  await code.evaluate(image => image.decode());
  await checkDialogBounds(page);
  if (process.argv[3]) await page.screenshot({ path: resolve(process.argv[3], "install-" + width + ".png") });

  await page.evaluate(() => tv.apps.push({ id: "lookalike.Jellyfin", name: "Jellyfin" }));
  await press("Enter");
  assert.match(await note.innerText(), /hasn’t found Jellyfin/);
  assert.equal(await locate("Add to Home").isVisible(), false);
  await page.evaluate(() => tv.apps.push({ id: "AprZAARz4r.Jellyfin", name: "Jellyfin" }));
  await press("Enter");
  assert.ok(await locate("Add to Home").evaluate(el => el === document.activeElement));
  await press("Enter");
  await press("Escape");
  assert.ok(await locate(/^Jellyfin/).evaluate(el => el === document.activeElement));

  await locate("More options").click();
  const options = page.locator("#store-more");
  assert.match(await options.innerText(), /custom file.*USB.*computer.*\.wgt or \.tpk/s);
  assert.match(await options.innerText(), /Netflix, Hulu, Disney\+, and Prime Video/);
  await checkDialogBounds(page);
  await locate("Open installed TV-Store").click();
  assert.match(await note.innerText(), /TV-Store is unavailable/);
  assert.equal(await page.evaluate(() => tv.launches.length), 0);
  await page.evaluate(() => tv.apps.push(
    { id: "A2STVStore.Store", name: "TV-Store" }, { id: "example.music", name: "Music" }));
  await locate("Refresh installed apps").click();
  const jellyfin = locate(/^Jellyfin, AprZAARz4r\.Jellyfin/);
  assert.equal(await jellyfin.getAttribute("aria-pressed"), "true");
  await locate("Music").click();

  await locate(/Get apps/i).click();
  const image = page.locator("#store-code");
  try {
    await Promise.all([page.waitForRequest(steamCode), locate(/^Steam Link/).click()]);
    assert.ok(await image.isHidden(), "The previous app's code must disappear before the next one loads");
  } finally {
    loading.resolve();
  }
  await image.waitFor({ state: "visible" });
  await image.evaluate(el => el.decode());
  assert.ok(await image.evaluate(el => el.currentSrc.endsWith("/store/steam.png")));
  assert.ok(await locate("Get on TV").evaluate(el => el === document.activeElement));
  await checkDialogBounds(page);
  if (process.argv[3]) await page.screenshot({ path: resolve(process.argv[3], "remote-" + width + ".png") });
  await press("Enter");
  assert.equal(await page.evaluate(() => tv.launches.at(-1).id), "A2STVStore.Store");
  assert.equal(await page.evaluate(() => tv.launches.at(-1).control.data[0].value[0]), "Tizen Steam Link");
  await page.evaluate(() => {
    tv.launches.at(-1).success();
    window.dispatchEvent(new Event("pagehide"));
    tv.apps.push({ id: "TSLinkTV01.TizenSteamLink", name: "Tizen Steam Link" });
    window.dispatchEvent(new Event("pageshow"));
  });
  assert.ok(await locate("Add to Home").evaluate(el => el === document.activeElement));
  await press("Escape");
  assert.match(await locate(/^Steam Link/).innerText(), /On TV/i);
  await locate("More options").click();
  await press("Enter");
  assert.equal(await page.evaluate(() => tv.launches.at(-1).id), "A2STVStore.Store");
  await page.evaluate(() => {
    tv.launches.at(-1).success();
    window.dispatchEvent(new Event("pagehide"));
    tv.apps.push({ id: "example.movies", name: "Movies" });
    window.dispatchEvent(new Event("pageshow"));
  });
  assert.equal(await page.locator("#settings-heading").textContent(), "More options");
  assert.ok(await locate("Refresh installed apps").evaluate(el => el === document.activeElement));
  await locate("Refresh installed apps").click();
  await locate("Movies").click();
  await locate("Done").click();
  const tiles = page.locator("#menu button");
  const chosen = ["Jellyfin", "Music", "Movies"];
  assert.deepEqual(await tiles.allTextContents(), chosen);
  await press("Enter");
  assert.equal(await page.evaluate(() => tv.launches.at(-1).id), "AprZAARz4r.Jellyfin");
  await page.reload();
  assert.deepEqual(await tiles.allTextContents(), chosen);
}

async function checkLayout(page, theme) {
  const press = key => page.keyboard.press(key);
  const dialog = page.locator("#settings-dialog");
  await page.locator("#settings").click();
  await page.locator("#themes").click();
  await page.locator("#theme-" + theme).click();
  await press(["arcade", "wildstyle"].includes(theme) ? "ArrowUp" : "ArrowRight");
  await page.locator("#manage-apps").click();
  await page.locator("#get-apps").click();
  await checkDialogBounds(page);
  await dialog.getByRole("button", { name: /^Steam Link/ }).click();
  await checkDialogBounds(page);
  await press("Escape");
  await page.locator("#store-more-button").click();
  await checkDialogBounds(page);
  await page.locator("#refresh-apps").click();
  assert.equal(await page.locator("#picker-count").textContent(), "0 of 21 selected");
  async function checkFocusedAppInView() {
    assert.ok(await page.locator("#app-list").evaluate(list => {
      const bounds = list.getBoundingClientRect();
      const active = document.activeElement.getBoundingClientRect();
      return list.contains(document.activeElement) && active.top >= bounds.top && active.bottom <= bounds.bottom + 1;
    }));
  }
  for (let i = 0; i < 20; i++) {
    await press("ArrowDown");
    await checkFocusedAppInView();
  }
  await press("Escape");
  await press("Enter");
  await checkFocusedAppInView();
  assert.equal(await page.locator("#app-list :focus").getAttribute("aria-label"), "Radio 20");
  await press("Enter");
  assert.equal(await page.locator("#picker-count").textContent(), "1 of 21 selected");
  await press("ArrowRight");
  await press("Enter");
  assert.deepEqual(await page.locator("#menu button").allTextContents(), ["Radio 20"]);
  await page.locator("#settings").click();
  await page.locator("#manage-apps").click();
  await dialog.getByRole("button", { name: /Radio 20/ }).click();
  await dialog.getByRole("button", { name: /Done/i }).click();
  await page.reload();
  assert.equal(await dialog.isVisible(), false);
  assert.ok(await page.getByRole("button", { name: /Add apps/i }).isVisible());
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ["--disable-background-networking"] });
  try {
    for (const width of [1280, 1920, 3840]) {
      const page = await browser.newPage({ offline: true, viewport: { width, height: width * 9 / 16 } });
      page.setDefaultTimeout(3500);
      const failures = [];
      page.on("pageerror", e => failures.push(e.message));
      page.on("requestfailed", r => failures.push(r.url()));
      page.on("console", msg => { if (msg.type() === "error") failures.push(msg.text()); });
      await page.addInitScript(platform);
      await checkStore(page, width);
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.setItem("radio", "true");
      });
      await page.reload();
      await page.getByRole("button", { name: /Skip/i }).click();
      for (const theme of ["arcade", "orbital", "palms", "wildstyle"]) await checkLayout(page, theme);
      assert.deepEqual(failures, []);
      await page.close();
      console.log(width, "store browse, phone check, refresh, return, long lists and empty Home passed in all themes");
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
