/**
 * Entry point. Watches the page — AND LinkedIn's same-origin composer iframe — for
 * post editors, mounts the docked toolbar + selection popup + keyboard shortcuts
 * when one appears, and tears everything down when it goes away.
 *
 * Why the iframe handling: LinkedIn renders the composer's Quill editor inside an
 * <iframe> (src .../preload/...). Content-script injection into that frame is
 * unreliable, so the top-frame instance reaches into the same-origin iframe and
 * mounts the toolbar in *its* document. A dataset marker on the editor element
 * prevents a double-mount if the script also happens to run inside the iframe.
 */
(function () {
  const COF = window.COF;
  if (!COF || !COF.editor) {
    console.error("[co-formatter] namespace not initialised — scripts failed to load");
    return;
  }
  console.info("[co-formatter] content script loaded in", location.href);
  // Cross-world marker: the DOM is shared between the content script's isolated
  // world and the page's main world, so this is readable from the page console
  // via `document.documentElement.dataset.cofLoaded` (unlike window globals).
  try {
    document.documentElement.dataset.cofLoaded = "1";
  } catch (e) {
    /* ignore */
  }

  const mounted = new Map(); // editor -> { bar, popup, detachShortcuts, onInput, insertBar }
  const observedDocs = new WeakSet();
  const selDocs = new WeakSet();

  // We only scan THIS frame's document. The composer (in a Shadow DOM) and every
  // comment box live in the top-level document, and findEditors pierces shadow
  // roots — so there's no need to reach into iframes (LinkedIn's preload iframe
  // holds a duplicate editor that would spawn a second toolbar).
  function accessibleDocs() {
    return [document];
  }

  // Place the toolbar above the whole editing box: climb out of single-child
  // wrappers (e.g. Quill's scroll container) but never past the editor's root
  // (its ShadowRoot or document — parentElement is null at the shadow boundary).
  function findMountTarget(editor) {
    const root = editor.getRootNode();
    let node = editor;
    while (
      node.parentElement &&
      node.parentElement.getRootNode() === root &&
      node.parentElement.childElementCount === 1
    ) {
      node = node.parentElement;
    }
    return node;
  }

  function mount(editor) {
    if (mounted.has(editor)) return;
    if (editor.dataset.cofMounted === "1") return; // owned by another frame's instance
    editor.dataset.cofMounted = "1";

    try {
      // Inject CSS into the editor's root (its ShadowRoot — manifest/page CSS
      // doesn't cross the boundary) AND into the document head (the selection
      // popup lives in the light-DOM body).
      COF.injectStyle(editor.getRootNode(), editor.ownerDocument);
      COF.injectStyle(editor.ownerDocument, editor.ownerDocument);

      const bar = COF.toolbar.buildBar(editor);
      // Selection popup disabled for now — the docked bar covers formatting.
      // To re-enable: uncomment, restore popup teardown, and re-add the
      // selectionchange wiring in scanAll (ensureSelectionListener).
      // const popup = COF.toolbar.buildPopup(editor);
      const detachShortcuts = COF.shortcuts.attach(editor);

      const onInput = () => bar.updateCounter();
      editor.addEventListener("input", onInput);

      const insertBar = () => {
        const root = editor.getRootNode();
        if (root.contains(bar.el)) return;
        const target = findMountTarget(editor);
        if (target && target.parentNode) {
          target.parentNode.insertBefore(bar.el, target);
        }
      };
      insertBar();
      bar.updateCounter();

      // Comment toolbar: show only while the comment box is focused, so the
      // collapsed/empty comment looks native (LinkedIn keeps its emoji/GIF/photo
      // icons inline) and isn't cramped by an always-on bar. The composer
      // (Shadow DOM) keeps its toolbar always visible.
      const isComposer = editor.getRootNode() !== editor.ownerDocument;
      if (!isComposer) {
        const odoc = editor.ownerDocument;
        const syncVisible = () => {
          const focused =
            odoc.activeElement === editor || editor.contains(odoc.activeElement);
          bar.el.classList.toggle("cof-bar--hidden", !focused);
        };
        editor.addEventListener("focusin", syncVisible);
        editor.addEventListener("focusout", () => setTimeout(syncVisible, 0));
        syncVisible();
      }
      console.info("[co-formatter] toolbar mounted on", editor);

      mounted.set(editor, { bar, popup: null, detachShortcuts, onInput, insertBar });
    } catch (e) {
      // Don't let a failed build permanently block a retry.
      delete editor.dataset.cofMounted;
      console.error("[co-formatter] mount failed", e);
    }
  }

  function teardown(editor) {
    const ctrl = mounted.get(editor);
    if (!ctrl) return;
    ctrl.bar.el.remove();
    if (ctrl.popup) ctrl.popup.destroy();
    ctrl.detachShortcuts();
    editor.removeEventListener("input", ctrl.onInput);
    delete editor.dataset.cofMounted;
    mounted.delete(editor);
  }

  function isVisible(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  // ---- selection popup positioning ------------------------------------------

  function hideAllPopups() {
    for (const ctrl of mounted.values()) ctrl.popup.hide();
  }

  function onSelectionChange() {
    for (const [editor, ctrl] of mounted) {
      const info = COF.editor.getSelectionInEditor(editor);
      if (info && info.text && info.text.trim()) {
        ctrl.popup.show(info.range);
        return;
      }
    }
    hideAllPopups();
  }

  // ---- per-document wiring ---------------------------------------------------

  function ensureObserved(doc) {
    if (!doc || !doc.body || observedDocs.has(doc)) return;
    observedDocs.add(doc);
    new MutationObserver(scheduleScan).observe(doc.body, {
      childList: true,
      subtree: true,
    });
  }

  function ensureSelectionListener(doc) {
    if (!doc || selDocs.has(doc)) return;
    selDocs.add(doc);
    doc.addEventListener("selectionchange", onSelectionChange);
  }

  function scanAll() {
    const docs = accessibleDocs();
    const candidates = [];
    docs.forEach((d) => {
      if (!d || !d.body) return;
      ensureObserved(d);
      // ensureSelectionListener(d); // selection popup disabled
      candidates.push(...COF.editor.findEditors(d));
    });

    // Dedupe: at most ONE toolbar per ShadowRoot (the composer can expose more
    // than one .ql-editor in its shadow tree — e.g. a hidden mirror). Editors in
    // the light DOM (root is a Document) are kept individually, so each comment
    // box still gets its own toolbar.
    const shadowSeen = new Set();
    for (const ed of candidates) {
      if (!isVisible(ed)) continue;
      const root = ed.getRootNode();
      if (root.nodeType !== 9) {
        if (shadowSeen.has(root)) continue;
        shadowSeen.add(root);
      }
      if (!mounted.has(ed)) mount(ed);
      else mounted.get(ed).insertBar(); // re-attach if the platform re-rendered
    }

    for (const [ed, ctrl] of mounted) {
      // isConnected (not document.contains) — the editor lives in a ShadowRoot,
      // which document.contains() reports as not contained.
      if (!ed.isConnected) {
        teardown(ed);
        continue;
      }
      // Refresh the counter every scan so clears/deletes that don't fire a
      // reliable "input" event still update the count (within ~1s).
      ctrl.bar.updateCounter();
    }
  }

  let scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    // setTimeout (not requestAnimationFrame): rAF is throttled/never fires inside
    // LinkedIn's hidden preload iframe, which would wedge this debounce forever.
    setTimeout(() => {
      scheduled = false;
      try {
        scanAll();
      } catch (e) {
        console.error("[co-formatter] scan failed", e);
      }
    }, 50);
  }

  // Diagnostics: run `__cofDebug()` in the console (top frame).
  window.__cofDebug = () => {
    const docs = accessibleDocs();
    const found = docs.flatMap((d) => COF.editor.findEditors(d));
    console.log("[co-formatter] docs:", docs.length, "editors:", found.length, found);
    console.log("[co-formatter] mounted:", mounted.size);
    return found;
  };

  scheduleScan();

  // Safety net: LinkedIn renders the composer inside a lazily-populated iframe, and
  // MutationObservers can miss the editor's creation if the frame's body isn't ready
  // when the script first runs. Call scanAll DIRECTLY (not scheduleScan) so a stuck
  // debounce flag can never block it — guarantees the toolbar appears within ~1s.
  setInterval(() => {
    try {
      scanAll();
    } catch (e) {
      console.error("[co-formatter] interval scan failed", e);
    }
  }, 1000);
})();
