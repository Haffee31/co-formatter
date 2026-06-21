/**
 * Toolbar UI: the docked bar pinned inside the composer and the floating popup
 * that appears above a text selection. Both share the same button set and the
 * same action handler.
 *
 * Exposes COF.toolbar.buildBar(editor) and COF.toolbar.buildPopup(editor).
 */
(function () {
  const COF = (window.COF = window.COF || {});

  const MAX_CHARS = 3000;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const MOD = isMac ? "⌘" : "Ctrl";

  const EMOJI_BULLETS = ["🔹", "✅", "➡️", "⭐", "👉", "📌", "→", "•"];

  function shortcut(shift, key) {
    return isMac
      ? `${MOD}${shift ? "⇧" : ""}${key}`
      : `${MOD}+${shift ? "Shift+" : ""}${key}`;
  }

  // Detect the host's ACTUAL theme (not the OS preference, which can disagree
  // with LinkedIn). LinkedIn marks the theme with theme--dark/theme--light
  // classes or data-theme; fall back to the page background luminance.
  function isDarkTheme(doc) {
    const html = doc.documentElement;
    const cls = html.className || "";
    if (/theme--dark/.test(cls) || html.getAttribute("data-theme") === "dark") return true;
    if (/theme--light/.test(cls) || html.getAttribute("data-theme") === "light") return false;
    try {
      const bg = doc.defaultView.getComputedStyle(doc.body).backgroundColor;
      const m = bg && bg.match(/\d+/g);
      if (m && m.length >= 3) {
        const [r, g, b] = m.map(Number);
        return 0.299 * r + 0.587 * g + 0.114 * b < 128;
      }
    } catch (e) {
      /* ignore */
    }
    return false;
  }

  // Button definitions, grouped (groups are separated by dividers in the UI).
  // `html` is the visible label; `sc` is the human-readable shortcut for tooltips.
  // `primary: true` buttons stay inline in the compact (comment) toolbar; the rest
  // move into a "⋮ More" overflow panel. The composer shows everything inline.
  const GROUPS = [
    [
      { action: "bold", html: '<b>B</b>', name: "Bold", sc: shortcut(false, "B"), primary: true },
      { action: "italic", html: '<i>I</i>', name: "Italic", sc: shortcut(false, "I"), primary: true },
      { action: "boldItalic", html: '<b><i>BI</i></b>', name: "Bold italic", sc: shortcut(true, "B"), primary: true },
      { action: "strike", html: '<span style="text-decoration:line-through">S</span>', name: "Strikethrough", sc: shortcut(true, "X"), primary: true },
      { action: "underline", html: '<span style="text-decoration:underline">U</span>', name: "Underline", sc: shortcut(false, "U"), primary: true },
      { action: "mono", html: '<span style="font-family:monospace">M</span>', name: "Monospace", sc: shortcut(true, "M") },
      { action: "script", html: "𝓢", name: "Script / cursive", sc: null },
    ],
    [
      { action: "title", html: "Tt", name: "Capitalise (Title Case)", sc: shortcut(true, "K") },
      { action: "upper", html: "AA", name: "UPPERCASE", sc: null },
      { action: "lower", html: "aa", name: "lowercase", sc: shortcut(true, "L") },
    ],
    [
      { action: "bullet", html: bulletIcon(), name: "Bullet list", sc: shortcut(true, "8"), primary: true },
      { action: "number", html: numberIcon(), name: "Numbered list", sc: shortcut(true, "7"), primary: true },
      { action: "letter", html: "a.", name: "Lettered list", sc: null },
      { action: "emoji", html: "🔹▾", name: "Emoji bullet list", sc: null, isEmoji: true, primary: true },
    ],
    [
      { action: "clear", html: clearIcon(), name: "Clear formatting", sc: shortcut(false, "\\"), primary: true },
    ],
  ];

  function moreIcon() {
    return `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="8" cy="3" r="1.5" fill="currentColor"/>
      <circle cx="8" cy="8" r="1.5" fill="currentColor"/>
      <circle cx="8" cy="13" r="1.5" fill="currentColor"/>
    </svg>`;
  }

  // ---- inline SVG icons ------------------------------------------------------

  function bulletIcon() {
    return `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="2.5" cy="4" r="1.4" fill="currentColor"/>
      <circle cx="2.5" cy="11" r="1.4" fill="currentColor"/>
      <rect x="6" y="3.2" width="8" height="1.6" rx="0.8" fill="currentColor"/>
      <rect x="6" y="10.2" width="8" height="1.6" rx="0.8" fill="currentColor"/>
    </svg>`;
  }
  function numberIcon() {
    return `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <text x="0.5" y="6" font-size="6" fill="currentColor" font-family="sans-serif">1</text>
      <text x="0.5" y="13.5" font-size="6" fill="currentColor" font-family="sans-serif">2</text>
      <rect x="6" y="3.2" width="8" height="1.6" rx="0.8" fill="currentColor"/>
      <rect x="6" y="10.2" width="8" height="1.6" rx="0.8" fill="currentColor"/>
    </svg>`;
  }
  function clearIcon() {
    return `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <text x="1" y="12" font-size="11" fill="currentColor" font-family="serif">T</text>
      <path d="M9 4 L14 13 M14 4 L9 13" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  // ---- action handling -------------------------------------------------------

  function handleAction(editor, def, host, opts) {
    const applied = COF.editor.applyToSelection(editor, def.action, opts);
    if (!applied) showHint(host, "Select some text first");
  }

  let hintTimer = null;
  function showHint(host, msg) {
    let hint = host.querySelector(".cof-hint");
    if (!hint) {
      hint = host.ownerDocument.createElement("div");
      hint.className = "cof-hint";
      host.appendChild(hint);
    }
    hint.textContent = msg;
    hint.classList.add("cof-hint--show");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove("cof-hint--show"), 1600);
  }

  // Position a floating panel just below `anchor` in viewport coordinates (the
  // panels are position:fixed so they escape the comment box's overflow clipping).
  // Clamps to the viewport and flips above the anchor if there's no room below.
  function positionPanel(panel, anchor) {
    const win = anchor.ownerDocument.defaultView;
    const r = anchor.getBoundingClientRect();
    const pw = panel.offsetWidth || 200;
    const ph = panel.offsetHeight || 120;
    let left = r.left;
    let top = r.bottom + 6;
    if (left + pw > win.innerWidth - 8) left = Math.max(8, win.innerWidth - pw - 8);
    if (top + ph > win.innerHeight - 8) top = Math.max(8, r.top - ph - 6);
    panel.style.left = left + "px";
    panel.style.top = top + "px";
  }

  function addDivider(container, doc) {
    const div = doc.createElement("span");
    div.className = "cof-divider";
    container.appendChild(div);
  }

  // ---- overflow ("⋮ More") menu ----------------------------------------------

  function toggleOverflow(editor, btn, host, defs) {
    const doc = editor.ownerDocument;
    const open = host.querySelector(".cof-overflow");
    if (open) {
      open._close();
      return;
    }

    const panel = doc.createElement("div");
    panel.className = "cof-overflow";

    const close = () => {
      doc.removeEventListener("mousedown", onOutside, true);
      panel.remove();
    };
    panel._close = close;

    function onOutside(e) {
      const path = e.composedPath ? e.composedPath() : [e.target];
      if (path.includes(panel) || path.includes(btn)) return;
      close();
    }

    defs.forEach((def) => {
      const b = makeButton(def, editor, host);
      // Close the menu after a one-shot action (emoji opens its own sub-picker).
      if (!def.isEmoji) b.addEventListener("click", () => close());
      panel.appendChild(b);
    });

    host.appendChild(panel);
    positionPanel(panel, btn);
    doc.addEventListener("mousedown", onOutside, true);
  }

  // ---- emoji picker ----------------------------------------------------------

  function toggleEmojiPicker(editor, btn, host) {
    const doc = editor.ownerDocument;
    const open = host.querySelector(".cof-emoji-picker");
    if (open) {
      open._close();
      return;
    }

    const picker = doc.createElement("div");
    picker.className = "cof-emoji-picker";
    if (isDarkTheme(doc)) picker.classList.add("cof-dark");

    const close = () => {
      doc.removeEventListener("mousedown", onOutside, true);
      picker.remove();
    };
    picker._close = close;

    // Close when the user clicks anywhere outside the picker (and outside the
    // emoji button, which has its own toggle). composedPath() reaches into the
    // composer's Shadow DOM where the picker lives.
    function onOutside(e) {
      const path = e.composedPath ? e.composedPath() : [e.target];
      if (path.includes(picker) || path.includes(btn)) return;
      close();
    }

    EMOJI_BULLETS.forEach((emoji) => {
      const item = doc.createElement("button");
      item.type = "button";
      item.className = "cof-emoji-item";
      item.textContent = emoji;
      item.addEventListener("mousedown", (e) => e.preventDefault());
      item.addEventListener("click", () => {
        close();
        handleAction(editor, { action: "emoji" }, host, { emoji });
      });
      picker.appendChild(item);
    });

    host.appendChild(picker);
    positionPanel(picker, btn);
    doc.addEventListener("mousedown", onOutside, true);
  }

  // ---- button rendering ------------------------------------------------------

  function makeButton(def, editor, host) {
    const btn = editor.ownerDocument.createElement("button");
    btn.type = "button";
    btn.className = "cof-btn";
    btn.dataset.action = def.action;
    btn.innerHTML = def.html;
    btn.title = def.sc ? `${def.name}  (${def.sc})` : def.name;
    btn.setAttribute("aria-label", def.name);
    // Prevent the button from stealing focus / collapsing the selection.
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (def.isEmoji) toggleEmojiPicker(editor, btn, host);
      else handleAction(editor, def, host);
    });
    return btn;
  }

  function makeOverflowButton(editor, host, defs) {
    const btn = editor.ownerDocument.createElement("button");
    btn.type = "button";
    btn.className = "cof-btn";
    btn.innerHTML = moreIcon();
    btn.title = "More formatting";
    btn.setAttribute("aria-label", "More formatting");
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      toggleOverflow(editor, btn, host, defs);
    });
    return btn;
  }

  function renderButtons(container, editor, host, compact) {
    const doc = editor.ownerDocument;

    if (!compact) {
      // Full toolbar (composer): every button inline, grouped by dividers.
      GROUPS.forEach((group, gi) => {
        if (gi > 0) addDivider(container, doc);
        group.forEach((def) => container.appendChild(makeButton(def, editor, host)));
      });
      return;
    }

    // Compact toolbar (comments): only `primary` buttons inline (kept grouped),
    // everything else behind a "⋮ More" overflow menu.
    const overflow = [];
    let firstGroup = true;
    GROUPS.forEach((group) => {
      const prim = group.filter((d) => d.primary);
      group.filter((d) => !d.primary).forEach((d) => overflow.push(d));
      if (!prim.length) return;
      if (!firstGroup) addDivider(container, doc);
      firstGroup = false;
      prim.forEach((def) => container.appendChild(makeButton(def, editor, host)));
    });
    if (overflow.length) {
      addDivider(container, doc);
      container.appendChild(makeOverflowButton(editor, host, overflow));
    }
  }

  // ---- docked bar ------------------------------------------------------------

  function buildBar(editor) {
    const doc = editor.ownerDocument;
    // Composer editors live in a ShadowRoot; comment editors are in the light DOM.
    // The comment toolbar is compact (one line + a "⋮ More" overflow); the composer
    // shows everything.
    const isComposer = editor.getRootNode() !== doc;

    const bar = doc.createElement("div");
    bar.className = "cof-bar";
    if (isComposer) bar.classList.add("cof-bar--composer");
    // Match the host theme consistently in both composer and comment contexts.
    if (isDarkTheme(doc)) bar.classList.add("cof-dark");

    const btns = doc.createElement("div");
    btns.className = "cof-btns";
    renderButtons(btns, editor, bar, !isComposer);
    bar.appendChild(btns);

    const counter = doc.createElement("span");
    counter.className = "cof-counter";
    bar.appendChild(counter);

    const updateCounter = () => {
      // An empty Quill editor's innerText is "\n"; strip trailing newlines so an
      // empty composer reads as 0 (and shows nothing) rather than 1.
      const text = COF.editor.getPlainText(editor).replace(/\n+$/, "");
      const len = [...text].length;
      // Show nothing when empty; singular "char" vs plural "chars" otherwise.
      counter.textContent =
        len === 0 ? "" : len.toLocaleString() + (len === 1 ? " char" : " chars");
      counter.classList.toggle("cof-counter--warn", len > MAX_CHARS * 0.9);
      counter.classList.toggle("cof-counter--over", len > MAX_CHARS);
    };
    updateCounter();

    return { el: bar, updateCounter };
  }

  // ---- selection popup -------------------------------------------------------

  function buildPopup(editor) {
    const doc = editor.ownerDocument;
    const win = doc.defaultView;
    const popup = doc.createElement("div");
    popup.className = "cof-popup";
    const btns = doc.createElement("div");
    btns.className = "cof-btns";
    renderButtons(btns, editor, popup);
    popup.appendChild(btns);
    popup.style.display = "none";
    // Append to the top document body (light DOM). The editor may be in a Shadow
    // DOM where position:absolute mis-anchors/clips; the body + position:fixed +
    // viewport coordinates positions reliably for both shadow and light editors.
    doc.body.appendChild(popup);

    function show(range) {
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;
      popup.style.display = "";
      const pw = popup.offsetWidth;
      const ph = popup.offsetHeight;
      // position:fixed → viewport coordinates (no scroll offset)
      let left = rect.left + rect.width / 2 - pw / 2;
      let top = rect.top - ph - 8;
      const maxLeft = doc.documentElement.clientWidth - pw - 8;
      left = Math.max(8, Math.min(left, maxLeft));
      if (top < 8) top = rect.bottom + 8; // flip below if no room above
      popup.style.left = left + "px";
      popup.style.top = top + "px";
    }

    function hide() {
      popup.style.display = "none";
      const picker = popup.querySelector(".cof-emoji-picker");
      if (picker) picker.remove();
    }

    function destroy() {
      popup.remove();
    }

    return { el: popup, show, hide, destroy, contains: (n) => popup.contains(n) };
  }

  COF.toolbar = { buildBar, buildPopup, MAX_CHARS };
})();
