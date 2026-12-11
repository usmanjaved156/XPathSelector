/**
 * XPath Selector Pro — Manifest V3 Background Service Worker
 * Stateless event-driven architecture: zero volatile globals; compatible with Chrome 88+.
 */

const DEFAULT_SYNC_SETTINGS = {
  framework: 'raw',
  ignoreDynamicIds: true,
  autoCloseOnCopy: true,
  customAttributes: 'data-testid, data-cy, data-qa, data-test',
  theme: 'dark'
};

const MENU_IDS = {
  ROOT: 'xpath-selector-pro-root',
  RELATIVE: 'copy-relative-xpath',
  ABSOLUTE: 'copy-absolute-xpath',
  SMART: 'copy-smart-locator'
};

/**
 * Callback-wrapped Chrome API helpers for universal Chrome 88+ MV3 compatibility.
 */
function queryActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (chrome.runtime.lastError || !tabs || !tabs.length) {
        resolve(null);
        return;
      }
      resolve(tabs[0]);
    });
  });
}

function sendTabMessage(tabId, payload, options) {
  return new Promise((resolve, reject) => {
    const callback = (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(response);
    };
    if (options) {
      chrome.tabs.sendMessage(tabId, payload, options, callback);
    } else {
      chrome.tabs.sendMessage(tabId, payload, callback);
    }
  });
}

function executeContentScripts(tabId) {
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript(
      {
        target: { tabId: tabId, allFrames: true },
        files: ['content/locatorEngine.js', 'content/content.js']
      },
      (results) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(results);
      }
    );
  });
}

/**
 * Checks whether a tab URL blocks extension scripting (chrome://, edge://, Chrome Web Store, etc.).
 */
function isRestrictedUrl(url) {
  if (!url || typeof url !== 'string') return true;
  if (url.indexOf(chrome.runtime.getURL('')) === 0) {
    return false;
  }
  return (
    url.indexOf('chrome://') === 0 ||
    url.indexOf('edge://') === 0 ||
    url.indexOf('brave://') === 0 ||
    url.indexOf('opera://') === 0 ||
    url.indexOf('vivaldi://') === 0 ||
    url.indexOf('about:') === 0 ||
    url.indexOf('devtools://') === 0 ||
    url.indexOf('view-source:') === 0 ||
    url.indexOf('chrome-extension://') === 0 ||
    url.indexOf('https://chrome.google.com/webstore') === 0 ||
    url.indexOf('https://chromewebstore.google.com') === 0
  );
}

/**
 * Registers the XPath Selector Pro right-click context menu hierarchy.
 */
function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    void chrome.runtime.lastError;

    chrome.contextMenus.create({
      id: MENU_IDS.ROOT,
      title: 'XPath Selector Pro',
      contexts: ['all']
    });

    chrome.contextMenus.create({
      id: MENU_IDS.RELATIVE,
      parentId: MENU_IDS.ROOT,
      title: 'Copy Relative XPath',
      contexts: ['all']
    });

    chrome.contextMenus.create({
      id: MENU_IDS.ABSOLUTE,
      parentId: MENU_IDS.ROOT,
      title: 'Copy Absolute XPath',
      contexts: ['all']
    });

    chrome.contextMenus.create({
      id: MENU_IDS.SMART,
      parentId: MENU_IDS.ROOT,
      title: 'Copy Smart / Framework Locator',
      contexts: ['all']
    });
  });
}

/**
 * Sends a message to a tab, dynamically injecting content scripts if the tab was opened prior to install.
 */
async function sendMessageWithAutoInject(tab, payload, options) {
  if (!tab || typeof tab.id !== 'number' || isRestrictedUrl(tab.url)) {
    return { restricted: true };
  }

  try {
    const response = await sendTabMessage(tab.id, payload, options);
    return { ok: true, response: response };
  } catch (_) {
    if (tab.url && tab.url.indexOf('chrome-extension://') === 0) {
      return { ok: false };
    }

    try {
      await executeContentScripts(tab.id);
      const response = await sendTabMessage(tab.id, payload, options);
      return { ok: true, response: response };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }
}

// First-install onboarding & context menu initialization
chrome.runtime.onInstalled.addListener((details) => {
  setupContextMenus();

  chrome.storage.sync.get(null, (existing) => {
    void chrome.runtime.lastError;
    const merged = Object.assign({}, DEFAULT_SYNC_SETTINGS, existing || {});
    chrome.storage.sync.set(merged);
  });

  if (details && details.reason === 'install') {
    chrome.tabs.create({
      url: chrome.runtime.getURL('welcome/welcome.html'),
      active: true
    });
  }
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenus();
});

// Global keyboard shortcut handler (Alt+Shift+X / MacCtrl+Shift+X)
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-inspector') return;

  const activeTab = await queryActiveTab();
  if (!activeTab || isRestrictedUrl(activeTab.url)) return;

  const statusRes = await sendMessageWithAutoInject(
    activeTab,
    { action: 'GET_INSPECTOR_STATUS' },
    { frameId: 0 }
  );
  const currentlyActive = Boolean(statusRes.ok && statusRes.response && statusRes.response.active);

  await sendMessageWithAutoInject(activeTab, {
    action: 'SET_INSPECTOR_MODE',
    enabled: !currentlyActive
  });
});

// Right-Click Context Menu handler
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || typeof tab.id !== 'number' || isRestrictedUrl(tab.url)) return;

  let locatorType = null;
  if (info.menuItemId === MENU_IDS.RELATIVE) {
    locatorType = 'relative-xpath';
  } else if (info.menuItemId === MENU_IDS.ABSOLUTE) {
    locatorType = 'absolute-xpath';
  } else if (info.menuItemId === MENU_IDS.SMART) {
    locatorType = 'smart';
  }

  if (!locatorType) return;

  const frameOptions = typeof info.frameId === 'number' ? { frameId: info.frameId } : undefined;
  await sendMessageWithAutoInject(
    tab,
    { action: 'CONTEXT_MENU_COPY', locatorType: locatorType },
    frameOptions
  );
});

// Coordinate multi-frame Inspector Mode synchronization & Popup commands
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.action === 'SYNC_TAB_INSPECTOR' && sender.tab && typeof sender.tab.id === 'number') {
    chrome.tabs.sendMessage(
      sender.tab.id,
      { action: 'SET_INSPECTOR_MODE', enabled: Boolean(message.enabled) },
      () => {
        void chrome.runtime.lastError;
      }
    );
    sendResponse({ ok: true });
    return false;
  }

  if (message.action === 'POPUP_GET_STATUS') {
    (async () => {
      const tab = await queryActiveTab();
      if (!tab || isRestrictedUrl(tab.url)) {
        sendResponse({ restricted: true, active: false });
        return;
      }
      const res = await sendMessageWithAutoInject(
        tab,
        { action: 'GET_INSPECTOR_STATUS' },
        { frameId: 0 }
      );
      sendResponse({
        restricted: Boolean(res.restricted),
        active: Boolean(res.ok && res.response && res.response.active)
      });
    })();
    return true;
  }

  if (message.action === 'POPUP_TOGGLE_INSPECTOR') {
    (async () => {
      const tab = await queryActiveTab();
      if (!tab || isRestrictedUrl(tab.url)) {
        sendResponse({ restricted: true, active: false });
        return;
      }
      const next = Boolean(message.enabled);
      const res = await sendMessageWithAutoInject(tab, {
        action: 'SET_INSPECTOR_MODE',
        enabled: next
      });
      sendResponse({
        restricted: Boolean(res.restricted),
        active: res.ok ? next : false
      });
    })();
    return true;
  }

  if (message.action === 'POPUP_TEST_QUERY') {
    (async () => {
      const tab = await queryActiveTab();
      if (!tab || isRestrictedUrl(tab.url)) {
        sendResponse({ restricted: true, valid: false, count: 0 });
        return;
      }
      const res = await sendMessageWithAutoInject(
        tab,
        { action: 'TEST_CUSTOM_QUERY', query: message.query, flash: Boolean(message.flash) },
        { frameId: 0 }
      );
      if (res.ok && res.response) {
        sendResponse(res.response);
      } else {
        sendResponse({ restricted: Boolean(res.restricted), valid: false, count: 0 });
      }
    })();
    return true;
  }

  return false;
});
