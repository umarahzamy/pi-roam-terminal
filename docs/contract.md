# Terminal enhancements contract

This document records the stable storage, asset and browser contracts of `umarahzamy.terminal`. See `AGENTS.md` for contributor rules and `README.md` for user behavior.

## 1. Stored contract (`contract.ts`, `server.ts`)

### Kind and values

- Kind `umarahzamy.terminal.settings`, seeded once in Pi as **Terminal**, input `{}`.
- Kind schema started at exact version 1 (`font` only), evolved to version 2:
  - `font`: `str({ max: 200 })`, empty means Pi's default code font.
  - `fontSize`: int 8–128, default 14.
  - `lineHeight`: num 0–10, default 1.2.
  - `cellWidth`: num 0–10, default 0.6.
- Defaults: `FIRST_TERMINAL = { font: "", fontSize: 14, lineHeight: 1.2, cellWidth: 0.6 }`.
- Server value `TerminalSettingsValue`:
  - name `"values"`, version 3, schema `TerminalValues`, empty `FIRST_TERMINAL`.
  - migration from v1: keep `font`, add defaults for the three new fields.
  - migration from v2: keep `font`, `fontSize`; replace non-positive `lineHeight`/`cellWidth` with defaults.
  - when adding fields or changing semantics, create a new value version and migration; test opening an old store.

### Ticks and method

- `read`: viewer, gives `font`, `fontSize`, `lineHeight`, `cellWidth`.
- `edit`: gives `read` and `configure`; people need `editor`, agents `admin`.
- `configure(TerminalChange)`: optional fields; each supplied field replaces only itself in the value transaction; returns full `TerminalValues`.
- `making` fills omitted input fields from `FIRST_TERMINAL`.

### Font assets

`FONTS_PATH` is the plugin route `/x/umarahzamy.terminal/fonts`. `server.ts` reads assets once at load and registers public GET routes with `Cache-Control: public, max-age=86400`:

| Asset | MIME |
| --- | --- |
| `jetbrains-mono-nerd.css` | `text/css; charset=utf-8` |
| `licenses/OFL.txt` | `text/plain; charset=utf-8` |
| `files/JetBrainsMonoNerdFont-Regular.woff2` | `font/woff2` |
| `files/JetBrainsMonoNerdFont-Bold.woff2` | `font/woff2` |
| `files/JetBrainsMonoNerdFont-Italic.woff2` | `font/woff2` |
| `files/JetBrainsMonoNerdFont-BoldItalic.woff2` | `font/woff2` |
| `files/JetBrainsMonoNerdFontMono-{Regular,Bold,Italic,BoldItalic}.woff2` | `font/woff2` |

Font files come from Nerd Fonts v3.5.1 and are distributed under SIL OFL (`fonts/licenses/OFL.txt`). Keep names and license intact.

## 2. Pure helpers (`terminal-support.ts`)

- `terminalFontFamily(family)`:
  - splits on commas (Windows Terminal style list);
  - strips control characters and matching single/double quotes;
  - escapes `\` and `"`;
  - drops empty names;
  - returns `""` when no names remain, else `"Name", ..., var(--semantic-typography-code-secondary-font-family)`.
- `isCtrlBracket(event)`: Ctrl down, no Alt/Shift/Meta, and (`code === "BracketLeft"` or `key === "["`).

Tests in `test/terminal.test.ts` cover escaping, lists, default fallback, bundled font stylesheet file references/sizes, OFL license, and Ctrl+[ matching.

## 3. Browser DOM and styles

### Built-in selectors consumed (Pi Roam 1.12)

- `[data-terminal-screen]` — terminal screen whose font is styled/measured.
- `[data-terminal-input]` — hidden textarea receiving keys.
- `[data-pane="side:pi.terminals.pane"]` — Terminals pane id/selector.
- `[data-terminals-list]` — terminal list container controlled by built-in slider.
- `[data-terminals-splitter]` — resize splitter; next sibling is list.
- `[data-terminals-item]` — terminal list row.
- `[data-terminal]` — terminal DOM subtree; mutations inside are ignored by focus observer to avoid output churn.
- `[data-coding-session]` (`dataset.codingSession`), `[data-pane-tab]` (`dataset.paneTab`), `[data-pane-body]`, `[data-pane-close]`.

### Plugin-owned hooks

- Font stylesheet `<link data-umarahzamy-terminal-fonts>` (linked once).
- Adopted sheets:
  - appearance rules on `:root [data-terminal-screen]`, including optional `font-family`, `font-size`, line-height/letter-spacing;
  - temporary re-measure rule `[data-umarahzamy-terminal-remargin]`;
  - cell paint rule raising glyph cells above adjacent backgrounds;
  - narrow list sheet on `:root [data-terminals-list]:not([data-umarahzamy-terminal-list-resizable]) { inline-size: calc(2 * var(--semantic-dimension-size-x-large)); }`;
  - hidden probe span `[data-umarahzamy-terminal-probe]` measures natural cell width.
- Settings UI rows: `[data-terminal-settings]`, `[data-terminal-font]`, `[data-terminal-font-size]`, `[data-terminal-line-height]`, `[data-terminal-cell-width]`, `[data-terminal-field-label]`.
- Hidden side entry `SessionParts` token `umarahzamy.terminal.tweaks` mounts `TerminalTweaks` in each session. Its commands contribute nothing visible.

### Styling/remeasure behavior

- Default look removes appearance rules; customized look applies them.
- `lineHeight` and `cellWidth` are applied through adopted CSS (letter spacing calculated from measured natural cell width × font size).
- Re-measure nudges a shown terminal's content box by a sub-cell amount for one frame so its ResizeObserver measures the new font cell; hidden terminals measure when their box appears.
- Font load (`um...fonts` event) and `document.fonts loadingdone` trigger re-measure with the real font.
- Last view leaving removes adopted sheets via refcounts; temporary stylesheet for re-measure is adopted only during the nudge.

## 4. Interactions

### Ctrl+[ → Escape

A capturing `window` keydown listener intercepts `isCtrlBracket`, only when target is a terminal textarea inside this session. It prevents default/propagation and dispatches a synthetic `KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: false, cancelable: true, composed: true, repeat })` on the input so Pi's terminal encoder formats Escape correctly (`0x1b` legacy, Kitty protocol escape when enabled).

### Focus on terminal selection

Capturing `click` listener:
- ignores non-primary buttons and clicks inside `[data-pane-close]`;
- if target is a terminal pane tab in this session, focus terminal input once ready;
- if target is a terminal list item (and owner session matches or unknown), focus terminal input once ready.

`focusTerminalSoon` retries over a few animation frames because the pane may still mount. A `MutationObserver` watches session frame layout changes (excluding `[data-terminal]` output churn) and focuses the visible terminal input when it appears/changes. Cleanup removes listeners, observer and cancels pending rAF.

### Narrow list

- Every mount/reload adopts list sheet keeping list at narrow width regardless of saved slider width.
- Capturing pointerdown (primary button) / keydown (ArrowLeft/ArrowRight) on a splitter belonging to this session: if list not marked resizable, copies its rendered width into inline custom property `--list-width` and sets `data-umarahzamy-terminal-list-resizable`. Built-in slider then owns subsequent resizing.
- Last session view unmount removes sheet; reload resets to narrow.

## 5. Test and smoke gaps

- Automated tests cover pure helpers, font files/CSS/license; browser behaviors (styles, re-measure, focus, Ctrl+[ encoder modes, narrow list) are verified manually.
- Known caveat: settings defaults are lineHeight 1.2 / cellWidth 0.6, while `web.tsx` checks `lineHeight > 0`/`cellWidth > 0` when deciding whether to apply them and uses 0 as "unset/default" in some paths. If touching default handling, align this logic carefully and add tests/smoke.
