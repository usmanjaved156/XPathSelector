# XPath Selector Pro (Manifest V3 — v1.1.0)

Production-grade, zero-dependency **Chrome Extension** for **QA & Test Automation Engineers** working with **Selenium** and **Playwright**, styled in a high-contrast **Swiss Editorial Dark / Bright** developer interface.

---

## Install in 4 Steps (Zero Build Required)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/usmanjaved156/XPathSelector.git
   ```
2. Open Google Chrome (`v88+`) or any Chromium browser (Edge, Brave, Vivaldi, Arc) and navigate to `chrome://extensions`.
3. Enable the **Developer mode** toggle in the top-right corner.
4. Click **Load unpacked** in the top-left toolbar and select the **[`xpath-selector-pro`](./xpath-selector-pro)** folder — the **Editorial Guide & Live QA Playground** will open automatically.

---

## Key Capabilities

- **Dual Activation Modes**
  - **Inspector Mode (`Alt+Shift+X` / `Ctrl+Shift+X` on macOS):** Hover elements for `<1ms` live match badges (`1 OF 1`), freeze disappearing `:hover` menus with `F`, and click or press hotkeys to copy.
  - **Right-Click Context Menu:** Copy Relative XPath, Absolute XPath, or Smart / Framework Locator directly from any webpage element.
- **Smart Framework Locators:** Generates resilient Relative XPaths, CSS selectors, and framework-ready Selenium / Playwright locators.
- **Live XPath / CSS Verifier (Popup):** Type or paste any XPath or CSS selector in the extension popup to check live match counts and flash-highlight matching elements on the active tab.
- **Dark / Bright Editorial Theme Toggle (`☀ BRIGHT` / `☾ DARK`):** Synced across Popup, Welcome Playground, and injected Shadow DOM overlays via `chrome.storage.sync`.
- **1-Click Batch Snippet Export:** Export your 10 most recent copied locators as a structured snippet block directly from the Popup.
- **Multi-Frame & Shadow DOM Isolation:** Works across iframes (`all_frames: true`) while keeping inspector UI isolated from host-page styles.

---

## Inspector Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt+Shift+X` (`Ctrl+Shift+X` on macOS) | Toggle Inspector Mode on/off |
| `Click` or `R` | Copy Smart Relative XPath |
| `A` | Copy Absolute XPath |
| `P` | Copy Framework / Playwright Locator |
| `F` | Freeze / unfreeze hover target (ideal for transient dropdowns & tooltips) |
| `Esc` | Exit Inspector Mode |

---

## Project Structure

```text
XPathSelector/
└── xpath-selector-pro/          # Unpacked Chrome MV3 Extension root
    ├── manifest.json            # Chrome Extension Manifest V3 (min Chrome 88)
    ├── background.js            # Service worker (context menus, shortcuts, badge state)
    ├── content/
    │   ├── locatorEngine.js     # Smart XPath, CSS & Playwright locator generator
    │   ├── content.js           # Zero-idle inspector overlay, hotkeys & verifier bridge
    │   └── content.css          # High-contrast Swiss Editorial overlay styles
    ├── popup/
    │   ├── popup.html           # Extension popup UI & Live XPath/CSS Verifier
    │   ├── popup.css
    │   └── popup.js
    ├── welcome/
    │   ├── welcome.html         # Onboarding guide & interactive QA Playground
    │   ├── demo-frame.html      # Nested iframe test target for multi-frame verification
    │   ├── welcome.css
    │   └── welcome.js
    └── icons/                   # Extension icons (16px, 48px, 128px)
```

---

## Performance, Memory & Browser Compatibility

- **Broad Chromium Compatibility (`minimum_chrome_version: "88"`):** Callback-safe Chrome MV3 API wrappers and explicit CSS positioning work across Chrome 88–135+, Edge, Brave, Vivaldi, and Arc.
- **Zero Idle Listener Overhead:** `mousemove`, `click`, `scroll`, and `resize` listeners attach *only* while Inspector Mode is active and detach immediately on exit.
- **Zero Detached-DOM Memory Leaks:** Uses `WeakMap` for hover locator memoization and `WeakRef` for context-menu target tracking so Single-Page App (SPA) DOM nodes are garbage-collected normally.
- **Targeted `O(k)` DOM Queries & `requestAnimationFrame` Coalescing:** Eliminates full-page `querySelectorAll('*')` array allocations during hover and role resolution.
