<div align="center">
  <img src="./assets/logo.svg" alt="XPath Selector Pro Logo" width="112" height="112" />

  <h1>XPath Selector Pro</h1>

  <p>
    <strong>Smart XPath, CSS &amp; Playwright Locator Inspector for QA &amp; Test Automation Engineers</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Chrome_Extension-Manifest_V3-FF5A26?style=flat-square&logo=googlechrome&logoColor=white" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Chromium-v88%2B-111111?style=flat-square&logo=googlechrome&logoColor=EAE8E3" alt="Chrome 88+" />
    <img src="https://img.shields.io/badge/Playwright-TS%2FJS_%7C_Python-2EAD33?style=flat-square&logo=playwright&logoColor=white" alt="Playwright" />
    <img src="https://img.shields.io/badge/Selenium-Python_%7C_Java-43B02A?style=flat-square&logo=selenium&logoColor=white" alt="Selenium" />
    <img src="https://img.shields.io/badge/Dependencies-0-EAE8E3?style=flat-square" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/PRs-welcome-22c55e?style=flat-square" alt="PRs Welcome" />
  </p>

  <p>
    <a href="#7-installation">Quick Install</a> •
    <a href="#5-screenshots">Screenshots</a> •
    <a href="#4-solution">Solution</a> •
    <a href="#12-future-roadmap">Roadmap</a> •
    <a href="#13-contributing">Contributing</a>
  </p>
</div>

---

## Agenda

1. [Abstract](#1-abstract)
2. [Summary](#2-summary)
3. [Problem Statement](#3-problem-statement)
4. [Solution](#4-solution)
5. [Screenshots](#5-screenshots)
6. [Features](#6-features)
7. [Installation](#7-installation)
8. [Usage](#8-usage)
9. [Supported Output Formats](#9-supported-output-formats)
10. [Architecture](#10-architecture)
11. [Known Limitations](#11-known-limitations)
12. [Future Roadmap](#12-future-roadmap)
13. [Contributing](#13-contributing)
14. [License](#14-license)

---

## 1. Abstract

UI test automation suites often fail because of **brittle element locators** rather than real product defects. Auto-generated IDs from frameworks such as React, MUI, Angular, and Ember change between renders or builds. Absolute XPaths break when a wrapper `<div>` is added. The browser's built-in *Copy XPath* output is often not unique and is not tailored to any test framework.

**XPath Selector Pro** is a lightweight Chrome extension that addresses this at the point where locators are created. It inspects any element on a live page and produces a **Smart Relative XPath**, an **Absolute XPath**, and a **framework-specific best-practice locator** (Playwright `getByRole` / `getByTestId`, or an optimized CSS selector). Each locator is checked against the live DOM and shown with a uniqueness badge (`1 OF 1` or `N OF M`). It runs entirely locally, needs no build step, and follows Manifest V3 Content Security Policy rules strictly.

---

## 2. Summary

| Aspect | Details |
|---|---|
| **Type** | Chrome / Chromium browser extension (Manifest V3, `v1.1.0`) |
| **Audience** | QA engineers, SDETs, and test automation developers |
| **Frameworks** | Selenium (Python, Java), Playwright (TypeScript/JS, Python), Raw XPath/CSS |
| **Activation** | Inspector Mode (`Alt+Shift+X`) or right-click context menu |
| **Tech Stack** | Vanilla JavaScript, HTML5, CSS3, with no npm and no bundler |
| **Privacy** | Runs locally, makes no external network requests, collects no telemetry |
| **Compatibility** | Chrome 88+ and Chromium-based browsers (Edge, Brave, Vivaldi, Arc) |
| **UI** | Swiss editorial dark / bright theme, synced across all surfaces |

---

## 3. Problem Statement

Test automation engineers regularly run into these issues when writing UI tests:

1. **Dynamic, auto-generated IDs.** Attributes such as `id="mui-849201"`, `id=":r3:"`, or UUID-based IDs change between builds or renders, so tests that depend on them break.
2. **Brittle DevTools output.** Chrome's *Copy XPath* often returns `//*[@id="mui-849201"]` or a positional path like `/html/body/div[3]/div[2]/button[1]`, which fails after small layout changes.
3. **No uniqueness feedback.** Engineers copy a locator, paste it into a test, run the suite, and only then learn it matches 3 elements instead of 1.
4. **Framework translation overhead.** The same locator has to be rewritten by hand for `driver.find_element(By.XPATH, ...)`, `driver.findElement(By.xpath(...))`, or `page.getByRole(...)`, with quotes escaped correctly each time.
5. **Hard-to-reach elements.** Hover-only dropdowns disappear before they can be inspected. Elements inside **Shadow DOM** or **iframes** need special handling, and nothing warns the developer.
6. **Blocked right-click.** Some web apps disable the context menu, so right-click-based tools stop working.

**Result:** flaky tests, slow test authoring, and maintenance time spent fixing locators instead of testing the product.

---

## 4. Solution

XPath Selector Pro moves locator quality checks to the moment the locator is created:

| Problem | How XPath Selector Pro Solves It |
|---|---|
| Dynamic IDs | A built-in detector rejects volatile IDs (4+ digits, UUIDs, hex hashes, `mui-`, `react-`, `radix-`, `ember`, `ng-`, `:r1:` and similar) |
| Brittle XPaths | A priority-based engine prefers test attributes, then stable IDs, then semantic attributes, then normalized text. If the result is not unique, it anchors to the nearest unique ancestor and uses positional `[n]` only as a last resort |
| No uniqueness feedback | Every locator is evaluated against the live DOM and shown with a green `1 OF 1` or amber `N OF M` badge |
| Framework rewriting | One-click output in 5 formats with correct quote escaping |
| Hover menus | Press `F` to **freeze** the hovered target before the menu closes |
| Shadow DOM / iframes | `⚠ SHADOW DOM` and `⚠ IFRAME` warnings with guidance in the built-in manual |
| Blocked right-click | Inspector Mode captures clicks in the capture phase, so it works even when `contextmenu` is disabled |

### Locator Priority Strategy

```text
1. Custom test attributes   →  data-testid, data-cy, data-qa, data-test (configurable)
2. Stable id                →  skipped automatically if dynamic
3. Semantic attributes      →  name, aria-label, placeholder, title, alt, role + text, clean href
4. Normalized text          →  normalize-space(.)='...'  (concat() escaping for mixed quotes)
5. Unique ancestor anchor   →  //section[@data-testid='cart']//button[normalize-space(.)='Add']
6. Positional fallback      →  (//button[...])[2]   (last resort only)
```

Playwright output follows the [official locator priority](https://playwright.dev/docs/locators): `getByTestId` → `getByRole` → `getByLabel` → `getByPlaceholder` → `getByText` → CSS fallback.

---

## 5. Screenshots

### Live Inspector Overlay & Multi-Locator Floating Card
Hover any element to see its uniqueness badge (`1 OF 1`), skip volatile dynamic IDs automatically (such as `id="mui-849201"`), freeze CSS `:hover` menus with `F`, and click to pin the locator card:

![Live Inspector Overlay & Multi-Locator Floating Card](./assets/screenshots/live-inspector-overlay.png)

### Extension Popup: Dark vs. Bright Theme
Switch between **5 output modes**, test expressions with the **XPath / CSS Verifier**, configure engine rules, and export recent locators:

<div align="center">
  <img src="./assets/screenshots/popup-dark-vs-bright.png" alt="Extension Popup Dark and Bright Themes" width="760" />
</div>

### Onboarding Guide (`☾ DARK`)
Opens automatically on install, with live framework configuration, a keyboard cheat sheet, and an interactive 4-challenge QA sandbox:

![Editorial Onboarding Dashboard](./assets/screenshots/welcome-hero.png)

### Framework Configuration & Keyboard Matrix (`☀ BRIGHT`)
The theme stays in sync across the popup, playground, and inspector overlay via `chrome.storage.sync`:

![Bright Theme Setup and QA Sandbox](./assets/screenshots/bright-theme-setup.png)

---

## 6. Features

- **Inspector Mode:** highlight overlay, tag pill with live match count, and a floating locator card
- **Right-click context menu:** copy a Relative XPath, Absolute XPath, or Smart Locator from any element
- **In-mode keyboard shortcuts:** `R`, `A`, `P` to copy, `F` to freeze, `Esc` to exit
- **Live XPath / CSS Verifier:** test any selector from the popup and highlight the first match on the page
- **Recent history:** last 10 copied locators, one-click re-copy, and batch export
- **Configurable:** custom attribute priority, dynamic-ID filtering, auto-close after copy
- **Dark / Bright theme:** synced across the popup, guide page, and on-page overlay
- **Interactive playground:** built-in practice page with 4 challenges (dynamic IDs, hover-freeze, uniqueness, Shadow DOM and iframe)
- **Full CSS isolation:** all on-page UI is rendered inside a Shadow DOM and removed when inactive

---

## 7. Installation

> No build step required.

1. Clone or download this repository:
   ```bash
   git clone https://github.com/usmanjaved156/XPathSelector.git
   ```
2. Open Chrome (`v88+`) or any Chromium browser (Edge, Brave, Vivaldi, Arc) and go to `chrome://extensions`.
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the **[`xpath-selector-pro`](./xpath-selector-pro)** folder.

The Guide & Playground page opens automatically after the first install.

---

## 8. Usage

### Mode 1: Inspector Mode (recommended)

| Shortcut | Action |
| :--- | :--- |
| `Alt+Shift+X` (`Ctrl+Shift+X` on macOS) | Toggle Inspector Mode on / off |
| `Click` | Pin the target element and open the locator card |
| `R` | Copy **Smart Relative XPath** |
| `A` | Copy **Absolute XPath** |
| `P` | Copy **Smart Playwright / Framework Locator** |
| `F` | **Freeze / unfreeze** the hovered target (useful for `:hover` dropdowns and tooltips) |
| `Esc` | Close the card and exit Inspector Mode |

You can change the global shortcut at `chrome://extensions/shortcuts`.

### Mode 2: Right-Click

Right-click any element → **XPath Selector Pro** → choose a locator type. The formatted locator is copied to the clipboard and a toast confirms it.

---

## 9. Supported Output Formats

| Framework | Example Output |
|---|---|
| Raw | `//input[@data-testid='email-input']` |
| Playwright (TS/JS) | `page.getByTestId('email-input')` |
| Playwright (Python) | `page.get_by_test_id("email-input")` |
| Selenium (Python) | `driver.find_element(By.XPATH, "//input[@data-testid='email-input']")` |
| Selenium (Java) | `driver.findElement(By.xpath("//input[@data-testid='email-input']"))` |

---

## 10. Architecture

```mermaid
flowchart LR
    Popup["Popup UI"] -->|runtime messages| BG["background.js (Service Worker)"]
    Shortcut["Alt+Shift+X"] --> BG
    CtxMenu["Context Menu"] --> BG
    BG -->|tabs.sendMessage per frameId| CS["content.js (Inspector + Shadow DOM UI)"]
    CS --> Engine["locatorEngine.js (pure functions)"]
    CS --> Sync[("chrome.storage.sync: settings")]
    CS --> Local[("chrome.storage.local: history")]
    Popup --> Sync
    Popup --> Local
```

```text
XPathSelector/
├── .github/                     # Issue & pull request templates
├── assets/
│   ├── logo.svg / logo.png      # Brand mark
│   └── screenshots/             # README screenshots
├── CONTRIBUTING.md              # Contribution guide
└── xpath-selector-pro/          # Unpacked Chrome MV3 extension root
    ├── manifest.json            # Manifest V3 (minimum_chrome_version: 88)
    ├── background.js            # Stateless service worker: commands, context menu, routing
    ├── content/
    │   ├── locatorEngine.js     # XPath / CSS / Playwright generation and uniqueness checks
    │   ├── content.js           # Inspector overlay, shortcuts, toast, clipboard, history
    │   └── content.css          # Styles injected only inside the Shadow DOM root
    ├── popup/                   # Settings, Live Verifier, history
    ├── welcome/                 # Onboarding guide, playground, demo iframe
    └── icons/                   # 16 / 48 / 128 px icons
```

**Design principles**

- **No volatile state in the service worker.** Everything is persisted in `chrome.storage`.
- **Strict CSP.** No inline scripts, no inline event handlers, no `eval`, no remote code.
- **Low idle overhead.** Hover, click, and scroll listeners are attached only while Inspector Mode is active.
- **Leak-safe caching.** A `WeakMap` hover cache and a `WeakRef` for the last right-clicked element let removed SPA nodes be garbage-collected.
- **Targeted DOM queries.** Role resolution uses narrow selectors with early exit instead of scanning every element.

---

## 11. Known Limitations

- Chrome does not allow extensions on `chrome://` pages, the Chrome Web Store, or other internal browser pages.
- **Cross-origin iframes** are inspected inside their own frame. The parent `frameLocator` chain is not generated yet (see the roadmap).
- XPath **cannot cross Shadow DOM boundaries**. For shadow elements, use the Playwright or CSS output, or Selenium 4's `shadow_root` API.
- Locators are checked against the **current DOM state only**. Content that changes later (lazy loading, A/B tests) can still affect uniqueness.
- There is no automated test suite yet. Testing is manual (see [CONTRIBUTING.md](CONTRIBUTING.md#5-testing-checklist)).

---

## 12. Future Roadmap

| Priority | Feature | Description |
|---|---|---|
| 🔴 High | **Page Object Model Generator** | Shift-click multiple elements and export a ready-to-use POM class (TS / Python / Java) with auto-named properties |
| 🔴 High | **iframe & Shadow DOM chaining** | Generate `page.frameLocator(...)` chains and Selenium `switch_to.frame(...)` / `shadow_root` blocks automatically |
| 🟠 Medium | **Locator Resilience Score** | A 0–100 stability score per locator, plus optional fallback locators |
| 🟠 Medium | **DevTools Sidebar Panel** | An "XPath Pro" pane in Chrome DevTools that follows the `$0` selection |
| 🟠 Medium | **Relational XPath Builder** | Choose an anchor element and a target to generate axis-based XPaths for dynamic tables |
| 🟢 Low | **More frameworks** | Cypress, WebdriverIO, Selenium C#, Robot Framework, TestCafe |
| 🟢 Low | **Firefox support** | Port to Firefox using the WebExtensions MV3 API |
| 🟢 Low | **Automated test suite + CI** | Engine unit tests with a DOM fixture runner (e.g. jsdom) and a GitHub Actions workflow |
| 🟢 Low | **Chrome Web Store release** | Packaged, signed public release |

Have an idea? [Open a feature request](https://github.com/usmanjaved156/XPathSelector/issues/new?template=feature_request.md).

---

## 13. Contributing

Contributions are welcome, whether they are bug reports, documentation fixes, new framework formatters, or roadmap features.

**Quick start**

```bash
# 1. Fork the repository on GitHub, then clone your fork
git clone https://github.com/<your-username>/XPathSelector.git
cd XPathSelector

# 2. Create a feature branch
git checkout -b feat/short-description

# 3. Load xpath-selector-pro/ via chrome://extensions → Load unpacked
#    Make changes, then click ↻ Reload on the extension card to test

# 4. Commit using Conventional Commits and push
git commit -m "feat(engine): add Cypress formatter"
git push origin feat/short-description

# 5. Open a Pull Request against main
```

Read **[CONTRIBUTING.md](CONTRIBUTING.md)** for coding standards, the manual test checklist, and the pull request process.

**Good first contributions**

- Add a new output format (e.g. Cypress `cy.get(...)` / `cy.xpath(...)`) in `formatForFramework()`
- Extend the dynamic-ID patterns for more UI frameworks
- Improve accessibility of the popup and guide page
- Set up a jsdom-based unit test harness for `locatorEngine.js`

---

## 14. License

No license has been chosen yet. Until one is added, all rights are reserved by the author. Adding an OSI-approved license (for example MIT) is recommended before accepting outside contributions.

---

## Tags & Topics

`automation` • `test-automation` • `qa-automation` • `quality-assurance` • `sqa` • `software-engineering` • `web-testing` • `ui-testing` • `end-to-end-testing` • `selenium` • `webdriver` • `playwright` • `xpath` • `css-selectors` • `chrome-extension` • `manifest-v3` • `devtools` • `testing-tools` • `javascript`
