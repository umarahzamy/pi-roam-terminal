# Terminal enhancements

Small improvements for Pi Roam's built-in terminal (`pi.terminals`) without replacing it:

- **Terminal appearance** — under **Settings → Things → Terminal** (its own Settings face, like Compaction policy),
  not in Your preferences:
  - **Font family** — a dropdown offering Pi-shipped **Niphra Mono** and the plugin-bundled
    **JetBrainsMono Nerd Font** and **JetBrainsMono Nerd Font Mono** (an existing custom value stays selectable). The
    JetBrains fonts are shipped as WOFF2 files (Regular, Bold, Italic, BoldItalic) and served by the plugin itself,
    like Pi serves Niphra Mono, so they work on every device regardless of installed system fonts. The chosen family
    is always followed by Pi's default code-font stack, so missing glyphs fall back to the built-in font.
  - **Font size** — pixels; defaults to 14.
  - **Line height** — a multiple of the font size; defaults to 1.2. Arrow Up/Down step by 0.1; up to two decimal
    places.
  - **Cell width** — a multiple of the font size; defaults to 0.6. Arrow Up/Down step by 0.1; up to two decimal
    places.

  Font family saves when picked; the other values save on Enter, blur or a typing pause. Open terminals re-measure
  their cell size when the appearance changes. Non-ASCII glyph cells sit above adjacent selected-row backgrounds,
  so Nerd Font icons are not clipped.
- **Ctrl+[ → Escape** — in a focused terminal input, Ctrl+[ sends an Escape key through Pi's terminal encoder. In
  legacy mode that is `0x1b`; when a program enables the Kitty keyboard protocol it becomes that mode's Escape encoding
  (`CSI 27u`) instead of Ghostty's distinct `CSI 91;5u` Ctrl+[ sequence.
- **Focus on tab switch** — choosing the **Terminals** pane, by clicking its tab or using next/previous-tab keys, or
  choosing a terminal from the terminal list, focuses its input once the pane has switched instead of leaving DOM
  focus on the tab or list button.
- **Narrow terminal list by default** — the desktop terminal list starts at its narrowest slider width (two large
  touch targets) on every page load, even if a wider width was saved. The splitter stays usable: dragging it or using
  arrow keys resizes the list from the narrow start; hover a row to see its full title.

It does not modify `pi.terminals` or `pi.layout`; it works through their DOM attributes (`[data-terminal-screen]`,
`[data-terminal-input]`, `[data-pane-tab]`, `[data-pane-body]`, `[data-terminals-item]`, `[data-terminal]`) and Pi's
thing/Settings contracts. It depends on those attributes staying as they are in Pi Roam 1.12. The font rule uses an
adopted stylesheet rather than a style element or inline style so Pi's Content-Security-Policy permits it. The
bundled JetBrainsMono Nerd Font files are from Nerd Fonts v3.5.1 and licensed under the SIL Open Font License
(`fonts/licenses/OFL.txt`).

## Install

```sh
pi-roam plugin install https://github.com/umarahzamy/pi-roam-terminal
```

## Develop

Use Node.js 26.15.1 or newer:

```sh
npm install --ignore-scripts
npm test
npm run check
```

Browser-level behavior (font re-measure, focus transfer, Ctrl+[ encoder modes, narrow list) is verified in a running
Pi Roam. See [AGENTS.md](AGENTS.md) for repository rules and [docs/contract.md](docs/contract.md) for the storage,
font-route and DOM/interaction contracts.
