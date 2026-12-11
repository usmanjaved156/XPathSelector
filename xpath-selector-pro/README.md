# XPath Selector Pro (Manifest V3 — v1.1)

Production-grade, zero-dependency Chrome Extension for **QA & Test Automation Engineers** working with **Selenium** and **Playwright**, styled in a high-contrast **Swiss Editorial Dark / Bright** developer interface.

---

## Install in 4 Steps (Zero Build Required)

1. Open Google Chrome (v88+) and navigate to `chrome://extensions`.
2. Enable the **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked** in the top-left toolbar.
4. Select this `xpath-selector-pro` directory — the **Editorial Guide & Live QA Playground** will open automatically.

---

## Key Capabilities

- **Dual Activation Modes:**
  - **Inspector Mode (`Alt+Shift+X` / `Ctrl+Shift+X` on macOS):** Hover elements for `<1ms` live match badges (`1 OF 1`), freeze disappearing `:hover` menus with `F`, and click or press `R` / `A` / `P` to copy.
  - **Right-Click Context Menu:** Copy Relative XPath, Absolute XPath, or Smart / Framework Locator directly from any webpage element.
- **Live XPath / CSS Verifier (Popup):** Type or paste any XPath or CSS selector in the popup to check live match counts and flash-highlight the target element on the active tab.
- **Dark / Bright Editorial Theme Toggle (`☀ BRIGHT` / `☾ DARK`):** Synced across Popup, Welcome Playground, and injected Shadow DOM overlays via `chrome.storage.sync`.
- **1-Click Batch Snippet Export:** Export your 10 most recent copied locators as a structured snippet block directly from the Popup.

---

## Performance, Memory & Browser Compatibility

- **Broad Chromium Compatibility (`minimum_chrome_version: "88"`):** Callback-safe Chrome MV3 API wrappers and explicit CSS positioning work across Chrome 88–135+, Edge, Brave, Vivaldi, and Arc.
- **Zero Idle Listener Overhead:** `mousemove`, `click`, `scroll`, and `resize` listeners attach *only* while Inspector Mode is active and detach immediately on exit.
- **Zero Detached-DOM Memory Leaks:** Uses `WeakMap` for hover locator memoization and `WeakRef` for context-menu target tracking so Single-Page App (SPA) DOM nodes are garbage-collected normally.
- **Targeted `O(k)` DOM Queries & `requestAnimationFrame` Coalescing:** Eliminates full-page `querySelectorAll('*')` array allocations during hover and role resolution.
