# co-formatter

A lightweight Chrome extension that adds a **native-feeling formatting toolbar** to the
LinkedIn post composer **and** comment boxes — bold, italic, lists, and much more — using
Unicode glyph substitution. No build step, no dependencies, no network calls.

> The project is named platform-agnostically (`co-formatter` / "Social Post Formatter")
> so it can be extended to other networks later. v1 targets LinkedIn.

---

## Table of contents

- [Why this exists](#why-this-exists)
- [How formatting actually works (important)](#how-formatting-actually-works-important)
- [Features](#features)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Install (unpacked)](#install-unpacked)
- [Usage](#usage)
- [How it works (architecture)](#how-it-works-architecture)
- [Project structure](#project-structure)
- [The hard problems this solves](#the-hard-problems-this-solves)
- [Development & customization](#development--customization)
- [Limitations & known constraints](#limitations--known-constraints)
- [Privacy](#privacy)
- [Adding another platform](#adding-another-platform)
- [Troubleshooting](#troubleshooting)

---

## Why this exists

LinkedIn posts and comments are **plain text** — there is no built-in rich-text
formatting. co-formatter gives you a clean, LinkedIn-styled toolbar to add emphasis and
structure to your posts the same way popular paid tools do, for free and locally.

## How formatting actually works (important)

Because the platform stores only plain text, every "style" is produced by **substituting
your characters with Unicode look-alike glyphs**, or by adding prefixes / combining marks:

| Style | Mechanism | Example |
| --- | --- | --- |
| Bold / Italic / etc. | Mathematical Alphanumeric Symbols (U+1D400–U+1D7FF) | `Hello` → `𝗛𝗲𝗹𝗹𝗼` / `𝘏𝘦𝘭𝘭𝘰` |
| Strikethrough / Underline | Combining marks (U+0336 / U+0332) | `no` → `n̶o̶` |
| Bullet / Numbered / Lettered | Line prefixes | `• item`, `1. item`, `a. item` |
| Emoji bullets | Emoji line prefix | `🔹 item` |

**Trade-off (by design, shared by all such tools):** these glyphs are not "real" letters,
so screen readers may read them poorly and they aren't searchable/indexable as normal text.
Use them for emphasis, not whole posts. This is a platform limitation, not a bug.

## Features

**Text styles** (sans-serif, to match LinkedIn's font):
- **Bold**, *Italic*, ***Bold-italic***, ~~Strikethrough~~, Underline
- Monospace, Script/cursive
- Bold & Italic compose as two independent axes — apply Bold then Italic and you get
  **bold-italic**; apply Bold again and you're back to italic.

**Case:**
- Capitalise (Title Case), UPPERCASE, lowercase

**Lists:**
- Bullet (`•`), Numbered (`1.`), Lettered (`a.`), and Emoji bullets
- Emoji bullets include a small preset picker (🔹 ✅ ➡️ ⭐ 👉 📌 → •)

**Utilities:**
- **Clear formatting** — reverts glyphs/marks/list-prefixes back to plain text
- **Live character counter** (e.g. `42 chars`)
- Toggling: re-applying a style removes it

**Quality details:**
- **Grapheme/emoji-safe** — emoji and combining sequences are never split or corrupted
- **Multi-line aware** — formatting a multi-line selection keeps single line spacing
- **Selection preserved** after applying, so you can chain formats
- **Light/dark theme** that follows LinkedIn's actual theme
- Works in **both** the post composer and **comment boxes**

**Composer vs. comments:**
- **Composer:** full toolbar shown inline.
- **Comments:** a compact one-line toolbar with the most-used tools; the rest live behind a
  **`⋮` More** menu. The comment toolbar appears when the comment box is focused.

## Keyboard shortcuts

`Mod` = `⌘` on macOS, `Ctrl` elsewhere. Shortcuts act on the current selection while the
editor is focused. Bindings use physical key codes, so they're layout-independent.

| Action | Shortcut |
| --- | --- |
| Bold | `Mod` + `B` |
| Italic | `Mod` + `I` |
| Bold-italic | `Mod` + `Shift` + `B` |
| Underline | `Mod` + `U` |
| Strikethrough | `Mod` + `Shift` + `X` |
| Monospace | `Mod` + `Shift` + `M` |
| Bullet list | `Mod` + `Shift` + `8` |
| Numbered list | `Mod` + `Shift` + `7` |
| Capitalise (Title Case) | `Mod` + `Shift` + `K` |
| lowercase | `Mod` + `Shift` + `L` |
| Clear formatting | `Mod` + `\` |

UPPERCASE, script, lettered/emoji lists are available via the toolbar buttons.

## Install (unpacked)

This is a development/unpacked extension (not on the Chrome Web Store).

1. Open `chrome://extensions`.
2. Toggle **Developer mode** (top-right).
3. Click **Load unpacked** and select this `co-formatter/` folder.
4. Open <https://www.linkedin.com>, click **Start a post** (or a comment box).
5. The toolbar appears at the top of the editor.

After changing any source file, click the **reload ↻** icon on the extension card, then
**hard-refresh** the LinkedIn tab (`⌘⇧R` / `Ctrl+Shift+R`). Changing `manifest.json`
always requires a reload.

## Usage

1. Select some text in the composer or a comment.
2. Click a toolbar button (or use a keyboard shortcut) to apply the style.
3. The selected text stays selected so you can stack styles (e.g. Bold → Italic).
4. **Lists:** select multiple lines, then click a list button to prefix each line.
5. **Emoji bullets:** click the `🔹▾` button and choose an emoji.
6. **Clear formatting** (`T✕`) reverts a selection to plain text.

## How it works (architecture)

All scripts run as a single content script and share one global namespace, `window.COF`
(MV3 content scripts can't use ES module `import`). Load order matters and is set in
`manifest.json`:

```
styles.js → unicode-maps.js → formatter.js → editor.js → toolbar.js → shortcuts.js → content.js
```

- **`unicode-maps.js`** — builds the glyph maps (bold/italic/bold-italic/mono/script) and a
  reverse map, including the Letterlike-Symbols overrides that fill gaps in the script
  alphabet (e.g. `ℬ ℰ ℋ`).
- **`formatter.js`** — pure string transforms: apply/toggle styles, the bold/italic axis
  logic, combining marks, case, lists, and clear. Grapheme-safe via `Intl.Segmenter`.
- **`editor.js`** — finds editors (shadow-DOM-piercing), reads the selection, and writes
  transformed text back with `document.execCommand('insertText')` (integrates with the
  editor's own undo stack). Collapses paragraph double-newlines and re-selects the result.
- **`styles.js`** — the toolbar CSS as injectable text + an `injectStyle(root, doc)` helper
  (the manifest stylesheet can't cross the Shadow DOM boundary, so we inject into the
  shadow root directly).
- **`toolbar.js`** — builds the docked bar, button groups, compact/overflow rendering, the
  emoji picker, theme detection, and the live counter.
- **`shortcuts.js`** — keyboard bindings (layout-independent via `KeyboardEvent.code`).
- **`content.js`** — entry point: a `MutationObserver` + a 1s polling safety-net detect
  editors, mount/tear-down toolbars, dedupe, and keep the counter fresh.

## Project structure

```
co-formatter/
├── manifest.json            MV3 manifest; declares the content scripts + CSS
├── src/
│   ├── styles.js            CSS-as-text + shadow-root style injection
│   ├── unicode-maps.js      glyph code-point maps (+ reverse map)
│   ├── formatter.js         pure text transforms (styles, lists, clear)
│   ├── editor.js            editor detection, selection read, execCommand write
│   ├── toolbar.js           docked bar, overflow menu, emoji picker, counter, theme
│   ├── shortcuts.js         keyboard bindings
│   └── content.js           observer + mount/teardown orchestration
├── styles/toolbar.css       manifest-injected CSS (light-DOM editors)
├── icons/                   generated PNGs (16/48/128)
├── scripts/make-icons.js    zero-dependency icon generator
└── README.md
```

## The hard problems this solves

LinkedIn's composer is unusually hostile to extensions; the code handles several non-obvious
realities (see inline comments for details):

- **Shadow DOM** — the composer's Quill editor lives in an **open Shadow DOM** in the
  top-level page. `querySelectorAll` doesn't cross shadow boundaries and injected CSS
  doesn't either, so the extension walks the DOM via `.children`/`.shadowRoot`/`.matches`
  and injects styles directly into the shadow root.
- **Patched `querySelectorAll`** — LinkedIn monkey-patches `querySelectorAll` on the page;
  the extension avoids it for discovery (its isolated-world copy is clean, but the manual
  walk is used regardless).
- **Lazy editors** — editors are created on focus, so observers can miss them; a 1s polling
  safety-net guarantees the toolbar mounts.
- **Selection in Shadow DOM** — read via `ShadowRoot.getSelection()` with a window fallback.
- **Paragraph double-newlines** — `Selection.toString()` joins Quill paragraphs with `\n\n`,
  which would double line breaks on re-insert; these are collapsed first.

## Development & customization

No build step — edit files under `src/` and reload the extension.

- **Change which tools are inline vs. in the `⋮` overflow (comments):** toggle the
  `primary: true` flag on button definitions in the `GROUPS` array in `src/toolbar.js`.
- **Add/edit emoji bullets:** edit `EMOJI_BULLETS` in `src/toolbar.js`.
- **Edit styles:** `src/styles.js` is the source of truth (injected). Keep
  `styles/toolbar.css` in sync for light-DOM editors.
- **Regenerate icons:** `node scripts/make-icons.js`.
- **Selection popup:** a floating popup on text selection exists but is disabled; re-enable
  by restoring `buildPopup` + the `selectionchange` wiring in `content.js`.

Quick sanity test of the pure transforms (no browser needed):

```bash
node -e 'global.window={};require("./src/unicode-maps.js");require("./src/formatter.js");
const f=window.COF.format;
console.log(f.apply("bold","Hello"), f.apply("upper","hi"), f.apply("bullet","a\nb"));'
```

## Privacy

co-formatter runs **entirely locally**. It makes **no network requests**, collects **no
data**, and requires **no special permissions** beyond running its content script on
`https://www.linkedin.com/*`. Your text never leaves the page.

## Adding another platform

The transform layer (`unicode-maps.js`, `formatter.js`) is platform-agnostic. To support a
new site:

1. Add the host to `matches` in `manifest.json`.
2. Add the site's editor selectors to `EDITOR_SELECTORS` in `src/editor.js`.

The toolbar, shortcuts, counter, and shadow-DOM handling work unchanged.

## Troubleshooting

- **No toolbar appears:** reload the extension (`chrome://extensions` → ↻) and hard-refresh
  LinkedIn (`⌘⇧R`). Check `chrome://extensions` for an error badge.
- **Logs:** the content script logs `[co-formatter] …` to the page console (`console.info`).
  A cross-world marker `document.documentElement.dataset.cofLoaded === "1"` confirms it ran.
- **Stale behavior after edits:** a plain page refresh isn't enough after editing files —
  reload the extension first.
