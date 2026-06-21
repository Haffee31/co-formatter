/**
 * Text transforms. Pure string-in / string-out functions — no DOM access.
 *
 * Exposes COF.format with one entry point used by the toolbar and shortcuts:
 *   COF.format.apply(action, text, opts) -> string
 *
 * Supported actions:
 *   style:    "bold" | "italic" | "boldItalic" | "mono" | "script"   (toggle on/off)
 *   combining:"strike" | "underline"                                  (toggle on/off)
 *   case:     "title" | "lower"
 *   list:     "bullet" | "number" | "letter" | "emoji"  (opts.emoji)  (toggle on/off)
 *   "clear"
 *
 * All glyph operations iterate by grapheme so emoji / ZWJ sequences and existing
 * combining marks are never split or corrupted.
 */
(function () {
  const COF = (window.COF = window.COF || {});
  const { STYLES, REVERSE, COMBINING } = COF;

  const STYLE_IDS = ["bold", "italic", "boldItalic", "mono", "script"];
  const COMBINING_KINDS = ["strike", "underline"];

  // Per-style sets of produced glyphs, for "is this already styled?" detection.
  const styleSets = {};
  STYLE_IDS.forEach((id) => {
    styleSets[id] = new Set(Object.values(STYLES[id]));
  });

  const segmenter =
    typeof Intl !== "undefined" && Intl.Segmenter
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;

  function graphemes(str) {
    if (segmenter) return [...segmenter.segment(str)].map((s) => s.segment);
    return [...str]; // fallback: split by code point
  }

  // ---- glyph styles (bold/italic/...) ---------------------------------------

  // Split a grapheme into its base character and any trailing combining marks
  // (strike/underline), so styling composes with them instead of being blocked.
  function splitMarks(g) {
    const m = g.match(/[̀-ͯ]+$/);
    const marks = m ? m[0] : "";
    const base = marks ? g.slice(0, g.length - marks.length) : g;
    return { base, marks };
  }

  // Which glyph style is the text in? Returns a STYLE_ID or null (plain ASCII),
  // decided by the first alphanumeric grapheme.
  function detectStyle(text) {
    for (const g of graphemes(text)) {
      const { base } = splitMarks(g);
      for (const id of STYLE_IDS) if (styleSets[id].has(base)) return id;
      if (/^[A-Za-z0-9]$/.test(base)) return null;
    }
    return null;
  }

  function applyStyle(text, styleId) {
    const map = STYLES[styleId];
    return graphemes(text)
      .map((g) => {
        const { base, marks } = splitMarks(g);
        return map[base] ? map[base] + marks : g;
      })
      .join("");
  }

  // Map any styled glyph back to ASCII, keeping combining marks and non-styled
  // characters (emoji, punctuation) untouched.
  function toPlainStyles(text) {
    return graphemes(text)
      .map((g) => {
        const { base, marks } = splitMarks(g);
        return (REVERSE[base] || base) + marks;
      })
      .join("");
  }

  // Bold and italic are two independent axes (plain / bold / italic / boldItalic).
  // Applying one toggles its axis and recombines — e.g. italic on bold → boldItalic,
  // bold on boldItalic → italic. mono/script are exclusive styles (simple toggle).
  function toggleStyle(text, action) {
    const cur = detectStyle(text);

    if (action === "bold" || action === "italic") {
      let bold = cur === "bold" || cur === "boldItalic";
      let italic = cur === "italic" || cur === "boldItalic";
      if (cur === "mono" || cur === "script") {
        bold = false;
        italic = false;
      }
      if (action === "bold") bold = !bold;
      else italic = !italic;

      const plain = toPlainStyles(text);
      const target = bold && italic ? "boldItalic" : bold ? "bold" : italic ? "italic" : null;
      return target ? applyStyle(plain, target) : plain;
    }

    // mono / script / boldItalic button: exclusive toggle
    if (cur === action) return toPlainStyles(text);
    return applyStyle(toPlainStyles(text), action);
  }

  // ---- combining marks (strike/underline) -----------------------------------

  function applyCombining(text, kind) {
    const mark = COMBINING[kind];
    return graphemes(text)
      .map((g) => (/\s/.test(g) ? g : g + mark))
      .join("");
  }

  function removeCombining(text, kind) {
    return text.split(COMBINING[kind]).join("");
  }

  function toggleCombining(text, kind) {
    return text.includes(COMBINING[kind])
      ? removeCombining(text, kind)
      : applyCombining(text, kind);
  }

  // ---- case ------------------------------------------------------------------

  function toCase(text, kind) {
    if (kind === "lower") return text.toLowerCase();
    if (kind === "upper") return text.toUpperCase();
    // title case
    return text
      .toLowerCase()
      .replace(/(^|\s)(\S)/g, (_, lead, ch) => lead + ch.toUpperCase());
  }

  // ---- lists -----------------------------------------------------------------

  // Spreadsheet-style ordered letters: a, b, ... z, aa, ab, ...
  function toLetter(i) {
    let s = "";
    i += 1;
    while (i > 0) {
      const rem = (i - 1) % 26;
      s = String.fromCharCode(97 + rem) + s;
      i = Math.floor((i - 1) / 26);
    }
    return s;
  }

  function listPrefixRegex(kind) {
    switch (kind) {
      case "bullet":
        return /^•\s/;
      case "number":
        return /^\d+\.\s/;
      case "letter":
        return /^[a-z]+\.\s/i;
      default:
        return null; // emoji handled separately (prefix is dynamic)
    }
  }

  function lineIsListed(line, kind, emoji) {
    if (kind === "emoji") return line.startsWith(emoji + " ");
    const re = listPrefixRegex(kind);
    return re ? re.test(line) : false;
  }

  function stripListPrefix(line, kind, emoji) {
    if (kind === "emoji") return line.slice((emoji + " ").length);
    return line.replace(listPrefixRegex(kind), "");
  }

  function prefixFor(kind, index, emoji) {
    switch (kind) {
      case "bullet":
        return "• ";
      case "number":
        return `${index + 1}. `;
      case "letter":
        return `${toLetter(index)}. `;
      case "emoji":
        return `${emoji} `;
      default:
        return "";
    }
  }

  function toList(text, kind, emoji) {
    const lines = text.split("\n");
    const nonEmpty = lines.filter((l) => l.trim() !== "");
    const allListed =
      nonEmpty.length > 0 &&
      nonEmpty.every((l) => lineIsListed(l, kind, emoji));

    let n = 0;
    return lines
      .map((line) => {
        if (line.trim() === "") return line; // keep blank lines as separators
        if (allListed) return stripListPrefix(line, kind, emoji);
        return prefixFor(kind, n++, emoji) + line;
      })
      .join("\n");
  }

  // ---- clear formatting ------------------------------------------------------

  // Matches a leading bullet / number / letter / non-alphanumeric emoji prefix.
  const ANY_LIST_PREFIX = /^(?:•|\d+\.|[a-z]+\.|[^\w\s•])\s/i;

  function clear(text) {
    // 1) drop combining strike/underline marks
    let out = text.split(COMBINING.strike).join("").split(COMBINING.underline).join("");
    // 2) map every glyph back to ASCII (code point granularity is fine here)
    out = [...out].map((c) => REVERSE[c] || c).join("");
    // 3) strip leading list prefixes line by line
    out = out
      .split("\n")
      .map((line) => line.replace(ANY_LIST_PREFIX, ""))
      .join("\n");
    return out;
  }

  // ---- dispatch --------------------------------------------------------------

  function apply(action, text, opts = {}) {
    if (action === "clear") return clear(text);
    if (STYLE_IDS.includes(action)) return toggleStyle(text, action);
    if (COMBINING_KINDS.includes(action)) return toggleCombining(text, action);
    if (action === "title" || action === "lower" || action === "upper")
      return toCase(text, action);
    if (["bullet", "number", "letter", "emoji"].includes(action)) {
      return toList(text, action, opts.emoji || "🔹");
    }
    return text;
  }

  COF.format = { apply, graphemes, STYLE_IDS, COMBINING_KINDS };
})();
