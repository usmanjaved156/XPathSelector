/**
 * XPath Selector Pro — High-Performance Content Script
 * Memory & speed optimizations:
 * - Dynamic event listener attachment (zero mousemove/scroll/click listeners when idle)
 * - requestAnimationFrame hover throttling + WeakMap fast-path hover summary
 * - WeakRef right-click element tracking (zero SPA detached-DOM memory leaks)
 * - Compatible with Chrome 88+
 */
(() => {
  if (window.__xpathSelectorProInitialized) {
    return;
  }
  window.__xpathSelectorProInitialized = true;

  const FRAMEWORK_LABELS = {
    raw: 'RAW',
    'playwright-ts': 'PLAYWRIGHT TS',
    'playwright-py': 'PLAYWRIGHT PY',
    'selenium-py': 'SELENIUM PY',
    'selenium-java': 'SELENIUM JAVA'
  };

  const DEFAULT_SETTINGS = {
    framework: 'raw',
    ignoreDynamicIds: true,
    autoCloseOnCopy: true,
    customAttributes: 'data-testid, data-cy, data-qa, data-test',
    theme: 'dark'
  };

  let settings = Object.assign({}, DEFAULT_SETTINGS);
  let inspectorActive = false;
  let activeListenersBound = false;
  let isFrozen = false;
  let hoveredElement = null;
  let pinnedElement = null;

  // WeakRef prevents holding detached SPA subtrees in memory after right-click
  let lastRightClickedRef = null;

  // rAF coalescing state
  let pendingHoverTarget = null;
  let hoverRafId = 0;
  let scrollRafId = 0;

  // Shadow DOM references
  let overlayHost = null;
  let shadowRoot = null;
  let cachedCssText = null;
  let ui = null;
  let toastTimer = null;
  let flashTimer = null;

  const isTopFrame = (() => {
    try {
      return window.self === window.top;
    } catch (_) {
      return false;
    }
  })();

  function setRightClickedElement(el) {
    if (!el) {
      lastRightClickedRef = null;
      return;
    }
    if (typeof WeakRef !== 'undefined') {
      lastRightClickedRef = new WeakRef(el);
    } else {
      lastRightClickedRef = { deref: () => el };
    }
  }

  function getRightClickedElement() {
    if (!lastRightClickedRef) return null;
    const el = lastRightClickedRef.deref();
    return el && el.isConnected ? el : null;
  }

  function clearChildren(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function applyOverlayTheme() {
    if (!ui || !ui.root) return;
    ui.root.classList.toggle('theme-bright', settings.theme === 'bright');
  }

  function initStorageSync() {
    if (typeof chrome === 'undefined' || !chrome.storage) return;

    chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
      if (chrome.runtime.lastError) return;
      settings = Object.assign({}, DEFAULT_SETTINGS, items || {});
      applyOverlayTheme();
      refreshActiveCardIfOpen();
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      let updated = false;
      const keys = Object.keys(DEFAULT_SETTINGS);
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (changes[key] !== undefined) {
          settings[key] = changes[key].newValue;
          updated = true;
        }
      }
      if (updated) {
        if (window.XPathLocatorEngine && window.XPathLocatorEngine.clearHoverCache) {
          window.XPathLocatorEngine.clearHoverCache();
        }
        applyOverlayTheme();
        refreshActiveCardIfOpen();
      }
    });
  }

  async function loadStylesheetText() {
    if (cachedCssText !== null) return cachedCssText;
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
        const res = await fetch(chrome.runtime.getURL('content/content.css'));
        if (res.ok) {
          cachedCssText = await res.text();
          return cachedCssText;
        }
      }
    } catch (_) {
      // Fallback below
    }
    return '';
  }

  async function ensureOverlayDom() {
    if (overlayHost && shadowRoot && document.documentElement.contains(overlayHost)) {
      applyOverlayTheme();
      return ui;
    }

    const cssText = await loadStylesheetText();

    overlayHost = document.createElement('div');
    overlayHost.setAttribute('data-xpath-pro-host', 'true');
    shadowRoot = overlayHost.attachShadow({ mode: 'open' });

    if (cssText) {
      const styleEl = document.createElement('style');
      styleEl.textContent = cssText;
      shadowRoot.appendChild(styleEl);
    } else if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
      const linkEl = document.createElement('link');
      linkEl.rel = 'stylesheet';
      linkEl.href = chrome.runtime.getURL('content/content.css');
      shadowRoot.appendChild(linkEl);
    }

    const root = document.createElement('div');
    root.className = 'xsp-root';
    if (settings.theme === 'bright') {
      root.classList.add('theme-bright');
    }

    const highlight = document.createElement('div');
    highlight.className = 'xsp-highlight';

    const pill = document.createElement('div');
    pill.className = 'xsp-pill';
    const brandSq = document.createElement('span');
    brandSq.className = 'xsp-brand-sq';
    const pillTag = document.createElement('span');
    pillTag.className = 'xsp-pill-tag';
    const pillContext = document.createElement('span');
    pillContext.className = 'xsp-badge xsp-badge-amber';
    pillContext.style.display = 'none';
    const pillMatch = document.createElement('span');
    pillMatch.className = 'xsp-badge xsp-badge-green';
    pill.appendChild(brandSq);
    pill.appendChild(pillTag);
    pill.appendChild(pillContext);
    pill.appendChild(pillMatch);

    const statusBar = document.createElement('div');
    statusBar.className = 'xsp-status-bar';
    const pulseDot = document.createElement('span');
    pulseDot.className = 'xsp-pulse-dot';
    const statusText = document.createElement('span');
    statusText.textContent = 'INSPECTOR ACTIVE • CLICK OR [F] FREEZE';
    const statusExitBtn = document.createElement('button');
    statusExitBtn.type = 'button';
    statusExitBtn.className = 'xsp-icon-btn';
    statusExitBtn.textContent = 'ESC';
    statusExitBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      broadcastInspectorMode(false);
    });
    statusBar.appendChild(pulseDot);
    statusBar.appendChild(statusText);
    statusBar.appendChild(statusExitBtn);

    const card = document.createElement('div');
    card.className = 'xsp-card';

    const cardHeader = document.createElement('div');
    cardHeader.className = 'xsp-card-header';
    const cardMeta = document.createElement('div');
    cardMeta.className = 'xsp-card-meta';
    const cardActions = document.createElement('div');
    cardActions.className = 'xsp-card-actions';

    const unpinBtn = document.createElement('button');
    unpinBtn.type = 'button';
    unpinBtn.className = 'xsp-icon-btn';
    unpinBtn.textContent = 'UNLOCK';
    unpinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      pinnedElement = null;
      isFrozen = false;
      hideCard();
      updateStatusBar();
    });

    const closeCardBtn = document.createElement('button');
    closeCardBtn.type = 'button';
    closeCardBtn.className = 'xsp-icon-btn';
    closeCardBtn.textContent = '✕ ESC';
    closeCardBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      broadcastInspectorMode(false);
    });

    cardActions.appendChild(unpinBtn);
    cardActions.appendChild(closeCardBtn);
    cardHeader.appendChild(cardMeta);
    cardHeader.appendChild(cardActions);

    const cardBody = document.createElement('div');
    cardBody.className = 'xsp-card-body';

    const cardFooter = document.createElement('div');
    cardFooter.className = 'xsp-card-footer';
    const footerShortcuts = document.createElement('span');
    footerShortcuts.textContent = '[R] RELATIVE • [A] ABSOLUTE • [P] SMART • [F] FREEZE • [ESC] EXIT';
    cardFooter.appendChild(footerShortcuts);

    card.appendChild(cardHeader);
    card.appendChild(cardBody);
    card.appendChild(cardFooter);

    const toast = document.createElement('div');
    toast.className = 'xsp-toast';
    const toastTop = document.createElement('div');
    toastTop.className = 'xsp-toast-top';
    const toastCheck = document.createElement('span');
    toastCheck.className = 'xsp-toast-check';
    const toastTitle = document.createElement('span');
    const toastFw = document.createElement('span');
    toastFw.className = 'xsp-badge xsp-badge-bone';
    toastTop.appendChild(toastCheck);
    toastTop.appendChild(toastTitle);
    toastTop.appendChild(toastFw);
    const toastPreview = document.createElement('div');
    toastPreview.className = 'xsp-toast-preview';
    toast.appendChild(toastTop);
    toast.appendChild(toastPreview);

    root.appendChild(highlight);
    root.appendChild(pill);
    root.appendChild(statusBar);
    root.appendChild(card);
    root.appendChild(toast);
    shadowRoot.appendChild(root);
    (document.documentElement || document.body).appendChild(overlayHost);

    ui = {
      root: root,
      highlight: highlight,
      pill: pill,
      pillTag: pillTag,
      pillContext: pillContext,
      pillMatch: pillMatch,
      statusBar: statusBar,
      pulseDot: pulseDot,
      statusText: statusText,
      card: card,
      cardMeta: cardMeta,
      cardBody: cardBody,
      toast: toast,
      toastTitle: toastTitle,
      toastFw: toastFw,
      toastPreview: toastPreview
    };

    return ui;
  }

  function cleanupOverlayIfIdle() {
    if (inspectorActive) return;
    if (toastTimer !== null || flashTimer !== null) return;
    if (overlayHost && overlayHost.parentNode) {
      overlayHost.parentNode.removeChild(overlayHost);
    }
    overlayHost = null;
    shadowRoot = null;
    ui = null;
  }

  function isEventInsideOverlay(event) {
    if (!overlayHost) return false;
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (let i = 0; i < path.length; i++) {
      if (path[i] === overlayHost) return true;
    }
    return false;
  }

  function getDeepTargetElement(event) {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (let i = 0; i < path.length; i++) {
      const node = path[i];
      if (node === overlayHost) return null;
      if (node && node.nodeType === 1) {
        return node;
      }
    }
    return event.target && event.target.nodeType === 1 ? event.target : null;
  }

  function getUniquenessBadgeInfo(locItem) {
    if (locItem.usedPositionalFallback && locItem.semanticMatchCount > 1) {
      return {
        text: locItem.matchIndex + ' OF ' + locItem.semanticMatchCount,
        cardText: locItem.matchIndex + ' OF ' + locItem.semanticMatchCount + ' • INDEXED',
        isUnique: false
      };
    }
    const count = locItem.matchCount || 1;
    const idx = locItem.matchIndex || 1;
    if (count === 1) {
      return { text: '1 OF 1', cardText: '1 OF 1', isUnique: true };
    }
    return { text: idx + ' OF ' + count, cardText: idx + ' OF ' + count, isUnique: false };
  }

  function updateStatusBar() {
    if (!ui) return;
    if (!inspectorActive || !isTopFrame) {
      ui.statusBar.style.display = 'none';
      return;
    }
    if (ui.card.style.display === 'flex') {
      ui.statusBar.style.display = 'none';
      return;
    }
    ui.statusBar.style.display = 'inline-flex';
    ui.pulseDot.classList.toggle('is-frozen', isFrozen);
    ui.statusText.textContent = isFrozen
      ? 'TARGET FROZEN [F] • PRESS R / A / P TO COPY'
      : 'INSPECTOR ACTIVE • HOVER & CLICK OR [F] FREEZE';
  }

  /**
   * Fast-path highlight renderer using WeakMap-cached buildHoverSummary.
   */
  function renderHighlight(targetEl) {
    if (!ui || !inspectorActive || !targetEl || !targetEl.isConnected) {
      if (ui) {
        ui.highlight.style.display = 'none';
        ui.pill.style.display = 'none';
      }
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      ui.highlight.style.display = 'none';
      ui.pill.style.display = 'none';
      return;
    }

    ui.highlight.classList.remove('is-query-flash');
    ui.highlight.style.display = 'block';
    ui.highlight.classList.toggle('is-frozen', isFrozen || Boolean(pinnedElement));
    ui.highlight.style.top = Math.max(0, rect.top) + 'px';
    ui.highlight.style.left = Math.max(0, rect.left) + 'px';
    ui.highlight.style.width = Math.min(window.innerWidth, rect.width) + 'px';
    ui.highlight.style.height = Math.min(window.innerHeight, rect.height) + 'px';

    const summary = window.XPathLocatorEngine.buildHoverSummary(targetEl, settings);
    const badgeInfo = getUniquenessBadgeInfo(summary.relative);

    ui.pillTag.textContent = '<' + summary.tag + '>' + (isFrozen ? ' [FROZEN]' : '');

    const ctxParts = [];
    if (summary.warnings.inShadowDom) ctxParts.push('SHADOW DOM');
    if (summary.warnings.inIframe) ctxParts.push('IFRAME');
    if (ctxParts.length > 0) {
      ui.pillContext.textContent = ctxParts.join(' • ');
      ui.pillContext.style.display = 'inline-flex';
    } else {
      ui.pillContext.style.display = 'none';
    }

    ui.pillMatch.textContent = badgeInfo.text;
    ui.pillMatch.className = 'xsp-badge ' + (badgeInfo.isUnique ? 'xsp-badge-green' : 'xsp-badge-amber');

    ui.pill.style.display = 'inline-flex';
    const pillHeight = 26;
    let pillTop = rect.top - pillHeight - 6;
    if (pillTop < 6) {
      pillTop = Math.min(window.innerHeight - pillHeight - 6, rect.bottom + 6);
    }
    const pillLeft = Math.max(6, Math.min(window.innerWidth - 220, rect.left));
    ui.pill.style.top = pillTop + 'px';
    ui.pill.style.left = pillLeft + 'px';
  }

  function hideCard() {
    if (!ui) return;
    ui.card.style.display = 'none';
  }

  async function showFloatingCard(targetEl) {
    if (!targetEl || !targetEl.isConnected) return;
    await ensureOverlayDom();
    if (!ui) return;

    const bundle = window.XPathLocatorEngine.buildAllLocators(targetEl, settings);

    clearChildren(ui.cardMeta);
    const brandSq = document.createElement('span');
    brandSq.className = 'xsp-brand-sq';
    ui.cardMeta.appendChild(brandSq);

    const tagSpan = document.createElement('span');
    tagSpan.className = 'xsp-card-tag';
    tagSpan.textContent = '<' + bundle.tag + '>';
    ui.cardMeta.appendChild(tagSpan);

    const fwBadge = document.createElement('span');
    fwBadge.className = 'xsp-badge xsp-badge-orange';
    fwBadge.textContent = FRAMEWORK_LABELS[bundle.framework] || 'RAW';
    ui.cardMeta.appendChild(fwBadge);

    if (isFrozen) {
      const frozenBadge = document.createElement('span');
      frozenBadge.className = 'xsp-badge xsp-badge-amber';
      frozenBadge.textContent = 'FROZEN [F]';
      ui.cardMeta.appendChild(frozenBadge);
    }

    if (bundle.warnings.inIframe) {
      const iframeBadge = document.createElement('span');
      iframeBadge.className = 'xsp-badge xsp-badge-amber';
      iframeBadge.textContent = '⚠ IFRAME';
      ui.cardMeta.appendChild(iframeBadge);
    }

    if (bundle.warnings.inShadowDom) {
      const shadowBadge = document.createElement('span');
      shadowBadge.className = 'xsp-badge xsp-badge-amber';
      shadowBadge.textContent = '⚠ SHADOW DOM';
      ui.cardMeta.appendChild(shadowBadge);
    }

    clearChildren(ui.cardBody);
    const rows = [
      { keyHint: 'R', item: bundle.relative, toastLabel: 'RELATIVE XPATH COPIED' },
      { keyHint: 'A', item: bundle.absolute, toastLabel: 'ABSOLUTE XPATH COPIED' },
      { keyHint: 'P', item: bundle.smart, toastLabel: bundle.smart.label.toUpperCase() + ' COPIED' }
    ];

    for (let i = 0; i < rows.length; i++) {
      const rowDef = rows[i];
      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'xsp-row';

      const rowTop = document.createElement('div');
      rowTop.className = 'xsp-row-top';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'xsp-row-title-group';
      const kbd = document.createElement('span');
      kbd.className = 'xsp-kbd';
      kbd.textContent = rowDef.keyHint;
      const lbl = document.createElement('span');
      lbl.className = 'xsp-row-label';
      lbl.textContent = rowDef.item.label;
      titleGroup.appendChild(kbd);
      titleGroup.appendChild(lbl);

      const rightGroup = document.createElement('div');
      rightGroup.className = 'xsp-row-right';
      const badgeInfo = getUniquenessBadgeInfo(rowDef.item);
      const matchBadge = document.createElement('span');
      matchBadge.className = 'xsp-badge ' + (badgeInfo.isUnique ? 'xsp-badge-green' : 'xsp-badge-amber');
      matchBadge.textContent = badgeInfo.cardText;
      const copyHint = document.createElement('span');
      copyHint.className = 'xsp-copy-hint';
      copyHint.textContent = 'COPY ↗';
      rightGroup.appendChild(matchBadge);
      rightGroup.appendChild(copyHint);

      rowTop.appendChild(titleGroup);
      rowTop.appendChild(rightGroup);

      const codeDiv = document.createElement('div');
      codeDiv.className = 'xsp-row-code';
      codeDiv.textContent = rowDef.item.formatted;

      rowBtn.appendChild(rowTop);
      rowBtn.appendChild(codeDiv);
      rowBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleCopyLocator(targetEl, rowDef.item.type, rowDef.toastLabel);
      });

      ui.cardBody.appendChild(rowBtn);
    }

    ui.card.style.display = 'flex';
    updateStatusBar();

    const rect = targetEl.getBoundingClientRect();
    const cardRect = ui.card.getBoundingClientRect();
    const margin = 12;

    let top = rect.bottom + 10;
    if (top + cardRect.height > window.innerHeight - margin) {
      top = rect.top - cardRect.height - 10;
    }
    top = Math.max(margin, Math.min(window.innerHeight - cardRect.height - margin, top));

    let left = rect.left;
    left = Math.max(margin, Math.min(window.innerWidth - cardRect.width - margin, left));

    ui.card.style.top = top + 'px';
    ui.card.style.left = left + 'px';
  }

  function refreshActiveCardIfOpen() {
    const activeEl = getActiveTarget();
    if (inspectorActive && activeEl) {
      renderHighlight(activeEl);
      if (ui && ui.card.style.display === 'flex') {
        showFloatingCard(activeEl);
      }
    }
  }

  function saveToHistory(entry) {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
    chrome.storage.local.get({ locatorHistory: [] }, (res) => {
      if (chrome.runtime.lastError) return;
      const existing = Array.isArray(res.locatorHistory) ? res.locatorHistory : [];
      const deduped = existing.filter((item) => item.locator !== entry.locator);
      const updated = [entry].concat(deduped).slice(0, 10);
      chrome.storage.local.set({ locatorHistory: updated });
    });
  }

  async function showToast(titleText, frameworkKey, locatorText) {
    await ensureOverlayDom();
    if (!ui) return;

    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }

    ui.toastTitle.textContent = titleText;
    ui.toastFw.textContent = FRAMEWORK_LABELS[frameworkKey] || 'RAW';
    ui.toastPreview.textContent =
      locatorText.length > 72 ? locatorText.slice(0, 69) + '...' : locatorText;

    void ui.toast.offsetWidth;
    ui.toast.classList.add('is-visible');

    toastTimer = window.setTimeout(() => {
      if (ui && ui.toast) {
        ui.toast.classList.remove('is-visible');
      }
      window.setTimeout(() => {
        toastTimer = null;
        cleanupOverlayIfIdle();
      }, 220);
    }, 2200);
  }

  /**
   * Briefly flashes a green highlight around an element matched by Popup Live Locator Verifier.
   */
  async function flashQueriedElement(el) {
    if (!el || !el.isConnected) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await ensureOverlayDom();
    if (!ui) return;

    if (flashTimer !== null) {
      clearTimeout(flashTimer);
    }

    const rect = el.getBoundingClientRect();
    ui.highlight.classList.add('is-query-flash');
    ui.highlight.style.display = 'block';
    ui.highlight.style.top = Math.max(0, rect.top) + 'px';
    ui.highlight.style.left = Math.max(0, rect.left) + 'px';
    ui.highlight.style.width = Math.min(window.innerWidth, rect.width) + 'px';
    ui.highlight.style.height = Math.min(window.innerHeight, rect.height) + 'px';

    flashTimer = window.setTimeout(() => {
      flashTimer = null;
      if (ui && !inspectorActive) {
        ui.highlight.style.display = 'none';
      }
      cleanupOverlayIfIdle();
    }, 1400);
  }

  async function handleCopyLocator(targetEl, locatorType, customToastTitle, fromContextMenu) {
    if (!targetEl) return;

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      await new Promise((resolve) => {
        chrome.storage.sync.get(DEFAULT_SETTINGS, (items) => {
          if (!chrome.runtime.lastError && items) {
            settings = Object.assign({}, DEFAULT_SETTINGS, items);
          }
          resolve();
        });
      });
    }

    const bundle = window.XPathLocatorEngine.buildAllLocators(targetEl, settings);
    let chosen = bundle.relative;
    let toastTitle = customToastTitle || 'RELATIVE XPATH COPIED';

    if (locatorType === 'absolute-xpath') {
      chosen = bundle.absolute;
      toastTitle = customToastTitle || 'ABSOLUTE XPATH COPIED';
    } else if (locatorType === 'smart') {
      chosen = bundle.smart;
      toastTitle = customToastTitle || chosen.label.toUpperCase() + ' COPIED';
    }

    const ok = await window.XPathLocatorEngine.copyToClipboard(chosen.formatted);
    if (!ok) return;

    saveToHistory({
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      locator: chosen.formatted,
      raw: chosen.raw,
      typeLabel: chosen.label,
      framework: bundle.framework,
      tag: bundle.tag,
      url: window.location.hostname || 'local',
      timestamp: Date.now()
    });

    window.dispatchEvent(
      new CustomEvent('xsp:locator-copied', {
        detail: {
          locator: chosen.formatted,
          type: locatorType,
          framework: bundle.framework
        }
      })
    );

    if (!fromContextMenu && inspectorActive && settings.autoCloseOnCopy) {
      broadcastInspectorMode(false, true);
    }

    await showToast(toastTitle, bundle.framework, chosen.formatted);
  }

  function getActiveTarget() {
    if (pinnedElement && pinnedElement.isConnected) return pinnedElement;
    if (hoveredElement && hoveredElement.isConnected) return hoveredElement;
    return null;
  }

  // --- Dynamic Inspector Event Handlers (bound ONLY while Inspector Mode is active) ---

  function onInspectorMouseMove(event) {
    if (!inspectorActive || isFrozen || pinnedElement) return;
    if (isEventInsideOverlay(event)) return;

    const target = getDeepTargetElement(event);
    if (!target || target === hoveredElement) return;

    pendingHoverTarget = target;
    if (hoverRafId !== 0) return;

    hoverRafId = window.requestAnimationFrame(() => {
      hoverRafId = 0;
      if (!inspectorActive || isFrozen || pinnedElement || !pendingHoverTarget) return;
      hoveredElement = pendingHoverTarget;
      renderHighlight(hoveredElement);

      try {
        window.top.postMessage({ __xspClearOtherHovers: true }, '*');
        for (let i = 0; i < window.frames.length; i++) {
          window.frames[i].postMessage({ __xspClearOtherHovers: true }, '*');
        }
      } catch (_) {
        // ignore cross-origin
      }
    });
  }

  function onInspectorMouseLeave() {
    if (!inspectorActive || isFrozen || pinnedElement) return;
    hoveredElement = null;
    pendingHoverTarget = null;
    if (ui) {
      ui.highlight.style.display = 'none';
      ui.pill.style.display = 'none';
    }
  }

  function onInspectorViewportShift() {
    if (!inspectorActive || scrollRafId !== 0) return;
    scrollRafId = window.requestAnimationFrame(() => {
      scrollRafId = 0;
      const activeEl = getActiveTarget();
      if (activeEl) {
        renderHighlight(activeEl);
      }
    });
  }

  function onInspectorClick(event) {
    if (!inspectorActive) return;
    if (isEventInsideOverlay(event)) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const target = isFrozen && hoveredElement ? hoveredElement : getDeepTargetElement(event);
    if (!target) return;

    pinnedElement = target;
    hoveredElement = target;
    renderHighlight(target);
    showFloatingCard(target);
  }

  function bindActiveInspectorListeners() {
    if (activeListenersBound) return;
    activeListenersBound = true;
    document.addEventListener('mousemove', onInspectorMouseMove, { capture: true, passive: true });
    document.addEventListener('mouseleave', onInspectorMouseLeave, { capture: true, passive: true });
    document.addEventListener('click', onInspectorClick, true);
    window.addEventListener('scroll', onInspectorViewportShift, { capture: true, passive: true });
    window.addEventListener('resize', onInspectorViewportShift, { capture: true, passive: true });
  }

  function unbindActiveInspectorListeners() {
    if (!activeListenersBound) return;
    activeListenersBound = false;
    document.removeEventListener('mousemove', onInspectorMouseMove, true);
    document.removeEventListener('mouseleave', onInspectorMouseLeave, true);
    document.removeEventListener('click', onInspectorClick, true);
    window.removeEventListener('scroll', onInspectorViewportShift, true);
    window.removeEventListener('resize', onInspectorViewportShift, true);
    if (hoverRafId !== 0) {
      window.cancelAnimationFrame(hoverRafId);
      hoverRafId = 0;
    }
    if (scrollRafId !== 0) {
      window.cancelAnimationFrame(scrollRafId);
      scrollRafId = 0;
    }
  }

  async function setInspectorMode(enabled) {
    const next = Boolean(enabled);
    if (inspectorActive === next) return;

    inspectorActive = next;
    isFrozen = false;
    pinnedElement = null;
    hoveredElement = null;
    pendingHoverTarget = null;

    if (window.XPathLocatorEngine && window.XPathLocatorEngine.clearHoverCache) {
      window.XPathLocatorEngine.clearHoverCache();
    }

    if (inspectorActive) {
      bindActiveInspectorListeners();
      await ensureOverlayDom();
      updateStatusBar();
    } else {
      unbindActiveInspectorListeners();
      if (ui) {
        ui.highlight.style.display = 'none';
        ui.pill.style.display = 'none';
        ui.card.style.display = 'none';
        ui.statusBar.style.display = 'none';
      }
      cleanupOverlayIfIdle();
    }

    window.dispatchEvent(
      new CustomEvent('xsp:inspector-state', { detail: { enabled: inspectorActive } })
    );
  }

  function broadcastInspectorMode(enabled, skipCurrentDelay) {
    setInspectorMode(enabled);

    try {
      window.top.postMessage({ __xspSyncInspector: true, enabled: Boolean(enabled) }, '*');
    } catch (_) {
      // Cross-origin top handled via background worker
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        chrome.runtime.sendMessage(
          { action: 'SYNC_TAB_INSPECTOR', enabled: Boolean(enabled), skipCurrentDelay: Boolean(skipCurrentDelay) },
          () => {
            void chrome.runtime.lastError;
          }
        );
      } catch (_) {
        // Ignore
      }
    }
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;

    if (data.__xspSyncInspector === true) {
      setInspectorMode(Boolean(data.enabled));
      for (let i = 0; i < window.frames.length; i++) {
        try {
          window.frames[i].postMessage({ __xspSyncInspector: true, enabled: Boolean(data.enabled) }, '*');
        } catch (_) {
          // ignore
        }
      }
    } else if (data.__xspClearOtherHovers === true && event.source !== window) {
      if (!isFrozen && !pinnedElement && ui) {
        hoveredElement = null;
        ui.highlight.style.display = 'none';
        ui.pill.style.display = 'none';
      }
    }
  });

  window.addEventListener('xsp:request-toggle', (event) => {
    const desired =
      event && event.detail && typeof event.detail.enabled === 'boolean'
        ? event.detail.enabled
        : !inspectorActive;
    broadcastInspectorMode(desired);
  });

  // Lightweight passive right-click tracker using WeakRef
  document.addEventListener(
    'contextmenu',
    (event) => {
      const deep = getDeepTargetElement(event);
      if (deep) {
        setRightClickedElement(deep);
      }
    },
    { capture: true, passive: true }
  );

  // Keyboard shortcuts
  document.addEventListener(
    'keydown',
    (event) => {
      if (
        event.shiftKey &&
        (event.altKey || (navigator.platform.toUpperCase().indexOf('MAC') !== -1 && event.ctrlKey)) &&
        event.code === 'KeyX'
      ) {
        event.preventDefault();
        event.stopPropagation();
        broadcastInspectorMode(!inspectorActive);
        return;
      }

      if (!inspectorActive) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        broadcastInspectorMode(false);
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (
        (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || (document.activeElement && document.activeElement.isContentEditable)) &&
        !hoveredElement &&
        !pinnedElement
      ) {
        return;
      }

      const key = (event.key || '').toLowerCase();
      if (key !== 'r' && key !== 'a' && key !== 'p' && key !== 'f') return;

      const target = getActiveTarget();
      if (!target) return;

      event.preventDefault();
      event.stopPropagation();

      if (key === 'f') {
        isFrozen = !isFrozen;
        if (isFrozen) {
          pinnedElement = target;
          renderHighlight(target);
          showFloatingCard(target);
        } else {
          pinnedElement = null;
          hideCard();
          renderHighlight(target);
          updateStatusBar();
        }
        return;
      }

      if (key === 'r') {
        handleCopyLocator(target, 'relative-xpath', 'RELATIVE XPATH COPIED');
      } else if (key === 'a') {
        handleCopyLocator(target, 'absolute-xpath', 'ABSOLUTE XPATH COPIED');
      } else if (key === 'p') {
        handleCopyLocator(target, 'smart');
      }
    },
    true
  );

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message !== 'object') return false;

      if (message.action === 'GET_INSPECTOR_STATUS') {
        if (isTopFrame) {
          sendResponse({ active: inspectorActive });
        }
        return false;
      }

      if (message.action === 'SET_INSPECTOR_MODE') {
        setInspectorMode(Boolean(message.enabled)).then(() => {
          for (let i = 0; i < window.frames.length; i++) {
            try {
              window.frames[i].postMessage(
                { __xspSyncInspector: true, enabled: Boolean(message.enabled) },
                '*'
              );
            } catch (_) {
              // ignore
            }
          }
          if (isTopFrame) {
            sendResponse({ active: inspectorActive });
          }
        });
        return isTopFrame;
      }

      if (message.action === 'TOGGLE_INSPECTOR_MODE') {
        const next = !inspectorActive;
        broadcastInspectorMode(next);
        if (isTopFrame) {
          sendResponse({ active: next });
        }
        return false;
      }

      if (message.action === 'CONTEXT_MENU_COPY') {
        const target = getRightClickedElement() || getActiveTarget();
        if (target) {
          handleCopyLocator(target, message.locatorType, undefined, true);
          sendResponse({ ok: true });
        } else {
          sendResponse({ ok: false });
        }
        return false;
      }

      if (message.action === 'TEST_CUSTOM_QUERY' && isTopFrame) {
        const res = window.XPathLocatorEngine.evaluateCustomQuery(message.query, document);
        if (res.valid && res.firstElement && message.flash) {
          flashQueriedElement(res.firstElement);
        }
        sendResponse({
          valid: res.valid,
          mode: res.mode,
          count: res.count
        });
        return false;
      }

      return false;
    });
  }

  initStorageSync();
})();
