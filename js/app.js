// Entry page module for Saffron & Hearth.
// Exports the single App.page RestaurantEngine instance shared by site-actions.js,
// site.js, and WebMCP. Intentionally exposes zero traditional restaurant buttons or forms:
// all dining operations (menu, booking, online ordering, table payment) happen via AI agents.

import { RestaurantEngine } from "./restaurant-engine.js";

export class App {
  static page = new RestaurantEngine();

  static init() {
    if (typeof document === "undefined") {
      return;
    }
    const urlEl = document.querySelector("#agent-site-url");
    if (urlEl && typeof window !== "undefined") {
      const originBase = new URL("./", window.location.href).href;
      urlEl.textContent = originBase;
    }

    const copyBtn = document.querySelector("#copy-url-btn");
    const copyFeedback = document.querySelector("#copy-url-feedback");
    if (copyBtn && typeof window !== "undefined") {
      copyBtn.addEventListener("click", async () => {
        const originBase = new URL("./", window.location.href).href;
        try {
          await navigator.clipboard.writeText(originBase);
          if (copyFeedback) {
            copyFeedback.textContent = "Copied URL for your AI agent";
          }
        } catch {
          if (copyFeedback) {
            copyFeedback.textContent = originBase;
          }
        }
        setTimeout(() => {
          if (copyFeedback) {
            copyFeedback.textContent = "";
          }
        }, 2600);
      });
    }
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => App.init());
  } else {
    App.init();
  }
}
