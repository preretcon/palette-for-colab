'use strict';
(() => {
  if (globalThis.__paletteColab3) return;
  globalThis.__paletteColab3 = true;

  const system = matchMedia('(prefers-color-scheme: dark)');
  const textLayers =
    '.monaco-editor,.lazy-virtualized,.monaco-colorized,.monaco-tokenized-source,.view-lines';
  const ask = (data) => chrome.runtime.sendMessage(data).catch(() => null);
  const localVars = new Set();

  // Current notebook, saved preferences and temporary preview.
  let active = null,
    preview = null,
    model = null,
    notebook = '',
    route = '',
    routeSerial = 0,
    storageSerial = 0;

  // Stylesheet ownership and observation state.
  let key = '',
    fallback,
    shadow,
    observed = new WeakSet(),
    installed = false,
    cleanup = false,
    watching = false;

  // Render queue and cached browser capabilities.
  let outputKey,
    chain = Promise.resolve(),
    previewPort,
    profileHint,
    gridSupport;
  const page = () => document.documentElement;

  function nativeDark() {
    const mode = page()?.getAttribute('theme');
    if (mode === 'dark' || mode === 'light') return mode === 'dark';
    const native = document.querySelector(
      '.monaco-editor.vs-dark,.monaco-colorized.colab-dark,.monaco-editor.vs,.monaco-colorized.colab'
    );
    return native ? native.matches('.vs-dark,.colab-dark') : system.matches;
  }
  let foundEditor = false;

  function detectProfile() {
    if (!profileHint) {
      const tokens = document.querySelector(
        '.monaco-editor .view-lines,.lazy-virtualized .monaco-colorized'
      );
      if (tokens) {
        profileHint =
          tokens.querySelector('.mtk18') && !tokens.querySelector('.mtk20,.mtk10')
            ? 'classic'
            : 'modern';
      }
    }
    return profileHint || 'modern';
  }

  function adopt(root, sheet) {
    if (sheet && !root.adoptedStyleSheets.includes(sheet)) {
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    }
  }

  function detach() {
    if (!fallback) return;
    try {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== fallback);
    } catch {
      fallback.replaceSync('');
      fallback = null;
    }
  }

  function attach(root, retry = false) {
    try {
      if (root !== document) adopt(root, shadow);
    } catch {
      /* Isolated component. */
    }
    if (!retry && observed.has(root)) return;
    if (!observed.has(root)) tree.observe(root, { childList: true, subtree: true });
    observed.add(root);
    for (let child = root.firstElementChild; child; child = child.nextElementSibling) {
      visit(child, retry);
    }
  }

  function visit(el, retry = false) {
    if (el.shadowRoot) attach(el.shadowRoot, retry);
    if (!profileHint && !foundEditor && el.matches(textLayers)) foundEditor = true;
    if (!el.firstElementChild || el.matches(textLayers)) return;
    for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
      visit(child, retry);
    }
  }

  const tree = new MutationObserver((records) => {
    foundEditor = false;
    const roots = new Set();
    for (const r of records) {
      if (!r.addedNodes.length) continue;
      if (r.target.closest?.(textLayers)) {
        if (
          !profileHint &&
          r.target.matches?.('.monaco-editor,.view-lines,.lazy-virtualized')
        ) {
          foundEditor = true;
        }
        continue;
      }
      for (const node of r.addedNodes) {
        if (node.nodeType === 1 && node.isConnected) roots.add(node);
      }
    }
    // Skip nested additions whose ancestor will already be visited.
    outer: for (const node of roots) {
      for (let p = node.parentElement; p; p = p.parentElement) {
        if (roots.has(p)) continue outer;
      }
      visit(node);
    }
    if (foundEditor && !profileHint && active?.look.profile === 'auto') {
      detectProfile();
      if (profileHint) schedule();
    }
  });

  const modeObserver = new MutationObserver(() => {
    profileHint = null;
    schedule();
  });

  function clear() {
    const root = page();
    profileHint = null;
    root.removeAttribute('data-pfc-active');
    for (const name of ['font', 'space', 'output']) root.removeAttribute('data-pfc-' + name);
    for (const k of localVars) root.style.removeProperty(k);
    localVars.clear();
    tree.disconnect();
    modeObserver.disconnect();
    observed = new WeakSet();
    watching = false;
    if (shadow) shadow.replaceSync('');
    detach();
    key = '';
  }

  function updateOutputs(force) {
    const colors = active?.look.output ? active.colors : null;
    const next = JSON.stringify(colors);
    if (force || next !== outputKey) {
      outputKey = next;
      void ask({ kind: 'pfc-broadcast', colors });
    }
  }
  // Only cache support for typed CSS properties, never a measured font width.
  // Each native text layer resolves 1ch before inheritance, so changing fonts,
  // editor sizes or notebook cells does not reuse stale character measurements.
  // Leave editor typography alone if the browser cannot preserve that metric.
  function supportsGrid() {
    if (gridSupport !== undefined) return gridSupport;
    try {
      CSS.registerProperty({
        name: '--pfc-column',
        syntax: '<length>',
        inherits: true,
        initialValue: '0px'
      });
      gridSupport = true;
    } catch (error) {
      // A prior extension context can have registered it in the same document.
      gridSupport = error.name === 'InvalidModificationError';
    }
    return gridSupport;
  }

  const mark = (name, on) =>
    on
      ? page().setAttribute('data-pfc-' + name, '')
      : page().removeAttribute('data-pfc-' + name);
  // Apply the resolved theme and recover missing stylesheets when requested.
  async function render(force = false) {
    if (!page()) return;
    try {
      active = preview || Prefs.resolve(model, notebook, system.matches);
    } catch {
      active = null;
    }
    if (!active) {
      if (key || watching || force) clear();
      updateOutputs(force);
      if (installed || cleanup || force) {
        cleanup = true;
        const result = await ask({ kind: 'pfc-sheet', enabled: false });
        if (result?.ok) {
          installed = false;
          cleanup = false;
        }
      }
      return;
    }
    const { colors, look } = active;
    const dark = nativeDark();
    const effective = {
      ...look,
      profile: look.profile === 'auto' ? detectProfile() : look.profile
    };
    const next = JSON.stringify([
      colors,
      dark,
      effective.profile,
      look.intensity,
      look.font,
      look.spacing,
      look.output
    ]);
    if (next !== key || force) {
      const values = styleValues(colors, dark, effective);
      for (const [k, v] of Object.entries(values)) {
        const prop = '--pfc-' + k;
        if (page().style.getPropertyValue(prop) !== v) {
          page().style.setProperty(prop, v, 'important');
        }
        localVars.add(prop);
      }
      mark('font', !!look.font && supportsGrid());
      mark('space', look.spacing !== 'normal');
      mark('output', look.output);
      mark('active', true);
      try {
        shadow ??= new CSSStyleSheet();
        shadow.replaceSync(makeRules(values, look.output, true));
      } catch {}
      key = next;
    }
    if (force && installed) cleanup = true;
    if (!installed || cleanup) {
      try {
        if (!fallback) {
          fallback = new CSSStyleSheet();
          fallback.replaceSync(documentRules());
        }
        adopt(document, fallback);
      } catch {}
    }
    if (!watching || force) {
      watching = true;
      modeObserver.observe(page(), { attributes: true, attributeFilter: ['theme'] });
      if (document.readyState !== 'loading' || force) attach(document, force);
      else watching = false;
    }
    updateOutputs(force);
    if (!installed || cleanup) {
      if (cleanup) {
        const removed = await ask({ kind: 'pfc-sheet', enabled: false });
        if (!removed?.ok) return;
        cleanup = false;
        installed = false;
      }
      const result = await ask({ kind: 'pfc-sheet', enabled: true });
      if (result?.ok) {
        installed = true;
        detach();
      } else cleanup = true;
    }
  }

  let queued = false,
    needsRecovery = false;
  // Serialize rendering and coalesce updates while another render is pending.
  function schedule(force = false) {
    needsRecovery ||= force;
    if (queued) return chain;
    queued = true;
    chain = chain
      .catch(() => {})
      .then(() => {
        queued = false;
        const recover = needsRecovery;
        needsRecovery = false;
        return render(recover);
      });
    return chain;
  }

  let routing = Promise.resolve();

  // URL-derived notebook identifiers are optional. Without explicit consent
  // and at least one saved pin, do not inspect the current notebook path.
  function tracksNotebook() {
    return model?.pinConsent === true && Object.keys(model.pins || {}).length > 0;
  }

  async function navigate(path) {
    const serial = ++routeSerial;
    route = path;
    notebook = '';
    preview = null;
    profileHint = null;
    const id = path ? await Prefs.key(path, tracksNotebook()) : '';
    if (serial !== routeSerial) return;
    notebook = id;
    await schedule();
  }

  function routeChanged(reset = false) {
    const path = tracksNotebook() ? location.pathname : '';
    if (path !== route || reset) routing = navigate(path);
    return routing;
  }

  function navigationEvent() {
    // Drop transient previews on navigation even if notebook pins are off.
    return routeChanged(!tracksNotebook());
  }

  async function setModel(next) {
    model = next;
    await routeChanged();
    await schedule();
  }

  globalThis.navigation?.addEventListener('currententrychange', navigationEvent);
  globalThis.addEventListener?.('popstate', navigationEvent);
  globalThis.addEventListener?.('pageshow', navigationEvent);
  system.addEventListener('change', () => schedule());
  // Sample visible editor surfaces only when the popup asks for verification.
  function visibleSample(selector, expected, clip) {
    let sampled = 0;
    for (const node of document.querySelectorAll(selector)) {
      const rect = node.getBoundingClientRect();
      if (
        rect.right <= clip.left ||
        rect.left >= clip.right ||
        rect.bottom <= clip.top ||
        rect.top >= clip.bottom ||
        rect.bottom <= rect.top ||
        rect.right <= rect.left
      ) {
        continue;
      }
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || style.opacity === '0') continue;
      if (style.backgroundColor !== expected) return false;
      if (++sampled === 4) break;
    }
    return sampled ? true : null;
  }

  function measure() {
    if (!active) return { state: cleanup || installed ? 'reset-failed' : 'off' };
    const expected =
      'rgb(' +
      active.colors.bg
        .slice(1)
        .match(/../g)
        .map((c) => parseInt(c, 16))
        .join(', ') +
      ')';
    const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const viewport = document
      .querySelector('.notebook-scrolling-horizontal-container,#notebook-container')
      ?.getBoundingClientRect();
    if (viewport && viewport.bottom > viewport.top) {
      clip.top = Math.max(0, viewport.top);
      clip.bottom = Math.min(clip.bottom, viewport.bottom);
      clip.left = Math.max(0, viewport.left);
      clip.right = Math.min(clip.right, viewport.right);
    }
    const notebook = visibleSample(
      '.notebook-content-background,.notebook-content,#notebook-container,#notebook-main,.cell-contents,colab-notebook',
      expected,
      clip
    );
    const live = visibleSample(
      '.monaco-editor .lines-content,.monaco-editor,.cm-editor',
      expected,
      clip
    );
    const lazy = visibleSample(
      '.lazy-virtualized .monaco-colorized,.lazy-virtualized',
      expected,
      clip
    );
    const editor = live === false || lazy === false ? false : live || lazy;
    const state =
      cleanup && !fallback
        ? 'error'
        : notebook === false || editor === false
          ? 'mismatch'
          : notebook === null && editor === null
            ? 'no-notebook'
            : 'verified';
    return {
      state,
      notebook,
      editor,
      live,
      lazy,
      bg: active.colors.bg,
      fallback: !installed,
      cleanup
    };
  }

  async function reload() {
    const serial = ++storageSerial;
    const db = await chrome.storage.local.get('current');
    if (serial === storageSerial) await setModel(db.current);
    await schedule(true);
  }

  const init = chrome.storage.local.get('current').then(async (db) => {
    if (!storageSerial) await setModel(db.current);
    else await routing;
    await schedule();
  });
  if (!page()) {
    const rootObserver = new MutationObserver(() => {
      if (page()) {
        rootObserver.disconnect();
        schedule();
      }
    });
    rootObserver.observe(document, { childList: true });
  }

  document.addEventListener(
    'DOMContentLoaded',
    () => {
      profileHint = null;
      schedule();
    },
    { once: true }
  );

  chrome.storage.onChanged.addListener((delta, area) => {
    if (area !== 'local' || !delta.current) return;
    storageSerial++;
    void setModel(delta.current.newValue);
  });

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== 'pfc-live' || port.sender?.id !== chrome.runtime.id) return;
    previewPort = port;
    preview = null;
    port.onMessage.addListener((data) => {
      if (port !== previewPort) return;
      try {
        preview = data?.colors
          ? { colors: Palette.normalize(data.colors), look: Prefs.clean(data.look) }
          : null;
      } catch {
        preview = null;
      }
      schedule();
    });
    port.onDisconnect.addListener(() => {
      if (port === previewPort) {
        previewPort = null;
        preview = null;
        schedule();
      }
    });
  });

  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if (msg?.kind === 'pfc-frame-query') {
      init
        .then(() => routeChanged())
        .then(() => chain)
        .then(() => reply({ ok: true, colors: active?.look.output ? active.colors : null }))
        .catch(() => reply({ ok: false }));
      return true;
    }
    if (msg?.kind !== 'pfc-check') return;
    (async () => {
      await init;
      await routeChanged();
      if (msg.retry) await reload();
      await chain;
      let result = measure();
      if (
        result.state === 'mismatch' ||
        result.state === 'no-notebook' ||
        (msg.bg && result.bg !== msg.bg) ||
        (msg.bg === null && active)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        await chain;
        result = measure();
      }
      return result;
    })().then(reply, () => reply({ state: 'error' }));
    return true;
  });
})();
