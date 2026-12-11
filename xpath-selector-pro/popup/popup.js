/**
 * XPath Selector Pro — Editorial Popup Controller (Optimized & Chrome 88+ Compatible)
 */
(() => {
  const DEFAULT_SETTINGS = {
    framework: 'raw',
    ignoreDynamicIds: true,
    autoCloseOnCopy: true,
    customAttributes: 'data-testid, data-cy, data-qa, data-test',
    theme: 'dark'
  };

  const FRAMEWORK_SHORT = {
    raw: 'RAW',
    'playwright-ts': 'PW TS',
    'playwright-py': 'PW PY',
    'selenium-py': 'SEL PY',
    'selenium-java': 'SEL JAVA'
  };

  const openGuideBtn = document.getElementById('openGuideBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const statusSquare = document.getElementById('statusSquare');
  const statusBannerText = document.getElementById('statusBannerText');
  const toggleInspectorBtn = document.getElementById('toggleInspectorBtn');
  const inspectorBtnLabel = document.getElementById('inspectorBtnLabel');
  const shortcutBadge = document.getElementById('shortcutBadge');
  const restrictedNotice = document.getElementById('restrictedNotice');
  const frameworkSelect = document.getElementById('frameworkSelect');
  const liveQueryInput = document.getElementById('liveQueryInput');
  const flashQueryBtn = document.getElementById('flashQueryBtn');
  const queryMatchBadge = document.getElementById('queryMatchBadge');
  const ignoreDynamicIdsToggle = document.getElementById('ignoreDynamicIdsToggle');
  const autoCloseToggle = document.getElementById('autoCloseToggle');
  const customAttrsInput = document.getElementById('customAttrsInput');
  const saveStatus = document.getElementById('saveStatus');
  const historyCount = document.getElementById('historyCount');
  const exportHistoryBtn = document.getElementById('exportHistoryBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const historyList = document.getElementById('historyList');

  let isInspectorActive = false;
  let currentTheme = 'dark';
  let currentHistory = [];
  let saveIndicatorTimer = null;
  let attrDebounceTimer = null;
  let queryDebounceTimer = null;

  if (navigator.platform && navigator.platform.toUpperCase().indexOf('MAC') !== -1) {
    shortcutBadge.textContent = 'CTRL+SHIFT+X';
  }

  function applyTheme(theme) {
    currentTheme = theme === 'bright' ? 'bright' : 'dark';
    document.body.classList.toggle('theme-bright', currentTheme === 'bright');
    themeToggleBtn.textContent = currentTheme === 'bright' ? '☾ DARK' : '☀ BRIGHT';
  }

  function flashSaved() {
    saveStatus.classList.add('is-visible');
    if (saveIndicatorTimer) clearTimeout(saveIndicatorTimer);
    saveIndicatorTimer = setTimeout(() => {
      saveStatus.classList.remove('is-visible');
    }, 1000);
  }

  function updateInspectorButtonUI(active, restricted) {
    isInspectorActive = Boolean(active);
    if (restricted) {
      toggleInspectorBtn.disabled = true;
      toggleInspectorBtn.classList.remove('is-active');
      inspectorBtnLabel.textContent = 'UNAVAILABLE ON THIS TAB';
      statusSquare.classList.add('is-restricted');
      statusBannerText.textContent = 'RESTRICTED BROWSER PAGE • USE GUIDE ↗';
      restrictedNotice.hidden = false;
      liveQueryInput.disabled = true;
      flashQueryBtn.disabled = true;
      return;
    }

    toggleInspectorBtn.disabled = false;
    liveQueryInput.disabled = false;
    flashQueryBtn.disabled = false;
    restrictedNotice.hidden = true;
    statusSquare.classList.remove('is-restricted');
    toggleInspectorBtn.classList.toggle('is-active', isInspectorActive);
    inspectorBtnLabel.textContent = isInspectorActive
      ? 'STOP INSPECTOR MODE'
      : 'START INSPECTOR MODE';
    statusBannerText.textContent = isInspectorActive
      ? 'INSPECTOR RUNNING • PRESS [F] TO FREEZE'
      : 'READY • SELENIUM & PLAYWRIGHT • MV3';
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      if (ta.parentNode) ta.parentNode.removeChild(ta);
      return ok;
    }
  }

  function clearChildren(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  /**
   * Single-reflow DocumentFragment renderer for history items.
   */
  function renderHistory(items) {
    currentHistory = Array.isArray(items) ? items.slice(0, 10) : [];
    historyCount.textContent = String(currentHistory.length);
    const isEmpty = currentHistory.length === 0;
    clearHistoryBtn.hidden = isEmpty;
    exportHistoryBtn.hidden = isEmpty;
    clearChildren(historyList);

    if (isEmpty) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'NO LOCATORS RECORDED YET. LAUNCH INSPECTOR OR RIGHT-CLICK ANY ELEMENT.';
      historyList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < currentHistory.length; i++) {
      const entry = currentHistory[i];
      const row = document.createElement('div');
      row.className = 'history-item';

      const info = document.createElement('div');
      info.className = 'history-info';

      const meta = document.createElement('div');
      meta.className = 'history-meta';

      const tagSpan = document.createElement('span');
      tagSpan.className = 'history-tag';
      tagSpan.textContent = '<' + (entry.tag || 'el') + '>';

      const fwSpan = document.createElement('span');
      fwSpan.className = 'history-fw';
      fwSpan.textContent = FRAMEWORK_SHORT[entry.framework] || 'RAW';

      meta.appendChild(tagSpan);
      meta.appendChild(fwSpan);

      const codeDiv = document.createElement('div');
      codeDiv.className = 'history-code';
      codeDiv.title = entry.locator || '';
      codeDiv.textContent = entry.locator || '';

      info.appendChild(meta);
      info.appendChild(codeDiv);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 're-copy-btn';
      copyBtn.textContent = 'COPY';
      copyBtn.addEventListener('click', async () => {
        const ok = await copyText(entry.locator || '');
        if (!ok) return;
        copyBtn.textContent = 'COPIED';
        copyBtn.classList.add('is-copied');
        setTimeout(() => {
          copyBtn.textContent = 'COPY';
          copyBtn.classList.remove('is-copied');
        }, 1100);
      });

      row.appendChild(info);
      row.appendChild(copyBtn);
      fragment.appendChild(row);
    }

    historyList.appendChild(fragment);
  }

  function runLiveQuery(flashOnPage) {
    const query = liveQueryInput.value.trim();
    if (!query) {
      queryMatchBadge.hidden = true;
      return;
    }
    chrome.runtime.sendMessage(
      { action: 'POPUP_TEST_QUERY', query: query, flash: Boolean(flashOnPage) },
      (res) => {
        if (chrome.runtime.lastError || !res || res.restricted) {
          queryMatchBadge.hidden = true;
          return;
        }
        queryMatchBadge.hidden = false;
        if (!res.valid) {
          queryMatchBadge.textContent = 'INVALID ' + (res.mode || '');
          queryMatchBadge.className = 'match-tag is-zero';
        } else if (res.count === 1) {
          queryMatchBadge.textContent = res.mode + ' • 1 OF 1';
          queryMatchBadge.className = 'match-tag is-unique';
        } else if (res.count > 1) {
          queryMatchBadge.textContent = res.mode + ' • ' + res.count + ' MATCHES';
          queryMatchBadge.className = 'match-tag is-multi';
        } else {
          queryMatchBadge.textContent = res.mode + ' • 0 MATCHES';
          queryMatchBadge.className = 'match-tag is-zero';
        }
      }
    );
  }

  chrome.runtime.sendMessage({ action: 'POPUP_GET_STATUS' }, (res) => {
    if (chrome.runtime.lastError || !res) {
      updateInspectorButtonUI(false, true);
      return;
    }
    updateInspectorButtonUI(res.active, res.restricted);
  });

  chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
    if (chrome.runtime.lastError) return;
    frameworkSelect.value = items.framework || 'raw';
    ignoreDynamicIdsToggle.checked = items.ignoreDynamicIds !== false;
    autoCloseToggle.checked = items.autoCloseOnCopy !== false;
    customAttrsInput.value = items.customAttributes || DEFAULT_SETTINGS.customAttributes;
    applyTheme(items.theme || 'dark');
  });

  chrome.storage.local.get({ locatorHistory: [] }, (res) => {
    if (chrome.runtime.lastError) return;
    renderHistory(res.locatorHistory);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.locatorHistory) {
      renderHistory(changes.locatorHistory.newValue || []);
    }
    if (area === 'sync' && changes.theme) {
      applyTheme(changes.theme.newValue);
    }
  });

  themeToggleBtn.addEventListener('click', () => {
    const nextTheme = currentTheme === 'dark' ? 'bright' : 'dark';
    applyTheme(nextTheme);
    chrome.storage.sync.set({ theme: nextTheme }, flashSaved);
  });

  openGuideBtn.addEventListener('click', () => {
    chrome.tabs.create({
      url: chrome.runtime.getURL('welcome/welcome.html'),
      active: true
    });
    window.close();
  });

  toggleInspectorBtn.addEventListener('click', () => {
    const nextState = !isInspectorActive;
    chrome.runtime.sendMessage(
      { action: 'POPUP_TOGGLE_INSPECTOR', enabled: nextState },
      (res) => {
        if (chrome.runtime.lastError || !res) {
          updateInspectorButtonUI(false, true);
          return;
        }
        updateInspectorButtonUI(res.active, res.restricted);
        if (res.active) {
          setTimeout(() => window.close(), 100);
        }
      }
    );
  });

  frameworkSelect.addEventListener('change', () => {
    chrome.storage.sync.set({ framework: frameworkSelect.value }, flashSaved);
  });

  ignoreDynamicIdsToggle.addEventListener('change', () => {
    chrome.storage.sync.set({ ignoreDynamicIds: ignoreDynamicIdsToggle.checked }, flashSaved);
  });

  autoCloseToggle.addEventListener('change', () => {
    chrome.storage.sync.set({ autoCloseOnCopy: autoCloseToggle.checked }, flashSaved);
  });

  customAttrsInput.addEventListener('input', () => {
    if (attrDebounceTimer) clearTimeout(attrDebounceTimer);
    attrDebounceTimer = setTimeout(() => {
      const value = customAttrsInput.value.trim() || DEFAULT_SETTINGS.customAttributes;
      chrome.storage.sync.set({ customAttributes: value }, flashSaved);
    }, 280);
  });

  liveQueryInput.addEventListener('input', () => {
    if (queryDebounceTimer) clearTimeout(queryDebounceTimer);
    queryDebounceTimer = setTimeout(() => runLiveQuery(false), 180);
  });

  liveQueryInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runLiveQuery(true);
    }
  });

  flashQueryBtn.addEventListener('click', () => {
    runLiveQuery(true);
  });

  exportHistoryBtn.addEventListener('click', async () => {
    if (!currentHistory.length) return;
    const lines = currentHistory.map((item, idx) => {
      return '# ' + (idx + 1) + '. <' + (item.tag || 'el') + '> (' + (item.typeLabel || 'Locator') + ')\n' + item.locator;
    });
    const ok = await copyText(lines.join('\n\n'));
    if (ok) {
      exportHistoryBtn.textContent = 'COPIED ✓';
      setTimeout(() => {
        exportHistoryBtn.textContent = 'EXPORT';
      }, 1200);
    }
  });

  clearHistoryBtn.addEventListener('click', () => {
    chrome.storage.local.set({ locatorHistory: [] }, () => {
      renderHistory([]);
    });
  });
})();
