/**
 * Toolbar styles as injectable text.
 *
 * LinkedIn renders the composer inside a Shadow DOM, and neither the manifest's
 * injected stylesheet nor page-level CSS crosses the shadow boundary. So we carry
 * the CSS here and inject a <style> directly into whichever root (ShadowRoot or
 * Document) actually contains the editor.
 *
 * This is the single source of truth for the toolbar's styles.
 */
(function () {
  const COF = (window.COF = window.COF || {});

  COF.STYLE_TEXT = `
.cof-bar, .cof-popup {
  --cof-fg: rgba(0,0,0,.9); --cof-fg-soft: rgba(0,0,0,.6); --cof-accent: #0a66c2;
  --cof-hover: rgba(0,0,0,.08); --cof-border: rgba(0,0,0,.15); --cof-surface: #fff;
  --cof-shadow: 0 4px 14px rgba(0,0,0,.18);
  font-family: -apple-system, system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  box-sizing: border-box;
}
.cof-bar *, .cof-popup * { box-sizing: border-box; }
.cof-bar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 2px;
  flex-wrap: wrap; padding: 6px 10px; margin: 4px 0 10px; background: var(--cof-surface);
  border: 1px solid var(--cof-border); border-radius: 8px; color: var(--cof-fg);
}
.cof-bar--composer { margin-bottom: 14px; }
/* display:contents flattens the buttons into the bar's flex flow so the counter
   rides the end of the last button row instead of wrapping to its own line. */
.cof-btns { display: contents; }
.cof-btn {
  display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0;
  border-radius: 6px; background: transparent; color: var(--cof-fg); font-size: 14px;
  line-height: 1; cursor: pointer; transition: background-color .12s ease, color .12s ease;
  -webkit-user-select: none; user-select: none;
}
.cof-btn:hover { background: var(--cof-hover); }
.cof-btn:active { color: var(--cof-accent); background: var(--cof-hover); }
.cof-btn svg { display: block; }
.cof-btn i { font-style: italic; }
.cof-divider { width: 1px; height: 20px; background: var(--cof-border); margin: 0 4px; }
.cof-counter {
  margin-left: auto; padding-left: 8px; font-size: 12px; font-variant-numeric: tabular-nums;
  color: var(--cof-fg-soft); white-space: nowrap;
}
.cof-counter--warn { color: #b24020; }
.cof-counter--over { color: #cc1016; font-weight: 600; }
.cof-popup {
  position: fixed; z-index: 99999; padding: 4px; background: var(--cof-surface);
  border: 1px solid var(--cof-border); border-radius: 8px; box-shadow: var(--cof-shadow);
  color: var(--cof-fg); display: flex; flex-wrap: wrap; align-items: center; gap: 2px;
}
.cof-hint {
  position: absolute; left: 10px; bottom: -30px; padding: 4px 10px; font-size: 12px;
  color: #fff; background: rgba(0,0,0,.82); border-radius: 6px; opacity: 0;
  pointer-events: none; transform: translateY(-4px);
  transition: opacity .15s ease, transform .15s ease; z-index: 100000;
}
.cof-hint--show { opacity: 1; transform: translateY(0); }
.cof-bar--hidden { display: none !important; }
.cof-emoji-picker {
  position: fixed; z-index: 100001; display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 2px; padding: 6px; background: var(--cof-surface); border: 1px solid var(--cof-border);
  border-radius: 8px; box-shadow: var(--cof-shadow);
}
.cof-emoji-item {
  width: 30px; height: 30px; border: 0; border-radius: 6px; background: transparent;
  font-size: 16px; line-height: 1; cursor: pointer;
}
.cof-emoji-item:hover { background: var(--cof-hover); }
.cof-overflow {
  position: fixed; z-index: 100001; display: flex; flex-wrap: wrap; align-items: center;
  gap: 2px; width: max-content; max-width: 220px; padding: 4px; background: var(--cof-surface);
  border: 1px solid var(--cof-border); border-radius: 8px; box-shadow: var(--cof-shadow);
}
.cof-bar.cof-dark, .cof-popup.cof-dark, .cof-emoji-picker.cof-dark {
  --cof-fg: rgba(255,255,255,.9); --cof-fg-soft: rgba(255,255,255,.6); --cof-accent: #71b7fb;
  --cof-hover: rgba(255,255,255,.12); --cof-border: rgba(255,255,255,.18); --cof-surface: #1d2226;
  --cof-shadow: 0 4px 14px rgba(0,0,0,.5);
}
`;

  /**
   * Inject the toolbar CSS into `root` (a Document or ShadowRoot) exactly once.
   * `doc` is used to create the <style> element (a ShadowRoot has no createElement).
   */
  COF.injectStyle = function (root, doc) {
    // For a Document, target <head>; for a ShadowRoot, the root itself.
    const target = root.nodeType === 9 ? root.head || root.documentElement : root;
    if (!target) return;
    if (target.querySelector && target.querySelector("style[data-cof-style]")) return;
    const style = doc.createElement("style");
    style.setAttribute("data-cof-style", "1");
    style.textContent = COF.STYLE_TEXT;
    target.appendChild(style);
  };
})();
