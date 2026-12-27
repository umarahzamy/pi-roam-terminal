# Terminal enhancements

Small improvements for Pi Roam's built-in terminal (`pi.terminals`) without replacing it:

- **Terminal font** — a personal preference under Settings → Your preferences → **Terminal**. It is a free-text
  combobox with **JetBrainsMono Nerd Font** suggested; empty means Pi's default. The chosen family is always followed
  by Pi's default code-font stack, so missing fonts or glyphs fall back to the built-in font.
- **Ctrl+[ → Escape** — in a focused terminal input, Ctrl+[ sends an Escape key through Pi's terminal encoder. In
  legacy mode that is `0x1b`; when a program enables the Kitty keyboard protocol it becomes that mode's Escape encoding
  (`CSI 27u`) instead of Ghostty's distinct `CSI 91;5u` Ctrl+[ sequence.
- **Focus on tab switch** — choosing the **Terminals** tab focuses its input once the pane has switched, instead of
  leaving DOM focus on the tab button.

It does not modify `pi.terminals` or `pi.layout`; it works through their DOM attributes (`[data-terminal-screen]`,
`[data-terminal-input]`, `[data-pane-tab]`, `[data-pane-body]`) and Pi's preference contract. It depends on those
attributes staying as they are in Pi Roam 1.12.

## Install

```sh
pi-roam plugin install https://github.com/umarahzamy/pi-roam-terminal
```
