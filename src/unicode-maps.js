/**
 * Unicode glyph maps for text styling.
 *
 * Social platforms store posts as plain text, so "bold"/"italic"/etc. are produced
 * by substituting ASCII characters with look-alike Unicode glyphs (mostly from the
 * Mathematical Alphanumeric Symbols block, U+1D400–U+1D7FF).
 *
 * This module exposes, on the shared `window.COF` namespace:
 *   - COF.STYLES         : style id -> forward map { char -> glyph }
 *   - COF.REVERSE        : combined glyph -> ascii map (for "clear formatting")
 *   - COF.COMBINING      : combining marks used for strike/underline
 */
(function () {
  const COF = (window.COF = window.COF || {});

  const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const LOWER = "abcdefghijklmnopqrstuvwxyz";
  const DIGITS = "0123456789";

  /**
   * Build a { char -> glyph } map from contiguous Unicode ranges.
   * `overrides` maps an ASCII char to an explicit glyph for code points that are
   * "reserved" in the math block and instead live in the Letterlike Symbols block.
   */
  function buildMap({ upper, lower, digit, overrides = {} }) {
    const map = {};
    const fill = (chars, base) => {
      if (base == null) return;
      [...chars].forEach((ch, i) => {
        map[ch] = overrides[ch] || String.fromCodePoint(base + i);
      });
    };
    fill(UPPER, upper);
    fill(LOWER, lower);
    fill(DIGITS, digit);
    // Apply any overrides for chars outside the filled ranges too.
    Object.keys(overrides).forEach((ch) => {
      map[ch] = overrides[ch];
    });
    return map;
  }

  const STYLES = {
    // Sans-serif bold — closest match to the platform's own font.
    bold: buildMap({ upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec }),

    // Sans-serif italic — no italic digits exist, so digits pass through unchanged.
    italic: buildMap({ upper: 0x1d608, lower: 0x1d622, digit: null }),

    // Sans-serif bold italic — reuse sans-bold digits.
    boldItalic: buildMap({ upper: 0x1d63c, lower: 0x1d656, digit: 0x1d7ec }),

    // Monospace.
    mono: buildMap({ upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 }),

    // Mathematical script / cursive. Several letters are reserved in the math block
    // and supplied from the Letterlike Symbols block instead.
    script: buildMap({
      upper: 0x1d49c,
      lower: 0x1d4b6,
      digit: null,
      overrides: {
        B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ",
        I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ",
        e: "ℯ", g: "ℊ", o: "ℴ",
      },
    }),
  };

  // Combining marks layered on top of each character (do not change the base glyph).
  const COMBINING = {
    strike: "̶", // combining long stroke overlay
    underline: "̲", // combining low line
  };

  // Build a single glyph -> ascii reverse map spanning every style, for clearing.
  const REVERSE = {};
  Object.values(STYLES).forEach((map) => {
    Object.keys(map).forEach((ascii) => {
      REVERSE[map[ascii]] = ascii;
    });
  });

  COF.STYLES = STYLES;
  COF.COMBINING = COMBINING;
  COF.REVERSE = REVERSE;
})();
