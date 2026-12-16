"use strict";

const { chromium } = require("playwright-core");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

const themes = ["arcade", "orbital", "palms", "wildstyle"];
const repeats = Number(process.argv[4] || 6);
const builds = process.argv.slice(2, 4).map(dir => pathToFileURL(resolve(dir, "index.html")).href);

function simulate(theme) {
  localStorage.setItem("yktv.preferences.v1", JSON.stringify({ theme }));
  const catalog = Array.from({ length: 120 }, (_, i) => ({ id: "other." + i, name: "TV Channel " + i }));
  for (const name of ["Hulu", "Netflix", "Prime Video", "Samsung Internet"]) {
    catalog.push({ id: "local." + name.replaceAll(" ", ""), name });
  }
  const ports = [1, 2].map(number => ({ type: "HDMI", number }));
  const stats = window.workload = { catalog, ports, launches: [], inputs: [] };
  window.tizen = {
    application: {
      getAppsInfo(cb) { stats.apps = cb; cb(catalog); },
      launch(id, ok, fail) { stats.launches.push(id); fail(); }
    },
    systeminfo: {
      addPropertyValueChangeListener(type, cb) { stats.plug = cb; return 1; },
      getPropertyValue(type, cb) { cb({ connected: ports }); },
      removePropertyValueChangeListener() {}
    },
    tvwindow: {
      setSource(source, ok, fail) { stats.inputs.push(source); fail(); }
    }
  };
}

async function measure(theme) {
  const { catalog, ports, apps, plug, launches, inputs } = window.workload;
  const menu = document.querySelector("#menu");
  const first = menu.firstElementChild;
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const require = (value, label) => { if (!value) throw Error(label); };
  const layout = document.documentElement.dataset.theme;
  require(theme === layout && menu.children.length === 7 && document.activeElement === first, "initial menu");
  await document.fonts.ready;
  const nav = performance.getEntriesByType("navigation")[0];
  const wall = new Image();
  wall.src = getComputedStyle(document.documentElement).getPropertyValue("--art").match(/url\("([^"]+)"\)/)[1];
  await wall.decode();
  require(wall.naturalWidth > 0 && wall.src.includes("/" + theme + "."), "incorrect wallpaper");
  const keys = ["arcade", "wildstyle"].includes(theme) ? ["ArrowRight", "ArrowLeft"] : ["ArrowDown", "ArrowUp"];
  const press = key => document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const steps = [], frames = [];
  let index = 0;
  await frame();
  for (let i = 0; i < 48; i++) {
    const dir = Math.floor(i / 6) % 2;
    index += dir === 0 ? 1 : -1;
    const event = new KeyboardEvent("keydown", { key: keys[dir], bubbles: true, cancelable: true });
    const t = performance.now();
    document.dispatchEvent(event);
    const duration = performance.now() - t;
    require(document.activeElement === menu.children[index] && event.defaultPrevented, "missed key");
    await frame();
    steps.push(duration);
    frames.push(performance.now() - t);
  }
  const start = performance.now();
  for (let i = 0; i < 40; i++) apps(catalog);
  const lookup = (performance.now() - start) / 40;
  press(keys[0]);
  press("Enter");
  document.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter" }));
  require(launches.length === 1 && launches[0] === "local.Hulu", "incorrect app");
  press(keys[1]);
  let removed = 0;
  const changes = new MutationObserver(records => {
    for (const record of records) removed += record.removedNodes.length;
  });
  changes.observe(menu, { childList: true });
  const hdmi = performance.now();
  for (let i = 0; i < 24; i++) {
    const incoming = i % 2 ? ports : ports.slice(0, 1);
    plug({ connected: incoming });
    require(menu.children.length === 5 + incoming.length, "incorrect port count");
  }
  const plugBurst = performance.now() - hdmi;
  await frame();
  const plugFrame = performance.now() - hdmi;
  changes.disconnect();
  for (let i = 0; i < 6; i++) press(keys[0]);
  press("Enter");
  require(inputs.length === 1 && inputs[0] === ports[1], "incorrect input");
  const quantile = (a, fraction) => a.sort((a, b) => a - b)[Math.ceil(a.length * fraction) - 1];
  return {
    ready: nav.domContentLoadedEventEnd,
    firstPaint: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
    keyMedian: quantile(steps, .5), keyP95: quantile(steps, .95), nextFrame: quantile(frames, .5),
    lookup, plugBurst, plugFrame, removed, moves: steps.length, errors: 0
  };
}

async function run() {
  assert(builds.length && Number.isInteger(repeats) && repeats > 0);
  const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ["--disable-background-networking"] });
  try {
    for (let trial = 1; trial <= repeats; trial++) {
      for (const theme of themes) {
        for (let i = 0; i < builds.length; i++) {
          const build = trial % 2 ? i : builds.length - 1 - i;
          const p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, offline: true });
          const failures = [];
          p.on("pageerror", e => failures.push(e.message));
          p.on("requestfailed", req => failures.push(req.url()));
          const session = await p.context().newCDPSession(p);
          await session.send("Network.enable");
          const requests = [];
          session.on("Network.requestWillBeSent", ({ request, timestamp }) => requests.push({ url: request.url, timestamp }));
          await p.addInitScript(simulate, theme);
          await p.goto(builds[build]);
          await p.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0, null, { timeout: 2500 });
          const images = requests.filter(r => r.url.includes("/themes/"));
          assert.equal(images.length, 1);
          const imageStart = (images[0].timestamp - requests[0].timestamp) * 1000;
          const result = await p.evaluate(measure, theme);
          assert.deepEqual(failures, []);
          console.log(JSON.stringify({ build, theme, trial, imageStart, ...result }));
          await p.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
