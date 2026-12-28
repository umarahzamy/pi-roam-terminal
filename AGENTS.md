# Repository rules

## Identity

- Plugin id: `umarahzamy.terminal`
- Title: `Terminal enhancements`
- Requires: `pi.coding`, `pi.layout`, `pi.terminals`, `pi.transcript`
- Public contract export: `./contract.ts`
- Source: `git:github.com/umarahzamy/pi-roam-terminal`

## Files

- `contract.ts` — public schemas, `TerminalKind` (version 2 evolved from exact version 1), `FIRST_TERMINAL`, `FONTS_PATH`, `TerminalId`. Data only; all facets import it.
- `server.ts` — `TerminalSettingsValue` version 3 + migrations, seeded thing registration, font asset routes.
- `web.tsx` — Terminal Settings face, adopted stylesheets for appearance/re-measure/cell paint/narrow list, Ctrl+[ interception, terminal focus behavior, hidden `SessionParts` `tweaks` entry.
- `terminal-support.ts` — pure helpers (`terminalFontFamily`, `isCtrlBracket`) and terminal DOM constants.
- `fonts/` — bundled JetBrainsMono Nerd Font WOFF2 files, stylesheet, OFL license, README.
- `messages.ts` — UI labels.
- `test/terminal.test.ts` — pure helper, font asset and license tests.
- `docs/contract.md` — full storage, route and DOM/interaction contract.

## Stable contracts

- Settings kind: `umarahzamy.terminal.settings`, seeded once in Pi as **Terminal**.
  - Version 2 state: `font`, `fontSize`, `lineHeight`, `cellWidth`.
  - Values value version 3 (`"values"`), empty `FIRST_TERMINAL = { font: "", fontSize: 14, lineHeight: 1.2, cellWidth: 0.6 }`.
  - Migration: value v1 restores fontSize 14/lineHeight 1.2/cellWidth 0.6 while keeping font; v2 replaces non-positive lineHeight/cellWidth with defaults.
  - Schema bounds: font string max 200; fontSize int 8–128; lineHeight/cellWidth num 0–10.
  - Method `configure(TerminalChange)` merges only supplied fields and returns full values.
  - Ticks: `read` at viewer gives all four fields; `edit` gives `read` + `configure`, people editor, agents admin.
- Font route: `FONTS_PATH` (`/x/umarahzamy.terminal/fonts`), public GET routes for:
  - `jetbrains-mono-nerd.css` (`text/css; charset=utf-8`)
  - `licenses/OFL.txt` (`text/plain; charset=utf-8`)
  - 8 `files/JetBrainsMonoNerdFont*-{Regular,Bold,Italic,BoldItalic}.woff2` files (`font/woff2`), served from bundled assets with `Cache-Control: public, max-age=86400`.
  - Keep exact asset names and license; fonts are Nerd Fonts v3.5.1 under SIL OFL.
- Pure helpers:
  - `terminalFontFamily(family)` splits commas, trims/cleans control chars, strips matching quotes, escapes quotes/backslashes, returns `""` when empty, otherwise appends `var(--semantic-typography-code-secondary-font-family)`.
  - `isCtrlBracket(event)` requires Ctrl only (no Alt/Shift/Meta) and (`code === "BracketLeft"` or `key === "["`).
- DOM/API contracts from Pi Roam 1.12:
  - Terminal screen `[data-terminal-screen]`, input `[data-terminal-input]`, pane `[data-pane="side:pi.terminals.pane"]`, list `[data-terminals-list]`, splitter `[data-terminals-splitter]`, list item `[data-terminals-item]`, terminal root `[data-terminal]`.
  - Session frame `[data-coding-session]` with `dataset.codingSession`; pane tab `[data-pane-tab]` with `dataset.paneTab`; pane body `[data-pane-body]`; pane close `[data-pane-close]`; focus group/window hooks as in `web.tsx`.
  - Self-created DOM attrs: `data-umarahzamy-terminal-fonts` link, `data-umarahzamy-terminal-remargin`, `data-umarahzamy-terminal-probe`, `data-umarahzamy-terminal-list-resizable`.
  - Settings UI hooks: `[data-terminal-settings]`, `[data-terminal-font]`, `[data-terminal-font-size]`, `[data-terminal-line-height]`, `[data-terminal-cell-width]`, `[data-terminal-field-label]`.
- Behavior invariants:
  - Font selection always keeps Pi's default code font as fallback.
  - Open terminals re-measure when appearance changes; hidden terminals measure when shown; font stylesheet load and `document.fonts loadingdone` trigger refresh.
  - Re-measure and cell paint use adopted stylesheets only (CSP forbids inline styles/style elements).
  - Ctrl+[ in a focused terminal input dispatches a synthetic Escape keydown (bubbles false, composed true, repeat preserved) so Pi's encoder handles legacy/Kitty modes.
  - Choosing Terminals tab/list item focuses the visible terminal input once ready (retries a few frames), ignoring pane-close clicks.
  - Desktop terminal list starts at built-in narrow minimum every page load via adopted sheet; first splitter pointer/arrow interaction copies current width into `--list-width` and marks list resizable so built-in slider takes over.
  - Cleanup listeners, observers, timers/rAF, and sheets with refcounts; no leaked styles after last view leaves.
- Known edge to verify before touching defaults: `web.tsx` treats `lineHeight`/`cellWidth` of 0 as unset/default for applying letter spacing/line height, while contract defaults are 1.2/0.6. Check behavior/tests before changing either side.

## Constraints

- Do not modify built-in plugins (`pi.coding`, `pi.layout`, `pi.terminals`, `pi.transcript`); work through documented APIs and DOM attributes.
- Do not add inline `style` attributes, style elements, or unsafe CSP bypasses; use adopted stylesheets and `adoptedStyleSheets`.
- Keep bundled fonts self-hosted, names and OFL license intact; do not replace with system-font assumptions.
- Never hardcode character shortcuts outside `isCtrlBracket`/keybinding APIs.
- Preserve existing stored data through migrations; never edit v1 value semantics in place.
- Do not change terminal behavior outside this plugin's scope (e.g. terminal padding) without explicit user request.

## Checks

Use Node >= 26.15.1 (the shell default may be older):

```sh
PATH="$HOME/.local/share/pi/install/current/node/bin:$PATH" npm test
PATH="$HOME/.local/share/pi/install/current/node/bin:$PATH" npm run check
```

`npm test` runs `test/terminal.test.ts`; `npm run check` runs TypeScript, Biome with warnings as errors, and `pi-roam plugin check .`. For UI/behavior changes, smoke test in a running Pi Roam:

1. Change font family (including JetBrains Nerd Fonts), size, line height, cell width; verify save, reload persistence and re-measure.
2. Check Nerd Font icons are not clipped.
3. In a focused terminal, verify Ctrl+[ sends Escape (legacy and Kitty-capable program).
4. Choose Terminals tab/list item; verify input focus.
5. Reload and verify terminal list starts narrow; drag/arrow-resize then verify slider takes over.
6. Verify terminal padding/built-in layout is unchanged.

## Changes and releases

- Commit subjects: one-line Conventional Commit, no scope.
- Behavior changes: bump `package.json` and `plugin.json` together (minor for new capability, patch for fixes), add `## [<version>]` to `CHANGELOG.md`, update README/docs.
- Docs-only or repository-hygiene changes do not bump versions.
- After pushing:

```sh
pi-roam plugin update git:github.com/umarahzamy/pi-roam-terminal
```

Verify `~/.local/share/pi/pis/default/server/last-apply.json` has no `failed` entries, `stopped: null`, `restartNeeded: []`.

## Stop and ask

- Stop before changing `TerminalKind`, value versions/migrations, schema bounds/defaults, font route/assets, or existing DOM attributes.
- Stop if Pi Roam changes terminal DOM, terminal encoder events, Settings row APIs, or CSP behavior.
- Do not delete intentional behaviors (font fallback, re-measure, cell paint z-index, narrow list, focus transfer) without confirmation.
- Do not force-push or rewrite history.
