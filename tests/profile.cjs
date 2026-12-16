"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

function platform(theme) {
  localStorage.setItem("yktv.preferences.v1", JSON.stringify({ theme, name: "Private Name" }));
  const ports = [1, 2].map(number => ({ type: "HDMI", number, name: "Console " + number }));
  window.tizen = {
    application: {
      getAppsInfo(onApps) { onApps([{ id: "local.hulu", name: "Hulu" }]); }
    },
    systeminfo: {
      addPropertyValueChangeListener(type, fn) { window.hotplug = fn; return 1; },
      getPropertyValue(type, onSources) { onSources({ connected: ports }); },
      removePropertyValueChangeListener() {}
    },
    tvwindow: {
      setSource(source, success, fail) { if (window.failSwitch || source !== ports[0]) fail(); else success(); },
      show(success) { success(); },
      hide(success) { success(); }
    }
  };
}

async function test(browser, theme, width, url, directory) {
  const page = await browser.newPage({ offline: true, viewport: { width, height: width * 9 / 16 } });
  const failures = [];
  const samples = [];
  page.on("pageerror", error => failures.push(error.message));
  page.on("requestfailed", request => failures.push(request.url()));
  page.on("console", entry => {
    if (entry.type() === "error") failures.push(entry.text());
    if (entry.text().startsWith("YKTV Profile ")) samples.push(JSON.parse(entry.text().slice(13)));
  });
  await page.addInitScript(platform, theme);
  await page.goto(url);
  const press = key => page.keyboard.press(key);
  const forward = ["arcade", "wildstyle"].includes(theme) ? "ArrowRight" : "ArrowDown";
  const report = async () => {
    await press("Escape");
    await page.locator("#measurements strong").first().waitFor();
    assert.equal(await page.locator("#exit-dialog").isVisible(), true);
    assert.equal(await page.locator("#measurements strong").count(), 12);
    assert.ok(await page.locator("#exit-dialog").evaluate(d => d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth));
    const values = samples.at(-1);
    assert.ok(values);
    assert.ok(!JSON.stringify(values).match(/Private|Console|Hulu/i));
    for (const key of ["firstMenu", "menu", "apps", "inputs", "keyMedian", "keyP95", "frameP95"]) {
      assert.ok(Number.isFinite(values[key]) && values[key] >= 0, key);
    }
    return values;
  };
  for (let i = 0; i < 5; i++) await press(forward);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await press("Enter");
  assert.equal(await page.locator("html").getAttribute("data-hdmi"), "hdmi-1");
  await press("Escape");
  const first = await report();
  assert.equal(first.moves, 5);
  assert.ok(first.switch >= 0 && first.display >= 0);
  if (width === 1920 && directory) await page.screenshot({ path: path.join(directory, theme + "-profile.png") });
  await press("Escape");
  await page.evaluate(() => { window.failSwitch = true; });
  await press("Enter");
  const second = await report();
  assert.equal(samples.length, 2);
  assert.equal(second.switch, undefined);
  assert.equal(second.display, undefined);
  await press("Escape");
  assert.ok(await page.locator("#menu [aria-current]").evaluate(el => document.activeElement === el));
  await page.evaluate(() => window.hotplug({ connected: Array.from({ length: 7 }, (_, i) => ({ type: "HDMI", number: i + 1 })) }));
  const reverse = forward === "ArrowRight" ? "ArrowLeft" : "ArrowUp";
  for (const dir of [reverse, forward, reverse]) {
    for (let i = 0; i < 12; i++) {
      await press(dir);
      const visible = await page.locator("#menu [aria-current]").evaluate(el => {
        const box = el.getBoundingClientRect();
        const parent = el.parentElement.getBoundingClientRect();
        return el === document.activeElement && box.x >= parent.x - 1 && box.y >= parent.y - 1 &&
          box.right <= parent.right + 1 && box.bottom <= parent.bottom + 1;
      });
      assert.ok(visible, [theme, width, dir, i].join(" "));
    }
  }
  assert.deepEqual(failures, []);
  await page.close();
  console.log(theme, width, "profile, source failure, focus and navigation passed");
}

async function main() {
  const url = pathToFileURL(path.resolve(process.argv[2], "index.html")).href;
  const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ["--disable-background-networking"] });
  try {
    for (const width of [1280, 1920, 3840]) {
      for (const theme of ["arcade", "orbital", "palms", "wildstyle"]) {
        await test(browser, theme, width, url, process.argv[3]);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
