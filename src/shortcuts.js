/**
 * Keyboard shortcuts. Bindings use KeyboardEvent.code so they're independent of
 * layout and of the shifted symbol (e.g. Shift+8 reports code "Digit8").
 *
 * Exposes COF.shortcuts.attach(editor) -> detach function.
 */
(function () {
  const COF = (window.COF = window.COF || {});
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  // shift: whether Shift must be held. action: COF.format action id.
  const BINDINGS = [
    { code: "KeyB", shift: false, action: "bold" },
    { code: "KeyB", shift: true, action: "boldItalic" },
    { code: "KeyI", shift: false, action: "italic" },
    { code: "KeyU", shift: false, action: "underline" },
    { code: "KeyX", shift: true, action: "strike" },
    { code: "KeyM", shift: true, action: "mono" },
    { code: "Digit8", shift: true, action: "bullet" },
    { code: "Digit7", shift: true, action: "number" },
    { code: "KeyK", shift: true, action: "title" },
    { code: "KeyL", shift: true, action: "lower" },
    { code: "Backslash", shift: false, action: "clear" },
  ];

  function attach(editor) {
    function onKeydown(e) {
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (!mod || e.altKey) return;
      // On mac, ignore stray Ctrl combos and vice-versa.
      if (isMac && e.ctrlKey) return;
      const match = BINDINGS.find(
        (b) => b.code === e.code && b.shift === e.shiftKey
      );
      if (!match) return;

      // Intercept before the editor applies its own (e.g. Quill Ctrl+B) handling.
      e.preventDefault();
      e.stopPropagation();
      COF.editor.applyToSelection(editor, match.action);
    }

    editor.addEventListener("keydown", onKeydown, true);
    return () => editor.removeEventListener("keydown", onKeydown, true);
  }

  COF.shortcuts = { attach, BINDINGS };
})();
