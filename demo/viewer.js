(() => {
  "use strict";

  const screen = document.getElementById("screen");
  const frame = document.querySelector("iframe");
  const choices = document.getElementById("choices");
  const expand = document.getElementById("expand");
  let launcherFocus;

  function focusLauncher() {
    frame.focus();
    if (launcherFocus?.isConnected) launcherFocus.focus({ preventScroll: true });
  }

  function connect() {
    const page = frame.contentDocument;
    if (!page?.getElementById("menu")) return;
    launcherFocus = page.activeElement;
    page.addEventListener("focusin", event => { launcherFocus = event.target; });
    const root = page.documentElement;
    const sync = () => {
      for (const button of choices.children) {
        button.setAttribute("aria-pressed", String(button.dataset.theme === root.dataset.theme));
      }
    };
    sync();
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    choices.hidden = false;
    choices.onclick = event => {
      const theme = event.target.dataset.theme;
      if (!theme) return;
      const exit = page.getElementById("exit-dialog");
      if (exit.open) page.getElementById("stay").click();
      const dialog = page.getElementById("settings-dialog");
      if (dialog.open && dialog.dataset.page === "name") {
        frame.focus();
        page.getElementById("owner").focus();
        return;
      }
      if (dialog.open && (dialog.dataset.page === "apps" || dialog.dataset.page.startsWith("store"))) {
        page.getElementById("theme-" + theme).click();
        focusLauncher();
        return;
      }
      if (!dialog.open) page.getElementById("settings").click();
      if (dialog.dataset.page !== "themes") page.getElementById("themes").click();
      page.getElementById("theme-" + theme).click();
      focusLauncher();
    };
    focusLauncher();
  }

  if (document.fullscreenEnabled) {
    expand.hidden = false;
    expand.onclick = async () => {
      try {
        await screen.requestFullscreen();
      } finally {
        focusLauncher();
      }
    };
  }
  window.addEventListener("load", connect, { once: true });
})();
