<div align="center">
  <img src="./assets/logo.svg" alt="XPath Selector Pro Logo" width="112" height="112" />

  <h1>XPath Selector Pro</h1>

  <p>
    <strong>Production-Grade Smart XPath, CSS &amp; Playwright Locator Inspector for QA &amp; Test Automation Engineers</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Chrome_Extension-Manifest_V3-FF5A26?style=flat-square&logo=googlechrome&logoColor=white" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Chromium-v88%2B-111111?style=flat-square&logo=googlechrome&logoColor=EAE8E3" alt="Chrome 88+" />
    <img src="https://img.shields.io/badge/Playwright-TS%2FJS_%7C_Python-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright" />
    <img src="https://img.shields.io/badge/Selenium-Python_%7C_Java-43B02A?style=flat-square&logo=selenium&logoColor=white" alt="Selenium" />
    <img src="https://img.shields.io/badge/Dependencies-Zero_(0_KB_Idle)-EAE8E3?style=flat-square" alt="Zero Dependencies" />
  </p>

  <p>
    <a href="#install-in-4-steps-zero-build-required">Quick Install</a> •
    <a href="#application-screenshots">Screenshots</a> •
    <a href="#key-capabilities">Capabilities</a> •
    <a href="#inspector-keyboard-shortcuts">Shortcuts</a> •
    <a href="#project-structure">Architecture</a>
  </p>
</div>

---

**XPath Selector Pro (`v1.1.0`)** is a zero-dependency Chrome Extension built for **Software Quality Assurance (SQA)**, **Test Automation**, and **Software Engineering** teams working with **Selenium** and **Playwright** across modern web applications, SPAs, Shadow DOM components, and multi-frame (`<iframe>`) architectures — styled in a high-contrast **Swiss Brutalist Editorial Dark / Bright** developer interface.

---

## Application Screenshots

### 1. Live Inspector Overlay & Multi-Locator Floating Card
Hover any element for `<1ms` uniqueness badges (`1 OF 1`), automatically skip volatile dynamic IDs (such as `id="mui-849201"`), freeze transient CSS `:hover` menus with `F`, and click to pin the multi-locator card:

![Live Inspector Overlay & Multi-Locator Floating Card](./assets/screenshots/live-inspector-overlay.png)

### 2. Extension Popup — Swiss Dark vs. Swiss Bright Theme
Switch between **5 automation output modes**, validate expressions live with the **XPath / CSS Verifier** (`XPATH • 1 OF 1`), configure smart engine rules, and export recent locators:

<div align="center">
  <img src="./assets/screenshots/popup-dark-vs-bright.png" alt="Extension Popup Dark and Bright Themes" width="760" />
</div>

### 3. Editorial Onboarding Guide & Metrics Dashboard (`☾ DARK`)
Opens automatically on install with live framework configuration, keyboard cheat sheet, and an interactive 4-challenge QA sandbox:

![Editorial Onboarding Dashboard](./assets/screenshots/welcome-hero.png)

### 4. Live Framework Configuration & Keyboard Matrix (`☀ BRIGHT`)
Full theme parity synced instantaneously across the Popup, Welcome Playground, and Shadow DOM Inspector Overlay via `chrome.storage.sync`:

![Bright Theme Setup and QA Sandbox](./assets/screenshots/bright-theme-setup.png)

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
- **5 Automation Output Modes:**
  - Raw XPath / CSS (`//button[@data-testid='submit-order']`)
  - Playwright TypeScript / JS (`page.getByRole('button', { name: 'Sign In' })`)
  - Playwright Python (`page.get_by_test_id("submit-order")`)
  - Selenium Python (`driver.find_element(By.XPATH, "...")`)
  - Selenium Java (`driver.findElement(By.xpath("..."))`)
- **Automatic Dynamic ID Rejection:** Detects and skips volatile hashes, UUIDs, and framework-generated numeric IDs (`mui-*`, `ember*`, `react-*`, etc.) while prioritizing custom test attributes (`data-testid`, `data-cy`, `data-qa`, `data-test`).
- **Live XPath / CSS Verifier (Popup):** Type or paste any XPath or CSS selector in the extension popup to check live match counts and flash-highlight matching elements on the active tab.
- **Shadow DOM & Multi-Frame (`<iframe>`) Support:** Traverses open Shadow DOM trees and runs across nested frames (`all_frames: true`) while surfacing context badges (`#SHADOW-ROOT`, `<IFRAME>`).
- **1-Click Batch Snippet Export:** Export your 10 most recent copied locators as a structured snippet block directly from the Popup.

---

## Inspector Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt+Shift+X` (`Ctrl+Shift+X` on macOS) | Toggle Inspector Mode on / off |
| `Click` | Pin target element & open floating Multi-Locator Card |
| `R` | Copy **Smart Relative XPath** |
| `A` | Copy **Absolute XPath** |
| `P` | Copy **Smart Playwright / Framework Locator** |
| `F` | **Freeze / Unfreeze** hovered target (ideal for transient `:hover` dropdowns & tooltips) |
| `Esc` | Unpin card & exit Inspector Mode |

---

## Project Structure

```text
XPathSelector/
├── assets/
│   ├── logo.svg                 # Vector brand mark (Swiss Editorial reticle)
│   ├── logo.png                 # 512x512 high-DPI raster brand logo
│   └── screenshots/             # 2x Retina application UI screenshots
└── xpath-selector-pro/          # Unpacked Chrome MV3 Extension root
    ├── manifest.json            # Chrome Extension Manifest V3 (min Chrome 88)
    ├── background.js            # Service worker (context menus, shortcuts, badge state)
    ├── content/
    │   ├── locatorEngine.js     # Smart XPath, CSS & Playwright locator generator
    │   ├── content.js           # Zero-idle Shadow DOM inspector overlay & verifier bridge
    │   └── content.css          # Isolated Swiss Editorial overlay styles
    ├── popup/
    │   ├── popup.html           # Extension popup UI & Live XPath/CSS Verifier
    │   ├── popup.css
    │   └── popup.js
    ├── welcome/
    │   ├── welcome.html         # Onboarding guide & 4-challenge QA Playground
    │   ├── demo-frame.html      # Nested iframe test target for multi-frame verification
    │   ├── welcome.css
    │   └── welcome.js
    └── icons/                   # Extension toolbar & store icons (16px, 48px, 128px)
```

---

## Performance, Memory & Browser Compatibility

- **Broad Chromium Compatibility (`minimum_chrome_version: "88"`):** Callback-safe Chrome MV3 API wrappers and explicit CSS positioning work across Chrome 88–135+, Edge, Brave, Vivaldi, and Arc.
- **Zero Idle Listener Overhead:** `mousemove`, `click`, `scroll`, and `resize` listeners attach *only* while Inspector Mode is active and detach immediately on exit.
- **Zero Detached-DOM Memory Leaks:** Uses `WeakMap` for hover locator memoization and `WeakRef` for context-menu target tracking so Single-Page App (SPA) DOM nodes are garbage-collected normally.
- **Targeted `O(k)` DOM Queries & `requestAnimationFrame` Coalescing:** Eliminates full-page `querySelectorAll('*')` array allocations during hover and ARIA role resolution.

---

## Tags & Topics

`automation` • `test-automation` • `qa-automation` • `quality-assurance` • `sqa` • `software-engineering` • `web-testing` • `ui-testing` • `end-to-end-testing` • `api-testing` • `selenium` • `webdriver` • `playwright` • `xpath` • `css-selectors` • `chrome-extension` • `manifest-v3` • `devtools` • `testing-tools` • `javascript`
