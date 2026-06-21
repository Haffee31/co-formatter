/**
 * DOM glue for the post composer: finding the editable element, reading the user's
 * selection, and writing transformed text back into it.
 *
 * Exposes COF.editor.
 *
 * Selectors are deliberately defensive and tried in order — platforms obfuscate
 * class names, so we anchor on stable structural hints (Quill's `.ql-editor`,
 * `role="textbox"`, `role="dialog"`) rather than generated classes.
 */
(function () {
  const COF = (window.COF = window.COF || {});

  const EDITOR_SELECTORS = [
    "div.ql-editor[contenteditable]",
    'div.ql-editor',
    '[role="dialog"] [contenteditable="true"][role="textbox"]',
    '[contenteditable="true"][role="textbox"]',
    '[contenteditable="true"][aria-multiline="true"]',
    '[contenteditable="true"][aria-label*="editor" i]',
    '[contenteditable="true"][aria-label*="text" i]',
    '.share-box [contenteditable="true"]',
    '[role="dialog"] [contenteditable="true"]',
  ];

  // Shadow-piercing search. LinkedIn renders the composer inside an open Shadow
  // DOM AND monkey-patches querySelectorAll on the page, so we walk the tree
  // manually via .children / .shadowRoot / .matches — none of which are affected
  // by the patch, and all of which cross shadow boundaries when we recurse.
  function findEditors(root = document) {
    const out = [];
    const seen = new Set();
    const stack = [root.documentElement || root];
    while (stack.length) {
      const node = stack.pop();
      if (!node) continue;
      if (node.nodeType === 1) {
        for (const sel of EDITOR_SELECTORS) {
          let matched = false;
          try {
            matched = node.matches(sel);
          } catch (e) {
            /* invalid selector for node */
          }
          if (matched && !seen.has(node)) {
            seen.add(node);
            out.push(node);
            break;
          }
        }
        if (node.shadowRoot) {
          for (const c of node.shadowRoot.children) stack.push(c);
        }
      }
      const kids = node.children;
      if (kids) for (const c of kids) stack.push(c);
    }
    return out;
  }

  function isEditor(el) {
    return (
      el &&
      el.nodeType === Node.ELEMENT_NODE &&
      EDITOR_SELECTORS.some((sel) => el.matches && el.matches(sel))
    );
  }

  // The selection range if it currently sits inside `editor`, else null.
  // The editor may live in a ShadowRoot — Chrome exposes the selection inside an
  // open shadow tree via ShadowRoot.getSelection(); we fall back to the window
  // selection otherwise.
  // Shadow-aware selection getter: ShadowRoot.getSelection() when available,
  // else the window selection.
  function getSel(editor) {
    const root = editor.getRootNode();
    let sel = null;
    if (root && typeof root.getSelection === "function") {
      try {
        sel = root.getSelection();
      } catch (e) {
        /* fall through */
      }
    }
    if (!sel || sel.rangeCount === 0) {
      sel = (editor.ownerDocument || document).defaultView.getSelection();
    }
    return sel;
  }

  function getSelectionInEditor(editor) {
    const win = (editor.ownerDocument || document).defaultView;
    const sel = getSel(editor);
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return null;
    return { sel, range, text: sel.toString(), win };
  }

  // Re-select the just-inserted text so the user can chain formats. After
  // insertText the caret sits at the END of the insertion; we walk back over the
  // editor's text nodes by the inserted character count (excluding "\n", which
  // are paragraph breaks with no text-node characters) and select to the caret.
  // This spans ALL inserted lines, not just the last paragraph.
  function reselectAfterInsert(editor, insertedText) {
    const sel = getSel(editor);
    if (!sel || sel.rangeCount === 0) return;
    const r = sel.getRangeAt(0); // collapsed at end of insertion
    const doc = editor.ownerDocument || document;

    // Ordered list of the editor's text nodes.
    const textNodes = [];
    const walker = doc.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) textNodes.push(n);
    if (!textNodes.length) return;

    // Absolute (UTF-16) offset of the caret within the concatenated text.
    let caretAbs = 0;
    let matched = false;
    for (const t of textNodes) {
      if (t === r.startContainer) {
        caretAbs += r.startOffset;
        matched = true;
        break;
      }
      caretAbs += t.length;
    }
    if (!matched) caretAbs = textNodes.reduce((a, t) => a + t.length, 0);

    // Inserted text characters that actually live in text nodes (drop newlines).
    const units = insertedText.length - (insertedText.split("\n").length - 1);
    const startAbs = Math.max(0, caretAbs - units);

    const locate = (abs) => {
      let acc = 0;
      for (const t of textNodes) {
        if (abs <= acc + t.length) return { node: t, offset: abs - acc };
        acc += t.length;
      }
      const last = textNodes[textNodes.length - 1];
      return { node: last, offset: last.length };
    };

    try {
      const a = locate(startAbs);
      const b = locate(caretAbs);
      const nr = doc.createRange();
      nr.setStart(a.node, a.offset);
      nr.setEnd(b.node, b.offset);
      sel.removeAllRanges();
      sel.addRange(nr);
    } catch (e) {
      /* best-effort */
    }
  }

  /**
   * Read the selected text, run it through COF.format.apply, and write it back.
   * Returns true if something was applied, false if there was no usable selection.
   */
  function applyToSelection(editor, action, opts) {
    const info = getSelectionInEditor(editor);
    if (!info || !info.text) return false;

    // Chrome's Selection.toString() separates Quill paragraphs with "\n\n";
    // reinserting that doubles the breaks (a blank line between every line).
    // Collapse paragraph separators to single newlines before transforming.
    const srcText = info.text.replace(/\n\n/g, "\n");
    const next = COF.format.apply(action, srcText, opts);
    if (next === srcText) {
      return true; // no-op transform, but selection was valid
    }

    const doc = editor.ownerDocument || document;
    editor.focus();
    // execCommand integrates with the rich-text editor's own input handling and
    // native undo stack — more reliable than mutating the DOM directly.
    doc.execCommand("insertText", false, next);
    reselectAfterInsert(editor, next);
    return true;
  }

  function getPlainText(editor) {
    return editor ? editor.innerText || "" : "";
  }

  COF.editor = {
    EDITOR_SELECTORS,
    findEditors,
    isEditor,
    getSelectionInEditor,
    applyToSelection,
    getPlainText,
  };
})();
