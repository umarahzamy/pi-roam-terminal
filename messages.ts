// The plugin's texts.

import { terminalPlugin } from "./plugin.ts";

/** The plugin's messages, by key. */
export const messages = terminalPlugin.messages({
	en: {
		group: "Terminal",
		fontLabel: "Terminal font",
		fontDescription:
			"Font family for Pi Roam's terminal screens. Leave empty for the default; Pi's code font stays the fallback.",
		fontPlaceholder: "Pi default",
		observer: "Terminal enhancements",
	},
});
