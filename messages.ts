// The plugin's texts.

import { terminalPlugin } from "./plugin.ts";

/** The plugin's messages, by key. */
export const messages = terminalPlugin.messages({
	en: {
		title: "Terminal",
		tickRead: "Read terminal settings",
		tickEdit: "Change terminal settings",
		fontLabel: "Font family",
		fontDescription:
			"You can use multiple fonts by separating them with an ASCII comma. Leave empty for Pi's default code font; Pi's code font stays the fallback.",
		fontPlaceholder: "Pi default",
		fontSizeLabel: "Font size",
		fontSizeDescription: "Size of the font in pixels.",
		fontSizePlaceholder: "14",
		lineHeightLabel: "Line height",
		lineHeightDescription:
			"Override the line height of the terminal. Measured as a multiple of the font size. Leave empty for Pi's default.",
		lineHeightPlaceholder: "1.43",
		cellWidthLabel: "Cell width",
		cellWidthDescription:
			"Override the cell width of the terminal. Measured as a multiple of the font size. Leave empty for the font's own width.",
		cellWidthPlaceholder: "Auto",
		note: "One terminal appearance for every terminal on this Pi. Open terminals re-measure when a value changes.",
		observer: "Terminal enhancements",
	},
});
