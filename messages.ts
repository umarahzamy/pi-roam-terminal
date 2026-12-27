// The plugin's texts.

import { terminalPlugin } from "./plugin.ts";

/** The plugin's messages, by key. */
export const messages = terminalPlugin.messages({
	en: {
		title: "Terminal",
		tickRead: "Read terminal settings",
		tickEdit: "Change terminal settings",
		fontLabel: "Font family",
		fontDefault: "Pi default (Niphra Mono)",
		fontSizeLabel: "Font size",
		fontSizePlaceholder: "14",
		lineHeightLabel: "Line height",
		lineHeightPlaceholder: "1.2",
		cellWidthLabel: "Cell width",
		cellWidthPlaceholder: "0.6",
		observer: "Terminal enhancements",
	},
});
