# Contributing to XPath Selector Pro

Thank you for helping improve XPath Selector Pro. This guide explains how to set up the project, follow the coding standards, test your changes, and submit a pull request.

---

## Table of Contents

1. [Ways to Contribute](#1-ways-to-contribute)
2. [Development Setup](#2-development-setup)
3. [Project Structure](#3-project-structure)
4. [Coding Standards](#4-coding-standards)
5. [Testing Checklist](#5-testing-checklist)
6. [Commit Message Convention](#6-commit-message-convention)
7. [Pull Request Process](#7-pull-request-process)
8. [Reporting Bugs](#8-reporting-bugs)
9. [Requesting Features](#9-requesting-features)
10. [Code of Conduct](#10-code-of-conduct)

---

## 1. Ways to Contribute

- 🐛 **Report bugs:** include the page URL (if public), the element, the expected locator, and the actual locator
- 💡 **Suggest features:** see the [Future Roadmap](README.md#12-future-roadmap)
- 🧩 **Add framework formatters:** Cypress, WebdriverIO, Selenium C#, Robot Framework, and others
- 🧠 **Improve the locator engine:** better dynamic-ID detection, smarter ancestor anchoring
- 🎨 **Improve the UI or accessibility:** keyboard navigation, contrast, screen reader labels
- 📝 **Improve the documentation:** README, guide page, code comments

---

## 2. Development Setup

**Requirements**

- Google Chrome 88+ (or another Chromium-based browser)
- Git
- *(Optional)* Node.js, used only for `node --check` syntax validation

**Steps**

```bash
git clone https://github.com/<your-username>/XPathSelector.git
cd XPathSelector
git remote add upstream https://github.com/usmanjaved156/XPathSelector.git
git checkout -b feat/your-feature
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `xpath-selector-pro/` folder.
3. After editing code, click **↻ Reload** on the extension card, then refresh the target page.

**Debugging tips**

| Component | How to Inspect |
|---|---|
| `background.js` | `chrome://extensions` → *Service worker* link → DevTools console |
| `popup/*` | Right-click the toolbar icon → *Inspect popup* |
| `content/*` | DevTools on the target page → Console (select the extension context) |
| `welcome/*` | Open the guide tab → normal DevTools |

---

## 3. Project Structure

| File | Responsibility |
|---|---|
| `content/locatorEngine.js` | **Pure functions only.** Locator generation, escaping, uniqueness checks. No UI code here |
| `content/content.js` | Inspector Mode, Shadow DOM overlay, keyboard shortcuts, clipboard, history |
| `content/content.css` | Styles loaded **only** inside the Shadow DOM root |
| `background.js` | Stateless service worker: commands, context menus, message routing |
| `popup/` | Settings, Live Verifier, history |
| `welcome/` | Onboarding guide and interactive playground |

**Adding a new output format** usually involves:

1. Add a `case` in `formatForFramework()` in `locatorEngine.js`
2. Add an `<option>` in `popup/popup.html`
3. Add labels in `FRAMEWORK_LABELS` (`content.js`) and `FRAMEWORK_SHORT` (`popup.js`)
4. Add a button and sample output in `welcome/welcome.html` and `welcome/welcome.js`
5. Update the formats table in `README.md`

---

## 4. Coding Standards

### Hard rules (pull requests that break these will not be merged)

- ✅ **Manifest V3 only**
- ✅ **No dependencies and no build step.** Plain JavaScript, HTML, and CSS
- ❌ **No inline `<script>` tags** and **no inline event handlers** (`onclick=`, `onchange=`, …)
- ❌ **No `eval()`, `new Function()`, or remote scripts, fonts, or CDNs**
- ❌ **No global mutable state in `background.js`.** Use `chrome.storage`
- ✅ **All on-page UI must stay inside the Shadow DOM** container
- ✅ **Chrome 88 compatibility.** Avoid `Object.hasOwn`, `structuredClone`, `Array.prototype.at`, the CSS `inset` shorthand, top-level `await`, and other newer APIs. Use callback-style Chrome APIs (or the existing Promise wrappers in `background.js`)

### Style

- 2-space indentation, single quotes, semicolons
- Prefer `const`, then `let`. Never use `var`
- Write descriptive names and add JSDoc comments to exported or public functions
- Build DOM elements with `document.createElement` and `textContent`. **Never** use `innerHTML` with page-derived data
- Keep hover-path code fast: no full-DOM scans (`querySelectorAll('*')`) during `mousemove`

### Performance

- Attach expensive listeners only while Inspector Mode is active
- Throttle visual updates with `requestAnimationFrame`
- Use `WeakMap` or `WeakRef` when caching DOM element references

---

## 5. Testing Checklist

There is no automated test suite yet. Adding one is on the roadmap, and contributions are welcome. Until then, please check the following manually before opening a pull request.

**Static checks**

```bash
# Syntax-check every JS file (requires Node.js)
node --check xpath-selector-pro/background.js
node --check xpath-selector-pro/content/locatorEngine.js
node --check xpath-selector-pro/content/content.js
node --check xpath-selector-pro/popup/popup.js
node --check xpath-selector-pro/welcome/welcome.js
```

- [ ] `chrome://extensions` shows **no errors** after reload
- [ ] No CSP errors in any console

**Functional checks (use the built-in Guide & Playground page)**

- [ ] Inspector Mode toggles with the popup button, `Alt+Shift+X`, and the playground button
- [ ] Challenge 1: the dynamic ID `mui-xxxxxx` is **not** used in the generated XPath
- [ ] Challenge 2: `F` freezes the hover menu item and the locator copies correctly
- [ ] Challenge 3: the unanchored buttons show amber `N OF 3` and the anchored one shows green `1 OF 1`
- [ ] Challenge 4: the `⚠ SHADOW DOM` and `⚠ IFRAME` badges appear
- [ ] `R` / `A` / `P` copy the correct format for **all 5 frameworks**
- [ ] The right-click context menu works on a normal website
- [ ] History records items; re-copy, export, and clear work
- [ ] The Bright/Dark toggle syncs across the popup, guide, and overlay
- [ ] `Esc` exits cleanly and **no overlay elements remain** in the page DOM
- [ ] Restricted pages (`chrome://`) show a friendly notice without console errors

---

## 6. Commit Message Convention

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <short summary>
```

| Type | Use For |
|---|---|
| `feat` | New feature |
| `fix` | Bug fix |
| `perf` | Performance improvement |
| `refactor` | Code change with no behavior change |
| `docs` | Documentation only |
| `style` | CSS or formatting changes |
| `test` | Adding or updating tests |
| `chore` | Tooling or maintenance |

**Scopes:** `engine`, `content`, `popup`, `welcome`, `background`, `manifest`, `docs`

**Examples**

```text
feat(engine): add Cypress output formatter
fix(content): prevent overlay residue after Esc in iframes
perf(engine): skip textContent for large container nodes
docs: add troubleshooting section to README
```

---

## 7. Pull Request Process

1. **Sync** your branch with the latest `main` (`git fetch upstream && git rebase upstream/main`).
2. Keep pull requests **small and focused**, one feature or fix per PR.
3. Fill in the **pull request template** (summary, screenshots for UI changes, completed checklist).
4. Update `README.md` and the guide page if user-facing behavior changes.
5. Bump `version` in `manifest.json` for releasable changes, following [SemVer](https://semver.org/):
   - `PATCH` (1.1.**x**): bug fixes
   - `MINOR` (1.**x**.0): new backward-compatible features
   - `MAJOR` (**x**.0.0): breaking changes
6. A maintainer will review it. Please respond to feedback and push follow-up commits to the same branch.

---

## 8. Reporting Bugs

Open an issue using the **Bug Report** template and include:

- Chrome version (`chrome://version`) and operating system
- Extension version (from `manifest.json`)
- Steps to reproduce
- A minimal HTML snippet of the target element, if possible
- Expected locator vs. actual locator
- Console errors (screenshots help)

> 🔒 **Security issues:** please do **not** open a public issue. Contact the maintainer privately.

---

## 9. Requesting Features

Open an issue using the **Feature Request** template. Describe the **testing problem** first, then your proposed solution. Check the [roadmap](README.md#12-future-roadmap) and existing issues first to avoid duplicates.

---

## 10. Code of Conduct

Be respectful, constructive, and inclusive. Harassment, discrimination, or personal attacks are not tolerated. Focus feedback on the code, not the person.

---

Thank you for contributing. 🧡
