# Changelog

All notable changes to this project are documented in this file.

## [0.7.0]

### Changed

- The Terminals list starts at the slider's narrowest width on every page load, ignoring a wider saved width. The
  splitter is kept: dragging it or using its arrow keys resizes the list from that narrow width for the page.

## [0.6.1]

### Fixed

- Nerd Font icons in a non-ASCII terminal cell are no longer clipped when the selected-row background of a later cell or
  ASCII run paints over their overflow.

## [0.6.0]

### Changed

- **JetBrainsMono Nerd Font** and **JetBrainsMono Nerd Font Mono** are now bundled with the plugin as WOFF2 files
  (Regular, Bold, Italic, BoldItalic) and served from the plugin's own public font route, the same way Pi serves
  Niphra Mono. They no longer depend on fonts installed on the viewing device.
- The font stylesheet loads with the terminal and re-measures the cell width when the self-hosted font arrives.

## [0.5.1]

### Changed

- Font family labels Pi's default simply **Niphra Mono** instead of "Pi default (Niphra Mono)".

## [0.5.0]

### Changed

- Terminal Settings **Font family** is now a dropdown offering Pi default (Niphra Mono), JetBrainsMono Nerd Font and
  JetBrainsMono Nerd Font Mono instead of a free-text field. Existing custom values stay available as an option.

## [0.4.0]

### Changed

- Terminal line height now defaults to 1.2 and cell width to 0.6, the typical Windows Terminal defaults; existing
  unset values migrate to these defaults.
- Line height and cell width step by 0.1 with the arrow keys and take up to two decimal places.
- The Terminal Settings face shows only the field labels and values; the explanatory text under each field and the
  note beneath the list are removed.

## [0.3.0]

### Added

- Terminal **Font size** field (pixels, default 14).
- Terminal **Line height** and **Cell width** fields, measured as multiples of the font size; empty uses Pi's
  default line height and the font's own cell width.
- Font family now accepts a comma-separated list, like Windows Terminal, with Pi's default code font always the
  fallback.

## [0.2.0]

### Changed

- Terminal font moved from Your preferences to its own **Terminal** Settings face under Settings → Things, like
  Compaction policy.
- Terminal font styling and cell re-measurement now use adopted stylesheets instead of a style element and inline
  style attribute, so Pi's Content-Security-Policy no longer blocks them.

### Fixed

- Switching to the Terminals pane by keyboard (next/previous tab), or choosing a terminal in the terminal list, now
  focuses the terminal input as clicking the Terminals tab does.
- The font setting now takes effect in the terminal and re-measures the cell size.

## [0.1.0]

### Added

- Terminal font preference with a free-text combobox, suggesting JetBrainsMono Nerd Font, always falling back to Pi's
  default code-font stack.
- Ctrl+[ sends Escape to the focused terminal input.
- Choosing the Terminals tab focuses the terminal input after the pane switches.
