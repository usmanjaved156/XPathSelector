/**
 * XPath Selector Pro — High-Performance Smart Locator Engine
 * Optimized for minimal memory footprint (WeakMap caching, zero full-DOM array allocations,
 * early-exit scans) and broad Chrome 88+ compatibility.
 */
(() => {
  if (window.XPathLocatorEngine) {
    return;
  }

  const DEFAULT_CUSTOM_ATTRIBUTES = ['data-testid', 'data-cy', 'data-qa', 'data-test'];

  const DYNAMIC_ID_PATTERNS = [
    /\d{4,}/,
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    /^[0-9a-f]{8,}$/i,
    /^:r[0-9a-z]*:$/i,
    /^(mui-|ember\d*|react-|radix-|headlessui-|mat-|ng-|cdk-|el-id-|downshift-|select2-|ui-id-|ext-gen|yui_)/i,
    /[_-][0-9a-f]{7,}$/i
  ];

  const DYNAMIC_CLASS_PATTERNS = [
    /^css-[a-z0-9]{4,}$/i,
    /^sc-[a-zA-Z0-9]{4,}$/,
    /^svelte-[a-z0-9]{4,}$/i,
    /^jsx-\d+$/,
    /[0-9a-f]{7,}/i
  ];

  const TEXT_FRIENDLY_TAGS = new Set([
    'button', 'a', 'label', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'span', 'p', 'li', 'th', 'td', 'option', 'summary', 'legend', 'strong', 'em', 'b'
  ]);

  // Targeted CSS selectors per ARIA role so we NEVER run querySelectorAll('*') across the whole DOM
  const ROLE_CANDIDATE_SELECTORS = {
    button: 'button, input[type="button"], input[type="submit"], input[type="reset"], [role="button"]',
    link: 'a[href], [role="link"]',
    textbox: 'input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="url"], textarea, [role="textbox"]',
    searchbox: 'input[type="search"], [role="searchbox"]',
    checkbox: 'input[type="checkbox"], [role="checkbox"]',
    radio: 'input[type="radio"], [role="radio"]',
    combobox: 'select:not([multiple]), [role="combobox"]',
    listbox: 'select[multiple], [role="listbox"]',
    heading: 'h1, h2, h3, h4, h5, h6, [role="heading"]',
    img: 'img, [role="img"]',
    navigation: 'nav, [role="navigation"]',
    main: 'main, [role="main"]',
    dialog: 'dialog, [role="dialog"]',
    spinbutton: 'input[type="number"], [role="spinbutton"]',
    slider: 'input[type="range"], [role="slider"]'
  };

  // WeakMap hover cache: zero memory leaks (GC automatically reclaims detached SPA elements)
  let hoverWeakCache = new WeakMap();
  let lastCacheSignature = '';

  function clearHoverCache() {
    hoverWeakCache = new WeakMap();
  }

  function getSettingsSignature(options) {
    const ignore = options.ignoreDynamicIds !== false ? '1' : '0';
    const attrs = Array.isArray(options.customAttributes)
      ? options.customAttributes.join(',')
      : String(options.customAttributes || '');
    return ignore + '|' + attrs;
  }

  // Memoized attribute list parser to avoid repeated split/trim on every mousemove frame
  let lastRawAttrStr = null;
  let lastParsedAttrs = DEFAULT_CUSTOM_ATTRIBUTES;

  function parseCustomAttributes(raw) {
    if (!raw) return DEFAULT_CUSTOM_ATTRIBUTES;
    if (Array.isArray(raw)) {
      const cleaned = [];
      for (let i = 0; i < raw.length; i++) {
        const s = String(raw[i]).trim();
        if (s) cleaned.push(s);
      }
      return cleaned.length > 0 ? cleaned : DEFAULT_CUSTOM_ATTRIBUTES;
    }
    if (typeof raw === 'string') {
      if (raw === lastRawAttrStr) return lastParsedAttrs;
      const parts = raw.split(',');
      const cleaned = [];
      for (let i = 0; i < parts.length; i++) {
        const s = parts[i].trim();
        if (s) cleaned.push(s);
      }
      lastRawAttrStr = raw;
      lastParsedAttrs = cleaned.length > 0 ? cleaned : DEFAULT_CUSTOM_ATTRIBUTES;
      return lastParsedAttrs;
    }
    return DEFAULT_CUSTOM_ATTRIBUTES;
  }

  function isDynamicId(id) {
    if (!id || typeof id !== 'string') return true;
    const trimmed = id.trim();
    if (!trimmed) return true;
    for (let i = 0; i < DYNAMIC_ID_PATTERNS.length; i++) {
      if (DYNAMIC_ID_PATTERNS[i].test(trimmed)) return true;
    }
    return false;
  }

  function escapeXPathString(value) {
    const str = String(value);
    if (str.indexOf("'") === -1) {
      return "'" + str + "'";
    }
    if (str.indexOf('"') === -1) {
      return '"' + str + '"';
    }
    const parts = str.split("'");
    const tokens = [];
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].length > 0) {
        tokens.push("'" + parts[i] + "'");
      }
      if (i < parts.length - 1) {
        tokens.push('"\'"');
      }
    }
    return 'concat(' + tokens.join(', ') + ')';
  }

  function escapeDoubleQuotes(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function escapeSingleQuotes(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  function getXPathTag(el) {
    const local = (el.localName || el.tagName || '*').toLowerCase();
    if (el.namespaceURI && el.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      return '*[local-name()=' + escapeXPathString(local) + ']';
    }
    return local;
  }

  function countXPathMatches(xpath, doc) {
    const targetDoc = doc || document;
    if (!xpath || !targetDoc || typeof targetDoc.evaluate !== 'function') {
      return 0;
    }
    try {
      const snapshot = targetDoc.evaluate(
        xpath,
        targetDoc,
        null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null
      );
      return snapshot.snapshotLength;
    } catch (_) {
      return 0;
    }
  }

  function evaluateXPathTarget(xpath, targetEl, doc) {
    const targetDoc = doc || document;
    if (!xpath || !targetDoc || typeof targetDoc.evaluate !== 'function') {
      return { count: 0, index: 0 };
    }
    try {
      const snapshot = targetDoc.evaluate(
        xpath,
        targetDoc,
        null,
        XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
        null
      );
      const count = snapshot.snapshotLength;
      let index = 0;
      for (let i = 0; i < count; i++) {
        if (snapshot.snapshotItem(i) === targetEl) {
          index = i + 1;
          break;
        }
      }
      return { count: count, index: index };
    } catch (_) {
      return { count: 0, index: 0 };
    }
  }

  function evaluateCssTarget(selector, targetEl, root) {
    const targetRoot = root || document;
    if (!selector || !targetRoot || typeof targetRoot.querySelectorAll !== 'function') {
      return { count: 0, index: 0 };
    }
    try {
      const nodes = targetRoot.querySelectorAll(selector);
      const len = nodes.length;
      let index = 0;
      for (let i = 0; i < len; i++) {
        if (nodes[i] === targetEl) {
          index = i + 1;
          break;
        }
      }
      return { count: len, index: index };
    } catch (_) {
      return { count: 0, index: 0 };
    }
  }

  // Computed once per frame since window.self !== window.top never changes
  const IS_IN_IFRAME = (() => {
    try {
      return window.self !== window.top;
    } catch (_) {
      return true;
    }
  })();

  function detectContextWarnings(el) {
    const root = el && typeof el.getRootNode === 'function' ? el.getRootNode() : null;
    const inShadowDom = typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot;
    return { inIframe: IS_IN_IFRAME, inShadowDom: inShadowDom };
  }

  function normalizeSpace(text) {
    if (!text) return '';
    return String(text).replace(/\s+/g, ' ').trim();
  }

  function getDirectText(el) {
    let text = '';
    const nodes = el.childNodes;
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].nodeType === 3) {
        text += ' ' + nodes[i].nodeValue;
      }
    }
    return normalizeSpace(text);
  }

  function isCleanHref(href) {
    if (!href) return false;
    const trimmed = href.trim();
    if (!trimmed || trimmed === '#' || trimmed.indexOf('javascript:') === 0 || trimmed.indexOf('data:') === 0) {
      return false;
    }
    if (trimmed.length > 75) return false;
    if (/[0-9a-f]{8}-[0-9a-f]{4}/i.test(trimmed) || /[?&](token|session|sid|nonce|state)=/i.test(trimmed)) {
      return false;
    }
    return true;
  }

  function buildCandidateStepExprs(el, options) {
    const opts = options || {};
    const customAttrs = parseCustomAttributes(opts.customAttributes);
    const ignoreDynamic = opts.ignoreDynamicIds !== false;
    const tag = getXPathTag(el);
    const candidates = [];

    for (let i = 0; i < customAttrs.length; i++) {
      const attr = customAttrs[i];
      if (el.hasAttribute(attr)) {
        const val = el.getAttribute(attr);
        if (val !== null && val.trim() !== '') {
          candidates.push(tag + '[@' + attr + '=' + escapeXPathString(val) + ']');
        }
      }
    }

    const id = el.getAttribute('id');
    if (id && id.trim() !== '' && !(ignoreDynamic && isDynamicId(id))) {
      candidates.push(tag + '[@id=' + escapeXPathString(id) + ']');
    }

    const semanticAttrs = ['name', 'aria-label', 'placeholder', 'title', 'alt'];
    for (let i = 0; i < semanticAttrs.length; i++) {
      const attr = semanticAttrs[i];
      const val = el.getAttribute(attr);
      if (val && val.trim() !== '' && val.length <= 80) {
        candidates.push(tag + '[@' + attr + '=' + escapeXPathString(val) + ']');
      }
    }

    const lowerTag = (el.localName || '').toLowerCase();
    if (lowerTag === 'input') {
      const type = (el.getAttribute('type') || '').toLowerCase();
      const val = el.getAttribute('value');
      if ((type === 'submit' || type === 'button' || type === 'reset') && val && val.trim()) {
        candidates.push('input[@type=' + escapeXPathString(type) + ' and @value=' + escapeXPathString(val) + ']');
      } else if (type && type !== 'text' && type !== 'hidden') {
        candidates.push('input[@type=' + escapeXPathString(type) + ']');
      }
    }

    const role = el.getAttribute('role');
    const childElementCount = el.children ? el.children.length : 0;
    // Skip serializing huge container inner text (massive speed boost on large <main>/<div> blocks)
    const canInspectText = TEXT_FRIENDLY_TAGS.has(lowerTag) || childElementCount <= 2 || Boolean(role);
    const fullText = canInspectText ? normalizeSpace(el.textContent) : '';

    if (role && role.trim() !== '') {
      if (fullText.length >= 1 && fullText.length <= 60) {
        candidates.push(tag + '[@role=' + escapeXPathString(role) + ' and normalize-space(.)=' + escapeXPathString(fullText) + ']');
      }
      candidates.push(tag + '[@role=' + escapeXPathString(role) + ']');
    }

    if (lowerTag === 'a') {
      const href = el.getAttribute('href');
      if (isCleanHref(href)) {
        candidates.push('a[@href=' + escapeXPathString(href) + ']');
      }
    }

    if (
      fullText.length >= 1 &&
      fullText.length <= 65 &&
      (TEXT_FRIENDLY_TAGS.has(lowerTag) || childElementCount <= 2)
    ) {
      candidates.push(tag + '[normalize-space(.)=' + escapeXPathString(fullText) + ']');
    }

    if (childElementCount > 0 && childElementCount <= 4) {
      const directText = getDirectText(el);
      if (directText.length >= 1 && directText.length <= 65 && directText !== fullText) {
        candidates.push(tag + '[normalize-space(text())=' + escapeXPathString(directText) + ']');
      }
    }

    candidates.push(tag);
    return candidates;
  }

  function buildAncestorAnchorExprs(ancestor, options) {
    const opts = options || {};
    const customAttrs = parseCustomAttributes(opts.customAttributes);
    const ignoreDynamic = opts.ignoreDynamicIds !== false;
    const tag = getXPathTag(ancestor);
    const anchors = [];

    for (let i = 0; i < customAttrs.length; i++) {
      const attr = customAttrs[i];
      if (ancestor.hasAttribute(attr)) {
        const val = ancestor.getAttribute(attr);
        if (val !== null && val.trim() !== '') {
          anchors.push('//' + tag + '[@' + attr + '=' + escapeXPathString(val) + ']');
        }
      }
    }

    const id = ancestor.getAttribute('id');
    if (id && id.trim() !== '' && !(ignoreDynamic && isDynamicId(id))) {
      anchors.push('//' + tag + '[@id=' + escapeXPathString(id) + ']');
    }

    const landmarkAttrs = ['aria-label', 'name', 'role'];
    for (let i = 0; i < landmarkAttrs.length; i++) {
      const attr = landmarkAttrs[i];
      const val = ancestor.getAttribute(attr);
      if (val && val.trim() !== '' && val.length <= 65) {
        anchors.push('//' + tag + '[@' + attr + '=' + escapeXPathString(val) + ']');
      }
    }

    return anchors;
  }

  function generateRelativeXPathDetailed(el, options) {
    const opts = options || {};
    if (!el || el.nodeType !== 1) {
      return {
        xpath: '',
        semanticXPath: '',
        matchCount: 0,
        semanticMatchCount: 0,
        matchIndex: 1,
        usedPositionalFallback: false
      };
    }

    const sig = getSettingsSignature(opts);
    if (sig !== lastCacheSignature) {
      hoverWeakCache = new WeakMap();
      lastCacheSignature = sig;
    } else {
      const cached = hoverWeakCache.get(el);
      if (cached) return cached;
    }

    const doc = el.ownerDocument || document;
    const warnings = detectContextWarnings(el);
    const stepCandidates = buildCandidateStepExprs(el, opts);

    if (warnings.inShadowDom) {
      const shadowXPath = '//' + stepCandidates[0];
      const shadowRes = {
        xpath: shadowXPath,
        semanticXPath: shadowXPath,
        matchCount: 1,
        semanticMatchCount: 1,
        matchIndex: 1,
        usedPositionalFallback: false,
        inShadowDom: true
      };
      hoverWeakCache.set(el, shadowRes);
      return shadowRes;
    }

    let bestSemanticXPath = '//' + stepCandidates[0];
    let bestEval = { count: Infinity, index: 1 };

    for (let i = 0; i < stepCandidates.length; i++) {
      const candidate = '//' + stepCandidates[i];
      const res = evaluateXPathTarget(candidate, el, doc);
      if (res.count === 1 && res.index === 1) {
        const out = {
          xpath: candidate,
          semanticXPath: candidate,
          matchCount: 1,
          semanticMatchCount: 1,
          matchIndex: 1,
          usedPositionalFallback: false
        };
        hoverWeakCache.set(el, out);
        return out;
      }
      if (res.count > 1 && res.index >= 1 && res.count < bestEval.count) {
        bestSemanticXPath = candidate;
        bestEval = res;
      }
    }

    const primaryLimit = Math.min(3, stepCandidates.length);
    let ancestor = el.parentElement;
    let depth = 0;
    while (ancestor && ancestor !== doc.documentElement && depth < 18) {
      const anchorExprs = buildAncestorAnchorExprs(ancestor, opts);
      for (let a = 0; a < anchorExprs.length; a++) {
        const anchor = anchorExprs[a];
        const anchorCount = countXPathMatches(anchor, doc);
        if (anchorCount === 0) continue;

        for (let s = 0; s < primaryLimit; s++) {
          const combined = anchor + '//' + stepCandidates[s];
          const res = evaluateXPathTarget(combined, el, doc);
          if (res.count === 1 && res.index === 1) {
            const out = {
              xpath: combined,
              semanticXPath: combined,
              matchCount: 1,
              semanticMatchCount: 1,
              matchIndex: 1,
              usedPositionalFallback: false
            };
            hoverWeakCache.set(el, out);
            return out;
          }
          if (anchorCount === 1 && res.count > 1 && res.index >= 1 && res.count < bestEval.count) {
            bestSemanticXPath = combined;
            bestEval = res;
          }
        }
      }
      ancestor = ancestor.parentElement;
      depth++;
    }

    if (bestEval.count > 1 && bestEval.index >= 1 && bestEval.count < Infinity) {
      const indexedXPath = '(' + bestSemanticXPath + ')[' + bestEval.index + ']';
      const out = {
        xpath: indexedXPath,
        semanticXPath: bestSemanticXPath,
        matchCount: 1,
        semanticMatchCount: bestEval.count,
        matchIndex: bestEval.index,
        usedPositionalFallback: true
      };
      hoverWeakCache.set(el, out);
      return out;
    }

    const fallback = generateAbsoluteXPath(el);
    const fallbackOut = {
      xpath: fallback,
      semanticXPath: fallback,
      matchCount: countXPathMatches(fallback, doc) || 1,
      semanticMatchCount: 1,
      matchIndex: 1,
      usedPositionalFallback: false
    };
    hoverWeakCache.set(el, fallbackOut);
    return fallbackOut;
  }

  function generateRelativeXPath(el, options) {
    return generateRelativeXPathDetailed(el, options).xpath;
  }

  /**
   * Zero-allocation sibling counter for Absolute XPath & CSS nth-of-type.
   */
  function countSameTagSiblings(el, parent) {
    const children = parent.children;
    if (!children) return { total: 1, index: 1 };
    const targetLocal = el.localName;
    const targetNs = el.namespaceURI;
    let total = 0;
    let index = 1;
    for (let i = 0; i < children.length; i++) {
      const sib = children[i];
      if (sib.localName === targetLocal && sib.namespaceURI === targetNs) {
        total++;
        if (sib === el) {
          index = total;
        }
      }
    }
    return { total: total, index: index };
  }

  function generateAbsoluteXPath(el) {
    if (!el || el.nodeType !== 1) return '';

    const segments = [];
    let current = el;

    while (current && current.nodeType === 1) {
      const tag = getXPathTag(current);
      const parent = current.parentNode;

      if (parent && (parent.nodeType === 1 || (typeof ShadowRoot !== 'undefined' && parent instanceof ShadowRoot))) {
        const sibInfo = countSameTagSiblings(current, parent);
        segments.push(sibInfo.total > 1 ? tag + '[' + sibInfo.index + ']' : tag);
      } else {
        segments.push(tag);
      }

      if (typeof ShadowRoot !== 'undefined' && parent instanceof ShadowRoot) {
        break;
      }
      current = parent;
    }

    segments.reverse();
    return '/' + segments.join('/');
  }

  function cssEscape(val) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
      return CSS.escape(String(val));
    }
    return String(val).replace(/([^\w-])/g, '\\$1');
  }

  function escapeCssAttrValue(val) {
    return String(val).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function generateCssSelector(el, options) {
    const opts = options || {};
    if (!el || el.nodeType !== 1) return '';

    const rootNode = typeof el.getRootNode === 'function' ? el.getRootNode() : null;
    const root = typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot ? rootNode : (el.ownerDocument || document);
    const customAttrs = parseCustomAttributes(opts.customAttributes);
    const ignoreDynamic = opts.ignoreDynamicIds !== false;
    const tag = (el.localName || el.tagName || 'div').toLowerCase();

    const isUnique = (sel) => {
      if (!root || typeof root.querySelectorAll !== 'function') return false;
      try {
        const list = root.querySelectorAll(sel);
        return list.length === 1 && list[0] === el;
      } catch (_) {
        return false;
      }
    };

    for (let i = 0; i < customAttrs.length; i++) {
      const attr = customAttrs[i];
      const val = el.getAttribute(attr);
      if (val !== null && val.trim() !== '') {
        const sel = '[' + cssEscape(attr) + '="' + escapeCssAttrValue(val) + '"]';
        if (isUnique(sel)) return sel;
        const tagSel = tag + sel;
        if (isUnique(tagSel)) return tagSel;
      }
    }

    if (el.id && !(ignoreDynamic && isDynamicId(el.id))) {
      const idSel = '#' + cssEscape(el.id);
      if (isUnique(idSel)) return idSel;
    }

    const semanticAttrs = ['name', 'aria-label', 'placeholder', 'title', 'alt'];
    for (let i = 0; i < semanticAttrs.length; i++) {
      const attr = semanticAttrs[i];
      const val = el.getAttribute(attr);
      if (val && val.trim() !== '' && val.length <= 80) {
        const sel = tag + '[' + attr + '="' + escapeCssAttrValue(val) + '"]';
        if (isUnique(sel)) return sel;
      }
    }

    if (tag === 'a') {
      const href = el.getAttribute('href');
      if (isCleanHref(href)) {
        const sel = 'a[href="' + escapeCssAttrValue(href) + '"]';
        if (isUnique(sel)) return sel;
      }
    }

    if (el.classList && el.classList.length > 0) {
      const stableClasses = [];
      for (let i = 0; i < el.classList.length && stableClasses.length < 2; i++) {
        const cls = el.classList[i];
        if (!cls || cls.indexOf(':') !== -1) continue;
        let dynamic = false;
        for (let p = 0; p < DYNAMIC_CLASS_PATTERNS.length; p++) {
          if (DYNAMIC_CLASS_PATTERNS[p].test(cls)) {
            dynamic = true;
            break;
          }
        }
        if (!dynamic) stableClasses.push(cssEscape(cls));
      }
      if (stableClasses.length > 0) {
        const classSel = tag + '.' + stableClasses.join('.');
        if (isUnique(classSel)) return classSel;
      }
    }

    const path = [];
    let current = el;
    while (current && current.nodeType === 1 && current !== root) {
      const curTag = (current.localName || 'div').toLowerCase();
      let step = curTag;
      let anchored = false;

      for (let i = 0; i < customAttrs.length; i++) {
        const attr = customAttrs[i];
        const val = current.getAttribute(attr);
        if (val !== null && val.trim() !== '') {
          step = '[' + cssEscape(attr) + '="' + escapeCssAttrValue(val) + '"]';
          anchored = true;
          break;
        }
      }

      if (!anchored && current.id && !(ignoreDynamic && isDynamicId(current.id))) {
        step = '#' + cssEscape(current.id);
        anchored = true;
      }

      if (!anchored && current.parentNode && current.parentNode.children) {
        const sibInfo = countSameTagSiblings(current, current.parentNode);
        if (sibInfo.total > 1) {
          step = curTag + ':nth-of-type(' + sibInfo.index + ')';
        }
      }

      path.unshift(step);
      const candidate = path.join(' > ');
      if (isUnique(candidate)) {
        return candidate;
      }
      if (anchored || curTag === 'body') {
        break;
      }
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  function getImplicitOrExplicitRole(el) {
    const explicit = el.getAttribute('role');
    if (explicit && explicit.trim()) {
      return explicit.trim().split(/\s+/)[0];
    }
    const tag = (el.localName || '').toLowerCase();
    if (tag === 'button') return 'button';
    if (tag === 'a' && el.hasAttribute('href')) return 'link';
    if (tag === 'textarea') return 'textbox';
    if (tag === 'select') return el.hasAttribute('multiple') ? 'listbox' : 'combobox';
    if (/^h[1-6]$/.test(tag)) return 'heading';
    if (tag === 'img') return 'img';
    if (tag === 'nav') return 'navigation';
    if (tag === 'main') return 'main';
    if (tag === 'dialog') return 'dialog';
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (type === 'button' || type === 'submit' || type === 'reset') return 'button';
      if (type === 'checkbox') return 'checkbox';
      if (type === 'radio') return 'radio';
      if (type === 'search') return 'searchbox';
      if (type === 'text' || type === 'email' || type === 'tel' || type === 'url' || type === '') return 'textbox';
      if (type === 'number') return 'spinbutton';
      if (type === 'range') return 'slider';
    }
    return null;
  }

  function getAssociatedLabelText(el, root) {
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel && ariaLabel.trim()) return normalizeSpace(ariaLabel);

    const ariaLabelledBy = el.getAttribute('aria-labelledby');
    if (ariaLabelledBy && root && typeof root.getElementById === 'function') {
      const ids = ariaLabelledBy.split(/\s+/);
      const texts = [];
      for (let i = 0; i < ids.length; i++) {
        const ref = root.getElementById(ids[i]);
        if (ref) {
          const t = normalizeSpace(ref.textContent);
          if (t) texts.push(t);
        }
      }
      if (texts.length > 0) return texts.join(' ');
    }

    if (el.labels && el.labels.length > 0) {
      const labelTxt = normalizeSpace(el.labels[0].textContent);
      if (labelTxt) return labelTxt;
    }

    const parentLabel = el.closest ? el.closest('label') : null;
    if (parentLabel) {
      return normalizeSpace(parentLabel.textContent);
    }

    if (el.id && root && typeof root.querySelector === 'function') {
      try {
        const lbl = root.querySelector('label[for="' + escapeCssAttrValue(el.id) + '"]');
        if (lbl) return normalizeSpace(lbl.textContent);
      } catch (_) {
        // ignore
      }
    }
    return '';
  }

  function getAccessibleName(el, root) {
    const labelTxt = getAssociatedLabelText(el, root);
    if (labelTxt) return labelTxt;

    const tag = (el.localName || '').toLowerCase();
    if (tag === 'img') {
      return normalizeSpace(el.getAttribute('alt') || '');
    }
    if (tag === 'input') {
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'submit' || type === 'button' || type === 'reset') {
        return normalizeSpace(el.getAttribute('value') || type);
      }
      return normalizeSpace(el.getAttribute('title') || '');
    }
    if (
      tag === 'button' || tag === 'a' || tag === 'option' || tag === 'summary' ||
      /^h[1-6]$/.test(tag) || el.hasAttribute('role')
    ) {
      const txt = normalizeSpace(el.textContent);
      if (txt.length <= 65) return txt;
    }
    return normalizeSpace(el.getAttribute('title') || '');
  }

  /**
   * High-speed O(k) Playwright locator generator using role-scoped queries & early exit.
   */
  function generatePlaywrightLocator(el, lang, options) {
    const opts = options || {};
    if (!el || el.nodeType !== 1) return '';

    const isPy = lang === 'playwright-py';
    const rootNode = typeof el.getRootNode === 'function' ? el.getRootNode() : null;
    const inShadow = typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot;
    const root = inShadow ? rootNode : (el.ownerDocument || document);

    // 1. data-testid
    const testId = el.getAttribute('data-testid');
    if (testId && testId.trim() !== '') {
      const check = evaluateCssTarget('[data-testid="' + escapeCssAttrValue(testId) + '"]', el, root);
      if (check.count === 1) {
        return isPy
          ? 'page.get_by_test_id("' + escapeDoubleQuotes(testId) + '")'
          : "page.getByTestId('" + escapeSingleQuotes(testId) + "')";
      }
    }

    const customAttrs = parseCustomAttributes(opts.customAttributes);

    // 2. getByRole(role, { name }) — uses targeted ROLE_CANDIDATE_SELECTORS + early-break at 2
    const role = getImplicitOrExplicitRole(el);
    const accName = role ? getAccessibleName(el, root) : '';
    if (role && accName && accName.length <= 65 && root && typeof root.querySelectorAll === 'function') {
      const roleSelector = ROLE_CANDIDATE_SELECTORS[role] || '[role="' + escapeCssAttrValue(role) + '"]';
      let candidates;
      try {
        candidates = root.querySelectorAll(roleSelector);
      } catch (_) {
        candidates = [];
      }
      let matchCount = 0;
      let matchedSelf = false;
      for (let i = 0; i < candidates.length; i++) {
        const node = candidates[i];
        if (getImplicitOrExplicitRole(node) === role && getAccessibleName(node, root) === accName) {
          matchCount++;
          if (node === el) matchedSelf = true;
          if (matchCount > 1) break;
        }
      }
      if (matchCount === 1 && matchedSelf) {
        return isPy
          ? 'page.get_by_role("' + escapeDoubleQuotes(role) + '", name="' + escapeDoubleQuotes(accName) + '")'
          : "page.getByRole('" + escapeSingleQuotes(role) + "', { name: '" + escapeSingleQuotes(accName) + "' })";
      }
    }

    // 3. getByLabel
    const tag = (el.localName || '').toLowerCase();
    if ((tag === 'input' || tag === 'textarea' || tag === 'select') && root && typeof root.querySelectorAll === 'function') {
      const labelText = getAssociatedLabelText(el, root);
      if (labelText && labelText.length <= 65) {
        const controls = root.querySelectorAll('input, textarea, select');
        let labelMatches = 0;
        let matchedSelf = false;
        for (let i = 0; i < controls.length; i++) {
          if (getAssociatedLabelText(controls[i], root) === labelText) {
            labelMatches++;
            if (controls[i] === el) matchedSelf = true;
            if (labelMatches > 1) break;
          }
        }
        if (labelMatches === 1 && matchedSelf) {
          return isPy
            ? 'page.get_by_label("' + escapeDoubleQuotes(labelText) + '")'
            : "page.getByLabel('" + escapeSingleQuotes(labelText) + "')";
        }
      }
    }

    // 4. getByPlaceholder
    const placeholder = el.getAttribute('placeholder');
    if (placeholder && placeholder.trim() !== '') {
      const phCheck = evaluateCssTarget('[placeholder="' + escapeCssAttrValue(placeholder) + '"]', el, root);
      if (phCheck.count === 1) {
        return isPy
          ? 'page.get_by_placeholder("' + escapeDoubleQuotes(placeholder) + '")'
          : "page.getByPlaceholder('" + escapeSingleQuotes(placeholder) + "')";
      }
    }

    // Custom test attribute fallback
    for (let i = 0; i < customAttrs.length; i++) {
      const attr = customAttrs[i];
      if (attr === 'data-testid') continue;
      const val = el.getAttribute(attr);
      if (val && val.trim() !== '') {
        const sel = '[' + cssEscape(attr) + '="' + escapeCssAttrValue(val) + '"]';
        if (evaluateCssTarget(sel, el, root).count === 1) {
          return isPy
            ? 'page.locator("' + escapeDoubleQuotes(sel) + '")'
            : "page.locator('" + escapeSingleQuotes(sel) + "')";
        }
      }
    }

    // 5. getByText — uses native C++ XPath engine in Light DOM instead of JS querySelectorAll('*')
    const childCount = el.children ? el.children.length : 0;
    if (childCount <= 1) {
      const normText = normalizeSpace(el.textContent);
      if (normText.length >= 1 && normText.length <= 60) {
        let isUniqueText = false;
        if (!inShadow && typeof root.evaluate === 'function') {
          const textXPath = '//*[count(*) <= 1 and normalize-space(.)=' + escapeXPathString(normText) + ']';
          const res = evaluateXPathTarget(textXPath, el, root);
          isUniqueText = res.count === 1 && res.index === 1;
        } else if (root && typeof root.querySelectorAll === 'function') {
          const nodes = root.querySelectorAll('*');
          let hits = 0;
          for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            if ((!n.children || n.children.length <= 1) && normalizeSpace(n.textContent) === normText) {
              hits++;
              if (hits > 1) break;
            }
          }
          isUniqueText = hits === 1;
        }
        if (isUniqueText) {
          return isPy
            ? 'page.get_by_text("' + escapeDoubleQuotes(normText) + '", exact=True)'
            : "page.getByText('" + escapeSingleQuotes(normText) + "', { exact: true })";
        }
      }
    }

    // 6. Minimal CSS selector fallback
    const css = generateCssSelector(el, opts);
    return isPy
      ? 'page.locator("' + escapeDoubleQuotes(css) + '")'
      : "page.locator('" + escapeSingleQuotes(css) + "')";
  }

  function formatForFramework(locatorType, rawValue, framework, playwrightExpr) {
    const fw = framework || 'raw';
    const isXPath = locatorType === 'relative-xpath' || locatorType === 'absolute-xpath';

    switch (fw) {
      case 'playwright-ts':
        if (!isXPath && playwrightExpr) return playwrightExpr;
        return isXPath
          ? 'page.locator("xpath=' + escapeDoubleQuotes(rawValue) + '")'
          : "page.locator('" + escapeSingleQuotes(rawValue) + "')";

      case 'playwright-py':
        if (!isXPath && playwrightExpr) return playwrightExpr;
        return isXPath
          ? 'page.locator("xpath=' + escapeDoubleQuotes(rawValue) + '")'
          : 'page.locator("' + escapeDoubleQuotes(rawValue) + '")';

      case 'selenium-py':
        return isXPath
          ? 'driver.find_element(By.XPATH, "' + escapeDoubleQuotes(rawValue) + '")'
          : 'driver.find_element(By.CSS_SELECTOR, "' + escapeDoubleQuotes(rawValue) + '")';

      case 'selenium-java':
        return isXPath
          ? 'driver.findElement(By.xpath("' + escapeDoubleQuotes(rawValue) + '"))'
          : 'driver.findElement(By.cssSelector("' + escapeDoubleQuotes(rawValue) + '"))';

      case 'raw':
      default:
        return rawValue;
    }
  }

  /**
   * Ultra-fast hover summary (skips Absolute XPath, CSS path climbing, and Playwright scans during mousemove).
   */
  function buildHoverSummary(el, settings) {
    const s = settings || {};
    const options = {
      ignoreDynamicIds: s.ignoreDynamicIds !== false,
      customAttributes: s.customAttributes || DEFAULT_CUSTOM_ATTRIBUTES
    };
    const warnings = detectContextWarnings(el);
    const relDetail = generateRelativeXPathDetailed(el, options);
    return {
      tag: (el.localName || el.tagName || 'element').toLowerCase(),
      warnings: warnings,
      relative: relDetail
    };
  }

  /**
   * Full locator bundle (computed only on Click, Freeze, or Shortcut Copy).
   */
  function buildAllLocators(el, settings) {
    const s = settings || {};
    const framework = s.framework || 'raw';
    const options = {
      ignoreDynamicIds: s.ignoreDynamicIds !== false,
      customAttributes: s.customAttributes || DEFAULT_CUSTOM_ATTRIBUTES
    };

    const doc = el.ownerDocument || document;
    const warnings = detectContextWarnings(el);
    const root = warnings.inShadowDom ? el.getRootNode() : doc;

    const relDetail = generateRelativeXPathDetailed(el, options);
    const absRaw = generateAbsoluteXPath(el);
    const cssRaw = generateCssSelector(el, options);

    const pwLang = framework === 'playwright-py' ? 'playwright-py' : 'playwright-ts';
    const pwExpr = generatePlaywrightLocator(el, pwLang, options);

    const absEval = warnings.inShadowDom ? { count: 1, index: 1 } : evaluateXPathTarget(absRaw, el, doc);
    const cssEval = evaluateCssTarget(cssRaw, el, root);

    const isPlaywright = framework === 'playwright-ts' || framework === 'playwright-py';
    const smartLabel = isPlaywright ? 'Playwright Smart Locator' : 'Optimized CSS Selector';

    return {
      tag: (el.localName || el.tagName || 'element').toLowerCase(),
      framework: framework,
      warnings: warnings,
      relative: {
        type: 'relative-xpath',
        label: 'Smart Relative XPath',
        raw: relDetail.xpath,
        formatted: formatForFramework('relative-xpath', relDetail.xpath, framework),
        matchCount: relDetail.matchCount,
        semanticMatchCount: relDetail.semanticMatchCount,
        matchIndex: relDetail.matchIndex,
        usedPositionalFallback: relDetail.usedPositionalFallback
      },
      absolute: {
        type: 'absolute-xpath',
        label: 'Absolute XPath',
        raw: absRaw,
        formatted: formatForFramework('absolute-xpath', absRaw, framework),
        matchCount: absEval.count || 1,
        matchIndex: absEval.index || 1
      },
      smart: {
        type: 'smart',
        label: smartLabel,
        raw: isPlaywright ? pwExpr : cssRaw,
        formatted: formatForFramework('smart', cssRaw, framework, pwExpr),
        matchCount: isPlaywright ? 1 : (cssEval.count || 1),
        matchIndex: isPlaywright ? 1 : (cssEval.index || 1)
      }
    };
  }

  /**
   * Evaluates a user-supplied XPath or CSS query live against the current document.
   */
  function evaluateCustomQuery(rawQuery, doc) {
    const targetDoc = doc || document;
    const q = String(rawQuery || '').trim();
    if (!q) {
      return { valid: false, count: 0, mode: 'none', firstElement: null };
    }

    const stripped = q.indexOf('xpath=') === 0 ? q.slice(6).trim() : (q.indexOf('css=') === 0 ? q.slice(4).trim() : q);
    const isXPath =
      q.indexOf('xpath=') === 0 ||
      (q.indexOf('css=') !== 0 && (stripped.charAt(0) === '/' || stripped.indexOf('(/') === 0 || stripped.indexOf('(//') === 0 || stripped.indexOf('./') === 0));

    if (isXPath) {
      try {
        const snap = targetDoc.evaluate(stripped, targetDoc, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
        return {
          valid: true,
          mode: 'XPATH',
          count: snap.snapshotLength,
          firstElement: snap.snapshotLength > 0 ? snap.snapshotItem(0) : null
        };
      } catch (_) {
        return { valid: false, mode: 'XPATH', count: 0, firstElement: null };
      }
    }

    try {
      const list = targetDoc.querySelectorAll(stripped);
      return {
        valid: true,
        mode: 'CSS',
        count: list.length,
        firstElement: list.length > 0 ? list[0] : null
      };
    } catch (_) {
      return { valid: false, mode: 'CSS', count: 0, firstElement: null };
    }
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback below
      }
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      (document.body || document.documentElement).appendChild(textarea);
      textarea.focus({ preventScroll: true });
      textarea.select();
      const ok = document.execCommand('copy');
      if (textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      }
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  window.XPathLocatorEngine = {
    DEFAULT_CUSTOM_ATTRIBUTES: DEFAULT_CUSTOM_ATTRIBUTES,
    clearHoverCache: clearHoverCache,
    isDynamicId: isDynamicId,
    escapeXPathString: escapeXPathString,
    generateRelativeXPath: generateRelativeXPath,
    generateRelativeXPathDetailed: generateRelativeXPathDetailed,
    generateAbsoluteXPath: generateAbsoluteXPath,
    generatePlaywrightLocator: generatePlaywrightLocator,
    generateCssSelector: generateCssSelector,
    formatForFramework: formatForFramework,
    countXPathMatches: countXPathMatches,
    evaluateXPathTarget: evaluateXPathTarget,
    detectContextWarnings: detectContextWarnings,
    buildHoverSummary: buildHoverSummary,
    buildAllLocators: buildAllLocators,
    evaluateCustomQuery: evaluateCustomQuery,
    copyToClipboard: copyToClipboard
  };
})();
