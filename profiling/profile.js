(() => {
  "use strict";

  const dialog = document.getElementById("exit-dialog");
  const menu = document.getElementById("menu");
  const report = document.createElement("section");
  report.id = "measurements";
  report.setAttribute("aria-label", "Device timings");
  dialog.insertBefore(report, dialog.querySelector(".actions"));
  const times = {};
  const starts = new Map();
  const keys = [];
  let key;
  let firstMenu;
  let session = 0;

  window.yktvProfile = {
    start(name) {
      if (name === "menu") {
        session++;
        starts.clear();
      }
      if (name === "switch") delete times.display;
      delete times[name];
      starts.set(name, performance.now());
    },
    end(name, success = true) {
      if (!starts.has(name)) return;
      const now = performance.now();
      if (success) times[name] = now - starts.get(name);
      if (name === "menu" && firstMenu === undefined) firstMenu = now;
      starts.delete(name);
    }
  };

  document.addEventListener("keydown", event => {
    key = null;
    if (document.hidden || document.documentElement.dataset.hdmi || !menu.contains(document.activeElement)) return;
    if (!event.key?.startsWith("Arrow") && !(event.keyCode >= 37 && event.keyCode <= 40)) return;
    key = { start: performance.now(), before: document.activeElement, session };
  }, true);

  window.addEventListener("keydown", () => {
    const sample = key;
    key = null;
    if (!sample || document.activeElement === sample.before || !menu.contains(document.activeElement)) return;
    const handler = performance.now() - sample.start;
    requestAnimationFrame(() => {
      if (document.hidden || session !== sample.session) return;
      if (keys.length === 120) keys.shift();
      keys.push({ handler, frame: performance.now() - sample.start });
    });
  });

  function percentile(field, fraction) {
    const values = keys.map(item => item[field]).sort((a, b) => a - b);
    return values[Math.ceil(values.length * fraction) - 1];
  }

  function duration(value) {
    return Number.isFinite(value) ? value.toFixed(1) + " ms" : "—";
  }

  function render() {
    if (!dialog.open) return;
    const firstPaint = performance.getEntriesByName("first-contentful-paint", "paint")[0]?.startTime;
    const heap = performance.memory?.usedJSHeapSize;
    const data = {
      firstMenu, firstPaint, ...times, moves: keys.length, heap,
      keyMedian: percentile("handler", .5), keyP95: percentile("handler", .95),
      frameP95: percentile("frame", .95)
    };
    const fields = [
      ["First menu", duration(firstMenu)], ["First text or image", duration(firstPaint)],
      ["Latest menu setup", duration(times.menu)], ["JS heap", heap ? (heap / 1048576).toFixed(1) + " MiB" : "—"],
      ["App discovery", duration(times.apps)], ["Input discovery", duration(times.inputs)],
      ["HDMI switch", duration(times.switch)], ["HDMI display", duration(times.display)],
      ["Key handler · median", duration(data.keyMedian)], ["Key handler · p95", duration(data.keyP95)],
      ["Next frame · p95", duration(data.frameP95)], ["Menu moves", String(keys.length)]
    ];
    const title = document.createElement("h3");
    title.textContent = "YKTV V2  /  Device timings";
    report.replaceChildren(title);
    for (const [label, value] of fields) {
      const row = document.createElement("div");
      const output = document.createElement("strong");
      output.textContent = value;
      row.append(label, output);
      report.append(row);
    }
    console.info("YKTV Profile " + JSON.stringify(data));
  }

  new MutationObserver(render).observe(dialog, { attributes: true, attributeFilter: ["open"] });
})();
