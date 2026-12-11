/**
 * XPath Selector Pro — Editorial Welcome Guide & Playground Controller
 */
(() => {
  const SAMPLE_OUTPUTS = {
    raw: "//button[@data-testid='submit-order']",
    'playwright-ts': "page.getByTestId('submit-order')",
    'playwright-py': 'page.get_by_test_id("submit-order")',
    'selenium-py': 'driver.find_element(By.XPATH, "//button[@data-testid=\'submit-order\']")',
    'selenium-java': 'driver.findElement(By.xpath("//button[@data-testid=\'submit-order\']"))'
  };

  const fwButtons = Array.prototype.slice.call(document.querySelectorAll('.fw-option[data-fw]'));
  const frameworkPreviewCode = document.getElementById('frameworkPreviewCode');
  const welcomeSyncBadge = document.getElementById('welcomeSyncBadge');
  const welcomeThemeBtn = document.getElementById('welcomeThemeBtn');
  const heroLaunchBtn = document.getElementById('heroLaunchBtn');
  const launchBtn = document.getElementById('launchPlaygroundInspectorBtn');
  const launchBtnText = document.getElementById('launchBtnText');
  const sandboxLoginForm = document.getElementById('sandboxLoginForm');
  const regenerateDynamicIdBtn = document.getElementById('regenerateDynamicIdBtn');
  const dynamicIdDisplay = document.getElementById('dynamicIdDisplay');
  const shadowHostDemo = document.getElementById('shadowHostDemo');
  const playgroundDemoIframe = document.getElementById('playgroundDemoIframe');
  const pasteVerifyTextarea = document.getElementById('pasteVerifyTextarea');
  const clearPasteBoxBtn = document.getElementById('clearPasteBoxBtn');
  const lastCopiedHint = document.getElementById('lastCopiedHint');
  const copyShortcutsUrlBtn = document.getElementById('copyShortcutsUrlBtn');

  let currentTheme = 'dark';
  let shadowRootRef = null;

  if (navigator.platform && navigator.platform.toUpperCase().indexOf('MAC') !== -1) {
    const labels = document.querySelectorAll('.js-shortcut-label');
    for (let i = 0; i < labels.length; i++) {
      labels[i].textContent = 'CTRL+SHIFT+X';
    }
  }

  function syncIframeAndShadowTheme(theme) {
    if (playgroundDemoIframe && playgroundDemoIframe.contentDocument && playgroundDemoIframe.contentDocument.body) {
      playgroundDemoIframe.contentDocument.body.classList.toggle('theme-bright', theme === 'bright');
    }
    if (shadowRootRef) {
      const card = shadowRootRef.querySelector('.shadow-card');
      if (card) {
        card.classList.toggle('theme-bright', theme === 'bright');
      }
    }
  }

  function applyThemeUI(theme) {
    currentTheme = theme === 'bright' ? 'bright' : 'dark';
    document.body.classList.toggle('theme-bright', currentTheme === 'bright');
    if (welcomeThemeBtn) {
      welcomeThemeBtn.textContent = currentTheme === 'bright' ? '☾ DARK' : '☀ BRIGHT';
    }
    syncIframeAndShadowTheme(currentTheme);
  }

  if (playgroundDemoIframe) {
    playgroundDemoIframe.addEventListener('load', () => {
      syncIframeAndShadowTheme(currentTheme);
    });
  }

  function applyFrameworkSelectionUI(fw) {
    const selected = SAMPLE_OUTPUTS[fw] ? fw : 'raw';
    for (let i = 0; i < fwButtons.length; i++) {
      fwButtons[i].classList.toggle('is-selected', fwButtons[i].dataset.fw === selected);
    }
    frameworkPreviewCode.textContent = SAMPLE_OUTPUTS[selected];
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get({ framework: 'raw', theme: 'dark' }, (res) => {
      if (!chrome.runtime.lastError && res) {
        applyFrameworkSelectionUI(res.framework);
        applyThemeUI(res.theme);
      }
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      if (changes.framework) {
        applyFrameworkSelectionUI(changes.framework.newValue);
      }
      if (changes.theme) {
        applyThemeUI(changes.theme.newValue);
      }
    });
  }

  if (welcomeThemeBtn) {
    welcomeThemeBtn.addEventListener('click', () => {
      const next = currentTheme === 'dark' ? 'bright' : 'dark';
      applyThemeUI(next);
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.set({ theme: next });
      }
    });
  }

  for (let i = 0; i < fwButtons.length; i++) {
    const btn = fwButtons[i];
    btn.addEventListener('click', () => {
      const fw = btn.dataset.fw || 'raw';
      applyFrameworkSelectionUI(fw);
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.set({ framework: fw }, () => {
          welcomeSyncBadge.textContent = 'SAVED ✓';
          setTimeout(() => {
            welcomeSyncBadge.textContent = 'SYNCED LIVE';
          }, 1100);
        });
      }
    });
  }

  function triggerToggle(event) {
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent('xsp:request-toggle'));
  }

  launchBtn.addEventListener('click', triggerToggle);
  if (heroLaunchBtn) {
    heroLaunchBtn.addEventListener('click', triggerToggle);
  }

  window.addEventListener('xsp:inspector-state', (event) => {
    const enabled = Boolean(event.detail && event.detail.enabled);
    launchBtn.classList.toggle('is-active', enabled);
    if (heroLaunchBtn) {
      heroLaunchBtn.classList.toggle('is-active', enabled);
      heroLaunchBtn.textContent = enabled ? 'STOP INSPECTOR (ESC)' : 'LAUNCH INSPECTOR';
    }
    launchBtnText.textContent = enabled
      ? 'INSPECTOR ACTIVE — CLICK OR [ESC] TO STOP'
      : 'LAUNCH INSPECTOR MODE HERE';
  });

  window.addEventListener('xsp:locator-copied', (event) => {
    if (event.detail && event.detail.locator) {
      lastCopiedHint.textContent = 'COPIED ✓ PRESS CTRL+V BELOW';
    }
  });

  sandboxLoginForm.addEventListener('submit', (event) => {
    event.preventDefault();
  });

  const currentDynamicBtn = document.getElementById('mui-849201');
  regenerateDynamicIdBtn.addEventListener('click', () => {
    const prefixes = ['mui-', 'radix-', 'react-', 'ember'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const digits = Math.floor(100000 + Math.random() * 900000);
    const nextId = prefix + digits;
    if (currentDynamicBtn) {
      currentDynamicBtn.id = nextId;
      dynamicIdDisplay.textContent = nextId;
      if (window.XPathLocatorEngine && window.XPathLocatorEngine.clearHoverCache) {
        window.XPathLocatorEngine.clearHoverCache();
      }
    }
  });

  // Challenge 4A: Encapsulated Open ShadowRoot Widget (Editorial Style)
  if (shadowHostDemo && !shadowHostDemo.shadowRoot) {
    shadowRootRef = shadowHostDemo.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent =
      '.shadow-card {' +
      '  height: 100%; padding: 10px 12px; background: #161616; border: 1px solid #4a4a4a;' +
      '  display: flex; flex-direction: column; justify-content: space-between; gap: 8px;' +
      '  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #eae8e3; box-sizing: border-box;' +
      '}' +
      '.shadow-card.theme-bright { background: #eae7e0; border-color: #111111; color: #111111; }' +
      '.shadow-pill {' +
      '  display: inline-block; align-self: flex-start; font-family: ui-monospace, Menlo, Consolas, monospace;' +
      '  font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; padding: 2px 7px;' +
      '  border: 1px solid rgba(245, 158, 11, 0.55); color: #f59e0b; text-transform: uppercase;' +
      '}' +
      '.shadow-caption { font-size: 11.5px; color: #9a9893; margin: 0; }' +
      '.shadow-card.theme-bright .shadow-caption { color: #57544e; }' +
      '.shadow-btn {' +
      '  cursor: pointer; padding: 7px 11px; border: 1px solid #ff5a26; background: #ff5a26;' +
      '  color: #111111; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 10.5px;' +
      '  font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;' +
      '}';

    const wrapper = document.createElement('div');
    wrapper.className = 'shadow-card';
    if (currentTheme === 'bright') wrapper.classList.add('theme-bright');

    const pill = document.createElement('span');
    pill.className = 'shadow-pill';
    pill.textContent = '#SHADOW-ROOT (OPEN)';

    const caption = document.createElement('p');
    caption.className = 'shadow-caption';
    caption.textContent = 'Encapsulated Web Component target:';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shadow-btn';
    btn.setAttribute('data-testid', 'shadow-token-btn');
    btn.textContent = 'GENERATE SHADOW TOKEN';

    wrapper.appendChild(pill);
    wrapper.appendChild(caption);
    wrapper.appendChild(btn);
    shadowRootRef.appendChild(style);
    shadowRootRef.appendChild(wrapper);
  }

  clearPasteBoxBtn.addEventListener('click', () => {
    pasteVerifyTextarea.value = '';
    pasteVerifyTextarea.focus();
  });

  copyShortcutsUrlBtn.addEventListener('click', async () => {
    const url = 'chrome://extensions/shortcuts';
    if (window.XPathLocatorEngine && window.XPathLocatorEngine.copyToClipboard) {
      await window.XPathLocatorEngine.copyToClipboard(url);
    }
    copyShortcutsUrlBtn.textContent = 'COPIED ✓';
    setTimeout(() => {
      copyShortcutsUrlBtn.textContent = 'COPY URL';
    }, 1100);
  });
})();
